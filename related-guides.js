(() => {
  "use strict";
  const match = window.location.pathname.match(/guide-(\d{2}|[1-9]\d{2})\.html$/i);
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
  // Search authored paragraphs and steps only. Do not index personal notes or check state.
  function addGuideFind() {
    const parts = [...article.querySelectorAll(":scope > section.step, :scope > ol > li, :scope > section.guide-details li, :scope > .notice")]
      .filter(el=>el.textContent.trim() && !el.closest("[hidden]"));
    if (parts.length < 2) return;
    const cases = parts.map((part,index)=>{
      const target = part.querySelector(":scope > h2, :scope > h3") || part;
      if (!target.id) {
        const base=`guide-passage-${index + 1}`;
        let id=base;
        for(let n=2; document.getElementById(id); n++) id=`${base}-${n}`;
        target.id=id;
      }
      target.classList.add("guide-contents-target", "guide-share-target");
      if (!target.hasAttribute("tabindex")) target.tabIndex=-1;
      const body=part.textContent.trim().replace(/\s+/g," ");
      const label=(part.querySelector(":scope > h2, :scope > h3, :scope > strong")?.textContent || body).trim();
      return {id:target.id,label:label.length>65?label.slice(0,62)+"…":label,body};
    });
    const details=document.createElement("details");
    details.className="guide-find";
    const title=document.createElement("summary");
    title.textContent=isEnglish?"Find in this guide":"Найти в этой инструкции";
    const form=document.createElement("form");
    form.setAttribute("role","search");
    form.setAttribute("aria-label",title.textContent);
    const field=document.createElement("input");
    field.type="search";
    field.placeholder=isEnglish?"A term, setting or symptom…":"Слово, настройка или симптом…";
    field.setAttribute("aria-label",title.textContent);
    field.autocomplete="off";
    field.spellcheck=false;
    field.maxLength=100;
    const clear=document.createElement("button");
    clear.type="button";
    clear.textContent=isEnglish?"Clear":"Очистить";
    clear.hidden=true;
    const controls=document.createElement("div");
    controls.className="guide-find-controls";
    controls.append(field,clear);
    const status=document.createElement("p");
    status.setAttribute("role","status");
    const list=document.createElement("ul");
    list.hidden=true;
    form.append(controls,status,list);
    details.append(title,form);
    const contents=article.querySelector(".guide-contents");
    if (contents) contents.after(details);
    else {
      let insertBefore = parts[0];
      // The first searchable passage may be an ordered-list item. Keep the
      // search beside the top-level list or section, never inside list markup.
      while (insertBefore.parentElement && insertBefore.parentElement !== article) insertBefore = insertBefore.parentElement;
      insertBefore.before(details);
    }
    const norm=value=>value.toLocaleLowerCase().replace(/ё/g,"е");
    function renderFind() {
      const phrase=field.value.trim();
      const tokens=[...new Set((norm(phrase).match(/[\p{L}\p{N}]+/gu)||[]).filter(t=>t.length>=2))];
      list.replaceChildren();
      clear.hidden=!phrase;
      const found=tokens.length?cases.filter(item=>tokens.every(token=>norm(item.body).includes(token))) : [];
      for(const item of found.slice(0,6)){
        const li=document.createElement("li"), link=document.createElement("a"), snippet=document.createElement("p");
        link.href="#"+encodeURIComponent(item.id);
        link.textContent=item.label;
        const body=norm(item.body);
        const first=body.indexOf(tokens[0]);
        const start=Math.max(0,first-36);
        const end=Math.min(item.body.length,start+145);
        snippet.textContent=(start>0?"…":"")+item.body.slice(start,end)+(end<item.body.length?"…":"");
        li.append(link,snippet);
        list.append(li);
      }
      list.hidden=!found.length;
      status.textContent=!phrase?"":found.length
        ? (isEnglish?`Matches: ${found.length}. Showing ${Math.min(6,found.length)}.`:`Совпадений: ${found.length}. Показано: ${Math.min(6,found.length)}.`)
        : (isEnglish?"Nothing found in the guide. Try one word.":"В инструкции ничего не найдено. Попробуй одно слово.");
    }
    field.addEventListener("input",renderFind);
    form.addEventListener("submit",event=>{event.preventDefault();renderFind();(list.querySelector("a")||field).focus();});
    clear.addEventListener("click",()=>{field.value="";field.focus();renderFind();});
    list.addEventListener("click",event=>{
      const a=event.target.closest("a");
      const item=cases.find(x=>a?.getAttribute("href")==="#"+encodeURIComponent(x.id));
      if(!item||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      window.requestAnimationFrame(()=>document.getElementById(item.id)?.focus({preventScroll:true}));
    });
    const hash=()=>{try{return decodeURIComponent(window.location.hash.slice(1));}catch(_){return "";}};
    const initialHash=hash();
    if(initialHash.startsWith("guide-passage-")&&cases.some(item=>item.id===initialHash)){
      window.requestAnimationFrame(()=>{
        if(hash()===initialHash)document.getElementById(initialHash)?.scrollIntoView?.({block:"start"});
      });
    }
  }
  addGuideFind();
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
    52: ["Windows", "external-display"], 53: ["watch", "watch-charging"],
    70: ["watch", "watch-wrong-time"],
    69: ["Windows", "pc-touchpad"],
    68: ["Android", "android-data-transfer"],
    65: ["watch", "watch-face-missing"],
    64: ["Windows", "pc-microphone"],
    61: ["Android", "play-download-pending"],
    59: ["watch", "watch-workout-map"],
    57: ["Windows", "pc-bluetooth-audio"],
    58: ["Android", "android-touch"],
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
    const finished = document.createElement("div");
    finished.className = "guide-step-finished";
    finished.hidden = true;
    const finishedTitle = document.createElement("strong");
    finishedTitle.textContent = isEnglish ? "All steps checked" : "Все шаги отмечены";
    const finishedText = document.createElement("p");
    finishedText.textContent = isEnglish ? "Still not working? Try the additional checks." : "Проблема осталась? Посмотри дополнительные проверки.";
    const finishedLink = document.createElement("a");
    const moreChecks = article.querySelector("#more-checks, .guide-details[id]");
    finishedLink.href = moreChecks ? "#" + moreChecks.id : "diagnostics.html";
    finishedLink.textContent = moreChecks
      ? (isEnglish ? "What else to check" : "Что ещё проверить")
      : (isEnglish ? "Open diagnostics" : "Открыть диагностику");
    finished.append(finishedTitle, finishedText, finishedLink);
    const lastItem = stepItems[stepItems.length - 1];
    (lastItem.tagName === "LI" ? lastItem.parentElement : lastItem).after(finished);
    const focusedCopy = isEnglish
      ? { open:"One step at a time", close:"Close step view", back:"Previous step", next:"Next step",
          original:"Go to the full step", checked:"Checked", pending:"Not checked",
          mark:"Mark and continue", markLast:"Mark this step", markUndo:"Uncheck this step",
          count:(n,total)=>`Step ${n} of ${total}`, all:"All steps are checked.",
          detail:"Use this view to work on one check at a time. Links and any tools remain in the full guide." }
      : { open:"По одному шагу", close:"Закрыть режим шагов", back:"Предыдущий шаг", next:"Следующий шаг",
          original:"Перейти к полному шагу", checked:"Отмечен", pending:"Не отмечен",
          mark:"Отметить и дальше", markLast:"Отметить этот шаг", markUndo:"Снять отметку",
          count:(n,total)=>`Шаг ${n} из ${total}`, all:"Все шаги отмечены.",
          detail:"Здесь можно выполнять по одной проверке. Ссылки и встроенные тесты остаются в полной инструкции." };
    const focusMode = document.createElement("section");
    focusMode.className = "guide-step-focus";
    focusMode.id = "guide-step-focus";
    focusMode.hidden = true;
    focusMode.setAttribute("aria-labelledby", "guide-step-focus-title");
    const focusTitle = document.createElement("h3");
    focusTitle.id = "guide-step-focus-title";
    focusTitle.tabIndex=-1;
    const focusCount=document.createElement("span");
    focusCount.className="guide-focus-count";
    const focusState=document.createElement("span");
    focusState.className="guide-focus-state";
    const focusMeta=document.createElement("div");
    focusMeta.className="guide-focus-meta";
    focusMeta.append(focusCount,focusState);
    const focusContent=document.createElement("div");
    focusContent.className="guide-focus-content";
    const focusHint=document.createElement("p");
    focusHint.className="guide-focus-hint";
    focusHint.textContent=focusedCopy.detail;
    const makeFocusButton=(cls,text)=>{
      const btn=document.createElement("button");
      btn.type="button";btn.className=cls;btn.textContent=text;return btn;
    };
    const focusPrevious=makeFocusButton("guide-focus-prev",focusedCopy.back);
    const focusNext=makeFocusButton("guide-focus-next",focusedCopy.next);
    const focusCheck=makeFocusButton("guide-focus-check","");
    const focusOriginal=makeFocusButton("guide-focus-original",focusedCopy.original);
    const focusClose=makeFocusButton("guide-focus-close",focusedCopy.close);
    const focusToggle=makeFocusButton("guide-focus-toggle",focusedCopy.open);
    focusToggle.setAttribute("aria-expanded","false");
    focusToggle.setAttribute("aria-controls",focusMode.id);
    const focusControls=document.createElement("div");
    focusControls.className="guide-focus-controls";
    focusControls.append(focusPrevious,focusNext,focusCheck,focusOriginal,focusClose);
    focusMode.append(focusMeta,focusTitle,focusContent,focusHint,focusControls);
    const focusSteps=stepItems.map((item,index)=>{
      const heading=item.querySelector(":scope > h2,:scope > h3");
      if(!heading) return {title:focusedCopy.count(index+1,stepItems.length),text:[item.textContent.trim()]};
      const panes=[...item.querySelectorAll(":scope > p,:scope > ol,:scope > ul")];
      return {title:heading.textContent.trim().replace(/^\d+[.)]\s*/,""),
        text:panes.map(x=>x.textContent.trim()).filter(Boolean)};
    });
    let focusIndex=0;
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
    function drawFocusStep(moveFocus=false) {
      if (focusMode.hidden) return;
      const step=focusSteps[focusIndex], checked=stepChecks[focusIndex].checked;
      focusCount.textContent=focusedCopy.count(focusIndex+1,stepChecks.length);
      focusState.textContent=stepChecks.every(field=>field.checked)?focusedCopy.all:checked?focusedCopy.checked:focusedCopy.pending;
      focusState.dataset.checked=String(checked);
      focusTitle.textContent=step.title;
      focusContent.replaceChildren();
      step.text.forEach(value=>{const block=document.createElement("p");block.textContent=value;focusContent.append(block);});
      focusPrevious.disabled=focusIndex===0;
      focusNext.disabled=focusIndex===stepChecks.length-1;
      focusCheck.textContent=checked?focusedCopy.markUndo:focusNext.disabled?focusedCopy.markLast:focusedCopy.mark;
      if(moveFocus)focusTitle.focus();
    }
    function closeFocus() {
      focusMode.hidden=true;
      focusToggle.textContent=focusedCopy.open;
      focusToggle.setAttribute("aria-expanded","false");
      focusToggle.focus();
    }
    focusToggle.addEventListener("click",()=>{
      if(!focusMode.hidden){closeFocus();return;}
      focusIndex=Math.max(0,stepChecks.findIndex(check=>!check.checked));
      focusMode.hidden=false;
      focusToggle.textContent=focusedCopy.close;
      focusToggle.setAttribute("aria-expanded","true");
      drawFocusStep(true);
    });
    focusPrevious.addEventListener("click",()=>{if(focusIndex>0){focusIndex--;drawFocusStep(true);}});
    focusNext.addEventListener("click",()=>{if(focusIndex<stepChecks.length-1){focusIndex++;drawFocusStep(true);}});
    focusCheck.addEventListener("click",()=>{
      const advancing=!stepChecks[focusIndex].checked;
      stepChecks[focusIndex].click();
      if(advancing && focusIndex<stepChecks.length-1)focusIndex++;
      drawFocusStep(true);
    });
    focusOriginal.addEventListener("click",()=>{stepChecks[focusIndex].focus();});
    focusClose.addEventListener("click",closeFocus);
    focusMode.addEventListener("keydown",event=>{if(event.key==="Escape"){event.preventDefault();closeFocus();}});
    const renderStepProgress = (prefix = "") => {
      const done = stepChecks.filter(check => check.checked).length;
      stepMeter.value = done;
      resetSteps.disabled = done === 0;
      nextStep.disabled = done === stepChecks.length;
      finished.hidden = done !== stepChecks.length;
      stepChecks.forEach((check,index) => { stepItems[index].classList.toggle("step-is-checked", check.checked); });
      stepStatus.textContent = `${prefix}${prefix ? " " : ""}${copy.count(done, stepChecks.length)}`;
      drawFocusStep();
    };
    readChecks().forEach((checked, index) => { stepChecks[index].checked = checked; });
    renderStepProgress();
    function focusNextUnchecked(instant = false) {
      const first = stepChecks.find(check => !check.checked);
      if (!first) return false;
      first.focus({preventScroll:true});
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      first.closest(".guide-step-item")?.scrollIntoView?.({behavior:instant||reduce?"instant":"smooth",block:"center"});
      return true;
    }
    nextStep.addEventListener("click", () => { focusNextUnchecked(); });
    stepChecks.forEach((check,index) => {
      check.addEventListener("change", () => {
        stepItems[index].classList.toggle("step-check-pulse", check.checked);
        const saved = writeChecks();
        renderStepProgress(saved ? "" : copy.storageError);
      });
      check.addEventListener("animationend", event => {
        if (event.animationName === "step-check-confirm") stepItems[index].classList.remove("step-check-pulse");
      });
    });
    resetSteps.addEventListener("click", () => {
      stepChecks.forEach((check,index) => { check.checked = false; stepItems[index].classList.remove("step-check-pulse"); });
      const saved = writeChecks();
      renderStepProgress(saved ? copy.cleared : copy.storageError);
    });
    window.addEventListener("storage", event => {
      if (event.key !== stepKey && event.key !== null) return;
      readChecks().forEach((checked, index) => { stepChecks[index].checked = checked; stepItems[index].classList.remove("step-check-pulse"); });
      renderStepProgress();
    });
    const actions = document.createElement("div");
    actions.className = "guide-step-actions";
    actions.append(focusToggle,nextStep,resetSteps);
    stepProgress.append(stepTitle, stepMeter, stepStatus, actions);
    const firstStep=stepItems[0];
    (firstStep.tagName==="LI"?firstStep.parentElement:firstStep).before(stepProgress,focusMode);
    function followProgressLink() {
      const hash=window.location.hash;
      if (hash !== "#guide-checklist" && hash !== "#continue-checks") return;
      window.requestAnimationFrame(() => {
        if (window.location.hash !== hash) return;
        // An explicit Continue link opens a local incomplete step, not a step encoded in the URL.
        if (hash === "#continue-checks" && stepChecks.some(check=>check.checked) && focusNextUnchecked(true)) return;
        stepProgress.scrollIntoView?.({behavior:"instant",block:"start"});
      });
    }
    followProgressLink();
    window.addEventListener("hashchange", followProgressLink);

  }
  const noteKey = `techpomoshnik-guide-notes-${currentId}`;
  const noteCopy = isEnglish
    ? { title: "My notes for this guide", label: "Private notes", hint: "Add device details or what you tried. Do not enter passwords, verification codes or sensitive personal information.", copy: "Copy note", copied: "Note copied to clipboard.", copyFailed: "Could not copy automatically. Select and copy the note manually.", clear: "Clear note", empty: "Notes stay in this browser only.", saved: "Note saved on this device.", cleared: "Note cleared.", changed: "Note updated in another tab.", failed: "Could not save the note in this browser." }
    : { title: "Мои заметки к инструкции", label: "Личные заметки", hint: "Запиши модель устройства или что уже пробовал. Не указывай пароли, коды подтверждения и конфиденциальные данные.", copy: "Скопировать заметку", copied: "Заметка скопирована в буфер обмена.", copyFailed: "Не удалось скопировать автоматически. Выдели и скопируй заметку вручную.", clear: "Очистить заметку", empty: "Заметка хранится только в этом браузере.", saved: "Заметка сохранена на этом устройстве.", cleared: "Заметка удалена.", changed: "Заметка обновлена в другой вкладке.", failed: "Не удалось сохранить заметку в этом браузере." };
  const androidNotes = !!document.querySelector('meta[name="techpomoshnik-native-app"][content="true"]');
  if (androidNotes) {
    noteCopy.empty = isEnglish ? "Notes stay on this device inside the app." : "Заметка хранится в приложении на этом устройстве.";
    noteCopy.failed = isEnglish ? "Could not save the note in this app." : "Не удалось сохранить заметку в приложении.";
  }
  const noteSection = document.createElement("section");
  noteSection.className = "guide-notes";
  noteSection.id = "guide-notes";
  noteSection.tabIndex = -1;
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
  // Keep the title and the actual instructions before the optional note editor.
  article.append(noteSection);
  if (lead) {
    const jumps = document.createElement("nav");
    jumps.className = "guide-quick-jumps";
    jumps.setAttribute("aria-label", isEnglish ? "Guide shortcuts" : "Быстрые переходы по инструкции");
    const addJump = (href, text) => {
      const link = document.createElement("a");
      link.href = href;
      link.textContent = text;
      jumps.append(link);
    };
    if (stepItems.length) addJump("#guide-checklist", isEnglish ? "Go to steps" : "К шагам");
    addJump("#guide-notes", isEnglish ? "My notes" : "Мои заметки");
    lead.after(jumps);
  }
  function followNotesLink() {
    if (window.location.hash !== "#guide-notes") return;
    window.requestAnimationFrame(() => {
      if (window.location.hash !== "#guide-notes") return;
      noteSection.focus({preventScroll:true});
      noteSection.scrollIntoView?.({behavior:"instant",block:"start"});
    });
  }
  followNotesLink();
  window.addEventListener("hashchange", followNotesLink);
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
      copy.querySelectorAll(".reading-progress,.guide-contents,.guide-find,.guide-step-progress,.guide-step-finished,.guide-step-focus,.guide-step-checkbox,.guide-notes,.guide-audio,.guide-share,.guide-feedback,.guide-diagnostic-link,.keyboard-check,[data-guide-favorite],.back,button,script,style").forEach(node => node.remove());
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
  const manual = document.createElement("div");
  manual.className = "guide-share-manual";
  manual.hidden = true;
  const manualLabel = document.createElement("label");
  manualLabel.htmlFor = "guide-share-link";
  manualLabel.textContent = isEnglish ? "Link for manual copying" : "Ссылка для ручного копирования";
  const manualField = document.createElement("input");
  manualField.id = "guide-share-link";
  manualField.type = "text";
  manualField.readOnly = true;
  manualField.spellcheck = false;
  manual.append(manualLabel, manualField);
  function currentSection() {
    try {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const target = id && document.getElementById(id);
      // Only authored public headings and result passages have this marker.
      return target && article.contains(target) && target.classList.contains("guide-contents-target") ? target : null;
    } catch (_) { return null; }
  }
  function publicGuideUrl(section) {
    const url = new URL(canonicalUrl || window.location.href);
    url.search = "";
    url.hash = section ? encodeURIComponent(section.id) : "";
    return url.href;
  }
  function syncShareSection() {
    const part = currentSection();
    shareButton.textContent = isEnglish ? (part ? "Share this section" : "Share") :
      (part ? "Поделиться разделом" : "Поделиться");
    copyButton.textContent = isEnglish ? (part ? "Copy section link" : "Copy link") :
      (part ? "Скопировать ссылку на раздел" : "Скопировать ссылку");
    shareText.textContent = isEnglish
      ? (part ? "This link opens the selected public section. It does not include notes or checkmarks." : "Send this page to someone who may find it useful.")
      : (part ? "Ссылка откроет выбранный раздел. Заметки и отметки в неё не входят." : "Отправь ссылку тому, кому эта инструкция может пригодиться.");
    manual.hidden = true;
    shareStatus.textContent = "";
  }
  const copyPageLink = async (targetUrl = publicGuideUrl(currentSection())) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(targetUrl);
      } else {
        const field = document.createElement("textarea");
        field.value = targetUrl;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.append(field);
        field.select();
        let copied = false;
        try { copied = document.execCommand("copy"); }
        finally { field.remove(); }
        if (!copied) throw new Error("Copy command unavailable");
      }
      manual.hidden = true;
      shareStatus.textContent = isEnglish ? "Link copied." : "Ссылка скопирована.";
    } catch (_) {
      manualField.value = targetUrl;
      manual.hidden = false;
      manualField.focus();
      manualField.select();
      shareStatus.textContent = isEnglish
        ? "Could not copy automatically. Copy the selected link."
        : "Не удалось скопировать автоматически. Скопируй выделенную ссылку.";
    }
  };
  shareButton.addEventListener("click", async () => {
    const targetUrl = publicGuideUrl(currentSection());
    if (window.TechPomoshnikAndroid && typeof window.TechPomoshnikAndroid.shareGuide === "function") {
      try {
        window.TechPomoshnikAndroid.shareGuide(guideTitle, targetUrl);
        shareStatus.textContent = isEnglish ? "Share panel opened." : "Открыто меню отправки.";
        return;
      } catch (_) {}
    }
    if (navigator.share) {
      try {
        await navigator.share({ title: guideTitle, text: guideTitle, url: targetUrl });
        shareStatus.textContent = isEnglish ? "Share panel opened." : "Открыто меню отправки.";
      } catch (error) {
        if (error?.name !== "AbortError") await copyPageLink(targetUrl);
      }
    } else await copyPageLink(targetUrl);
  });
  copyButton.addEventListener("click", () => { void copyPageLink(); });
  window.addEventListener("hashchange",syncShareSection);
  syncShareSection();
  shareActions.append(shareButton, copyButton, printButton);
  share.append(shareTitle, shareText, shareActions, shareStatus, manual);
  article.append(share);

  // Recommendations are selected by symptom, next check, or preventive step,
  // not file order. Each list may include useful guides from another device.
  const relatedByGuide = {
    1:[15,8,21], 2:[4,11,23], 3:[14,36,16], 4:[22,31,11],
    5:[34,18,35], 6:[20,18,7], 7:[33,34,18], 8:[40,1,15],
    9:[41,24,28], 10:[21,49,23], 11:[17,4,21], 12:[21,13,11],
    13:[21,12,24], 14:[3,16,36], 15:[1,8,21], 16:[21,14,3],
    17:[23,11,49], 18:[5,7,34], 19:[24,36,33], 20:[6,24,9],
    21:[10,13,12], 22:[31,4,41], 23:[17,10,49], 24:[20,9,13],
    25:[23,17,4], 26:[42,28,43], 27:[44,43,9], 28:[9,42,45],
    29:[50,47,30], 30:[48,47,49], 31:[39,37,22], 32:[48,49,35],
    33:[7,34,18], 34:[5,31,39], 35:[49,30,32], 36:[3,14,35],
    37:[31,39,34], 38:[18,33,24], 39:[31,37,34], 40:[8,1,15],
    41:[9,22,45], 42:[26,28,43], 43:[44,28,27], 44:[27,43,42],
    45:[9,41,28], 46:[42,28,26], 47:[29,50,48], 48:[30,47,50],
    49:[10,35,32], 50:[47,29,30],
    // BEGIN EXTENDED GUIDE LINKS
    51:[22,4,37],
    52:[18,38,6],
    53:[42,28,46],
    54:[37,31,51],
    55:[15,17,6],
    56:[20,36,3],
    57:[20,6,13],
    58:[12,2,51],
    59:[45,26,24],
    60:[31,37,54],
    61:[3,7,55],
    62:[55,12,52],
    63:[2,51,25],
    64:[13,55,57],
    65:[27,44,42],
    66:[38,54,18],
    67:[2,63,26],
    68:[22,25,51],
    69:[38,66,18],
    70:[9,41,65],
    71:[25,58,67],
    72:[52,18,38],
    73:[65,26,40],
    74:[71,2,58],
    75:[52,72,5],
    76:[26,42,73],
    77:[3,14,16],
    78:[57,6,56],
    79:[9,41,65],
    80:[13,14,20],
    81:[18,52,63],
    82:[28,53,76],
    83:[84,51,54],
    84:[83,18,51],
    85:[71,74,58],
    86:[79,45,43],
    87:[11,4,63],
    88:[89,33,81],
    89:[88,31,50],
    90:[17,49,60],
    91:[52,72,75],
    92:[2,4,54],
    93:[5,75,81],
    94:[14,21,48],
    95:[5,81,93],
    96:[14,77,56],
    97:[52,88,91],
    98:[79,86,8],
    99:[21,22,68],
    100:[36,70,93],
    101:[11,38,61]
    // END EXTENDED GUIDE LINKS
  };
  // BEGIN RELATED GUIDE PREVIEWS
  const relatedPreviews = {
    ru: {
      1: ["Не приходят уведомления на Android", "Проверь разрешения, каналы уведомлений, режимы тишины и ограничения фоновой работы."],
      2: ["Телефон быстро разряжается", "Найди приложения и настройки, которые расходуют больше энергии."],
      3: ["Не подключается Wi‑Fi", "Проверь телефон, сеть и роутер по порядку, не сбрасывая настройки сразу."],
      4: ["Как освободить место на смартфоне", "Найди крупные файлы и безопасно освободи память, сохранив важные данные."],
      5: ["Windows работает медленно", "Проверь автозагрузку, свободное место и нагрузку на компьютер безопасными средствами."],
      6: ["В Windows пропал звук", "Проверь устройство вывода, громкость, микшер и средство устранения неполадок."],
      7: ["Обновление Windows не устанавливается", "Проверь интернет, свободное место, перезагрузку и штатное средство устранения неполадок."],
      8: ["Часы не получают уведомления", "Проверь соединение с телефоном, разрешения приложения-компаньона и настройки уведомлений."],
      9: ["Часы не подключаются к телефону", "Проверь Bluetooth, заряд, расстояние и официальное приложение часов."],
      10: ["Как проверить подозрительное приложение", "Проверь источник установки, разработчика, отзывы и запрашиваемые разрешения."],
      100: ["Сбиваются дата, время или часовой пояс в Windows", "Отличи неверный часовой пояс от сбоя синхронизации и сброса часов после выключения."],
      101: ["На Android не появляется экранная клавиатура Gboard", "Восстанови ввод без сброса телефона и не перепутай ошибку одного приложения с общей."],
      11: ["Приложение постоянно закрывается", "Проверь обновления, свободное место, кэш и совместимость приложения."],
      12: ["Камера не запускается", "Проверь разрешения и не занято ли приложение камеры другим приложением."],
      13: ["Микрофон не работает в приложении", "Проверь системное разрешение и настройки самого приложения."],
      14: ["Мобильный интернет не работает", "Проверь передачу данных, сигнал сети и настройки оператора."],
      15: ["Уведомления приходят без звука", "Проверь звук уведомлений, канал приложения и режимы тишины."],
      16: ["Геолокация работает неправильно", "Проверь разрешения, точность определения местоположения и настройки геолокации."],
      17: ["Как обновить приложения безопасно", "Устанавливай обновления через официальный магазин приложений."],
      18: ["Как посмотреть характеристики компьютера", "Узнай модель процессора, объём памяти и версию Windows штатными средствами."],
      19: ["Принтер не печатает", "Проверь подключение, очередь печати и выбранный принтер."],
      20: ["Наушники не подключаются по Bluetooth", "Проверь режим сопряжения и список сохранённых устройств."],
      21: ["Проверить разрешения приложений", "Проверь, каким приложениям разрешён доступ к камере, микрофону, геолокации и другим данным."],
      22: ["Перенести фотографии на новый телефон", "Перенеси фотографии с помощью официального инструмента производителя или проверенной резервной копии."],
      23: ["Проверить обновления безопасности Android", "Узнай дату последнего обновления безопасности и проверь наличие новых обновлений системы."],
      24: ["Улучшить стабильность Bluetooth", "Проверь расстояние, заряд, помехи и сохранённые подключения, если Bluetooth работает с перебоями."],
      25: ["Найти модель телефона и версию Android", "Узнай точную модель устройства, версию Android и сведения, которые нужны для поиска совместимых инструкций."],
      26: ["Как продлить работу умных часов", "Настрой функции, которые расходуют заряд, не отключая важные оповещения."],
      27: ["Как установить приложение на Wear OS", "Используй магазин приложений непосредственно на часах."],
      28: ["Как перезапустить умные часы", "Обычная перезагрузка может помочь при временных сбоях."],
      29: ["Как придумать надёжный пароль", "Создай уникальный пароль для каждого важного аккаунта."],
      30: ["Как распознать подозрительное письмо", "Проверь отправителя, ссылки и неожиданные вложения."],
      31: ["Как сделать резервную копию важных файлов", "Сохрани документы и фотографии так, чтобы восстановить их при потере или поломке устройства."],
      32: ["Как безопасно пользоваться удалённой помощью", "Защити личные данные, прежде чем разрешать удалённое подключение к компьютеру или телефону."],
      33: ["Как исправить ошибку обновления Windows", "Проверь код ошибки, подключение, свободное место и встроенное средство устранения неполадок."],
      34: ["Найти крупные файлы и проверить свободное место в Windows", "Проверь, что занимает место на диске, и освободи его без удаления важных данных."],
      35: ["Как запустить проверку безопасности Windows", "Проверь состояние защиты и запусти сканирование компьютера встроенными средствами Windows."],
      36: ["Сайт не открывается: что проверить", "Проверь адрес, интернет, браузер и доступность самого сайта."],
      37: ["Как безопасно извлечь USB-накопитель", "Заверши копирование и используй безопасное извлечение в Windows."],
      38: ["На клавиатуре печатаются неправильные символы", "Проверь язык ввода, раскладку, Num Lock и специальные клавиши."],
      39: ["Как восстановить файл из Корзины Windows", "Верни удалённый файл и проверь резервные копии."],
      40: ["Как настроить уведомления на умных часах", "Выбери приложения, от которых часы должны получать уведомления, и настрой приватность."],
      41: ["Как подключить умные часы к новому телефону", "Подготовь резервные копии и используй официальное приложение производителя для переноса или повторной настройки."],
      42: ["Почему быстро разряжаются умные часы", "Проверь экран, соединения, приложения и статистику расхода заряда."],
      43: ["Как обновить систему Wear OS на часах", "Проверь системные обновления и обновления приложений через настройки и Google Play."],
      44: ["Как обновить или удалить приложение на Wear OS", "Управляй установленными приложениями часов через Google Play."],
      45: ["Данные активности не синхронизируются с телефоном", "Проверь соединение, разрешения приложения-компаньона и учётную запись."],
      46: ["Как безопасно очистить умные часы", "Очисти корпус, экран и ремешок с учётом рекомендаций производителя."],
      47: ["Как защитить аккаунт после утечки пароля", "Смени скомпрометированный пароль, проверь активные сеансы и усили защиту входа."],
      48: ["Как распознать мошенническое SMS или сообщение в мессенджере", "Проверь отправителя, ссылки и просьбы срочно сообщить код или перевести деньги."],
      49: ["Как безопасно скачивать программы", "Скачивай приложения из официальных магазинов и с проверенных сайтов разработчиков."],
      50: ["Как включить двухэтапную проверку аккаунта", "Добавь второй способ подтверждения входа, чтобы защитить учётную запись."],
      51: ["Компьютер не видит телефон по USB", "Проверь кабель с передачей данных, разблокировку Android и режим USB, а затем безопасно скопируй файлы."],
      52: ["Windows не видит второй монитор", "Проверь питание монитора, выбранный вход, кабель и настройки нескольких экранов в Windows."],
      53: ["Умные часы не заряжаются или не включаются", "Различи плохой контакт с док-станцией, разряженные часы и чёрный экран без сброса устройства."],
      54: ["Windows не видит флешку или просит её отформатировать", "Проверь, где виден USB-накопитель и что означает RAW, не форматируя носитель с важными файлами."],
      55: ["Браузер не видит камеру или микрофон", "Отличи запрет конкретного сайта от системных разрешений и проверь, какое устройство выбрано для звонка."],
      56: ["На ноутбуке нет Wi-Fi, хотя телефон подключается", "Проверь один и тот же Wi-Fi на телефоне и ноутбуке, чтобы отличить сбой Windows от проблемы домашней сети."],
      57: ["Bluetooth-наушники подключены, но Windows не выводит звук", "Проверь, куда Windows отправляет звук, почему молчит только одно приложение и отчего звук ухудшается в звонке."],
      58: ["Android пропускает касания или нажимает сам", "Сравни сетку касаний, работу без зарядки и поведение в разных приложениях, не стирая данные."],
      59: ["Часы записали тренировку, но на карте нет маршрута", "Отличи потерю GPS от проблемы с синхронизацией и проверь короткую прогулку без общего сброса часов."],
      60: ["Как проверить скачанный файл по SHA-256", "Сверь контрольную сумму с данными издателя, не открывая файл и не отправляя его онлайн."],
      61: ["Google Play завис на ожидании скачивания", "Проверь сеть, очередь и свободное место, прежде чем очищать данные или менять аккаунт."],
      62: ["Веб-камера Windows показывает чёрный экран", "Проверь шторку и освещение, отличи сбой камеры от проблем с доступом в одном приложении."],
      63: ["Телефон Android не заряжается или зарядка прерывается", "Сравни розетку, кабель и адаптер по одному. Различи отсутствие зарядки, перегрев и ограничение до 80%."],
      64: ["В Windows не слышно микрофон или звук слишком тихий", "Проверь системный индикатор входа, выбранный микрофон и доступ для конкретной программы."],
      65: ["На Wear OS не получается добавить циферблат", "Проверь, установлен ли циферблат на часах, есть ли он в списке и совместим ли он с моделью."],
      66: ["Мышь делает двойной клик вместо одного", "Сравни одиночные нажатия, настройку Проводника и поведение другой мыши. Не меняй скорость наугад."],
      67: ["Как сравнить расход батареи Android до и после изменения", "Сделай два сравнимых замера процента и времени. Отличи заметное изменение от округления."],
      68: ["Как перенести приложения и данные на новый Android", "Начни перенос штатным мастером, проверь кабель и отдельно сверь чаты, входы и файлы."],
      69: ["Тачпад ноутбука Windows не двигает курсор или не нажимает", "Отличи отключённый тачпад от проблем с жестами, настройкой мыши и общим зависанием."],
      70: ["Часы Wear OS показывают неправильное время или часовой пояс", "Сверь время на телефоне и часах. Отличи неправильный часовой пояс от формата 12/24 часа."],
      71: ["Мелкий текст на Android: как увеличить шрифт и кнопки", "Настрой размер шрифта, масштаб интерфейса или только одно приложение. Проверь результат и узнай, как вернуть прежний вид."],
      72: ["Мелкий текст в Windows 11: размер шрифта, масштаб и контраст", "Сделай текст или весь интерфейс крупнее без снижения разрешения. Сравни результат на нужном мониторе."],
      73: ["Мелкий текст на Wear OS: как сделать уведомления читаемыми", "Сравни шрифт уведомлений, циферблат и яркость. Измени параметр, который мешает читать."],
      74: ["Экран Android гаснет слишком быстро или не гаснет: настройка тайм-аута", "Найди время отключения экрана. Отличи настройку телефона от поведения видео, заставки и экрана блокировки."],
      75: ["Экран Windows 11 гаснет слишком быстро: отключение дисплея и сон", "Настрой отдельно время выключения экрана и перехода компьютера в сон. Проверь питание от батареи и розетки."],
      76: ["Экран Wear OS быстро гаснет или не просыпается от движения", "Различи тайм-аут яркого экрана, тусклый циферблат и пробуждение при поднятии запястья."],
      77: ["Android подключён к Wi-Fi, но интернета нет", "Проверь, проблема в телефоне, отдельном приложении или в самой сети. Не начинай со сброса настроек."],
      78: ["В Windows звук в Bluetooth-наушниках становится глухим во время звонка", "Сравни звук до и во время звонка, проверь выбранный микрофон и выясни, что меняется именно в режиме гарнитуры."],
      79: ["Часы Wear OS постоянно теряют связь с телефоном", "Отличи разрыв Bluetooth от задержки уведомлений или синхронизации, не разрывая сопряжение."],
      80: ["В звонке на Android не слышно собеседника", "Проверь громкость разговора, громкую связь и вывод на Bluetooth. Отличи проблему со звуком телефона от сбоя связи."],
      81: ["Ноутбук Windows подключён к питанию, но не заряжается", "Отличи лимит заряда от слишком слабого адаптера, кабеля или проблемы с батареей."],
      82: ["Экран часов Wear OS не реагирует на касания", "Отличи режим блокировки, зависшее приложение и участок экрана, который пропускает касания."],
      83: ["Arduino IDE не открывает COM-порт ESP32 или ESP8266", "Различи исчезнувший порт, занятый порт и Cannot configure port. Проверь USB и драйвер без стирания платы."],
      84: ["ESP32 вместо ESP32-S2: ошибка Wrong chip argument", "Узнай, почему esptool видит другой чип, и выбери точное семейство платы в Arduino IDE."],
      85: ["На Android не работает автоповорот экрана", "Проверь блокировку ориентации и отличи ограничение одного приложения от сбоя поворота во всей системе."],
      86: ["Часы Wear OS не подключаются к Wi-Fi без телефона", "Отличи связь с телефоном по Bluetooth от собственного подключения часов к Wi-Fi. Проверь сохранённую сеть без сброса."],
      87: ["Android перезагружается сам или застрял на логотипе", "Отличи сбой приложения, зажатую кнопку и цикл на логотипе. Начни с действий, которые не стирают файлы."],
      88: ["Windows 11 не загружается: «Автоматическое восстановление»", "Узнай, когда уместно «Восстановление при загрузке» и что делать, если Windows просит ключ BitLocker."],
      89: ["Windows просит ключ восстановления BitLocker", "Отличи идентификатор от 48-значного ключа, найди свою копию и не рискуй зашифрованными файлами."],
      90: ["APK не устанавливается: конфликт пакета или ошибка обновления", "Отличи несовместимую подпись, старую версию и повреждённую загрузку. Сохрани данные до удаления."],
      91: ["Монитор в Windows 11 работает на 60 Гц вместо 120 или 144 Гц", "Проверь частоту выбранного экрана в Windows. Отличи настройку монитора от FPS игры или браузера."],
      92: ["Android обнаружил влагу в USB-C и не заряжается", "Что делать при значке капли или сообщении «Жидкость или мусор в USB-порту». Не пытайся обойти блокировку."],
      93: ["Windows сам выходит из сна: как найти причину пробуждения", "Отличи пробуждение от мыши, док-станции или таймера обслуживания. Сначала собери факты, потом меняй одну настройку."],
      94: ["На Android не отправляются SMS или зависают RCS-сообщения", "Отличи отказ обычных SMS от проблемы RCS и не потеряй переписку при проверке."],
      95: ["Как проверить износ батареи ноутбука Windows 11", "Создай локальный battery report и отличи уменьшение ёмкости от высокого расхода энергии."],
      96: ["Точка доступа Android подключается, но интернета нет", "Проверь мобильные данные, ограничения оператора и настройки ноутбука без сброса сети."],
      97: ["После входа в Windows чёрный экран и виден курсор", "Отличи зависший рабочий стол от проблемы дисплея до сбросов и переустановки."],
      98: ["На Wear OS не работает голосовой ввод или микрофон", "Сравни диктовку, голосового помощника и звонки, не сбрасывая часы."],
      99: ["Приложение Android не видит фото: доступ только к выбранным", "Открой нужное фото через системный выбор, не выдавая доступ ко всей галерее."],
    },
    en: {
      1: ["Android notifications are not showing", "Check app permissions, notification channels, Do Not Disturb and background battery limits."],
      2: ["Android battery drains too quickly", "Find apps and settings that may be using more power than expected."],
      3: ["Android will not connect to Wi-Fi", "Check the phone, network and router in order before resetting anything."],
      4: ["Free up storage on an Android phone", "Find large files and safely free space without losing important data."],
      5: ["Windows PC feels slow", "Check startup apps, free space and system load using built-in Windows tools."],
      6: ["Fix missing sound in Windows", "Check the output device, volume mixer and Windows audio troubleshooter."],
      7: ["Fix a Windows update that will not install", "Check your connection, storage, restart state and the built-in Windows Update troubleshooter."],
      8: ["Smartwatch notifications are missing", "Check the phone connection, companion-app permissions and notification settings."],
      9: ["Smartwatch will not pair with a phone", "Check Bluetooth, battery, distance and the watch maker's official companion app."],
      10: ["How to spot a suspicious app", "Review the installation source, developer, reviews and requested permissions."],
      100: ["Windows shows the wrong time, date or time zone", "Distinguish a wrong time zone from failed syncing and a clock that resets after shutdown."],
      101: ["Gboard or the on-screen keyboard does not appear on Android", "Recover typing without resetting the phone and separate one app’s failure from a system-wide one."],
      11: ["Apps keep crashing on Android", "Check updates, available storage, cache and app compatibility."],
      12: ["Fix an Android camera that will not open", "Check camera permissions and whether another app may be using the camera."],
      13: ["Fix microphone access in an Android app", "Check the app's microphone permission and its own audio settings."],
      14: ["Fix mobile data that will not work on Android", "Check mobile data, network signal and your carrier's service settings."],
      15: ["Fix Android notifications that arrive without sound", "Check notification volume, the app's notification category and silent modes."],
      16: ["Fix inaccurate location on Android", "Check app permissions, location accuracy and device settings."],
      17: ["Update Android apps safely", "Install updates through official app stores and verify app details."],
      18: ["Check your Windows PC specifications", "Find your processor, memory, graphics adapter and Windows version."],
      19: ["Fix a printer that will not print", "Check the connection, print queue and selected printer in Windows."],
      20: ["Fix Bluetooth headphones that will not connect", "Check pairing mode and saved devices in Windows."],
      21: ["Review app permissions", "Review camera, microphone, location and file access, and limit permissions to what each app needs."],
      22: ["Move photos to a new phone", "Transfer photos with the phone maker’s setup tool or a trusted backup, then verify the files before erasing the old phone."],
      23: ["Check Android security updates", "Find the Android security patch date and check for system updates through Settings."],
      24: ["Improve Bluetooth stability", "Troubleshoot Bluetooth dropouts by checking distance, battery, saved pairings and updates."],
      25: ["Find your phone model and version", "Find your exact phone model and Android version without sharing unique device identifiers."],
      26: ["Extend your smartwatch battery life", "Adjust power-hungry features without missing the alerts that matter."],
      27: ["Install an app on Wear OS", "Find compatible watch apps in Google Play on the watch."],
      28: ["Restart a smartwatch safely", "A normal restart can resolve temporary watch glitches."],
      29: ["Create a strong, unique password", "Use a different password for every important account."],
      30: ["Spot a suspicious email", "Check the sender, links and unexpected attachments before taking action."],
      31: ["Back up important files safely", "Keep copies of documents and photos so you can recover them if a device is lost or damaged."],
      32: ["Use remote support safely", "Protect your private information before allowing someone to access your computer or phone remotely."],
      33: ["Fix a Windows Update error", "Check the error code, connection, available storage and the built-in Windows Update troubleshooter."],
      34: ["Find large files and review storage in Windows", "See what is using disk space and free it without deleting important data."],
      35: ["Run a Windows Security scan", "Use the built-in Windows Security app to check protection status and scan your PC."],
      36: ["A website will not load: what to check", "Check the web address, internet connection, browser and whether the service is available."],
      37: ["Safely eject a USB drive", "Finish file transfers and use Windows' safe removal option before unplugging storage."],
      38: ["Your keyboard types the wrong characters", "Check the input language, keyboard layout, Num Lock and accessibility keys."],
      39: ["Restore a file from the Windows Recycle Bin", "Recover a deleted file while it is still in the Recycle Bin, and check backups if it is not there."],
      40: ["Choose which apps notify your smartwatch", "Choose which apps can send alerts to your watch and review notification privacy."],
      41: ["Pair a smartwatch with a new phone", "Back up what you can and use the watch maker's official app to transfer or set up the connection."],
      42: ["Understand smartwatch battery drain", "Review the display, connectivity, apps and battery-usage information."],
      43: ["Update Wear OS on your smartwatch", "Check for system updates and app updates through Settings and Google Play."],
      44: ["Update or uninstall an app on Wear OS", "Manage installed watch apps through Google Play."],
      45: ["Fix activity data that will not sync", "Check the connection, companion-app permissions and the account used for syncing."],
      46: ["Clean a smartwatch safely", "Clean the case, screen and strap according to the manufacturer's care instructions."],
      47: ["Secure an account after a password leak", "Change the exposed password, review active sessions and strengthen sign-in protection."],
      48: ["Recognise scam texts and messaging-app messages", "Check the sender, links and urgent requests for codes or money."],
      49: ["Download software safely", "Get apps from official stores and verified software publishers."],
      50: ["Secure an account with two-step verification", "Add a second sign-in check to make your account harder to access without permission."],
      51: ["Computer does not see your Android phone over USB", "Check the data cable, unlock Android, switch the USB mode and copy a test file safely."],
      52: ["Windows does not detect a second monitor", "Check monitor power, the selected input and cable, then verify the multiple-display settings in Windows."],
      53: ["Smartwatch won’t charge or turn on", "Tell apart a poor charging-dock connection, a flat watch and a blank display without resetting the device."],
      54: ["Windows cannot see a USB drive or asks to format it", "Check where Windows can see the drive and what RAW means without formatting important files."],
      55: ["Your browser cannot access the camera or microphone", "Separate a site permission from a system setting and check which camera or microphone the call is using."],
      56: ["Your laptop has no Wi-Fi even though your phone connects", "Compare the same Wi-Fi network on both devices to tell a Windows issue from a home network problem."],
      57: ["Bluetooth headphones connect but Windows plays no sound", "Check the selected output, single-app audio and why headphones can sound different in a call."],
      58: ["Android misses touches or taps by itself", "Compare a touch grid, operation while unplugged and different apps without erasing data."],
      59: ["Your watch saved a workout but there is no route map", "Separate a GPS recording problem from sync and try a short outdoor test without resetting the watch."],
      60: ["Verify a downloaded file with SHA-256", "Compare a checksum with the publisher’s value without opening the file or uploading it."],
      61: ["A Google Play download is stuck on Pending", "Check the queue, connection and available space before clearing data or changing accounts."],
      62: ["The Windows webcam shows a black picture", "Check the shutter and lighting and tell one app’s permission problem from a camera problem."],
      63: ["An Android phone won’t charge or charging keeps stopping", "Compare the outlet, cable and adapter one at a time. Tell a power problem from heat or a charge limit."],
      64: ["Your Windows microphone is silent or too quiet", "Check the system input meter, selected microphone and permission for the affected app."],
      65: ["A new watch face will not appear on Wear OS", "Check which device installed the face, whether it appears on the watch, and whether it is compatible."],
      66: ["Your mouse double-clicks when you press once", "Compare separate presses, File Explorer settings and another mouse before changing double-click speed."],
      67: ["Compare Android battery drain before and after a change", "Take two comparable readings and tell a useful difference from charge-percentage rounding."],
      68: ["Move apps and data to a new Android phone", "Use the official setup flow, check the cable, and verify chats, sign-ins and important files separately."],
      69: ["Your Windows laptop touchpad does not move or click", "Tell a disabled touchpad from a gesture setting, an external-mouse option or a frozen PC."],
      70: ["A Wear OS watch shows the wrong time or time zone", "Compare the phone and watch. Distinguish a wrong time zone from the 12- or 24-hour format."],
      71: ["Small Android text: make font and buttons easier to see", "Adjust text size, display size or a single app, then compare and undo the change if needed."],
      72: ["Small Windows 11 text: text size, display scale and contrast", "Make text or the whole interface larger without lowering resolution. Compare the result on the affected monitor."],
      73: ["Small Wear OS text: make watch notifications readable", "Compare notification text, your watch face and display brightness. Change the setting that actually helps."],
      74: ["Android screen times out too soon or stays on", "Find Android’s screen timeout and distinguish it from app behavior, the screen saver and the lock screen."],
      75: ["Windows 11 screen turns off too soon: display and sleep timeouts", "Set separate display and sleep timeouts. Test the applicable setting on battery power or while plugged in."],
      76: ["Wear OS screen goes dark too soon or will not wake with a gesture", "Distinguish the bright-screen timeout, the dim watch face and raise-to-wake behavior."],
      77: ["Android is connected to Wi-Fi but has no internet", "Work out whether the problem is the phone, a single app or the network before resetting settings."],
      78: ["Bluetooth headphones sound muffled during Windows calls", "Compare playback before and during a call, then test a different input without changing your headphones."],
      79: ["Wear OS watch keeps disconnecting from its phone", "Tell a lost Bluetooth connection apart from delayed notifications or sync without unpairing the watch."],
      80: ["Cannot hear the caller on Android", "Check call volume, speakerphone, and Bluetooth output. Distinguish phone audio from a connection issue."],
      81: ["Windows laptop is plugged in but not charging", "Distinguish a charge limit from an underpowered adapter, a cable problem, or a battery issue."],
      82: ["Wear OS watch touchscreen does not respond", "Distinguish a touch lock, a frozen app, and a section of the display that misses touches."],
      83: ["Arduino IDE cannot open an ESP32 or ESP8266 COM port", "Distinguish a missing or busy port from Cannot configure port. Check USB and the right driver without erasing the board."],
      84: ["ESP32 instead of ESP32-S2: Wrong chip argument", "Work out why esptool identifies a different chip and select the correct board family in Arduino IDE."],
      85: ["Android screen does not auto-rotate", "Check orientation lock and distinguish a single app’s orientation from a system-wide rotation problem."],
      86: ["Wear OS watch will not join Wi-Fi without its phone", "Separate the Bluetooth phone connection from the watch’s own Wi-Fi. Check a saved network without a reset."],
      87: ["Android keeps restarting or stays on the boot logo", "Distinguish an app crash from a stuck button or a boot loop. Start without erasing any files."],
      88: ["Windows 11 will not start: Automatic Repair", "Find Startup Repair and know when to stop for a BitLocker recovery key rather than resetting."],
      89: ["Windows asks for a BitLocker recovery key", "Distinguish the key ID from the 48-digit recovery key, look for your copy, and protect encrypted files."],
      90: ["Android APK will not install: package conflict or failed update", "Distinguish a signing mismatch, older version or bad download. Keep your data before removing any app."],
      91: ["A Windows 11 monitor is stuck at 60 Hz instead of 120 or 144 Hz", "Check the selected display in Windows and distinguish refresh rate from a game or browser frame rate."],
      92: ["Android detects liquid in the USB-C port and will not charge", "Respond safely to a water drop icon or a USB liquid or debris alert. Do not override the warning."],
      93: ["Windows wakes from sleep on its own: find the wake source", "Distinguish a mouse, dock or scheduled wake timer. Collect evidence before changing one setting at a time."],
      94: ["Android cannot send SMS or RCS messages are stuck", "Tell an ordinary SMS failure from an RCS problem without deleting conversations."],
      95: ["How to check laptop battery wear in Windows 11", "Generate a local battery report and separate lost capacity from heavy power use."],
      96: ["Android hotspot connects but has no internet", "Separate a mobile data or plan problem from a hotspot or computer problem without resetting the network."],
      97: ["Windows shows a black screen with a cursor after sign-in", "Separate a stalled desktop from a display problem before considering a reset."],
      98: ["Wear OS voice typing or microphone does not work", "Compare dictation, the assistant and calls without resetting the watch."],
      99: ["Android app cannot see photos with selected access", "Choose the photo through the system picker without giving an app your whole gallery."],
    },
  };
  // END RELATED GUIDE PREVIEWS
  const previews = relatedPreviews[isEnglish ? "en" : "ru"];
  const recommendations = (relatedByGuide[currentId] || []).filter(id => id !== currentId && previews[id]);
  if (!recommendations.length) return;
  const section = document.createElement("section");
  section.className = "related-guides";
  section.setAttribute("aria-labelledby", "related-guides-title");
  const heading = document.createElement("h2");
  heading.id = "related-guides-title";
  heading.textContent = isEnglish ? "Related guides" : "Похожие инструкции";
  const grid = document.createElement("div");
  grid.className = "related-guides-grid";
  section.append(heading, grid);
  recommendations.forEach(id => {
    const [title, description] = previews[id];
    const card = document.createElement("article");
    card.className = "related-guide-card";
    const link = document.createElement("a");
    link.href = "guide-" + String(id).padStart(2, "0") + ".html";
    link.textContent = title;
    const desc = document.createElement("p");
    desc.textContent = description;
    card.append(link, desc);
    grid.append(card);
  });
  article.insertAdjacentElement("afterend", section);
})();
