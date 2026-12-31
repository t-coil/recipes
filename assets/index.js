// Search and filters for the index page.
// Filter options are built from the recipes themselves.

// match "all": a recipe needs every ticked value (vegan AND gluten-free).
// match "any": a recipe needs one of them (main OR side).
const FACETS = [
  { key: "diet", title: "Diet", match: "all" },
  { key: "tags", title: "Tags", match: "all" },
  { key: "course", title: "Course", match: "any" },
  { key: "cuisine", title: "Cuisine", match: "any" },
  { key: "book", title: "Cookbook", match: "any" },
];

// Diets that also count as other diets when filtering, so ticking
// "pescatarian" shows fish recipes plus everything vegetarian or vegan.
const ALSO_COUNTS_AS = {
  vegan: ["vegetarian", "pescatarian"],
  vegetarian: ["pescatarian"],
};

const $ = (id) => document.getElementById(id);

// Lowercase and drop accents, so "jalapeno" finds "jalapeño".
const normalize = (s) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const recipes = [...document.querySelectorAll(".card")].map((el) => {
  const recipe = {
    el,
    time: parseInt(el.dataset.time, 10),
    text: normalize(el.dataset.search),
  };
  for (const { key } of FACETS) {
    recipe[key] = el.dataset[key].split("|").filter(Boolean);
  }
  recipe.diet = [
    ...new Set(recipe.diet.flatMap((d) => [d, ...(ALSO_COUNTS_AS[d] || [])])),
  ];
  return recipe;
});

// ---- State, kept in the URL so filtered views can be bookmarked ----

const params = new URLSearchParams(location.search);
const state = { q: params.get("q") || "", time: params.get("time") || "" };
for (const { key } of FACETS) state[key] = new Set(params.getAll(key));

function saveState() {
  const p = new URLSearchParams();
  if (state.q.trim()) p.set("q", state.q.trim());
  if (state.time) p.set("time", state.time);
  for (const { key } of FACETS) state[key].forEach((v) => p.append(key, v));
  const query = p.toString() ? "?" + p : "";
  history.replaceState(null, "", location.pathname + query);
  // Lets the "Back to" link on a recipe page return to this view.
  // Saved per section, so the two sections keep separate searches.
  try { sessionStorage.setItem("recipes-query:" + location.pathname, query); } catch {}
}

// ---- Matching ----

function matches(recipe, s) {
  const words = normalize(s.q).split(/\s+/).filter(Boolean);
  if (!words.every((w) => recipe.text.includes(w))) return false;
  if (s.time && !(recipe.time <= Number(s.time))) return false;
  return FACETS.every(({ key, match }) => {
    const wanted = [...s[key]];
    if (!wanted.length) return true;
    const has = (v) => recipe[key].includes(v);
    return match === "all" ? wanted.every(has) : wanted.some(has);
  });
}

// How many recipes you'd see with this option ticked.
function countFor({ key, match }, value) {
  const values = match === "all" ? [...state[key], value] : [value];
  const s = { ...state, [key]: new Set(values) };
  return recipes.filter((r) => matches(r, s)).length;
}

// ---- Rendering ----

const options = [];
const summaries = [];
const SEARCHABLE_AT = 10; // other sections get a search box at this many options

for (const facet of FACETS) {
  // Include values from the URL so a stale bookmark can still be unticked.
  const values = [
    ...new Set([...recipes.flatMap((r) => r[facet.key]), ...state[facet.key]]),
  ].sort((a, b) => a.localeCompare(b));
  if (!values.length) continue;

  const section = document.createElement("details");
  const summary = document.createElement("summary");
  const list = document.createElement("div");
  section.open = true;
  summary.className = "group-title";
  summary.textContent = facet.title;
  list.className = "options";
  list.setAttribute("role", "group");
  list.setAttribute("aria-label", facet.title);
  section.append(summary);
  summaries.push({ facet, summary });

  if (facet.key === "tags" || values.length >= SEARCHABLE_AT) {
    const find = document.createElement("input");
    find.type = "search";
    find.className = "option-search";
    find.placeholder = `Find ${facet.title.toLowerCase()}`;
    find.setAttribute("aria-label", find.placeholder);
    find.autocomplete = "off";
    const none = document.createElement("p");
    none.className = "option-none";
    none.textContent = "No matches";
    none.hidden = true;
    list.append(none);
    find.addEventListener("input", () => {
      const text = normalize(find.value.trim());
      let shown = 0;
      for (const o of options) {
        if (o.facet !== facet) continue;
        o.label.hidden = !normalize(o.value).includes(text);
        if (!o.label.hidden) shown++;
      }
      none.hidden = shown > 0;
    });
    section.append(find);
  }
  section.append(list);

  for (const value of values) {
    const label = document.createElement("label");
    const box = document.createElement("input");
    const name = document.createElement("span");
    const count = document.createElement("span");
    box.type = "checkbox";
    name.textContent = value;
    count.className = "option-count";
    label.append(box, name, count);
    list.append(label);
    box.addEventListener("change", () => {
      state[facet.key][box.checked ? "add" : "delete"](value);
      update();
    });
    options.push({ facet, value, box, count, label });
  }
  $("facets").append(section);
}

function update() {
  let shown = 0;
  for (const r of recipes) {
    const show = matches(r, state);
    r.el.hidden = !show;
    if (show) shown++;
  }

  for (const { facet, value, box, count, label } of options) {
    const n = countFor(facet, value);
    box.checked = state[facet.key].has(value);
    count.textContent = n;
    label.classList.toggle("none", n === 0 && !box.checked);
  }

  // Show how many are ticked, so they aren't lost when collapsed or scrolled.
  for (const { facet, summary } of summaries) {
    const n = state[facet.key].size;
    summary.textContent = n ? `${facet.title} (${n})` : facet.title;
  }

  const active =
    (state.time ? 1 : 0) + FACETS.reduce((n, f) => n + state[f.key].size, 0);
  $("count").textContent = `${shown} ${shown === 1 ? "recipe" : "recipes"}`;
  $("empty").hidden = shown > 0 || !recipes.length;
  $("no-recipes").hidden = recipes.length > 0;
  $("clear").hidden = !active && !state.q;
  $("toggle-filters").textContent = active ? `Filters (${active})` : "Filters";
  saveState();
}

// ---- Events ----

$("search").value = state.q;
$("time").value = state.time;
state.time = $("time").value; // ignore unknown values from the URL

$("search").addEventListener("input", (e) => {
  state.q = e.target.value;
  update();
});

$("time").addEventListener("change", (e) => {
  state.time = e.target.value;
  update();
});

$("clear").addEventListener("click", () => {
  state.q = $("search").value = "";
  state.time = $("time").value = "";
  for (const { key } of FACETS) state[key].clear();
  document.querySelectorAll(".option-search").forEach((find) => {
    find.value = "";
    find.dispatchEvent(new Event("input"));
  });
  update();
  $("search").focus();
});

$("toggle-filters").addEventListener("click", (e) => {
  const open = $("filters").classList.toggle("open");
  e.target.setAttribute("aria-expanded", open);
});

update();
