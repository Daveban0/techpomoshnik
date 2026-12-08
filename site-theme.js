(() => {
  "use strict";
  const themeKey = "techpomoshnik-theme";
  const root = document.documentElement;
  const english = root.lang === "en";
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  let savedTheme = null;
  try {
    const candidate = window.localStorage.getItem(themeKey);
    if (candidate === "dark" || candidate === "light") savedTheme = candidate;
  } catch (_) {}
  let manualChoice = savedTheme !== null;

  const syncButton = theme => {
    const button = document.getElementById("themeToggle");
    if (!button) return;
    const dark = theme === "dark";
    // Name the action the toggle will perform, so its visible label changes with the theme.
    const label = dark
      ? (english ? "Light theme" : "Светлая тема")
      : (english ? "Dark theme" : "Тёмная тема");
    button.textContent = label;
    button.setAttribute("aria-label", label);
    button.setAttribute("aria-pressed", String(dark));
  };
  const applyTheme = theme => {
    root.dataset.theme = theme;
    syncButton(theme);
  };

  applyTheme(savedTheme || (media.matches ? "dark" : "light"));

  // Delegate rather than binding directly so the toggle remains reliable on every static page.
  document.addEventListener("click", event => {
    const button = event.target && event.target.closest
      ? event.target.closest("#themeToggle")
      : null;
    if (!button) return;
    const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";
    manualChoice = true;
    try {
      window.localStorage.setItem(themeKey, nextTheme);
      savedTheme = nextTheme;
    } catch (_) {}
    applyTheme(nextTheme);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => syncButton(root.dataset.theme || "light"), { once: true });
  } else {
    syncButton(root.dataset.theme || "light");
  }

  if (media.addEventListener) {
    media.addEventListener("change", event => {
      if (!manualChoice) applyTheme(event.matches ? "dark" : "light");
    });
  }
})();
