(() => {
  "use strict";
  const GUIDE_TOTAL = 101; // synced with guide inventory
  const controls = document.querySelector("[data-privacy-controls]");
  if (!controls) return;
  const form = controls.querySelector("form");
  const button = form.querySelector("button");
  const status = controls.querySelector("[role=status]");
  const en = document.documentElement.lang === "en";
  const checks = [...form.querySelectorAll('input[type="checkbox"][data-erase]')];
  const scopes = {
    history: /^techpomoshnik-recent-guides$/,
    saved: /^techpomoshnik-(?:saved-guides|apps-shortlist-v1)$/,
    work: { test(key) { const m = /^techpomoshnik-guide-(?:notes|progress)-([1-9][0-9]{0,2})$/.exec(key); return Boolean(m && Number(m[1]) <= GUIDE_TOTAL); } },
    settings: /^techpomoshnik-(?:theme|text-size)$/,
    cases: /^techpomoshnik-cases-v1$/,
    preparation: /^techpomoshnik-prep-v1$/
  };
  function remove(storage, shouldRemove) {
    const keys = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key !== null && shouldRemove(key)) keys.push(key);
    }
    for (const key of keys) storage.removeItem(key);
    return keys.length;
  }
  function selected() {
    return checks.filter(input => input.checked).map(input => input.dataset.erase).filter(key => Object.prototype.hasOwnProperty.call(scopes, key));
  }
  function refresh() { button.disabled = !selected().length; }
  form.addEventListener("change", refresh);
  form.addEventListener("submit", event => {
    event.preventDefault();
    const groups = selected();
    if (!groups.length) return;
    let removed = 0, failed = false;
    try {
      removed += remove(window.localStorage, key => groups.some(group => scopes[group].test(key)));
    } catch (_) { failed = true; }
    if (groups.includes("work")) {
      try {
        removed += remove(window.sessionStorage, key => /^techpomoshnik-diagnostics-v1-(?:ru|en)$/.test(key));
      } catch (_) { failed = true; }
    }
    if (groups.includes("cases")) {
      try {
        removed += remove(window.sessionStorage, key => key === "techpomoshnik-case-draft-v1");
      } catch (_) { failed = true; }
    }
    if (failed) {
      status.textContent = en ? "Could not finish. You can also clear this site’s data in your browser settings." : "Не удалось закончить удаление. Можно очистить данные сайта через настройки браузера.";
      return;
    }
    status.textContent = removed
      ? en ? "The selected data was deleted. Reload open pages to refresh what they show." : "Выбранные данные удалены. Обновите открытые страницы, чтобы они показывали актуальное состояние."
      : en ? "There was no saved data in the selected categories." : "В выбранных разделах не было сохранённых данных.";
    const focusButton = document.activeElement === button;
    form.reset();
    refresh();
    if (focusButton) checks[0]?.focus();
  });
  const historyOptout = controls.querySelector("[data-history-optout]");
  if (historyOptout) {
    const key = "techpomoshnik-recent-disabled-v1";
    const syncHistory = () => {
      try { historyOptout.checked = window.localStorage.getItem(key) === "1"; }
      catch (_) { historyOptout.checked = true; historyOptout.disabled = true; }
    };
    historyOptout.addEventListener("change", () => {
      try {
        if (historyOptout.checked) window.localStorage.setItem(key, "1");
        else window.localStorage.removeItem(key);
        status.textContent = historyOptout.checked
          ? (en ? "New visits will not be recorded." : "Новые посещения не будут записываться.")
          : (en ? "Recording new visits is enabled." : "Запись новых посещений включена.");
      } catch (_) {
        syncHistory();
        status.textContent = en ? "Could not save this setting." : "Не удалось сохранить настройку.";
      }
    });
    window.addEventListener("storage", event => {
      if (event.key === key || event.key === null) syncHistory();
    });
    syncHistory();
  }
  controls.hidden = false;
  refresh();
})();
