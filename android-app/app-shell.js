(() => {
  "use strict";
  const doc = document;
  const path = location.pathname;
  const en = /\/en(?:\/|$)/.test(path);
  const labels = en
    ? { home: "Home", diagnose: "Diagnostics", apps: "Apps", devices: "Devices", more: "More", search: "Search", placeholder: "Search all guides…", saved: "Saved guides", cases: "Troubleshooting journal", fileTools: "File tools", toolDirectory: "Tool directory", prepare: "Preparation checklists", guides: "All guides", about: "About and version", feedback: "Feedback", privacy: "Privacy", backup: "Backup", language: "Русский", light: "Light theme", dark: "Dark theme", textSize: "Reading text size", decreaseText: "Decrease text size", increaseText: "Increase text size" }
    : { home: "Главная", diagnose: "Диагностика", apps: "Приложения", devices: "Устройства", more: "Ещё", search: "Найти", placeholder: "Искать инструкции…", saved: "Сохранённые", cases: "Журнал проблем", fileTools: "Инструменты для файлов", toolDirectory: "Каталог инструментов", prepare: "Чек-листы подготовки", guides: "Все инструкции", about: "О проекте и версии", feedback: "Обратная связь", privacy: "Конфиденциальность", backup: "Резервная копия", language: "English", light: "Светлая тема", dark: "Тёмная тема", textSize: "Размер текста для чтения", decreaseText: "Уменьшить размер текста", increaseText: "Увеличить размер текста" };
  const root = doc.documentElement;
  root.classList.add("app-shell");
  const nativeBridge = window.TechPomoshnikAndroid;
  let nativeBottomNavigation = false;
  try { nativeBottomNavigation = nativeBridge?.usesNativeBottomNavigation?.() === true; } catch (_) {}
  if (nativeBottomNavigation) root.classList.add("native-bottom-nav");
  const isHomePage = path.endsWith("/index.html") || path.endsWith("/");
  if (isHomePage && doc.body) doc.body.classList.add("app-home");
  if (/\/guide-(?:\d{2}|[1-9]\d{2})\.html$/i.test(path)) doc.body?.classList.add("app-guide");
  const media = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : { matches: true };
  let savedTheme = null;
  try {
    const stored = window.localStorage.getItem("techpomoshnik-theme");
    if (stored === "dark" || stored === "light") savedTheme = stored;
  } catch (_) {}
  const sharedTheme = window.TechPomoshnikTheme;
  const deviceTheme = () => {
    try {
      const mode = nativeBridge?.systemTheme?.();
      if (mode === "light" || mode === "dark") return mode;
    } catch (_) {}
    return media.matches ? "dark" : "light";
  };
  if (!sharedTheme) {
    root.dataset.theme = savedTheme || deviceTheme();
    root.dataset.themePreference = savedTheme || "system";
  }

  const href = (ru, english) => en ? english : ru;
  const icon = (name) => {
    const icons = {
      home: '<path d="m3 10 9-7 9 7"/><path d="M5 9v12h5v-7h4v7h5V9"/>',
      diagnose: '<circle cx="12" cy="12" r="9"/><path d="m15.7 8.3-2.1 5.3-5.3 2.1 2.1-5.3 5.3-2.1Z"/>',
      apps: '<rect x="3" y="3" width="7" height="7" rx="1.3"/><rect x="14" y="3" width="7" height="7" rx="1.3"/><rect x="3" y="14" width="7" height="7" rx="1.3"/><rect x="14" y="14" width="7" height="7" rx="1.3"/>',
      devices: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 2v3m4-3v3m4-3v3m4-3v3M7 19v3m4-3v3m4-3v3m4-3v3M7 9h10m-10 3h10m-10 3h6"/>',
      more: '<path d="M4 6h16M4 12h16M4 18h16"/>',
      search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
      bookmark: '<path d="M6 4.8A1.8 1.8 0 0 1 7.8 3h8.4A1.8 1.8 0 0 1 18 4.8V21l-6-4-6 4V4.8Z"/>'
    };
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
  };
  const makeTab = (key, text, url, iconName, active) => {
    const a = doc.createElement("a");
    a.className = `app-tab${active ? " is-active" : ""}`;
    a.href = url;
    if (active) a.setAttribute("aria-current", "page");
    a.innerHTML = `${icon(iconName)}<span>${text}</span>`;
    return a;
  };

  function compactHome() {
    const hubs = doc.getElementById("start-hubs");
    if (!hubs) return;
    const header = doc.querySelector("body > header");
    const title = header?.querySelector("h1");
    const lead = header?.querySelector(".lead, h1 + p");
    const input = doc.querySelector("#searchForm input[type=search]");
    if (!title || !lead || !input) return;
    title.textContent = en ? "What isn’t working?" : "Что не работает?";
    lead.classList.add("lead");
    lead.textContent = en ? "Step-by-step help for Android, Windows and watches."
      : "Пошаговая помощь для Android, Windows и часов.";
    input.placeholder = en ? "Wi-Fi, sound, battery…" : "Wi-Fi, звук, батарея…";
    input.setAttribute("enterkeyhint", "search");
    const help = doc.getElementById("searchHelp");
    if (help) help.textContent = en ? "For example: no sound or Wi-Fi won’t connect." : "Например: «нет звука» или «не работает Wi-Fi».";
    const intro = hubs.querySelector(".start-hubs-intro");
    intro.hidden = true;
    const summaries = en
      ? ["Find the cause of a problem", "Models, specs and compatibility", "Find the right tool for the job"]
      : ["Найди причину сбоя", "Модели и совместимость", "Подбери программу под задачу"];

    const headings = en ? ["Troubleshooting", "Devices", "Apps"] : ["Диагностика", "Устройства", "Приложения"];
    hubs.querySelectorAll(".start-card").forEach((card, index) => {
      const primary = card.querySelector(".start-card-primary");
      const secondary = card.querySelector(".start-card-secondary");
      const title = card.querySelector("h3");
      const description = card.querySelector(".start-card-copy");
      const badge = card.querySelector(".start-card-icon");
      if (!primary || !secondary || !title || !description || !badge) return;
      title.textContent = headings[index] || title.textContent;
      description.textContent = summaries[index] || description.textContent;
      const details = doc.createElement("div");
      details.className = "app-hub-details";
      details.append(title, description);
      const chevron = doc.createElement("span");
      chevron.className = "app-hub-chevron";
      chevron.setAttribute("aria-hidden", "true");
      chevron.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m10 6 6 6-6 6"/></svg>';
      primary.replaceChildren(badge, details, chevron);
      card.replaceChildren(primary, secondary);
    });
    const quickGuides = header.querySelector(".quick-guides");
    if (quickGuides) hubs.after(quickGuides);
    doc.body.classList.add("app-home-compact");
  }

  function initialize() {
    if (doc.querySelector(".app-topbar")) return;

    const topbar = doc.createElement("div");
    topbar.className = "app-topbar";
    topbar.innerHTML = `<a class="app-brand" href="${href("index.html", "index.html")}" aria-label="${en ? "Tech Helper" : "Техпомощник"}"><span class="app-brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m13 2-8 12h6l-1 8 9-12h-6l1-8z" fill="currentColor"/></svg></span><span>TechПомощник</span></a><button class="app-search-open" type="button" aria-label="${labels.search}">${icon("search")}</button>`;
    const shellHost = doc.querySelector("body > header") || doc.querySelector("body > main") || doc.body;
    const skipLink = doc.querySelector("body > .skip-link");
    if (skipLink && shellHost !== doc.body) shellHost.insertBefore(skipLink, shellHost.firstChild);
    shellHost.insertBefore(topbar, skipLink ? skipLink.nextSibling : shellHost.firstChild);

    const panel = doc.createElement("div");
    panel.className = "app-search-panel";
    panel.id = "app-search-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-label", labels.search);
    panel.innerHTML = `<div class="app-search-wrap"><form class="app-search-box" role="search" aria-label="${labels.search}"><input type="search" maxlength="180" placeholder="${labels.placeholder}" aria-label="${labels.placeholder}" autocomplete="off"><button type="button">${en ? "Cancel" : "Закрыть"}</button></form><p class="app-search-help">${en ? "Search the complete guide library." : "Поиск по всем инструкциям."}</p></div>`;
    doc.body.append(panel);
    const searchButton = topbar.querySelector("button");
    searchButton.setAttribute("aria-haspopup", "dialog");
    searchButton.setAttribute("aria-controls", panel.id);
    searchButton.setAttribute("aria-expanded", "false");
    const searchForm = panel.querySelector("form");
    const searchInput = searchForm.querySelector("input");
    const searchCloseButton = searchForm.querySelector("button");
    let activeBackOverlay = null;
    let handlingBackPop = false;
    const openBackOverlay = kind => {
      doc.dispatchEvent(new Event("techpomoshnik:media-background"));
      if (activeBackOverlay) return;
      activeBackOverlay = kind;
      history.pushState({ techpomoshnikOverlay: kind }, "", location.href);
    };
    const closeBackOverlay = kind => {
      if (activeBackOverlay !== kind) return;
      activeBackOverlay = null;
      if (!handlingBackPop && history.state?.techpomoshnikOverlay === kind) history.back();
    };
    const closeSearch = () => {
      if (!panel.classList.contains("is-open")) return;
      panel.classList.remove("is-open");
      searchButton.setAttribute("aria-expanded", "false");
      closeBackOverlay("search");
      searchButton.focus();
    };
    window.addEventListener("popstate", () => {
      if (!activeBackOverlay) return;
      handlingBackPop = true;
      if (activeBackOverlay === "search") closeSearch();
      else closeMore();
      handlingBackPop = false;
    });
    searchButton.addEventListener("click", () => {
      openBackOverlay("search");
      panel.classList.add("is-open");
      searchButton.setAttribute("aria-expanded", "true");
      searchInput.focus();
    });
    searchCloseButton.addEventListener("click", closeSearch);
    panel.addEventListener("click", event => { if (event.target === panel) closeSearch(); });
    panel.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        closeSearch();
        return;
      }
      if (event.key !== "Tab") return;
      if (event.shiftKey && doc.activeElement === searchInput) {
        event.preventDefault();
        searchCloseButton.focus();
      } else if (!event.shiftKey && doc.activeElement === searchCloseButton) {
        event.preventDefault();
        searchInput.focus();
      }
    });
    searchForm.addEventListener("submit", event => {
      event.preventDefault();
      const target = new URL(href("index.html", "index.html"), location.href);
      const value = searchInput.value.trim().slice(0, 180);
      if (value) target.hash = new URLSearchParams({ q: value }).toString();
      location.href = target.href;
    });

    const nav = doc.createElement("nav");
    nav.className = "app-bottom-nav";
    nav.setAttribute("aria-label", en ? "App navigation" : "Навигация приложения");
    const home = href("index.html", "index.html");
    const diagnostics = href("diagnostics.html", "diagnostics.html");
    const apps = href("apps.html", "apps.html");
    const devices = href("devices.html", "devices.html");
    const current = /\/(?:diagnostics|connection-help|tools)\.html$/.test(path) ? "diagnose" : path.endsWith("/apps.html") ? "apps" : path.endsWith("/devices.html") ? "devices" : (path.endsWith("/index.html") || path.endsWith("/")) ? "home" : "";
    nav.append(
      makeTab("home", labels.home, home, "home", current === "home"),
      makeTab("diagnostics", labels.diagnose, diagnostics, "diagnose", current === "diagnose"),
      makeTab("apps", labels.apps, apps, "apps", current === "apps"),
      makeTab("devices", labels.devices, devices, "devices", current === "devices")
    );
    const more = makeTab("more", labels.more, "#app-more", "more", false);
    more.setAttribute("aria-haspopup", "dialog");
    more.setAttribute("aria-controls", "app-more-panel");
    more.setAttribute("aria-expanded", "false");
    nav.append(more);
    doc.body.append(nav);

    const backdrop = doc.createElement("div");
    backdrop.className = "app-more-backdrop";
    backdrop.addEventListener("click", () => closeMore());
    const menu = doc.createElement("div");
    menu.className = "app-more-panel";
    menu.id = "app-more-panel";
    menu.setAttribute("role", "dialog");
    menu.setAttribute("aria-modal", "true");
    menu.setAttribute("aria-label", labels.more);
    const links = [
      [labels.saved, `${home}#saved-guides`, "bookmark"],
      [labels.cases, href("cases.html", "cases.html"), ""],
      [labels.toolDirectory, href("tools.html", "tools.html"), ""],
      [labels.fileTools, href("file-tools.html", "file-tools.html"), ""],
      [labels.prepare, href("prep.html", "prep.html"), ""],
      [en ? "First safe check" : "Первый безопасный шаг", `${home}#first-checks`, ""],
      [labels.guides, `${home}#topics`, ""],
      [labels.about, href("about.html#site-status", "about.html#site-status"), ""],
      [labels.feedback, href("contact.html", "contact.html"), ""],
      [labels.privacy, href("privacy.html", "privacy.html"), ""],
      [labels.backup, href("privacy.html#guide-backup", "privacy.html#guide-backup"), ""],
      [labels.language, en ? "../index.html" : "en/index.html", ""]
    ];
    links.forEach(([label, url, iconName]) => {
      const link = doc.createElement("a");
      link.className = "app-more-item";
      link.href = url;
      link.textContent = label;
      if (iconName) link.insertAdjacentHTML("afterbegin", icon(iconName));
      link.addEventListener("click", () => closeMore());
      menu.append(link);
    });
    const textSizes = [90, 100, 110, 120, 130];
    let textSize = 100;
    try {
      const savedSize = Number(window.localStorage.getItem("techpomoshnik-text-size"));
      if (textSizes.includes(savedSize)) textSize = savedSize;
    } catch (_) {}
    const applyTextSize = size => {
      if (nativeBottomNavigation) {
        root.style.fontSize = "100%";
        try { nativeBridge.setTextZoom(size); } catch (_) {}
        return;
      }
      const contentRegions = doc.querySelectorAll("main");
      if (contentRegions.length) {
        root.style.fontSize = "100%";
        contentRegions.forEach(region => { region.style.zoom = String(size / 100); });
      } else {
        root.style.fontSize = `${size}%`;
      }
    };
    applyTextSize(textSize);
    const textControls = doc.createElement("div");
    textControls.className = "app-reading-size";
    textControls.setAttribute("role", "group");
    textControls.setAttribute("aria-label", labels.textSize);
    const textLabel = doc.createElement("span");
    textLabel.className = "app-reading-size-label";
    textLabel.textContent = labels.textSize;
    const decreaseText = doc.createElement("button");
    decreaseText.type = "button";
    decreaseText.className = "app-reading-size-step";
    decreaseText.textContent = "A−";
    decreaseText.setAttribute("aria-label", "A−: " + labels.decreaseText);
    const textSizeValue = doc.createElement("button");
    textSizeValue.type = "button";
    textSizeValue.className = "app-reading-size-value";
    textSizeValue.title = en ? "Reset to 100%" : "Вернуть 100%";
    textSizeValue.setAttribute("aria-live", "polite");
    textSizeValue.setAttribute("aria-atomic", "true");
    const increaseText = doc.createElement("button");
    increaseText.type = "button";
    increaseText.className = "app-reading-size-step";
    increaseText.textContent = "A+";
    increaseText.setAttribute("aria-label", "A+: " + labels.increaseText);
    const renderTextSize = () => {
      textSizeValue.textContent = `${textSize}%`;
      textSizeValue.setAttribute("aria-label", `${textSize}%: ${en ? "Reset reading size to 100%" : "Вернуть размер текста к 100%"}`);
      decreaseText.disabled = textSize === textSizes[0];
      increaseText.disabled = textSize === textSizes[textSizes.length - 1];
    };
    const changeTextSize = direction => {
      const index = textSizes.indexOf(textSize);
      textSize = textSizes[Math.max(0, Math.min(textSizes.length - 1, index + direction))];
      applyTextSize(textSize);
      try { window.localStorage.setItem("techpomoshnik-text-size", String(textSize)); } catch (_) {}
      renderTextSize();
    };
    decreaseText.addEventListener("click", () => changeTextSize(-1));
    increaseText.addEventListener("click", () => changeTextSize(1));
    textSizeValue.addEventListener("click", () => {
      textSize = 100;
      applyTextSize(textSize);
      try { window.localStorage.removeItem("techpomoshnik-text-size"); } catch (_) {}
      renderTextSize();
    });
    textControls.append(textLabel, decreaseText, textSizeValue, increaseText);
    menu.append(textControls);
    renderTextSize();
    const themePanel = doc.createElement("div");
    themePanel.className = "app-theme-choice";
    const themeLabel = doc.createElement("label");
    themeLabel.htmlFor = "app-theme-mode";
    themeLabel.textContent = en ? "Theme" : "Тема";
    const themeMode = doc.createElement("select");
    themeMode.id = "app-theme-mode";
    themeMode.setAttribute("aria-describedby", "app-theme-status");
    for (const [value, label] of [
      ["system", en ? "As on device" : "Как на устройстве"],
      ["light", labels.light],
      ["dark", labels.dark]
    ]) {
      const item = doc.createElement("option");
      item.value = value;
      item.textContent = label;
      themeMode.append(item);
    }
    const themeStatus = doc.createElement("small");
    themeStatus.id = "app-theme-status";
    themeStatus.setAttribute("role", "status");
    function syncTheme() {
      const dark = root.dataset.theme === "dark";
      themeMode.value = sharedTheme?.getPreference() || savedTheme || "system";
      themeStatus.textContent = en ? `Now: ${dark ? "dark" : "light"}` : `Сейчас: ${dark ? "тёмная" : "светлая"}`;
      if (nativeBottomNavigation) {
        try { nativeBridge.setTheme(dark ? "dark" : "light"); } catch (_) {}
      }
    }
    themeMode.addEventListener("change", () => {
      const preference = themeMode.value;
      if (sharedTheme) {
        sharedTheme.setPreference(preference);
        return;
      }
      savedTheme = preference === "light" || preference === "dark" ? preference : null;
      try {
        if (savedTheme) window.localStorage.setItem("techpomoshnik-theme", savedTheme);
        else window.localStorage.removeItem("techpomoshnik-theme");
      } catch (_) {}
      root.dataset.themePreference = savedTheme || "system";
      root.dataset.theme = savedTheme || deviceTheme();
      syncTheme();
    });
    window.addEventListener("techpomoshnik-theme-change", syncTheme);
    themePanel.append(themeLabel, themeMode, themeStatus);
    menu.append(themePanel);
    if (sharedTheme) {
      const outlines = doc.createElement("button");
      outlines.type = "button";
      outlines.className = "app-more-item app-outline-choice";
      outlines.textContent = en ? "Stronger outlines" : "Чётче границы";
      const sync = () => outlines.setAttribute("aria-pressed", String(sharedTheme.getStrongerOutlines()));
      sync();
      outlines.addEventListener("click", () => sharedTheme.setStrongerOutlines(!sharedTheme.getStrongerOutlines()));
      window.addEventListener("techpomoshnik-outlines-change", sync);
      menu.append(outlines);
    }
    syncTheme();
    doc.body.append(backdrop, menu);
    if (!sharedTheme && media.addEventListener) {
      media.addEventListener("change", () => {
        if (!savedTheme) {
          root.dataset.theme = deviceTheme();
          syncTheme();
        }
      });
    }
    if (!sharedTheme) {
      window.addEventListener("techpomoshnik-system-theme-change", () => {
        if (!savedTheme) {
          root.dataset.theme = deviceTheme();
          syncTheme();
        }
      });
    }
    const moreFocusable = "a[href],button:not([disabled]),select:not([disabled])";
    const closeMore = () => {
      const wasOpen = menu.classList.contains("is-open");
      menu.classList.remove("is-open");
      backdrop.classList.remove("is-open");
      more.setAttribute("aria-expanded", "false");
      closeBackOverlay("more");
      if (wasOpen) more.focus();
    };
    menu.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        closeMore();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = [...menu.querySelectorAll(moreFocusable)];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && doc.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && doc.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
    more.addEventListener("click", event => {
      event.preventDefault();
      const open = !menu.classList.contains("is-open");
      menu.classList.toggle("is-open", open);
      backdrop.classList.toggle("is-open", open);
      more.setAttribute("aria-expanded", String(open));
      if (open) {
        openBackOverlay("more");
        menu.querySelector(moreFocusable)?.focus();
      } else {
        closeBackOverlay("more");
      }
    });
    doc.addEventListener("keydown", event => { if (event.key === "Escape") closeMore(); });

    const main = doc.querySelector("main");
    if (main) {
      const promos = [...main.querySelectorAll(":scope > .diagnostic-promo, :scope > .devices-promo, :scope > .apps-promo")];
      if (promos.length > 1) {
        const strip = doc.createElement("div");
        strip.className = "app-promo-strip";
        promos[0].before(strip);
        promos.forEach(item => strip.append(item));
      }
    }
    if (isHomePage) compactHome();
    const brandText = topbar.querySelector(".app-brand span:last-child");
    brandText.textContent = en ? "Tech Helper" : "Техпомощник";
    if (location.hash) {
      setTimeout(() => {
        const target = doc.getElementById(decodeURIComponent(location.hash.slice(1)));
        if (target) target.scrollIntoView({ block: "start" });
      }, 180);
    }
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", initialize, { once: true });
  else initialize();
})();
