const filters = document.querySelector(".filters");
const buttons = [...filters.querySelectorAll("button")];
const entries = [...document.querySelectorAll(".entry")];
const filterStatus = document.querySelector("#filter-status");

filters.hidden = false;
filters.addEventListener("click", (event) => {
  const selected = event.target.closest("button[data-filter]");
  if (!selected) return;

  const category = selected.dataset.filter;
  for (const button of buttons) {
    button.setAttribute("aria-pressed", String(button === selected));
  }

  let visibleCount = 0;
  for (const entry of entries) {
    entry.hidden = category !== "all" && entry.dataset.category !== category;
    if (!entry.hidden) visibleCount++;
  }
  filterStatus.textContent = `显示 ${visibleCount} 篇笔记`;
});
