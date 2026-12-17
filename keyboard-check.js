(() => {
  "use strict";
  const panel = document.querySelector("[data-keyboard-check]");
  if (!panel) return;

  const input = panel.querySelector("textarea");
  const clear = panel.querySelector("button");
  const key = panel.querySelector("[data-key]");
  const code = panel.querySelector("[data-code]");
  const modifiers = panel.querySelector("[data-modifiers]");
  const status = panel.querySelector("[role=status]");
  const empty = "—";

  function reset() {
    input.value = "";
    key.textContent = code.textContent = modifiers.textContent = empty;
    status.textContent = "";
  }

  input.addEventListener("keydown", event => {
    // Listen only in the practice field. Leave typing and tab navigation intact.
    if (event.key === "Tab" || event.repeat) return;
    const label = event.key === " " ? panel.dataset.space : event.key;
    key.textContent = !label || label === "Unidentified" || event.isComposing ? empty : label;
    code.textContent = event.code && event.code !== "Unidentified" ? event.code : empty;
    const held = [event.shiftKey && "Shift", event.ctrlKey && "Ctrl", event.altKey && "Alt",
      event.metaKey && "Meta", event.getModifierState?.("CapsLock") && "Caps Lock"].filter(Boolean);
    modifiers.textContent = held.length ? held.join(" + ") : empty;
    status.textContent = key.textContent === empty ? panel.dataset.noKey :
      panel.dataset.detected.replace("{key}", () => key.textContent);
  });

  clear.addEventListener("click", () => {
    reset();
    status.textContent = panel.dataset.cleared;
    input.focus();
  });
  window.addEventListener("pagehide", reset);
  reset();
  panel.hidden = false;
})();
