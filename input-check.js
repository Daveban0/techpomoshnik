/* Local touchscreen, mouse and touchpad checks. No storage or network calls. */
(() => {
  "use strict";
  const test = document.querySelector("[data-input-test]");
  if (!test || !window.PointerEvent) return;
  const grid = test.querySelector("[data-input-grid]");
  const zones = [...grid.querySelectorAll("[data-input-zone]")];
  const target = test.querySelector("[data-input-target]");
  const output = test.querySelector("[data-input-marked]");
  const counts = new Map([...test.querySelectorAll("[data-input-count]")]
    .map(node => [node.dataset.inputCount, {node, total: 0}]));
  const marked = new Set();
  const starts = new Map();

  function renderMarked() {
    output.textContent = marked.size + " / " + zones.length;
  }

  function record(key) {
    const count = counts.get(key);
    if (count) count.node.textContent = String(++count.total);
  }

  grid.addEventListener("pointerdown", event => {
    if (event.button !== 0 || !event.isPrimary) return;
    const zone = event.target.closest("[data-input-zone]");
    if (zone) starts.set(event.pointerId, zone);
  });
  document.addEventListener("pointercancel", event => starts.delete(event.pointerId));
  // Native page scrolling cancels a touch pointer instead of marking a zone.
  document.addEventListener("pointerup", event => {
    const zone = starts.get(event.pointerId);
    starts.delete(event.pointerId);
    if (!zone || event.button !== 0 || marked.has(zone)) return;
    // Touch implicitly captures the starting cell; ignore a release outside it.
    if (!zone.contains(document.elementFromPoint(event.clientX, event.clientY))) return;
    marked.add(zone);
    zone.classList.add("is-marked");
    zone.querySelector(".input-test-tick").hidden = false;
    renderMarked();
  });

  target.addEventListener("pointerdown", event => {
    if (event.pointerType !== "mouse") return;
    const key = ["left", "middle", "right"][event.button];
    if (!key) return;
    if (event.button === 1) event.preventDefault(); // No middle-click autoscroll here.
    record(key);
  });
  target.addEventListener("mousedown", event => {
    if (event.button === 1) event.preventDefault();
  });
  target.addEventListener("contextmenu", event => event.preventDefault());
  target.addEventListener("wheel", event => {
    // Don't count horizontal gestures or browser zoom. Don't trap scrolling.
    if (event.ctrlKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    record(event.deltaY < 0 ? "up" : "down");
  }, {passive: true});

  test.querySelector("[data-input-reset]").addEventListener("click", () => {
    marked.clear();
    starts.clear();
    renderMarked();
    zones.forEach(zone => {
      zone.classList.remove("is-marked");
      zone.querySelector(".input-test-tick").hidden = true;
    });
    counts.forEach(count => { count.total = 0; count.node.textContent = "0"; });
  });
  test.querySelector("[data-input-unavailable]").hidden = true;
  test.querySelector("[data-input-controls]").hidden = false;
})();
