(() => {
  "use strict";
  const GUIDE_TOTAL = 101; // synced with guide inventory
  const storageKey = "techpomoshnik-saved-guides";
  const recentKey = "techpomoshnik-recent-guides";
  const lang = document.documentElement.lang === "en" ? "en" : "ru";
  const copy = lang === "en"
    ? { save: "☆ Save guide", saved: "★ Saved", remove: "Remove", heading: "Saved guides", empty: "Save a guide with the ☆ button and it will appear here on this device.", filterLabel: "Filter saved guides", filterPlaceholder: "Search saved guides…", filterClear: "Clear", filterNoMatches: "No saved guides match this search.", sortLabel: "Sort saved guides", recentHeading: "Recently opened guides", recentClear: "Clear history", recentCleared: "Recently opened guides were cleared.", recentStorageError: "Could not update local recent history." }
    : { save: "☆ Сохранить инструкцию", saved: "★ Сохранено", remove: "Убрать", heading: "Сохранённые инструкции", empty: "Нажми ☆ в инструкции — она появится здесь на этом устройстве.", filterLabel: "Поиск по сохранённым инструкциям", filterPlaceholder: "Найти сохранённую инструкцию…", filterClear: "Очистить", filterNoMatches: "Сохранённых инструкций по такому запросу нет.", sortLabel: "Порядок сохранённых инструкций", recentHeading: "Недавно открытые инструкции", recentClear: "Очистить историю", recentCleared: "История открытых инструкций очищена.", recentStorageError: "Не удалось очистить историю просмотров." };

  function readSaved() {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(storageKey) || "[]");
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(item => item && Number.isInteger(Number(item.id)) && Number(item.id) >= 1 && Number(item.id) <= GUIDE_TOTAL)
        .map(item => ({ id: Number(item.id), ruTitle: String(item.ruTitle || "").slice(0, 180), enTitle: String(item.enTitle || "").slice(0, 180), savedAt: Number(item.savedAt) || 0 }))
        .filter(item => item.ruTitle && item.enTitle);
    } catch (_) { return []; }
  }

  function writeSaved(items) {
    try { window.localStorage.setItem(storageKey, JSON.stringify(items)); return true; }
    catch (_) { return false; }
  }

  function readRecent() {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(recentKey) || "[]");
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(item => item && Number.isInteger(Number(item.id)) && Number(item.id) >= 1 && Number(item.id) <= GUIDE_TOTAL)
        .map(item => ({ id: Number(item.id), ruTitle: String(item.ruTitle || "").slice(0, 180), enTitle: String(item.enTitle || "").slice(0, 180), openedAt: Number(item.openedAt) || 0 }))
        .filter(item => item.ruTitle && item.enTitle)
        .sort((a, b) => b.openedAt - a.openedAt)
        .slice(0, 8);
    } catch (_) { return []; }
  }

  function writeRecent(items) {
    try { window.localStorage.setItem(recentKey, JSON.stringify(items.slice(0, 8))); return true; }
    catch (_) { return false; }
  }

  function normalizeSavedSearch(value) {
    return String(value || "").toLocaleLowerCase().replace(/ё/g, "е").normalize("NFD")
      .replace(/и\u0306/gu, "й").replace(/\p{Diacritic}/gu, "").replace(/[^a-zа-я0-9]+/giu, "");
  }

  function guideUrl(id) {
    const filename = `guide-${String(id).padStart(2, "0")}.html`;
    return lang === "en" ? filename : `guide-${id <= 30 ? String(id).padStart(2, "0") : id}.html`;
  }

  function updateGuideButton(button, saved) {
    button.textContent = saved ? copy.saved : copy.save;
    button.setAttribute("aria-pressed", String(saved));
    const context = lang === "en" ? (saved ? "remove from saved guides" : "on this device")
      : (saved ? "убрать из сохранённых" : "на этом устройстве");
    button.setAttribute("aria-label", button.textContent + (saved ? ": " : " ") + context);
  }

  function renderSavedList() {
    const section = document.getElementById("saved-guides");
    if (!section) return;
    const list = section.querySelector("[data-saved-list]");
    const empty = section.querySelector("[data-saved-empty]");
    const filterWrap = section.querySelector("[data-saved-filter-wrap]");
    const filterInput = section.querySelector("[data-saved-filter]");
    const filterClear = section.querySelector("[data-saved-filter-clear]");
    const sortSelect = section.querySelector("[data-saved-sort]");
    const noMatches = section.querySelector("[data-saved-no-match]");
    const collator = new Intl.Collator(lang, { sensitivity: "base", numeric: true });
    const recentOrder = (a, b) => b.savedAt - a.savedAt;
    const items = readSaved().sort((a, b) => {
      if (sortSelect?.value !== "title") return recentOrder(a, b);
      const left = lang === "en" ? a.enTitle : a.ruTitle;
      const right = lang === "en" ? b.enTitle : b.ruTitle;
      return collator.compare(left, right) || recentOrder(a, b);
    });
    const query = normalizeSavedSearch(filterInput?.value);
    const visibleItems = items.filter(item => !query || normalizeSavedSearch(`${item.ruTitle} ${item.enTitle}`).includes(query));
    list.replaceChildren();
    empty.hidden = items.length > 0;
    if (filterWrap) filterWrap.hidden = items.length === 0;
    if (filterClear) filterClear.hidden = !query;
    if (noMatches) {
      noMatches.hidden = !query || visibleItems.length > 0;
      noMatches.textContent = copy.filterNoMatches;
    }
    visibleItems.forEach(item => {
      const row = document.createElement("div");
      row.className = "saved-guide-row";
      const link = document.createElement("a");
      link.href = guideUrl(item.id);
      link.textContent = lang === "en" ? item.enTitle : item.ruTitle;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "saved-guide-remove";
      remove.textContent = copy.remove;
      remove.setAttribute("aria-label", `${copy.remove}: ${link.textContent}`);
      remove.addEventListener("click", () => {
        writeSaved(readSaved().filter(saved => saved.id !== item.id));
        renderSavedList();
      });
      row.append(link, remove);
      list.append(row);
    });
  }

  function renderRecentList() {
    const section = document.querySelector("[data-recent-section]");
    if (!section) return;
    const list = section.querySelector("[data-recent-list]");
    const empty = section.querySelector("[data-recent-empty]");
    list.replaceChildren();
    const items = readRecent();
    empty.hidden = items.length > 0;
    items.forEach(item => {
      const row = document.createElement("div");
      row.className = "saved-guide-row";
      const link = document.createElement("a");
      link.href = guideUrl(item.id);
      link.textContent = lang === "en" ? item.enTitle : item.ruTitle;
      row.append(link);
      list.append(row);
    });
  }

  const resumeSection = document.querySelector("[data-guide-resume]");
  const resumeShortcut = document.querySelector("[data-guide-resume-shortcut]");
  let showAllInProgress = false;
  function renderResumeList() {
    if (!resumeSection || !Array.isArray(window.guideResumeTitles)) return;
    const list = resumeSection.querySelector("[data-resume-list]");
    const more = resumeSection.querySelector("[data-resume-more]");
    const recent = new Map(readRecent().map(item => [item.id, item.openedAt]));
    const items = [];
    for (let id = 1; id <= GUIDE_TOTAL; id++) {
      try {
        const raw = window.localStorage.getItem(`techpomoshnik-guide-progress-${id}`);
        if (!raw || raw.length > 2000) continue;
        const steps = JSON.parse(raw);
        if (!Array.isArray(steps) || steps.length < 2 || steps.length > 80 || steps.some(v => typeof v !== "boolean")) continue;
        const done = steps.filter(Boolean).length;
        if (done > 0 && done < steps.length && typeof window.guideResumeTitles[id - 1] === "string") {
          items.push({id, done, total: steps.length, title: window.guideResumeTitles[id - 1]});
        }
      } catch (_) { /* A missing/corrupt checklist does not alter other local data. */ }
    }
    items.sort((a,b) => (recent.get(b.id) || 0) - (recent.get(a.id) || 0) || a.id-b.id);
    resumeSection.hidden = items.length === 0;
    if (resumeShortcut) {
      const item = items[0];
      const label = resumeShortcut.querySelector("[data-guide-resume-shortcut-label]");
      resumeShortcut.hidden = !item;
      if (item) {
        resumeShortcut.href = guideUrl(item.id) + "#continue-checks";
        label.textContent = item.title + (lang === "en" ? ` · ${item.done} of ${item.total} steps` : ` · ${item.done} из ${item.total} шагов`);
      } else {
        resumeShortcut.setAttribute("href", "#continue-guides");
        label.textContent = "";
      }
    }
    list.replaceChildren();
    for (const item of (showAllInProgress ? items : items.slice(0,5))) {
      const row = document.createElement("div");
      row.className = "saved-guide-row guide-resume-row";
      const link = document.createElement("a");
      link.href = guideUrl(item.id) + "#continue-checks";
      link.textContent = item.title;
      const steps = document.createElement("span");
      steps.className = "guide-resume-count";
      steps.textContent = lang === "en" ? `${item.done} of ${item.total} steps` : `${item.done} из ${item.total} шагов`;
      row.append(link, steps);
      list.append(row);
    }
    more.hidden = items.length <= 5;
    more.setAttribute("aria-expanded", String(showAllInProgress));
    more.textContent = showAllInProgress ? (lang === "en" ? "Show fewer" : "Показать меньше")
      : (lang === "en" ? `Show all (${items.length})` : `Показать все (${items.length})`);
  }
  resumeSection?.querySelector("[data-resume-more]")?.addEventListener("click", () => {
    showAllInProgress = !showAllInProgress;
    renderResumeList();
  });
  renderResumeList();
  window.addEventListener("pageshow", renderResumeList);

  const savedFilterInput = document.querySelector("[data-saved-filter]");
  const savedFilterClear = document.querySelector("[data-saved-filter-clear]");
  const savedSortSelect = document.querySelector("[data-saved-sort]");
  if (savedFilterInput) {
    savedFilterInput.setAttribute("aria-label", copy.filterLabel);
    savedFilterInput.placeholder = copy.filterPlaceholder;
    savedFilterInput.addEventListener("input", renderSavedList);
  }
  if (savedSortSelect) {
    savedSortSelect.setAttribute("aria-label", copy.sortLabel);
    savedSortSelect.addEventListener("change", renderSavedList);
  }
  if (savedFilterClear) {
    savedFilterClear.textContent = copy.filterClear;
    savedFilterClear.addEventListener("click", () => {
      savedFilterInput.value = "";
      renderSavedList();
      savedFilterInput.focus();
    });
  }

  const recentSection = document.querySelector("[data-recent-section]");
  if (recentSection) {
    recentSection.querySelector("[data-recent-clear]").addEventListener("click", () => {
      const status = recentSection.querySelector("[data-recent-status]");
      try {
        window.localStorage.setItem(recentKey, "[]");
        renderRecentList();
        renderResumeList();
        status.textContent = copy.recentCleared;
      } catch (_) {
        status.textContent = copy.recentStorageError;
      }
    });
    renderRecentList();
  }

  const currentButton = document.querySelector("[data-guide-favorite]");
  if (currentButton) {
    const currentId = Number(currentButton.dataset.guideId);
    let keepRecent = false;
    try { keepRecent = window.localStorage.getItem("techpomoshnik-recent-disabled-v1") !== "1"; }
    catch (_) {}
    if (keepRecent) {
      const recent = readRecent().filter(item => item.id !== currentId);
      recent.unshift({ id: currentId, ruTitle: currentButton.dataset.ruTitle, enTitle: currentButton.dataset.enTitle, openedAt: Date.now() });
      writeRecent(recent);
    }

    updateGuideButton(currentButton, readSaved().some(item => item.id === currentId));
    currentButton.addEventListener("click", () => {
      const items = readSaved();
      const exists = items.some(item => item.id === currentId);
      const next = exists
        ? items.filter(item => item.id !== currentId)
        : [...items, {
            id: currentId,
            ruTitle: currentButton.dataset.ruTitle,
            enTitle: currentButton.dataset.enTitle,
            savedAt: Date.now()
          }];
      if (!writeSaved(next)) {
        currentButton.title = lang === "en" ? "Your browser could not save this guide. Check storage settings." : "Браузеру не удалось сохранить инструкцию. Проверь настройки хранилища.";
        return;
      }
      updateGuideButton(currentButton, !exists);
    });
  }
  renderSavedList();
  window.addEventListener("storage", event => {
    if (event.key === null || event.key === recentKey || /^techpomoshnik-guide-progress-\d{1,2}$/.test(event.key || "")) renderResumeList();
    if (event.key !== storageKey && event.key !== recentKey && event.key !== null) return;
    if (event.key === storageKey || event.key === null) {
      if (currentButton) updateGuideButton(currentButton, readSaved().some(item => item.id === Number(currentButton.dataset.guideId)));
      renderSavedList();
    }
    if (event.key === recentKey || event.key === null) renderRecentList();
  });
})();
