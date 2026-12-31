// Tickable ingredients. Ticks reset when the page reloads.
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

// Return to the index with the same search and filters.
try {
  document.getElementById("back").search =
    sessionStorage.getItem("recipes-query") || "";
} catch {}
