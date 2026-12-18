/* A manual display test. No timers, device readings, storage or network calls. */
(() => {
  "use strict";
  const root = document.querySelector("[data-screen-check]");
  if (!root) return;
  const dialog = root.querySelector("dialog");
  if (typeof dialog?.showModal !== "function") return;

  const start = root.querySelector("[data-screen-start]");
  const panel = root.querySelector("[data-screen-panel]");
  const reveal = root.querySelector("[data-screen-reveal]");
  const hide = root.querySelector("[data-screen-hide]");
  const colors = [...root.querySelectorAll("[data-screen-color]")];
  const scaleHelp = root.querySelector("[data-screen-scale-help]");
  const bands = shades => "linear-gradient(90deg, " + shades.map((shade, index) =>
    shade + " " + (100 * index / shades.length) + "% " + (100 * (index + 1) / shades.length) + "%"
  ).join(", ") + ")";
  const palette = new Map([
    ["white", "#ffffff"], ["black", "#000000"], ["red", "#ff0000"],
    ["green", "#00ff00"], ["blue", "#0000ff"], ["gray", "#808080"],
    ["grayscale", bands(["#000","#242424","#484848","#6c6c6c","#909090","#b4b4b4","#d8d8d8","#fff"])],
    ["near-black", bands(["#000","#040404","#080808","#101010","#181818","#202020","#303030","#404040"])],
  ]);
  let selected = colors[0];

  function choose(button) {
    const color = palette.get(button.dataset.screenColor);
    if (!color) return;
    selected = button;
    dialog.style.setProperty("--screen-sample", color);
    if (scaleHelp) scaleHelp.hidden = !color.startsWith("linear-gradient");
    colors.forEach(option => option.setAttribute("aria-pressed", String(option === button)));
  }

  colors.forEach(button => button.addEventListener("click", () => choose(button)));
  start.addEventListener("click", () => {
    if (dialog.open) return;
    choose(colors[0]);
    panel.hidden = false;
    reveal.hidden = true;
    dialog.showModal();
    selected.focus();
  });
  hide.addEventListener("click", () => {
    panel.hidden = true;
    reveal.hidden = false;
    reveal.focus();
  });
  reveal.addEventListener("click", () => {
    reveal.hidden = true;
    panel.hidden = false;
    hide.focus();
  });
  root.querySelector("[data-screen-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => start.focus());
  start.hidden = false;
})();
