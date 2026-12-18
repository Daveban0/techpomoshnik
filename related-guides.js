(() => {
  "use strict";
  const match = window.location.pathname.match(/guide-(\d{2})\.html$/i);
  if (!match) return;
  // Ensure every guide page uses the site's browser-tab icon.
  if (!document.querySelector('link[rel~="icon"]')) {
    const favicon = document.createElement("link");
    favicon.rel = "icon";
    favicon.href = "/techpomoshnik/favicon.ico";
    favicon.type = "image/x-icon";
    document.head.append(favicon);
  }
  const currentId = Number(match[1]);
  const article = document.querySelector("main article");
  if (!article) return;
  const isEnglish = document.documentElement.lang.toLowerCase().startsWith("en");
  // Collect authored headings before adding any generated guide tools.
  const headingTargets = Array.from(article.querySelectorAll(":scope > h2, :scope > section > h2"))
    .filter(heading => heading.textContent.trim() && !heading.closest("[hidden]"));
  if (headingTargets.length >= 3 || (headingTargets.length === 2 && article.textContent.trim().split(/\s+/).length >= 320)) {
    const nav = document.createElement("nav");
    const disclosure = document.createElement("details");
    const summary = document.createElement("summary");
    const list = document.createElement("ul");
    const title = isEnglish ? "On this page" : "На этой странице";
    nav.className = "guide-contents";
    nav.setAttribute("aria-label", title);
    summary.textContent = title;
    disclosure.append(summary, list);
    nav.append(disclosure);
    const newIds = new Set();
    const links = headingTargets.map((heading, index) => {
      if (!heading.id) {
        const base = `guide-section-${index + 1}`;
        let id = base;
        let suffix = 2;
        while (document.getElementById(id)) id = `${base}-${suffix++}`;
        heading.id = id;
        newIds.add(id);
      }
      heading.classList.add("guide-contents-target");
      if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = "#" + encodeURIComponent(heading.id);
      link.textContent = heading.textContent.trim();
      item.append(link);
      list.append(item);
      return link;
    });
    let position = headingTargets[0];
    if (position.parentElement !== article) position = position.parentElement;
    position.before(nav);
    const hashId = () => {
      try { return decodeURIComponent(window.location.hash.slice(1)); }
      catch (_) { return ""; }
    };
    function syncContents() {
      const current = hashId();
      links.forEach((link, index) => {
        if (headingTargets[index].id === current) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    }
    window.addEventListener("hashchange", syncContents);
    syncContents();
    // Generated targets are not present when an incoming fragment is first parsed.
    const initialHash = hashId();
    if (newIds.has(initialHash)) {
      window.requestAnimationFrame(() => {
        if (hashId() === initialHash) document.getElementById(initialHash)?.scrollIntoView?.();
      });
    }
  }
  // Link only guides that match the actual symptom of a diagnostic checklist.
  const diagnosticByGuide = {
    1: ["Android", "notifications"], 2: ["Android", "battery"], 3: ["Android", "network"],
    5: ["Windows", "pc-performance"], 6: ["Windows", "pc-audio"], 7: ["Windows", "pc-update"],
    8: ["watch", "watch-notifications"], 9: ["watch", "watch-pairing"], 11: ["Android", "apps"],
    12: ["Android", "camera-mic"], 13: ["Android", "camera-mic"], 14: ["Android", "network"],
    15: ["Android", "notifications"], 16: ["Android", "location"], 19: ["Windows", "printer"],
    20: ["Windows", "pc-bluetooth"], 24: ["Android", "bluetooth"], 26: ["watch", "watch-battery"],
    27: ["watch", "watch-app"], 33: ["Windows", "pc-update"], 34: ["Windows", "storage"],
    35: ["Windows", "security"], 36: ["Windows", "pc-network"], 38: ["Windows", "keyboard"],
    39: ["Windows", "deleted-file"], 40: ["watch", "watch-notifications"], 41: ["watch", "watch-transfer"],
    42: ["watch", "watch-battery"], 43: ["watch", "watch-update"], 45: ["watch", "watch-sync"],
  };
  const diagnostic = diagnosticByGuide[currentId];
  const lead = article.querySelector(":scope > .intro, :scope > .lead") || article.querySelector("h1");
  if (diagnostic && lead) {
    const [platform, issue] = diagnostic;
    const device = platform === "watch" ? (isEnglish ? "Smartwatches" : "Умные часы") : platform;
    const params = new URLSearchParams({ device, issue });
    const panel = document.createElement("section");
    const title = document.createElement("h2");
    const hint = document.createElement("p");
    const link = document.createElement("a");
    panel.className = "guide-diagnostic-link";
    panel.setAttribute("aria-labelledby", "guide-diagnostic-title");
    title.id = "guide-diagnostic-title";
    title.textContent = isEnglish ? "Prefer a checklist?" : "Удобнее пройти по чек-листу?";
    hint.textContent = isEnglish ? "Open the checks for this problem without searching for them again." : "Открой проверки для этой проблемы, не выбирая устройство заново.";
    link.href = "diagnostics.html?" + params.toString();
    link.textContent = isEnglish ? "Open this checklist" : "Открыть чек-лист";
    panel.append(title, hint, link);
    lead.insertAdjacentElement("afterend", panel);
  }
  const stepItems = Array.from(article.querySelectorAll(":scope > ol > li, :scope > section.step"));
  if (stepItems.length) {
    const stepKey = `techpomoshnik-guide-progress-${currentId}`;
    const copy = isEnglish
      ? { title: "Step checklist", label: index => `Mark step ${index} complete`, reset: "Reset checks", count: (done, total) => `${done} of ${total} steps complete.`, cleared: "Step checks reset.", storageError: "Could not save this progress in browser storage." }
      : { title: "Отметки шагов", label: index => `Отметить шаг ${index} выполненным`, reset: "Сбросить отметки", count: (done, total) => `Выполнено шагов: ${done} из ${total}.`, cleared: "Отметки шагов сброшены.", storageError: "Не удалось сохранить прогресс в хранилище браузера." };
    const stepProgress = document.createElement("section");
    stepProgress.className = "guide-step-progress";
    stepProgress.id = "guide-checklist";
    stepProgress.setAttribute("role", "group");
    stepProgress.setAttribute("aria-labelledby", "guide-step-progress-title");
    const stepTitle = document.createElement("strong");
    stepTitle.className = "guide-step-progress-title";
    stepTitle.id = "guide-step-progress-title";
    stepTitle.textContent = copy.title;
    const stepMeter = document.createElement("progress");
    stepMeter.className = "guide-step-meter";
    stepMeter.max = stepItems.length;
    stepMeter.value = 0;
    stepMeter.setAttribute("aria-label", isEnglish ? "Completed steps" : "Выполненные шаги");
    const stepStatus = document.createElement("p");
    stepStatus.className = "guide-step-status";
    stepStatus.setAttribute("role", "status");
    stepStatus.setAttribute("aria-live", "polite");
    stepStatus.setAttribute("aria-atomic", "true");
    const resetSteps = document.createElement("button");
    resetSteps.type = "button";
    resetSteps.className = "guide-step-reset";
    resetSteps.textContent = copy.reset;
    const nextStep = document.createElement("button");
    nextStep.type = "button";
    nextStep.className = "guide-step-next";
    nextStep.textContent = isEnglish ? "Go to next unchecked step" : "К следующему неотмеченному шагу";
    const stepChecks = stepItems.map((item, index) => {
      item.classList.add("guide-step-item");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "guide-step-checkbox";
      checkbox.dataset.guideStepControl = "true";
      checkbox.setAttribute("aria-label", copy.label(index + 1));
      item.prepend(checkbox);
      return checkbox;
    });
    const readChecks = () => {
      try {
        const saved = JSON.parse(window.localStorage.getItem(stepKey) || "[]");
        return Array.isArray(saved) ? stepChecks.map((_, index) => saved[index] === true) : stepChecks.map(() => false);
      } catch (_) { return stepChecks.map(() => false); }
    };
    const writeChecks = () => {
      try { window.localStorage.setItem(stepKey, JSON.stringify(stepChecks.map(check => check.checked))); return true; }
      catch (_) { return false; }
    };
    const renderStepProgress = (prefix = "") => {
      const done = stepChecks.filter(check => check.checked).length;
      stepMeter.value = done;
      resetSteps.disabled = done === 0;
      nextStep.disabled = done === stepChecks.length;
      stepStatus.textContent = `${prefix}${prefix ? " " : ""}${copy.count(done, stepChecks.length)}`;
    };
    readChecks().forEach((checked, index) => { stepChecks[index].checked = checked; });
    renderStepProgress();
    nextStep.addEventListener("click", () => {
      const first = stepChecks.find(check => !check.checked);
      if (!first) return;
      first.focus({preventScroll:true});
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      first.closest(".guide-step-item")?.scrollIntoView?.({behavior:reduce?"instant":"smooth",block:"center"});
    });
    stepChecks.forEach(check => check.addEventListener("change", () => {
      const saved = writeChecks();
      renderStepProgress(saved ? "" : copy.storageError);
    }));
    resetSteps.addEventListener("click", () => {
      stepChecks.forEach(check => { check.checked = false; });
      const saved = writeChecks();
      renderStepProgress(saved ? copy.cleared : copy.storageError);
    });
    window.addEventListener("storage", event => {
      if (event.key !== stepKey && event.key !== null) return;
      readChecks().forEach((checked, index) => { stepChecks[index].checked = checked; });
      renderStepProgress();
    });
    const actions = document.createElement("div");
    actions.className = "guide-step-actions";
    actions.append(nextStep, resetSteps);
    stepProgress.append(stepTitle, stepMeter, stepStatus, actions);
    stepItems[0].parentElement.insertAdjacentElement("beforebegin", stepProgress);
    if (window.location.hash === "#guide-checklist") {
      window.requestAnimationFrame(() => {
        if (window.location.hash === "#guide-checklist") stepProgress.scrollIntoView?.({behavior:"instant",block:"start"});
      });
    }
  }
  const noteKey = `techpomoshnik-guide-notes-${currentId}`;
  const noteCopy = isEnglish
    ? { title: "My notes for this guide", label: "Private notes", hint: "Add device details or what you tried. Do not enter passwords, verification codes or sensitive personal information.", copy: "Copy note", copied: "Note copied to clipboard.", copyFailed: "Could not copy automatically. Select and copy the note manually.", clear: "Clear note", empty: "Notes stay in this browser only.", saved: "Note saved on this device.", cleared: "Note cleared.", changed: "Note updated in another tab.", failed: "Could not save the note in this browser." }
    : { title: "Мои заметки к инструкции", label: "Личные заметки", hint: "Запиши модель устройства или что уже пробовал. Не указывай пароли, коды подтверждения и конфиденциальные данные.", copy: "Скопировать заметку", copied: "Заметка скопирована в буфер обмена.", copyFailed: "Не удалось скопировать автоматически. Выдели и скопируй заметку вручную.", clear: "Очистить заметку", empty: "Заметка хранится только в этом браузере.", saved: "Заметка сохранена на этом устройстве.", cleared: "Заметка удалена.", changed: "Заметка обновлена в другой вкладке.", failed: "Не удалось сохранить заметку в этом браузере." };
  const noteSection = document.createElement("section");
  noteSection.className = "guide-notes";
  noteSection.setAttribute("aria-labelledby", "guide-notes-title");
  const noteTitle = document.createElement("h2");
  noteTitle.id = "guide-notes-title";
  noteTitle.textContent = noteCopy.title;
  const noteLabel = document.createElement("label");
  noteLabel.htmlFor = "guide-note-input";
  noteLabel.textContent = noteCopy.label;
  const noteHint = document.createElement("p");
  noteHint.className = "guide-notes-hint";
  noteHint.id = "guide-note-hint";
  noteHint.textContent = noteCopy.hint;
  const noteField = document.createElement("textarea");
  noteField.id = "guide-note-input";
  noteField.setAttribute("aria-describedby", "guide-note-hint guide-note-count");
  noteField.maxLength = 1000;
  noteField.rows = 4;
  noteField.autocomplete = "off";
  noteField.spellcheck = false; // Do not send note text to browser spell-check services.
  const noteCount = document.createElement("span");
  noteCount.className = "guide-notes-count";
  noteCount.id = "guide-note-count";
  const noteStatus = document.createElement("p");
  noteStatus.className = "guide-notes-status";
  noteStatus.setAttribute("role", "status");
  noteStatus.setAttribute("aria-live", "polite");
  noteStatus.setAttribute("aria-atomic", "true");
  const noteActions = document.createElement("div");
  noteActions.className = "guide-notes-actions";
  const copyNoteButton = document.createElement("button");
  copyNoteButton.type = "button";
  copyNoteButton.className = "guide-notes-copy";
  copyNoteButton.textContent = noteCopy.copy;
  const clearNote = document.createElement("button");
  clearNote.type = "button";
  clearNote.className = "guide-notes-clear";
  clearNote.textContent = noteCopy.clear;
  const readNote = () => {
    try { return (window.localStorage.getItem(noteKey) || "").slice(0, 1000); }
    catch (_) { return null; }
  };
  const updateNoteView = message => {
    noteCount.textContent = `${noteField.value.length}/1000`;
    clearNote.disabled = noteField.value.length === 0;
    copyNoteButton.disabled = noteField.value.length === 0;
    if (message) noteStatus.textContent = message;
  };
  let noteSaveTimer = 0;
  const savedNote = readNote();
  noteField.value = savedNote || "";
  updateNoteView(savedNote === null ? noteCopy.failed : noteField.value ? noteCopy.saved : noteCopy.empty);
  copyNoteButton.addEventListener("click", async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(noteField.value);
      } else {
        const copyField = document.createElement("textarea");
        copyField.value = noteField.value;
        copyField.setAttribute("readonly", "");
        copyField.style.position = "fixed";
        copyField.style.opacity = "0";
        document.body.append(copyField);
        copyField.select();
        let copied = false;
        try { copied = document.execCommand("copy"); }
        finally { copyField.remove(); }
        if (!copied) throw new Error("Clipboard unavailable");
      }
      window.clearTimeout(noteSaveTimer);
      noteStatus.textContent = noteCopy.copied;
    } catch (_) {
      noteField.focus();
      noteField.select();
      noteStatus.textContent = noteCopy.copyFailed;
    }
  });
  noteField.addEventListener("input", () => {
    let saved = false;
    try { window.localStorage.setItem(noteKey, noteField.value); saved = true; }
    catch (_) {}
    updateNoteView();
    window.clearTimeout(noteSaveTimer);
    noteSaveTimer = window.setTimeout(() => {
      noteStatus.textContent = saved ? noteCopy.saved : noteCopy.failed;
    }, 650);
  });
  clearNote.addEventListener("click", () => {
    noteField.value = "";
    let saved = false;
    try { window.localStorage.removeItem(noteKey); saved = true; }
    catch (_) {}
    window.clearTimeout(noteSaveTimer);
    updateNoteView(saved ? noteCopy.cleared : noteCopy.failed);
    noteField.focus();
  });
  window.addEventListener("storage", event => {
    if (event.key !== noteKey && event.key !== null) return;
    const changedNote = readNote();
    noteField.value = changedNote || "";
    updateNoteView(changedNote === null ? noteCopy.failed : noteCopy.changed);
  });
  noteActions.append(copyNoteButton, clearNote);
  noteSection.append(noteTitle, noteLabel, noteField, noteHint, noteCount, noteActions, noteStatus);
  if (stepItems.length) stepItems[0].parentElement.insertAdjacentElement("beforebegin", noteSection);
  else article.append(noteSection);
  const progressTrack = document.createElement("div");
  progressTrack.className = "reading-progress";
  progressTrack.setAttribute("role", "progressbar");
  progressTrack.setAttribute("aria-label", isEnglish ? "Reading progress" : "Прогресс чтения");
  progressTrack.setAttribute("aria-valuemin", "0");
  progressTrack.setAttribute("aria-valuemax", "100");
  progressTrack.setAttribute("aria-valuenow", "0");
  const progressFill = document.createElement("span");
  progressFill.className = "reading-progress-fill";
  progressTrack.append(progressFill);
  article.prepend(progressTrack);
  let progressFrame = 0;
  const updateReadingProgress = () => {
    progressFrame = 0;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const percent = scrollable > 0
      ? Math.min(100, Math.max(0, Math.round((window.scrollY / scrollable) * 100)))
      : 100;
    progressFill.style.width = percent + "%";
    progressTrack.setAttribute("aria-valuenow", String(percent));
  };
  const scheduleProgressUpdate = () => {
    if (!progressFrame) {
      progressFrame = window.requestAnimationFrame(updateReadingProgress);
    }
  };
  window.addEventListener("scroll", scheduleProgressUpdate, { passive: true });
  window.addEventListener("resize", scheduleProgressUpdate);
  window.addEventListener("load", scheduleProgressUpdate, { once: true });
  updateReadingProgress();
  const backToTop = document.createElement("button");
  backToTop.type = "button";
  backToTop.className = "back-to-top";
  backToTop.textContent = isEnglish ? "↑ Top" : "↑ Наверх";
  backToTop.setAttribute("aria-label", isEnglish ? "Back to top" : "Вернуться к началу страницы");
  backToTop.setAttribute("aria-hidden", "true");
  backToTop.tabIndex = -1;
  backToTop.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
  const updateBackToTop = () => {
    const visible = window.scrollY > 500;
    backToTop.classList.toggle("is-visible", visible);
    backToTop.setAttribute("aria-hidden", String(!visible));
    backToTop.tabIndex = visible ? 0 : -1;
  };
  window.addEventListener("scroll", updateBackToTop, { passive: true });
  updateBackToTop();
  document.body.append(backToTop);
  const guideTitle = article.querySelector("h1")?.textContent.trim() || document.title;
  const speech = window.speechSynthesis;
  if (speech && typeof window.SpeechSynthesisUtterance === "function") {
    const audioSection = document.createElement("section");
    audioSection.className = "guide-audio";
    audioSection.setAttribute("aria-labelledby", "guide-audio-title");
    const audioTitle = document.createElement("h2");
    audioTitle.id = "guide-audio-title";
    audioTitle.textContent = isEnglish ? "Listen to this guide" : "Прослушать инструкцию";
    const audioDescription = document.createElement("p");
    audioDescription.textContent = isEnglish
      ? "Read this guide with a local voice installed on your device."
      : "Озвучивание работает с локальным голосом, установленным на устройстве.";
    const audioActions = document.createElement("div");
    audioActions.className = "guide-audio-actions";
    const toggleAudio = document.createElement("button");
    toggleAudio.type = "button";
    toggleAudio.className = "guide-audio-button";
    const stopAudio = document.createElement("button");
    stopAudio.type = "button";
    stopAudio.className = "guide-audio-button secondary";
    stopAudio.disabled = true;
    const audioStatus = document.createElement("p");
    audioStatus.className = "guide-audio-status";
    audioStatus.setAttribute("role", "status");
    audioStatus.setAttribute("aria-live", "polite");
    audioStatus.setAttribute("aria-atomic", "true");
    const labels = isEnglish
      ? { play: "▶ Read aloud", pause: "Pause", resume: "Resume", stop: "Stop", started: "Reading the guide aloud.", paused: "Reading paused.", resumed: "Reading resumed.", stopped: "Reading stopped.", complete: "Finished reading the guide.", failed: "Speech could not start. Check your device's speech settings and try again." }
      : { play: "▶ Читать вслух", pause: "Пауза", resume: "Продолжить", stop: "Остановить", started: "Инструкция читается вслух.", paused: "Чтение приостановлено.", resumed: "Чтение продолжено.", stopped: "Чтение остановлено.", complete: "Чтение инструкции завершено.", failed: "Не удалось начать чтение. Проверь настройки синтеза речи на устройстве и попробуй снова." };
    let activeUtterance = null;
    let audioState = "idle";
    const renderAudioState = () => {
      const label = audioState === "speaking" ? labels.pause : audioState === "paused" ? labels.resume : labels.play;
      toggleAudio.textContent = label;
      toggleAudio.setAttribute("aria-label", label);
      stopAudio.disabled = audioState === "idle";
    };
    const cleanGuideText = () => {
      const copy = article.cloneNode(true);
      copy.querySelectorAll(".reading-progress,.guide-contents,.guide-step-progress,.guide-step-checkbox,.guide-notes,.guide-audio,.guide-share,.guide-feedback,.guide-diagnostic-link,.keyboard-check,[data-guide-favorite],.back,button,script,style").forEach(node => node.remove());
      return copy.textContent.replace(/\s+/g, " ").trim();
    };
    const finishAudio = message => {
      activeUtterance = null;
      audioState = "idle";
      renderAudioState();
      audioStatus.textContent = message;
    };
    toggleAudio.textContent = labels.play;
    toggleAudio.setAttribute("aria-label", labels.play);
    stopAudio.textContent = labels.stop;
    stopAudio.setAttribute("aria-label", labels.stop);
    toggleAudio.addEventListener("click", () => {
      if (audioState === "speaking") {
        speech.pause();
        audioState = "paused";
        audioStatus.textContent = labels.paused;
        renderAudioState();
        return;
      }
      if (audioState === "paused") {
        speech.resume();
        audioState = "speaking";
        audioStatus.textContent = labels.resumed;
        renderAudioState();
        return;
      }
      const language = isEnglish ? "en" : "ru";
      let voices = [];
      try { voices = (speech.getVoices?.() || []).filter(voice => voice.localService === true && voice.lang.toLowerCase().split(/[-_]/)[0] === language); }
      catch (_) { /* Do not fall back to a potentially remote default voice. */ }
      const voice = voices.find(voice => voice.default) || voices[0];
      if (!voice) {
        audioStatus.textContent = isEnglish ? "No local voice for English is available. You can install one in your device’s speech settings." : "Нет локального голоса для русского языка. Его можно установить в настройках синтеза речи на устройстве.";
        return;
      }
      const text = cleanGuideText();
      if (!text) return;
      const utterance = new window.SpeechSynthesisUtterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.onstart = () => {
        if (activeUtterance !== utterance) return;
        audioStatus.textContent = labels.started;
      };
      utterance.onend = () => {
        if (activeUtterance === utterance) finishAudio(labels.complete);
      };
      utterance.onerror = () => {
        if (activeUtterance === utterance) finishAudio(labels.failed);
      };
      activeUtterance = utterance;
      audioState = "speaking";
      audioStatus.textContent = labels.started;
      renderAudioState();
      try {
        speech.cancel();
        speech.speak(utterance);
      } catch (_) {
        finishAudio(labels.failed);
      }
    });
    stopAudio.addEventListener("click", () => {
      if (audioState === "idle") return;
      activeUtterance = null;
      speech.cancel();
      audioState = "idle";
      renderAudioState();
      audioStatus.textContent = labels.stopped;
    });
    audioActions.append(toggleAudio, stopAudio);
    audioSection.append(audioTitle, audioDescription, audioActions, audioStatus);
    const titleNode = article.querySelector("h1");
    if (titleNode) titleNode.insertAdjacentElement("afterend", audioSection);
    window.addEventListener("pagehide", () => speech.cancel(), { once: true });
  }
  const share = document.createElement("section");
  share.className = "guide-share";
  share.setAttribute("aria-labelledby", "guide-share-title");
  const shareTitle = document.createElement("h2");
  shareTitle.id = "guide-share-title";
  shareTitle.textContent = isEnglish ? "Share this guide" : "Поделиться инструкцией";
  const shareText = document.createElement("p");
  shareText.textContent = isEnglish
    ? "Send this page to someone who may find it useful."
    : "Отправь ссылку тому, кому эта инструкция может пригодиться.";
  const shareActions = document.createElement("div");
  shareActions.className = "guide-share-actions";
  const shareButton = document.createElement("button");
  shareButton.type = "button";
  shareButton.className = "guide-share-button";
  shareButton.textContent = isEnglish ? "Share" : "Поделиться";
  const copyButton = document.createElement("button");
  copyButton.type = "button";
  copyButton.className = "guide-share-button secondary";
  copyButton.textContent = isEnglish ? "Copy link" : "Скопировать ссылку";
  const printButton = document.createElement("button");
  printButton.type = "button";
  printButton.className = "guide-share-button secondary";
  printButton.textContent = isEnglish ? "Print guide" : "Распечатать инструкцию";
  printButton.addEventListener("click", () => window.print());
  const shareStatus = document.createElement("p");
  shareStatus.className = "guide-share-status";
  shareStatus.setAttribute("role", "status");
  shareStatus.setAttribute("aria-live", "polite");
  const canonicalUrl = document.querySelector('link[rel="canonical"]')?.href;
  const pageUrl = (canonicalUrl || window.location.href).split("#")[0];
  const copyPageLink = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(pageUrl);
      } else {
        const field = document.createElement("textarea");
        field.value = pageUrl;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.append(field);
        field.select();
        const copied = document.execCommand("copy");
        field.remove();
        if (!copied) throw new Error("Copy command unavailable");
      }
      shareStatus.textContent = isEnglish ? "Link copied." : "Ссылка скопирована.";
    } catch (_) {
      shareStatus.textContent = isEnglish
        ? "Could not copy automatically. Copy the page address from your browser."
        : "Не удалось скопировать автоматически. Скопируй адрес страницы из браузера.";
    }
  };
  shareButton.addEventListener("click", async () => {
    if (window.TechPomoshnikAndroid && typeof window.TechPomoshnikAndroid.shareGuide === "function") {
      try {
        window.TechPomoshnikAndroid.shareGuide(guideTitle, pageUrl);
        shareStatus.textContent = isEnglish ? "Share panel opened." : "Открыто меню отправки.";
        return;
      } catch (_) {}
    }
    if (navigator.share) {
      try {
        await navigator.share({ title: guideTitle, text: guideTitle, url: pageUrl });
        shareStatus.textContent = isEnglish ? "Share panel opened." : "Открыто меню отправки.";
      } catch (error) {
        if (error?.name !== "AbortError") await copyPageLink();
      }
    } else {
      await copyPageLink();
    }
  });
  copyButton.addEventListener("click", copyPageLink);
  shareActions.append(shareButton, copyButton, printButton);
  share.append(shareTitle, shareText, shareActions, shareStatus);
  article.append(share);

  const categoryNode = article.querySelector(".kicker, .category");
  const category = categoryNode?.textContent.trim().toLocaleLowerCase();
  const groups = {
    android: [1,2,3,4,11,12,13,14,15,16,17,21,22,23,24,25],
    windows: [5,6,7,18,19,20,33,34,35,36,37,38,39],
    watches: [8,9,26,27,28,40,41,42,43,44,45,46],
    safety: [10,29,30,31,32,47,48,49,50]
  };
  const categoryKey = category && /android/.test(category) ? "android"
    : category && /windows/.test(category) ? "windows"
    : category && /(watch|час)/.test(category) ? "watches"
    : category && /(safety|безопас)/.test(category) ? "safety" : "";
  const ids = groups[categoryKey];
  if (!ids) return;
  const section = document.createElement("section");
  section.className = "related-guides";
  section.setAttribute("aria-labelledby", "related-guides-title");
  const heading = document.createElement("h2");
  heading.id = "related-guides-title";
  heading.textContent = isEnglish ? "Related guides" : "Похожие инструкции";
  const grid = document.createElement("div");
  grid.className = "related-guides-grid";
  section.append(heading, grid);
  const candidates = ids.filter(id => id !== currentId)
    .sort((a,b) => Math.abs(a-currentId)-Math.abs(b-currentId)).slice(0,3);
  Promise.all(candidates.map(async id => {
    const file = "guide-" + String(id).padStart(2,"0") + ".html";
    try {
      const response = await fetch(new URL(file, window.location.href), { credentials: "same-origin" });
      if (!response.ok) return null;
      const doc = new DOMParser().parseFromString(await response.text(), "text/html");
      const title = doc.querySelector("article h1")?.textContent.trim();
      const description = doc.querySelector("article .intro, article .lead")?.textContent.trim();
      return title ? { file, title, description: description || "" } : null;
    } catch (_) { return null; }
  })).then(items => {
    const valid = items.filter(Boolean);
    if (!valid.length) return;
    valid.forEach(item => {
      const card = document.createElement("article");
      card.className = "related-guide-card";
      const link = document.createElement("a");
      link.href = item.file;
      link.textContent = item.title;
      card.append(link);
      if (item.description) {
        const description = document.createElement("p");
        description.textContent = item.description;
        card.append(description);
      }
      grid.append(card);
    });
    article.insertAdjacentElement("afterend", section);
  });
})();