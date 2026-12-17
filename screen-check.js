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
  const palette = new Map([
    ["white", "#ffffff"], ["black", "#000000"], ["red", "#ff0000"],
    ["green", "#00ff00"], ["blue", "#0000ff"], ["gray", "#808080"],
  ]);
  let selected = colors[0];

  function choose(button) {
    const color = palette.get(button.dataset.screenColor);
    if (!color) return;
    selected = button;
    dialog.style.setProperty("--screen-sample", color);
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
