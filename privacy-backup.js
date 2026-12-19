(() => {
  "use strict";
  const GUIDE_TOTAL = 101; // synced with guide inventory
  const panel = document.querySelector("[data-guide-backup]");
  if (!panel) return;
  const en = document.documentElement.lang === "en";
  const copy = en ? {
    exported: "Backup text is selected. Copy it and store it privately.",
    fileSelected: "File loaded. Check the preview and confirm before adding anything.",
    fileRequested: "Your browser was asked to download the backup. Store the file privately.",
    fileError: "The backup file could not be opened or saved. You can still copy or paste the text.",
    fileSaved: "Backup file saved. Keep it somewhere private.",
    fileCancelled: "No file was selected.",
    fileBusy: "Another file is being processed. Try again in a moment.",
    invalid: "This backup is not valid or is too large. No data was changed.",
    unavailable: "Could not read local storage. No data was changed.",
    count: (notes, guides, checks, apps, kept) => `To add: notes — ${notes}; saved guides — ${guides}; checklists — ${checks}; saved apps — ${apps}. Already on this device and kept: ${kept}.`,
    changed: "Local data changed after the preview. Check these counts and confirm again.",
    success: (notes, guides, checks, apps) => `Added: notes — ${notes}; saved guides — ${guides}; checklists — ${checks}; saved apps — ${apps}. Existing items were kept.`,
    partial: (notes, guides, checks, apps) => `Storage would not accept all items. Added: notes — ${notes}; saved guides — ${guides}; checklists — ${checks}; saved apps — ${apps}. Check the backup again to retry.`
  } : {
    exported: "Текст копии выделен. Скопируйте его и храните в закрытом месте.",
    fileSelected: "Файл прочитан. Проверьте числа и подтвердите добавление.",
    fileRequested: "Браузер получил запрос на скачивание. Храните файл в закрытом месте.",
    fileError: "Не удалось открыть или сохранить файл. Можно скопировать или вставить текст вручную.",
    fileSaved: "Файл копии сохранён. Храните его в закрытом месте.",
    fileCancelled: "Файл не выбран.",
    fileBusy: "Уже обрабатывается другой файл. Попробуйте чуть позже.",
    invalid: "Копия повреждена, не поддерживается или слишком велика. Данные не изменены.",
    unavailable: "Не удалось прочитать локальное хранилище. Данные не изменены.",
    count: (notes, guides, checks, apps, kept) => `Будет добавлено: заметок — ${notes}; сохранённых инструкций — ${guides}; списков отметок — ${checks}; сохранённых приложений — ${apps}. Уже есть и останется без изменений: ${kept}.`,
    changed: "Локальные данные изменились после проверки. Проверьте числа и подтвердите ещё раз.",
    success: (notes, guides, checks, apps) => `Добавлено: заметок — ${notes}; сохранённых инструкций — ${guides}; списков отметок — ${checks}; сохранённых приложений — ${apps}. Прежние данные сохранены.`,
    partial: (notes, guides, checks, apps) => `Не всё поместилось в хранилище. Добавлено: заметок — ${notes}; сохранённых инструкций — ${guides}; списков отметок — ${checks}; сохранённых приложений — ${apps}. Проверьте копию ещё раз, чтобы повторить попытку.`
  };
  const maxLength = 400000;
  // Record only these explicitly selected local accessibility preferences.
  const readingSpec = Object.freeze({
    theme: ["techpomoshnik-theme", new Set(["light", "dark"])],
    scale: ["techpomoshnik-text-size", new Set(["90", "100", "110", "120", "130"])],
    outlines: ["techpomoshnik-stronger-outlines", new Set(["true"])]
  });
  const readingName = en ? {theme:"theme",scale:"reading size",outlines:"stronger outlines"}
    : {theme:"тема",scale:"размер текста",outlines:"чёткие границы"};
  const validReading = value => value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length > 0 && Object.entries(value).every(([key, setting]) =>
      Object.prototype.hasOwnProperty.call(readingSpec, key) && readingSpec[key][1].has(setting));
  const readReading = () => Object.fromEntries(Object.entries(readingSpec).flatMap(([key, [storageKey, values]]) => {
    const value = localStorage.getItem(storageKey);
    return values.has(value) ? [[key, value]] : [];
  }));
  function readingPreview(items) {
    if (!items.length) return "";
    const names = items.map(([key]) => readingName[key]).join(", ");
    return en ? " Reading settings to add: " + names + "."
      : " Настройки чтения к добавлению: " + names + ".";
  }
  function readingResult(count) {
    if (!count) return "";
    return en ? " Reading settings added: " + count + ". Reopen the page to apply them."
      : " Добавлено настроек чтения: " + count + ". Чтобы применить их, откройте страницу заново.";
  }

  const savedKey = "techpomoshnik-saved-guides";
  const appsKey = "techpomoshnik-apps-shortlist-v1";
  const knownApps = new Set(["Files by Google", "VLC", "LocalSend", "KDE Connect", "Bitwarden", "Google Keep", "Microsoft PowerToys", "7-Zip", "ShareX", "Mozilla Firefox", "Google Maps", "Google Home", "Todoist", "SimpleWear", "Google Fit", "Google Keep for Wear OS", "Signal", "Google Authenticator", "Proton Drive", "Rufus"]);
  const validApps = items => Array.isArray(items) && items.length <= knownApps.size &&
    items.every(item => knownApps.has(item)) && new Set(items).size === items.length;
  const savedApps = () => {
    const items = JSON.parse(localStorage.getItem(appsKey) ?? "[]");
    if (!Array.isArray(items)) throw Error("local apps");
    return [...new Set(items.filter(item => knownApps.has(item)))];
  };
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
  const includeApps = panel.querySelector("[data-backup-include-apps]");
  const includeCases = panel.querySelector("[data-backup-include-cases]");
  const includeReading = panel.querySelector("[data-backup-include-reading]");
  const journal = window.TechPomoshnikCaseStore;
  if (!journal && includeCases) includeCases.disabled = true;
  const caseNote = (count, skipped = 0) => {
    if (!count && !skipped) return "";
    if (en) return ` Journal entries: ${count}.${skipped ? " Skipped because the journal is full: " + skipped + "." : ""}`;
    return ` Записей журнала: ${count}.${skipped ? " Не поместилось в журнал: " + skipped + "." : ""}`;
  };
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
    const v5 = data?.version === 5;
    const v4 = data?.version === 4 || v5;
    const v3 = data?.version === 3 || v4;
    const v2 = data?.version === 2 || v3;
    if (v2) keys.push("checklists");
    if (v3) keys.push("savedApps");
    if (v4) keys.push("cases");
    if (v5) keys.push("reading");
    if (!hasKeys(data, keys) ||
        data.format !== "techpomoshnik-guide-backup" || (!v2 && data.version !== 1) ||
        !Array.isArray(data.notes) || data.notes.length > GUIDE_TOTAL || !Array.isArray(data.savedGuides) || data.savedGuides.length > GUIDE_TOTAL ||
        !data.notes.every(item => hasKeys(item, ["id", "text"]) && validId(item.id) && nonempty(item.text, 1000)) ||
        !data.savedGuides.every(validFavorite) || !distinct(data.notes) || !distinct(data.savedGuides)) throw Error("schema");
    if (v2 && (!Array.isArray(data.checklists) || data.checklists.length > GUIDE_TOTAL ||
        !data.checklists.every(item => hasKeys(item, ["id", "checks"]) && validId(item.id) && validChecks(item.checks)) ||
        !distinct(data.checklists))) throw Error("checklists");
    if (v3 && !validApps(data.savedApps)) throw Error("apps");
    if (v4) {
      if (!Array.isArray(data.cases) || (!journal && (!v5 || data.cases.length))) throw Error("journal unavailable");
      if (journal) journal.checkList(data.cases);
    }
    if (v5 && !validReading(data.reading)) throw Error("reading settings");
    return { ...data, checklists: v2 ? data.checklists : [], savedApps: v3 ? data.savedApps : [],
      cases: v4 ? data.cases : [], reading: v5 ? data.reading : {} };
  };
  const plan = data => {
    const existing = saved();
    const ids = new Set(existing.map(item => item.id));
    const notes = data.notes.filter(item => localStorage.getItem(noteKey(item.id)) === null);
    const guides = data.savedGuides.filter(item => !ids.has(item.id));
    const checks = data.checklists.filter(item => localStorage.getItem(checkKey(item.id)) === null);
    const originalApps = data.savedApps.length ? savedApps() : [];
    const apps = data.savedApps.filter(name => !originalApps.includes(name));
    const oldCases = data.cases.length ? journal.read() : [];
    const caseIds = new Set(oldCases.map(item => item.id));
    const newCases = data.cases.filter(item => !caseIds.has(item.id));
    const cases = newCases.slice(0, Math.max(0, (journal?.LIMIT ?? 0) - oldCases.length));
    const skippedCases = newCases.length - cases.length;
    const incomingReading = Object.entries(data.reading);
    const reading = incomingReading.filter(([key]) => localStorage.getItem(readingSpec[key][0]) === null);
    return { existing, notes, guides, checks, apps, originalApps, oldCases, cases, skippedCases, reading,
      kept: data.cases.length - newCases.length + data.notes.length + data.savedGuides.length + data.checklists.length + data.savedApps.length
        - notes.length - guides.length - checks.length - apps.length + incomingReading.length - reading.length };
  };
  const show = (data, current) => {
    pending = { data, fingerprint: JSON.stringify(current) };
    preview.textContent = copy.count(current.notes.length, current.guides.length, current.checks.length, current.apps.length, current.kept) + caseNote(current.cases.length, current.skippedCases) + readingPreview(current.reading);
    confirm.disabled = current.notes.length + current.guides.length + current.checks.length + current.apps.length + current.cases.length + current.reading.length === 0;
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
      const data = { format: "techpomoshnik-guide-backup", version: 2, notes, savedGuides: saved(), checklists };
      // Keep plain note/checklist exports readable by earlier APKs.
      if (includeApps?.checked) {
        data.version = 3;
        data.savedApps = savedApps();
      }
      if (includeCases?.checked && journal) {
        data.version = 4;
        if (data.savedApps == null) data.savedApps = [];
        data.cases = journal.read();
      }
      if (includeReading?.checked) {
        const reading = readReading();
        if (Object.keys(reading).length) {
          data.version = 5;
          if (data.savedApps == null) data.savedApps = [];
          if (data.cases == null) data.cases = [];
          data.reading = reading;
        }
      }
      const text = JSON.stringify(data);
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
  const isNative = Boolean(document.querySelector('meta[name="techpomoshnik-native-app"]'));
  const bridge = isNative && window.TechPomoshnikBackup;
  if (bridge && typeof bridge.postMessage === "function") {
    const nativeActions = panel.querySelector("[data-backup-native-actions]");
    const saveButton = panel.querySelector("[data-backup-native-save]");
    const openButton = panel.querySelector("[data-backup-native-open]");
    let nextRequest = 0, request;
    const setBusy = value => {
      saveButton.disabled = openButton.disabled = value;
    };
    const ask = operation => {
      if (request || (navigator.userActivation && !navigator.userActivation.isActive)) return;
      const id = String(++nextRequest);
      const revision = inputRevision;
      let text;
      try { text = operation === "save" ? exportText() : ""; }
      catch { status.textContent = copy.unavailable; return; }
      request = { id, revision, operation };
      setBusy(true);
      status.textContent = "";
      try { bridge.postMessage(`${operation}:${id}:${text}`); }
      catch {
        request = undefined;
        setBusy(false);
        status.textContent = copy.fileError;
      }
    };
    bridge.onmessage = event => {
      let response;
      try { response = JSON.parse(event.data); } catch { return; }
      if (!request || response?.id !== request.id) return;
      const { revision, operation } = request;
      request = undefined;
      setBusy(false);
      if (response.result === "saved" && operation === "save") status.textContent = copy.fileSaved;
      else if (response.result === "cancel") status.textContent = copy.fileCancelled;
      else if (response.result === "busy") status.textContent = copy.fileBusy;
      else if (response.result === "opened" && operation === "open") {
        if (revision !== inputRevision) return;
        if (typeof response.text !== "string" || response.text.length > maxLength) {
          status.textContent = copy.invalid;
          return;
        }
        inputRevision++;
        input.value = response.text;
        if (checkText()) status.textContent = copy.fileSelected;
      } else status.textContent = copy.fileError;
    };
    saveButton.addEventListener("click", () => ask("save"));
    openButton.addEventListener("click", () => ask("open"));
    nativeActions.hidden = false;
  }
  if (!isNative) {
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
    let notes = 0, guides = 0, checks = 0, apps = 0, cases = 0, reading = 0;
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
      if (current.apps.length) {
        localStorage.setItem(appsKey, JSON.stringify([...current.originalApps, ...current.apps]));
        apps = current.apps.length;
      }
      if (current.cases.length) {
        journal.write([...current.oldCases, ...current.cases]);
        cases = current.cases.length;
      }
      for (const [key, value] of current.reading) {
        const storageKey = readingSpec[key][0];
        if (localStorage.getItem(storageKey) !== null) continue;
        localStorage.setItem(storageKey, value);
        reading++;
      }
      status.textContent = copy.success(notes, guides, checks, apps) + caseNote(cases, current.skippedCases) + readingResult(reading);
    } catch { status.textContent = copy.partial(notes, guides, checks, apps) + caseNote(cases, current.skippedCases) + readingResult(reading); }
  });
  panel.hidden = false;
})();
