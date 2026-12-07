(() => {
  "use strict";
  const themeKey = "techpomoshnik-theme";
  const root = document.documentElement;
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  let savedTheme = null;
  try {
    const candidate = window.localStorage.getItem(themeKey);
    if (candidate === "dark" || candidate === "light") savedTheme = candidate;
  } catch (_) {}

  const applyTheme = theme => {
    root.dataset.theme = theme;
    const button = document.getElementById("themeToggle");
    if (!button) return;
    const dark = theme === "dark";
    button.textContent = button.dataset.darkLabel;
    button.setAttribute("aria-label", button.dataset.darkAriaLabel);
    button.setAttribute("aria-pressed", String(dark));
  };

  applyTheme(savedTheme || (media.matches ? "dark" : "light"));

  const bindToggle = () => {
    const button = document.getElementById("themeToggle");
    if (!button) return;
    applyTheme(root.dataset.theme || "light");
    button.addEventListener("click", () => {
      const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem(themeKey, nextTheme);
        savedTheme = nextTheme;
      } catch (_) {}
      applyTheme(nextTheme);
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindToggle, { once: true });
  } else {
    bindToggle();
  }

  if (media.addEventListener) {
    media.addEventListener("change", event => {
      if (!savedTheme) applyTheme(event.matches ? "dark" : "light");
    });
  }
})();
