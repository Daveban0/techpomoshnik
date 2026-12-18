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

  function updateModifiers(event) {
    const isSet = name => event.getModifierState?.(name) === true;
    const altGraph = isSet("AltGraph");
    const held = [event.shiftKey && "Shift",!altGraph && event.ctrlKey && "Ctrl",
      !altGraph && event.altKey && "Alt",altGraph && "AltGr",event.metaKey && "Meta",
      isSet("CapsLock") && "Caps Lock",isSet("NumLock") && "Num Lock"].filter(Boolean);
    modifiers.textContent = held.length ? held.join(" + ") : empty;
  }
  input.addEventListener("keydown", event => {
    // Listen only in the practice field. Leave typing and tab navigation intact.
    if (event.key === "Tab" || event.repeat) return;
    const label = event.key === " " ? panel.dataset.space : event.key;
    key.textContent = !label || label === "Unidentified" || event.isComposing ? empty : label;
    code.textContent = event.code && event.code !== "Unidentified" ? event.code : empty;
    updateModifiers(event);
    status.textContent = key.textContent === empty ? panel.dataset.noKey :
      panel.dataset.detected.replace("{key}", () => key.textContent);
  });

  input.addEventListener("keyup", updateModifiers);
  input.addEventListener("blur",()=>{modifiers.textContent=empty;});
  window.addEventListener("blur",()=>{modifiers.textContent=empty;});
  clear.addEventListener("click", () => {
    reset();
    status.textContent = panel.dataset.cleared;
    input.focus();
  });
  window.addEventListener("pagehide", reset);
  reset();
  panel.hidden = false;
})();
