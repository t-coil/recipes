// ---- Tickable ingredients (ticks reset when the page reloads) ----

document.querySelectorAll(".ingredients li").forEach((li) => {
  const label = document.createElement("label");
  const box = document.createElement("input");
  const text = document.createElement("span");
  box.type = "checkbox";
  box.autocomplete = "off";
  text.append(...li.childNodes);
  label.append(box, text);
  li.append(label);
});

// Return to the list with the same search and filters.
try {
  const back = document.getElementById("back");
  back.search = sessionStorage.getItem("recipes-query:" + back.pathname) || "";
} catch {}

// ---- Scaling amounts ----

const FRACTIONS = {
  "½": 1 / 2, "⅓": 1 / 3, "⅔": 2 / 3, "¼": 1 / 4, "¾": 3 / 4, "⅙": 1 / 6,
  "⅚": 5 / 6, "⅛": 1 / 8, "⅜": 3 / 8, "⅝": 5 / 8, "⅞": 7 / 8, "1/16": 1 / 16,
};
const F = "[½⅓⅔¼¾⅙⅚⅛⅜⅝⅞]";
const NUM = `(?:\\d+\\s+\\d+[/⁄]\\d+|\\d+\\s*${F}|\\d+[/⁄]\\d+|${F}|\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?)`;
const UNIT =
  "kg|g|grams?|ml|cl|dl|l|litres?|liters?|fl\\.? ?oz|oz|ounces?|lbs?|pounds?|" +
  "tbsps?|tablespoons?|tsps?|teaspoons?|cups?|pints?|quarts?|cm|mm|inch(?:es)?";
const AMOUNT = new RegExp(
  `(${NUM})(?:(\\s*[–—-]\\s*|\\s+(?:to|or)\\s+)(${NUM}))?(?:(\\s*)(${UNIT})(?![a-z]))?`,
  "gi"
);
const POUNDS_OUNCES = new RegExp(`(${NUM})\\s*lbs?\\s+(${NUM})\\s*oz(?![a-z])`, "gi");
const PACKS = /\b(tins?|cans?|jars?|packs?|packets?|packages?|bags?|cartons?|bottles?|box(es)?|blocks?|tubs?)\b/i;
const NOUNS = "clove|sprig|lemon|lime|orange|onion|shallot|egg|carrot|stick|slice|tin|can|jar|pack|packet|bunch|handful|pinch|stalk|cup|tablespoon|teaspoon|ounce|pound";

function toNumber(text) {
  let total = 0;
  const rest = text.replace(/,/g, "").replace(/⁄/g, "/").replace(new RegExp(F), (f) => {
    total += FRACTIONS[f];
    return " ";
  });
  for (const part of rest.trim().split(/\s+/).filter(Boolean)) {
    const [a, b] = part.split("/").map(Number);
    total += b ? a / b : a;
  }
  return total;
}

function toText(n, unit = "") {
  if (/^(g|grams?|ml|cl|dl|mm)$/i.test(unit)) {
    return String(n >= 10 ? Math.round(n) : Math.round(n * 10) / 10);
  }
  if (!/^(kg|l|lit(re|er)s?|cm)$/i.test(unit)) {
    const whole = Math.floor(n + 0.001);
    const part = n - whole;
    if (part < 0.01) return String(whole);
    for (const [symbol, value] of Object.entries(FRACTIONS)) {
      if (Math.abs(part - value) < 0.012 && !(whole && symbol.includes("/"))) {
        return (whole || "") + symbol;
      }
    }
  }
  return String(Math.round(n * 100) / 100);
}

// Works out which numbers in an ingredient line are amounts, and returns
// [{ start, end, text }] replacements. Pack sizes ("2 x 400g tins"),
// percentages and prep ("cut into 2cm chunks") are left alone.
function scaleLine(line, by) {
  const edits = [];
  const taken = (i) => edits.some((e) => i >= e.start && i < e.end);
  let count = false; // the line leads with a plain count, such as "2 onions"
  let seen = false;

  // Commas inside brackets or numbers don't end the main part of the line.
  let depth = 0;
  let comma = line.length;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === "(") depth++;
    if (line[i] === ")") depth--;
    if (line[i] === "," && !depth && !/^\d{3}(?!\d)/.test(line.slice(i + 1))) {
      comma = i;
      break;
    }
  }

  const bracketAt = (i) => {
    const open = line.lastIndexOf("(", i);
    if (open < 0 || line.slice(open, i).includes(")")) return "";
    return line.slice(open).split(")")[0];
  };

  for (const m of line.matchAll(POUNDS_OUNCES)) {
    const start = m.index;
    const before = line.slice(0, start);
    if (start > comma || /\d\s*x\s*$/i.test(before) || /^[^)]*\beach\b/i.test(line.slice(start))) continue;
    const ounces = (toNumber(m[1]) * 16 + toNumber(m[2])) * by;
    const lb = Math.floor(ounces / 16 + 0.001);
    const oz = Math.max(0, ounces - lb * 16);
    const text = [lb ? `${lb}lb` : "", oz > 0.01 ? `${toText(oz)}oz` : ""];
    edits.push({ start, end: start + m[0].length, text: text.filter(Boolean).join(" ") });
  }

  for (const m of line.matchAll(AMOUNT)) {
    const [all, first, joiner, second, gap = "", unit = ""] = m;
    const start = m.index;
    const end = start + all.length;
    const before = line.slice(0, start);
    const after = line.slice(end);
    if (taken(start)) { seen = true; continue; }
    if (/[\p{L}\d.°]$/u.test(before) || /^0\d/.test(first)) continue;
    if (/^\s*(%|°)/.test(after) || (!unit && /^-\p{L}/u.test(after))) continue;
    if (/^(cm|mm|inch)/i.test(unit) && !/^\s*(piece|knob|thumb|length|stick)/i.test(after)) continue;

    const joined = /(\bplus|\band|\+|&|\bor)\s+(an?\s+)?(extra\s+)?$/i.test(before);
    const bracket = bracketAt(start);
    if (/\beach\b/i.test(bracket || after.split(",")[0])) {
      if (seen) continue;
    }
    if (start > comma) {
      const total = /\b(about|approx\.?|approximately|roughly)\s+$/i.test(before) && unit;
      if (!/\bplus\s+(an?\s+)?(extra\s+)?$/i.test(before) && !total) continue;
    } else if (count && !joined) {
      // After a count, a bracket is a total ("2 onions (300g)") unless it's a pack size.
      if (!bracket || PACKS.test(line.slice(0, comma))) continue;
    }
    if (!seen) count = !unit;
    seen = true;

    const a = toNumber(first);
    const b = second ? toNumber(second) : a;
    let text = toText(a * by, unit);
    if (second) text += joiner + toText(b * by, unit);
    edits.push({ start, end, text: text + gap + unit });

    // "1 garlic clove" -> "2 garlic cloves", and back again.
    const was = b > 1;
    const now = b * by > 1;
    if (was !== now && (!unit || /^(cup|tablespoon|teaspoon|ounce|pound)s?$/i.test(unit))) {
      if (unit) {
        edits.at(-1).text = text + gap + unit.replace(/s$/i, "") + (now ? "s" : "");
      } else {
        const phrase = after.split(/[,(]|\s(?:or|and|plus)\s/)[0];
        const noun = phrase.match(new RegExp(`\\b(${NOUNS})(e?s)?(?=\\s*$|\\s+of\\b)`, "i"));
        if (noun) {
          const at = end + noun.index;
          const plural = /(ch)$/i.test(noun[1]) ? "es" : "s";
          edits.push({ start: at, end: at + noun[0].length, text: noun[1] + (now ? plural : "") });
        }
      }
    }
  }
  return edits.sort((x, y) => x.start - y.start);
}

function applyEdits(line, edits) {
  return edits.reduceRight((s, e) => s.slice(0, e.start) + e.text + s.slice(e.end), line);
}

// ---- Size buttons ----

const ingredients = document.querySelector(".ingredients");
const lines = [...document.querySelectorAll(".ingredients li label > span")].map((el) => {
  const nodes = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let offset = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    nodes.push({ node, original: node.data, offset });
    offset += node.data.length;
  }
  return { nodes, original: el.textContent };
});

if (ingredients && lines.length) {
  const serves = document.getElementById("serves");
  const servesOriginal = serves?.textContent;
  const sizes = [[0.5, "½×"], [1, "1×"], [2, "2×"], [3, "3×"]];

  const group = document.createElement("div");
  group.className = "sizes";
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", "Recipe size");
  const hint = document.createElement("p");
  hint.className = "size-hint";
  hint.setAttribute("role", "status");

  function setSize(by) {
    for (const { nodes, original } of lines) {
      const edits = by === 1 ? [] : scaleLine(original, by);
      for (const { node, original: text, offset } of nodes) {
        const mine = edits
          .filter((e) => e.start >= offset && e.end <= offset + text.length)
          .map((e) => ({ ...e, start: e.start - offset, end: e.end - offset }));
        node.data = applyEdits(text, mine);
      }
    }
    if (serves) {
      serves.textContent =
        by === 1
          ? servesOriginal
          : servesOriginal.replace(new RegExp(NUM, "g"), (n) => toText(toNumber(n) * by));
    }
    hint.textContent =
      by === 1 ? "" : "Amounts and cooking times in the method are still for the original size.";
    for (const b of group.children) b.setAttribute("aria-pressed", Number(b.dataset.by) === by);
  }

  for (const [by, name] of sizes) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.by = by;
    button.textContent = name;
    button.addEventListener("click", () => setSize(by));
    group.append(button);
  }
  ingredients.querySelector("h2").after(group, hint);
  setSize(1);
}
