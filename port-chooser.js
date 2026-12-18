(() => {
  "use strict";
  const chooser = document.getElementById("usb-c-check");
  if (!chooser) return;
  const tabs = [...chooser.querySelectorAll("[data-port-task]")];
  const panels = [...chooser.querySelectorAll("[data-port-panel]")];
  const status = chooser.querySelector("[data-port-status]");
  const panelFor = id => panels.find(panel => panel.id === id);
  const targetId = () => window.location.hash.slice(1);
  function show(id, announce = false) {
    const selected = panelFor(id) || panels[0];
    if (!selected) return;
    for (const panel of panels) panel.hidden = panel !== selected;
    for (const a of tabs) {
      if (a.dataset.portTask === selected.id) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    }
    if (announce && status) status.textContent = selected.querySelector("h3").textContent;
  }
  for (const link of tabs) {
    link.addEventListener("click", event => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !panelFor(link.dataset.portTask)) return;
      event.preventDefault();
      const url = new URL(window.location.href);
      url.hash = link.dataset.portTask;
      try { window.history.replaceState(window.history.state, "", url); } catch (_) { /* The choices remain usable without history access. */ }
      show(link.dataset.portTask, true);
    });
  }
  window.addEventListener("hashchange", () => {
    if (panelFor(targetId())) show(targetId());
  });
  const initialId = targetId();
  show(initialId);
  if (panelFor(initialId)) window.requestAnimationFrame(() => {
    if (targetId() === initialId) chooser.scrollIntoView?.({ block: "start" });
  });
})();
