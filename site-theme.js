// Android's stock WebView on older devices can lack replaceChildren.
// This also protects shared website rendering before search or theme scripts run.
if (typeof Element === "function" && !Element.prototype.replaceChildren) {
  Object.defineProperty(Element.prototype, "replaceChildren", {
    configurable: true, writable: true,
    value: function (...nodes) {
      const fragment = this.ownerDocument.createDocumentFragment();
      fragment.append(...nodes);
      this.textContent = "";
      this.appendChild(fragment);
    }
  });
}

// Browser-driven page transitions can be skipped when a viewport resizes.
for (const type of ["pageswap", "pagereveal"]) {
  window.addEventListener?.(type, event => {
    event.viewTransition?.ready.catch(() => {});
  });
}

// Keep free-text search in the URL fragment, outside the HTTP request.
(() => {
  "use strict";
  const isSearch = url => url.hash.startsWith("#q=");
  const read = url => {
    const value = isSearch(url) ? new URLSearchParams(url.hash.slice(1)).get("q") :
      new URLSearchParams(url.search).get("q");
    return (value || "").slice(0, 180);
  };
  const write = (url, query) => {
    url.searchParams.delete("q"); // Old result links still work, but are rewritten locally.
    if (query) url.hash = new URLSearchParams({ q: query.slice(0, 180) }).toString();
    else if (isSearch(url)) url.hash = "";
    return url;
  };
  window.localGuideSearch = { read, write, isSearch };
  // Move focus without creating another fragment navigation while a user types.
  document.addEventListener("click", event => {
    const link = event.target.closest?.(".site-nav-search-jump");
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const href = link.getAttribute("href") || "";
    const field = href.startsWith("#") && document.getElementById(href.slice(1));
    if (!field) return;
    event.preventDefault();
    field.focus();
  });
  document.addEventListener("submit", event => {
    const form = event.target;
    if (!form.matches?.("form.site-nav-search")) return;
    const field = form.querySelector("[data-local-guide-search]");
    if (!field) return;
    event.preventDefault();
    const target = new URL(form.getAttribute("action") || "index.html", window.location.href);
    const query = field.value.trim().slice(0, 180);
    if (query) write(target, query);
    else target.hash = "topics";
    window.location.assign(target.href);
  });
})();

(() => {
  "use strict";
  const themeKey = "techpomoshnik-theme";
  const contrastKey = "techpomoshnik-stronger-outlines";
  const textSizeKey = "techpomoshnik-text-size";
  const textSizes = [90, 100, 110, 120, 130];
  const root = document.documentElement;
  const english = root.lang === "en";
  const nativeBridge = window.TechPomoshnikAndroid;
  let usesNativeTextZoom = false;
  try { usesNativeTextZoom = typeof nativeBridge?.setTextZoom === "function"; } catch (_) {}
  const applyTextSize = size => {
    if (usesNativeTextZoom) {
      root.style.fontSize = "100%";
      try { nativeBridge.setTextZoom(size); } catch (_) {}
      return;
    }
    const contentRegions = typeof document.querySelectorAll === "function"
      ? document.querySelectorAll("main") : [];
    if (contentRegions.length) {
      root.style.fontSize = "100%";
      contentRegions.forEach(region => { region.style.zoom = String(size / 100); });
    } else {
      root.style.fontSize = `${size}%`;
    }
  };
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const automaticTheme = () => {
    try {
      const mode = nativeBridge?.systemTheme?.();
      if (mode === "light" || mode === "dark") return mode;
    } catch (_) {}
    return media.matches ? "dark" : "light";
  };
  const contrastMedia = window.matchMedia("(prefers-contrast: more)");
  let strongerOutlines = false;
  try { strongerOutlines = window.localStorage.getItem(contrastKey) === "true"; } catch (_) {}
  let textSize = 100;
  try {
    const savedSize = Number(window.localStorage.getItem(textSizeKey));
    if (textSizes.includes(savedSize)) textSize = savedSize;
  } catch (_) {}
  let savedTheme = null;
  try {
    const candidate = window.localStorage.getItem(themeKey);
    if (candidate === "dark" || candidate === "light") savedTheme = candidate;
  } catch (_) {}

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
    root.dataset.themePreference = savedTheme || "system";
    syncButton(theme);
    const reset = document.getElementById("themeSystem");
    if (reset) reset.setAttribute("aria-pressed", String(savedTheme === null));
    if (typeof window.CustomEvent === "function" && typeof window.dispatchEvent === "function") {
      window.dispatchEvent(new window.CustomEvent("techpomoshnik-theme-change", { detail: { theme, preference: savedTheme || "system" } }));
    }
  };
  const selectTheme = preference => {
    if (!["system", "light", "dark"].includes(preference)) return;
    savedTheme = preference === "system" ? null : preference;
    try {
      if (savedTheme) window.localStorage.setItem(themeKey, savedTheme);
      else window.localStorage.removeItem(themeKey);
    } catch (_) {}
    applyTheme(savedTheme || automaticTheme());
  };
  const syncOutlines = () => {
    root.dataset.strongerOutlines = String(strongerOutlines || contrastMedia.matches);
    const outline = document.getElementById("readingOutlines");
    if (outline) outline.setAttribute("aria-pressed", String(strongerOutlines));
    if (typeof window.CustomEvent === "function" && typeof window.dispatchEvent === "function") {
      window.dispatchEvent(new window.CustomEvent("techpomoshnik-outlines-change"));
    }
  };
  const selectOutlines = checked => {
    strongerOutlines = checked === true;
    try {
      if (strongerOutlines) window.localStorage.setItem(contrastKey, "true");
      else window.localStorage.removeItem(contrastKey);
    } catch (_) {}
    syncOutlines();
  };
  window.TechPomoshnikTheme = Object.freeze({
    setPreference: selectTheme,
    getPreference: () => savedTheme || "system",
    setStrongerOutlines: selectOutlines,
    getStrongerOutlines: () => strongerOutlines
  });

  function setupSystemThemeControl() {
    const toggle = document.getElementById("themeToggle");
    if (!toggle?.insertAdjacentElement || document.getElementById("themeSystem") ||
        document.querySelector('meta[name="techpomoshnik-native-app"]')) return;
    const reset = document.createElement("button");
    reset.id = "themeSystem";
    reset.className = "theme-system";
    reset.type = "button";
    reset.textContent = english ? "Use device theme" : "Как на устройстве";
    reset.setAttribute("aria-pressed", String(savedTheme === null));
    reset.addEventListener("click", () => selectTheme("system"));
    toggle.insertAdjacentElement("afterend", reset);
    const outlines = document.createElement("button");
    outlines.id = "readingOutlines";
    outlines.className = "theme-system";
    outlines.type = "button";
    outlines.textContent = english ? "Stronger outlines" : "Чётче границы";
    outlines.setAttribute("aria-pressed", String(strongerOutlines));
    outlines.addEventListener("click", () => selectOutlines(!strongerOutlines));
    reset.insertAdjacentElement("afterend", outlines);
  }

  function setupTextSizeControls() {
    const themeButton = document.getElementById("themeToggle");
    if (!themeButton || !themeButton.insertAdjacentElement || typeof document.createElement !== "function" || document.querySelector(".text-size-controls")) return;
    const controls = document.createElement("div");
    controls.className = "text-size-controls";
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", english ? "Reading text size" : "Размер текста для чтения");
    const decrease = document.createElement("button");
    decrease.className = "text-size-step";
    decrease.type = "button";
    decrease.textContent = "A−";
    decrease.setAttribute("aria-label", english ? "A−: Decrease text size" : "A−: Уменьшить размер текста");
    const value = document.createElement("button");
    value.className = "text-size-value";
    value.type = "button";
    value.title = english ? "Reset to 100%" : "Вернуть 100%";
    value.setAttribute("aria-live", "polite");
    value.setAttribute("aria-atomic", "true");
    const increase = document.createElement("button");
    increase.className = "text-size-step";
    increase.type = "button";
    increase.textContent = "A+";
    increase.setAttribute("aria-label", english ? "A+: Increase text size" : "A+: Увеличить размер текста");
    const render = () => {
      renderTextSizeValue(value);
      decrease.disabled = textSize === textSizes[0];
      increase.disabled = textSize === textSizes[textSizes.length - 1];
    };
    const change = direction => {
      const index = textSizes.indexOf(textSize);
      textSize = textSizes[Math.max(0, Math.min(textSizes.length - 1, index + direction))];
      applyTextSize(textSize);
      try { window.localStorage.setItem(textSizeKey, String(textSize)); } catch (_) {}
      render();
    };
    decrease.addEventListener("click", () => change(-1));
    increase.addEventListener("click", () => change(1));
    value.addEventListener("click", () => {
      textSize = 100;
      applyTextSize(textSize);
      try { window.localStorage.removeItem(textSizeKey); } catch (_) {}
      render();
    });
    controls.append(decrease, value, increase);
    themeButton.insertAdjacentElement("afterend", controls);
    render();
  }
  function renderTextSizeValue(value) {
    value.textContent = `${textSize}%`;
    const reset = english ? "Reset reading size to 100%" : "Вернуть размер текста к 100%";
    value.setAttribute("aria-label", `${textSize}%: ${reset}`);
  }

  function setupMobileNavigation() {
    if (typeof window.matchMedia !== "function" || !document.querySelector || nativeBridge ||
        document.querySelector('meta[name="techpomoshnik-native-app"]')) return;
    const nav = document.querySelector(".site-nav-inner");
    const search = nav?.querySelector(".site-nav-search,.site-nav-search-jump");
    if (!search || nav.querySelector(".mobile-nav-toggle")) return;
    const items = [...nav.children].filter(element => element !== search);
    if (!items.length) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "mobile-nav-toggle";
    button.textContent = english ? "Menu" : "Меню";
    button.setAttribute("aria-controls", "mobile-nav-content");
    const panel = document.createElement("div");
    panel.id = "mobile-nav-content";
    panel.className = "mobile-nav-content";
    const narrow = window.matchMedia("(max-width: 992px)");

    function setOpen(open, returnFocus = false) {
      // Move focus before hiding a focused link or control.
      if (!open && returnFocus) button.focus();
      button.setAttribute("aria-expanded", String(open));
      panel.hidden = !open;
    }
    function adapt() {
      if (narrow.matches) {
        const focused = document.activeElement;
        if (button.parentNode === nav) return;
        panel.append(...items);
        nav.append(button, panel);
        const keepOpen = items.some(item => item.contains(focused));
        setOpen(keepOpen);
        if (keepOpen) focused.focus();
      } else if (button.parentNode === nav) {
        const focused = document.activeElement;
        const restore = panel.contains(focused);
        nav.append(...items);
        if (restore) focused.focus();
        else if (focused === button) (search.querySelector("input") || search).focus();
        button.remove();
        panel.remove();
      }
    }
    button.addEventListener("click", () => setOpen(panel.hidden));
    nav.addEventListener("keydown", event => {
      if (event.key !== "Escape" || panel.hidden || button.parentNode !== nav ||
          !(event.target === button || panel.contains(event.target))) return;
      event.preventDefault();
      setOpen(false, true);
    });
    if (narrow.addEventListener) narrow.addEventListener("change", adapt);
    else narrow.addListener?.(adapt);
    adapt();
  }

  applyTheme(savedTheme || automaticTheme());
  syncOutlines();

  // Delegate rather than binding directly so the toggle remains reliable on every static page.
  document.addEventListener("click", event => {
    const button = event.target && event.target.closest
      ? event.target.closest("#themeToggle")
      : null;
    if (!button) return;
    const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";
    selectTheme(nextTheme);
  });

  function initializeReadingControls() {
    // The theme script can load in the head, before the reading region exists.
    applyTextSize(textSize);
    syncButton(root.dataset.theme || "light");
    setupTextSizeControls();
    setupSystemThemeControl();
    setupMobileNavigation();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeReadingControls, { once: true });
  } else {
    initializeReadingControls();
  }

  window.addEventListener("storage", event => {
    if (event.key === contrastKey || event.key === null) {
      strongerOutlines = event.newValue === "true";
      syncOutlines();
    }
    if (event.key === textSizeKey || event.key === null) {
      let nextSize = 100;
      try {
        const savedSize = Number(window.localStorage.getItem(textSizeKey));
        if (textSizes.includes(savedSize)) nextSize = savedSize;
      } catch (_) {}
      textSize = nextSize;
      applyTextSize(textSize);
      const value = document.querySelector(".text-size-value");
      const decrease = document.querySelector(".text-size-controls .text-size-step:first-child");
      const increase = document.querySelector(".text-size-controls .text-size-step:last-child");
      if (value) renderTextSizeValue(value);
      if (decrease) decrease.disabled = textSize === textSizes[0];
      if (increase) increase.disabled = textSize === textSizes[textSizes.length - 1];
    }
    if ((event.key === themeKey || event.key === null) && event.newValue !== savedTheme) {
      const candidate = event.newValue;
      savedTheme = candidate === "dark" || candidate === "light" ? candidate : null;
      applyTheme(savedTheme || automaticTheme());
    }
  });

  if (media.addEventListener) {
    media.addEventListener("change", event => {
      if (!savedTheme) {
        // MediaQueryList event values also work in browsers with no native bridge.
        applyTheme(typeof nativeBridge?.systemTheme === "function" ? automaticTheme() : (event.matches ? "dark" : "light"));
      }
    });
  }
  contrastMedia.addEventListener?.("change", syncOutlines);
  window.addEventListener("techpomoshnik-system-theme-change", () => {
    if (!savedTheme) applyTheme(automaticTheme());
  });
})();
