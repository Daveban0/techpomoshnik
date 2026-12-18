(() => {
  "use strict";
  const GUIDE_TOTAL = 52; // synced with guide inventory
  const panel = document.querySelector("[data-guide-backup]");
  if (!panel) return;
  const en = document.documentElement.lang === "en";
  const copy = en ? {
    exported: "Backup text is selected. Copy it and store it privately.",
    fileSelected: "File loaded. Check the preview and confirm before adding anything.",
    fileRequested: "Your browser was asked to download the backup. Store the file privately.",
    fileError: "Could not read the backup file. You can paste its text instead.",
    invalid: "This backup is not valid or is too large. No data was changed.",
    unavailable: "Could not read local storage. No data was changed.",
    count: (notes, guides, checks, kept) => `To add: notes — ${notes}; saved guides — ${guides}; checklists — ${checks}. Already on this device and kept: ${kept}.`,
    changed: "Local data changed after the preview. Check these counts and confirm again.",
    success: (notes, guides, checks) => `Added: notes — ${notes}; saved guides — ${guides}; checklists — ${checks}. Existing items were kept.`,
    partial: (notes, guides, checks) => `Storage would not accept all items. Added: notes — ${notes}; saved guides — ${guides}; checklists — ${checks}. Check the backup again to retry.`
  } : {
    exported: "Текст копии выделен. Скопируйте его и храните в закрытом месте.",
    fileSelected: "Файл прочитан. Проверьте числа и подтвердите добавление.",
    fileRequested: "Браузер получил запрос на скачивание. Храните файл в закрытом месте.",
    fileError: "Не удалось прочитать файл. Можно вставить текст копии вручную.",
    invalid: "Копия повреждена, не поддерживается или слишком велика. Данные не изменены.",
    unavailable: "Не удалось прочитать локальное хранилище. Данные не изменены.",
    count: (notes, guides, checks, kept) => `Будет добавлено: заметок — ${notes}; сохранённых инструкций — ${guides}; списков отметок — ${checks}. Уже есть и останется без изменений: ${kept}.`,
    changed: "Локальные данные изменились после проверки. Проверьте числа и подтвердите ещё раз.",
    success: (notes, guides, checks) => `Добавлено: заметок — ${notes}; сохранённых инструкций — ${guides}; списков отметок — ${checks}. Прежние данные сохранены.`,
    partial: (notes, guides, checks) => `Не всё поместилось в хранилище. Добавлено: заметок — ${notes}; сохранённых инструкций — ${guides}; списков отметок — ${checks}. Проверьте копию ещё раз, чтобы повторить попытку.`
  };
  const maxLength = 400000;
  const savedKey = "techpomoshnik-saved-guides";
  const noteKey = id => `techpomoshnik-guide-notes-${id}`;
  const checkKey = id => `techpomoshnik-guide-progress-${id}`;
  const validChecks = checks => Array.isArray(checks) && checks.length > 0 && checks.length <= 50 &&
    checks.every(value => typeof value === "boolean");
  const validId = id => Number.isInteger(id) && id >= 1 && id <= GUIDE_TOTAL;
  const hasKeys = (value, names) => value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === names.length && names.every(key => Object.prototype.hasOwnProperty.call(value, key));
  const nonempty = (t, max) => typeof t === "string" && t.length <= max && t.trim().length > 0;
  const validFavorite = item => hasKeys(item, ["id", "ruTitle", "enTitle", "savedAt"]) &&
    validId(item.id) && nonempty(item.ruTitle, 180) && nonempty(item.enTitle, 180) &&
    Number.isSafeInteger(item.savedAt) && item.savedAt >= 0;
  const distinct = items => new Set(items.map(item => item.id)).size === items.length;
  const saved = () => {
    const records = JSON.parse(localStorage.getItem(savedKey) ?? "[]");
    if (!Array.isArray(records) || records.length > GUIDE_TOTAL || !records.every(validFavorite) || !distinct(records)) throw Error("local");
    return records;
  };
  const output = panel.querySelector("[data-backup-output]");
  const includeChecks = panel.querySelector("[data-backup-include-checklists]");
  const input = panel.querySelector("[data-backup-input]");
  const preview = panel.querySelector("[data-backup-preview]");
  const status = panel.querySelector("[data-backup-status]");
  const confirm = panel.querySelector("[data-backup-restore]");
  let pending, inputRevision = 0;
  const clear = () => { pending = undefined; preview.textContent = ""; confirm.disabled = true; };
  const decode = raw => {
    if (raw.length < 1 || raw.length > maxLength) throw Error("length");
    const data = JSON.parse(raw.replace(/^\uFEFF/, ""));
    const keys = ["format", "version", "notes", "savedGuides"];
    const v2 = data?.version === 2;
    if (v2) keys.push("checklists");
    if (!hasKeys(data, keys) ||
        data.format !== "techpomoshnik-guide-backup" || (!v2 && data.version !== 1) ||
        !Array.isArray(data.notes) || data.notes.length > GUIDE_TOTAL || !Array.isArray(data.savedGuides) || data.savedGuides.length > GUIDE_TOTAL ||
        !data.notes.every(item => hasKeys(item, ["id", "text"]) && validId(item.id) && nonempty(item.text, 1000)) ||
        !data.savedGuides.every(validFavorite) || !distinct(data.notes) || !distinct(data.savedGuides)) throw Error("schema");
    if (v2 && (!Array.isArray(data.checklists) || data.checklists.length > GUIDE_TOTAL ||
        !data.checklists.every(item => hasKeys(item, ["id", "checks"]) && validId(item.id) && validChecks(item.checks)) ||
        !distinct(data.checklists))) throw Error("checklists");
    return v2 ? data : { ...data, checklists: [] };
  };
  const plan = data => {
    const existing = saved();
    const ids = new Set(existing.map(item => item.id));
    const notes = data.notes.filter(item => localStorage.getItem(noteKey(item.id)) === null);
    const guides = data.savedGuides.filter(item => !ids.has(item.id));
    const checks = data.checklists.filter(item => localStorage.getItem(checkKey(item.id)) === null);
    return { existing, notes, guides, checks,
      kept: data.notes.length + data.savedGuides.length + data.checklists.length - notes.length - guides.length - checks.length };
  };
  const show = (data, current) => {
    pending = { data, fingerprint: JSON.stringify(current) };
    preview.textContent = copy.count(current.notes.length, current.guides.length, current.checks.length, current.kept);
    confirm.disabled = current.notes.length + current.guides.length + current.checks.length === 0;
  };
  function exportText() {
      const notes = [], checklists = [];
      for (let id = 1; id <= GUIDE_TOTAL; id++) {
        const raw = localStorage.getItem(noteKey(id));
        if (raw?.trim()) notes.push({ id, text: raw.slice(0, 1000) });
        if (includeChecks?.checked) {
          const rawChecks = localStorage.getItem(checkKey(id));
          if (rawChecks !== null) {
            const checks = JSON.parse(rawChecks);
            if (!validChecks(checks)) throw Error("local checklists");
            checklists.push({ id, checks });
          }
        }
      }
      const text = JSON.stringify({ format: "techpomoshnik-guide-backup", version: 2, notes, savedGuides: saved(), checklists });
      decode(text);
      return text;
  }
  panel.querySelector("[data-backup-create]").addEventListener("click", () => {
    output.value = "";
    try {
      output.value = exportText();
      output.focus();
      output.select();
      status.textContent = copy.exported;
    } catch { status.textContent = copy.unavailable; }
  });
  input.addEventListener("input", () => { inputRevision++; clear(); status.textContent = ""; });
  function checkText() {
    clear();
    status.textContent = "";
    let data;
    try { data = decode(input.value); }
    catch { status.textContent = copy.invalid; return false; }
    try { show(data, plan(data)); return true; }
    catch { status.textContent = copy.unavailable; return false; }
  }
  panel.querySelector("[data-backup-check]").addEventListener("click", checkText);
  // A browser file is just a local convenience; native WebView keeps copy/paste.
  if (!document.querySelector('meta[name="techpomoshnik-native-app"]')) {
    const download = panel.querySelector("[data-backup-download]");
    const file = panel.querySelector("[data-backup-file]");
    if (download && typeof URL.createObjectURL === "function" && typeof URL.revokeObjectURL === "function" && "download" in document.createElement("a")) {
      download.hidden = false;
      download.addEventListener("click", () => {
        let href;
        try {
          href = URL.createObjectURL(new Blob([exportText()], {type:"application/json;charset=utf-8"}));
          const link = document.createElement("a");
          link.href = href;
          link.download = "techpomoshnik-backup.json";
          link.hidden = true;
          panel.append(link);
          try { link.click(); } finally { link.remove(); }
          status.textContent = copy.fileRequested;
        } catch { status.textContent = copy.fileError; }
        finally { if (href) window.setTimeout(() => URL.revokeObjectURL(href), 1000); }
      });
    }
    if (file && typeof File === "function" && typeof File.prototype.text === "function") {
      panel.querySelector("[data-backup-file-controls]").hidden = false;
      file.addEventListener("change", async () => {
        const picked = file.files?.[0];
        file.value = "";
        if (!picked) return;
        const revision = ++inputRevision;
        clear();
        status.textContent = "";
        if (picked.size < 1 || picked.size > maxLength * 4) {
          status.textContent = copy.invalid;
          return;
        }
        try {
          const content = await picked.text();
          if (revision !== inputRevision) return;
          if (content.length > maxLength) { status.textContent = copy.invalid; return; }
          input.value = content;
          if (checkText()) status.textContent = copy.fileSelected;
        } catch { if (revision === inputRevision) status.textContent = copy.fileError; }
      });
    }
  }
  confirm.addEventListener("click", () => {
    if (!pending) return;
    let current;
    try { current = plan(pending.data); }
    catch { clear(); status.textContent = copy.unavailable; return; }
    if (JSON.stringify(current) !== pending.fingerprint) {
      show(pending.data, current);
      status.textContent = copy.changed;
      return;
    }
    clear();
    let notes = 0, guides = 0, checks = 0;
    try {
      if (current.guides.length) {
        localStorage.setItem(savedKey, JSON.stringify([...current.existing, ...current.guides]));
        guides = current.guides.length;
      }
      for (const item of current.notes) {
        if (localStorage.getItem(noteKey(item.id)) !== null) continue;
        localStorage.setItem(noteKey(item.id), item.text);
        notes++;
      }
      for (const item of current.checks) {
        if (localStorage.getItem(checkKey(item.id)) !== null) continue;
        localStorage.setItem(checkKey(item.id), JSON.stringify(item.checks));
        checks++;
      }
      status.textContent = copy.success(notes, guides, checks);
    } catch { status.textContent = copy.partial(notes, guides, checks); }
  });
  panel.hidden = false;
})();
