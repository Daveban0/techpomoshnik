(() => {
  "use strict";
  const GUIDE_TOTAL = 101; // synced with guide inventory
  const english = document.documentElement.lang === "en";
  const button = document.getElementById("installSite");
  const status = document.getElementById("installStatus");
  const offlineButton = document.getElementById("downloadOfflineGuides");
  const cancelOfflineButton = document.getElementById("cancelOfflineGuides");
  const removeOfflineButton = document.getElementById("removeOfflineGuides");
  const offlineStatus = document.getElementById("offlineLibraryStatus");
  const offlineLanguage = document.getElementById("offlineLibraryLanguage");
  const selectedPack = () => offlineLanguage?.value || "all";
  const setPackBusy = busy => { if (offlineLanguage) offlineLanguage.disabled = busy; };

  let installPrompt = null;

  const messages = english
    ? {
        install: "Install Tech Helper",
        installed: "Tech Helper is already installed.",
        done: "Installation started. Finish the prompt from your browser.",
        dismissed: "Installation was cancelled.",
        ios: "In Safari, tap Share, then choose Add to Home Screen.",
        browser: "Open your browser menu and choose Install app or Add to Home screen.",
        unsupported: "This browser does not support installation. You can still use the site offline after opening pages once while online."
      }
    : {
        install: "Установить TechПомощник",
        installed: "TechПомощник уже установлен.",
        done: "Установка начата. Заверши её в окне браузера.",
        dismissed: "Установка отменена.",
        ios: "В Safari нажми «Поделиться», затем «На экран Домой».",
        browser: "Открой меню браузера и выбери «Установить приложение» или «Добавить на главный экран».",
        unsupported: "Этот браузер не поддерживает установку. Посещённые страницы всё равно будут доступны без сети."
      };

  const offlineMessages = english
    ? {
        start: "Downloading the selected guide library for offline use…",
        ready: (cached, total) => `Selected pack: ${cached} of ${total} pages saved.`,
        progress: (done, total) => `Checked ${done} of ${total} pages…`,
        stopping: "Stopping the download…",
        cancelled: (cached, total) => `Download stopped. ${cached} of ${total} pages are kept for offline use. Run the download again to continue.`,
        complete: (cached, total) => `Offline library ready: ${cached} of ${total} pages saved.`,
        partial: (cached, total) => `Saved ${cached} of ${total} pages. Reconnect and try again to download the remaining pages.`,
        unavailable: "Offline saving is not available in this browser. Install the site or open pages while online.",
        connection: "Connect to the internet before downloading the offline library.",
        busy: "An offline pack is downloading in another tab. Finish it there or try again in a moment.",
        failed: "The download could not start. Reload the page and try again.",
        timeout: "The download is taking too long. Check your connection and try again.",
        remove: "Remove selected offline pack",
        removeStart: "Removing the downloaded library…",
        removed: count => `Removed ${count} offline pages.`,
        none: "There is no downloaded library to remove.",
        clearFailed: "Could not remove the offline library. Reload and try again."
      }
    : {
        start: "Загружаем выбранный пакет инструкций…",
        ready: (cached, total) => `Выбранный пакет: сохранено ${cached} из ${total} страниц.`,
        progress: (done, total) => `Проверено страниц: ${done} из ${total}…`,
        stopping: "Останавливаем загрузку…",
        cancelled: (cached, total) => `Загрузка остановлена. Сохранено ${cached} из ${total} страниц. Нажми «Сохранить библиотеку», чтобы продолжить.`,
        complete: (cached, total) => `Библиотека готова: сохранено ${cached} из ${total} страниц.`,
        partial: (cached, total) => `Сохранено ${cached} из ${total} страниц. Подключись к интернету и повтори загрузку недостающих страниц.`,
        unavailable: "Этот браузер не поддерживает офлайн-загрузку. Установи сайт или открывай страницы при подключении к интернету.",
        connection: "Для загрузки библиотеки подключись к интернету.",
        busy: "В другой вкладке загружается офлайн-пакет. Дождись окончания или останови загрузку в той вкладке.",
        failed: "Не удалось начать загрузку. Обнови страницу и попробуй снова.",
        timeout: "Загрузка выполняется слишком долго. Проверь подключение и попробуй снова.",
        remove: "Удалить выбранный офлайн-пакет",
        removeStart: "Удаляем загруженную библиотеку…",
        removed: count => `Удалено офлайн-страниц: ${count}.`,
        none: "Скачанной офлайн-библиотеки нет.",
        clearFailed: "Не удалось удалить офлайн-библиотеку. Обнови страницу и попробуй снова."
      };

  function showStatus(message) {
    if (!status) return;
    status.textContent = message;
    status.hidden = false;
  }

  const connectionMessages = english
    ? {
        offline: "You are offline. Pages you have opened before may still be available offline.",
        online: "Internet connection restored."
      }
    : {
        offline: "Нет подключения к интернету. Ранее открытые страницы могут быть доступны офлайн.",
        online: "Подключение к интернету восстановлено."
      };
  let connectionBanner = null;
  let connectionTimer = 0;
  let wasOffline = false;
  const showConnectionState = online => {
    if (online && !wasOffline) return;
    if (!connectionBanner) {
      connectionBanner = document.createElement("div");
      connectionBanner.className = "connection-status";
      connectionBanner.setAttribute("role", "status");
      connectionBanner.setAttribute("aria-live", "polite");
      connectionBanner.setAttribute("aria-atomic", "true");
      connectionBanner.hidden = true;
      const header = document.querySelector("header");
      if (header && header.insertAdjacentElement) header.insertAdjacentElement("afterend", connectionBanner);
      else if (document.body) document.body.prepend(connectionBanner);
    }
    window.clearTimeout(connectionTimer);
    connectionBanner.dataset.state = online ? "online" : "offline";
    connectionBanner.textContent = online ? connectionMessages.online : connectionMessages.offline;
    connectionBanner.hidden = false;
    wasOffline = !online;
    if (online) connectionTimer = window.setTimeout(() => { connectionBanner.hidden = true; }, 5000);
  };
  window.addEventListener("offline", () => showConnectionState(false));
  window.addEventListener("online", () => showConnectionState(true));
  if (navigator.onLine === false) showConnectionState(false);

  const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const nativeApp = document.querySelector('meta[name="techpomoshnik-native-app"][content="true"]') !== null;
  const embeddedWebView = nativeApp || /;\s*wv\)|\bwv\b/i.test(navigator.userAgent);
  if (!embeddedWebView && navigator.serviceWorker?.addEventListener) {
    // A first visit claims a controller too; only an existing site's update needs a prompt.
    let controller = navigator.serviceWorker.controller;
    let updateNotice = null;
    const updateCopy = english
      ? { title: "Website update available", message: "A newer version of Tech Helper is ready. Reload when you’re done with this page.", reload: "Reload page", later: "Not now" }
      : { title: "Доступно обновление сайта", message: "Новая версия «Техпомощника» уже доступна. Обнови страницу, когда закончишь с ней.", reload: "Обновить страницу", later: "Не сейчас" };
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      const current = navigator.serviceWorker.controller;
      const isUpdate = !!controller && !!current && current !== controller;
      controller = current;
      if (!isUpdate || updateNotice || !document.body) return;
      const region = document.createElement("aside");
      updateNotice = region;
      region.className = "site-update";
      region.setAttribute("aria-label", updateCopy.title);
      const message = document.createElement("p");
      message.setAttribute("role", "status");
      const actions = document.createElement("div");
      actions.className = "site-update-actions";
      const reload = document.createElement("button");
      reload.type = "button";
      reload.textContent = updateCopy.reload;
      reload.addEventListener("click", () => window.location.reload());
      const later = document.createElement("button");
      later.type = "button";
      later.className = "site-update-later";
      later.textContent = updateCopy.later;
      // Do not steal focus or reload while a test, note or checklist is in progress.
      const lastOutsideFocus = document.activeElement;
      later.addEventListener("click", () => {
        if (region.contains(document.activeElement)) {
          if (lastOutsideFocus && lastOutsideFocus !== document.body && document.contains(lastOutsideFocus)) lastOutsideFocus.focus();
          else {
            const main = document.querySelector("main");
            if (main) {
              if (!main.hasAttribute("tabindex")) main.tabIndex = -1;
              main.focus({preventScroll:true});
            }
          }
        }
        region.remove();
        updateNotice = null;
      });
      actions.append(reload, later);
      region.append(message, actions);
      document.body.append(region);
      message.textContent = updateCopy.message;
    });
  }
  function sendPinnedGuide(type, file, wait = 5000) {
    return new Promise((resolve, reject) => {
      let channel, timer;
      function settle(value) {
        window.clearTimeout(timer);
        channel?.port1.close();
        if (value) resolve(value);
        else reject(new Error("Offline guide action was unavailable"));
      }
      const worker = navigator.serviceWorker?.controller;
      if (!worker || typeof MessageChannel !== "function") return settle(null);
      try {
        channel = new MessageChannel();
        channel.port1.onmessage = ({ data }) => settle(["guide-pin-status", "guide-pin-list"].includes(data?.type) ? data : null);
        timer = window.setTimeout(() => settle(null), wait);
        worker.postMessage({ type, file }, [channel.port2]);
      } catch (_) { settle(null); }
    });
  }

  function setupSingleGuide() {
    if (embeddedWebView || !navigator.serviceWorker || typeof MessageChannel !== "function") return;
    const filename = location.pathname.split("/").pop();
    const index = /^guide-(\d{2}|[1-9]\d{2})\.html$/.exec(filename);
    if (!index || Number(index[1]) < 1 || Number(index[1]) > GUIDE_TOTAL) return;
    const article = document.querySelector("main article");
    if (!article || article.querySelector("[data-offline-pin]")) return;
    const file = (english ? "en/" : "") + filename;
    const copy = english ? {
      save: "Save this guide offline", remove: "Remove offline copy", saved: "Saved for offline use in this browser.",
      removed: "The individual offline copy was removed.", busy: "Updating this guide’s offline copy…",
      failed: "Could not change the offline copy. Try again when connected.",
      offline: "Connect to the internet to save this guide.",
      separate: "This copy is separate from favorites and the full offline library."
    } : {
      save: "Скачать эту инструкцию офлайн", remove: "Убрать офлайн-копию", saved: "Инструкция доступна без интернета в этом браузере.",
      removed: "Отдельная офлайн-копия удалена.", busy: "Обновляем офлайн-копию инструкции…",
      failed: "Не удалось изменить офлайн-копию. Попробуй ещё раз при подключении к сети.",
      offline: "Подключись к интернету, чтобы скачать инструкцию.",
      separate: "Эта копия хранится отдельно от избранного и полной офлайн-библиотеки."
    };
    const row = document.createElement("div");
    row.className = "guide-offline-pin";
    row.dataset.offlinePin = "";
    row.hidden = true;
    const button = document.createElement("button");
    button.type = "button";
    const hint = document.createElement("small");
    hint.textContent = copy.separate;
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    status.hidden = true;
    row.append(button, hint, status);
    const heading = article.querySelector("h1");
    if (heading) heading.insertAdjacentElement("afterend", row);
    else article.prepend(row);
    let saved = false;
    let busy = false;
    const show = message => {
      status.textContent = message;
      status.hidden = !message;
    };
    const render = () => { button.textContent = saved ? copy.remove : copy.save; };
    const refresh = async () => {
      if (busy) return;
      try {
        const result = await sendPinnedGuide("GET_PINNED_GUIDE", file);
        if (busy) return;
        saved = result.saved;
        render();
        row.hidden = false;
        show(saved ? copy.saved : "");
      } catch (_) { /* A guide remains readable if this browser cannot manage offline storage. */ }
    };
    button.addEventListener("click", async () => {
      if (busy) return;
      if (!saved && navigator.onLine === false) { show(copy.offline); return; }
      busy = true;
      button.setAttribute("aria-disabled", "true");
      show(copy.busy);
      try {
        const result = await sendPinnedGuide(saved ? "REMOVE_PINNED_GUIDE" : "SAVE_PINNED_GUIDE", file, 18000);
        saved = result.saved;
        render();
        show(saved ? copy.saved : copy.removed);
      } catch (_) { show(copy.failed); }
      finally { busy = false; button.removeAttribute("aria-disabled"); }
    });
    navigator.serviceWorker.addEventListener?.("controllerchange", refresh);
    window.addEventListener("pageshow", refresh);
    if (navigator.serviceWorker.controller) void refresh();
  }
  setupSingleGuide();

  function setupPinnedShelf() {
    const shelf = document.getElementById("downloaded-guides");
    if (!shelf || embeddedWebView || !navigator.serviceWorker || typeof MessageChannel !== "function") return;
    const heading = shelf.querySelector("h3");
    const packDetails=shelf.querySelector("[data-pack-shelf]");
    const packList=shelf.querySelector("[data-pack-shelf-list]");
    const packSummary=packDetails?.querySelector("summary");
    let packedPaths=[], renderedPackKey=null;
    const list = shelf.querySelector("[data-pinned-guides-list]");
    const empty = shelf.querySelector("[data-pinned-guides-empty]");
    const status = shelf.querySelector("[data-pinned-guides-status]");
    let paths = [];
    let busy = false;
    let request = 0;
    const valid = /^(?:en\/)?guide-(\d{2}|[1-9]\d{2})\.html$/;
    const validFile = file => { const m = valid.exec(file); return m && Number(m[1]) >= 1 && Number(m[1]) <= GUIDE_TOTAL; };
    const manifest = document.querySelector('link[rel="manifest"]');
    if (!manifest) return;
    const siteRoot = new URL("./", manifest.href);
    const copy = english ? {
      guide: number => `Guide ${number}`,
      remove: "Remove copy", removeTitle: name => `Remove copy: ${name}`,
      removed: "Downloaded copy removed.", failure: "Could not remove the copy. Try again."
    } : {
      guide: number => `Инструкция ${number}`,
      remove: "Убрать копию", removeTitle: name => `Убрать копию: ${name}`,
      removed: "Скачанная копия удалена.", failure: "Не удалось убрать копию. Попробуй снова."
    };
    const packedLabel = count => english ? `Guides in downloaded packs (${count})` : `Инструкции из пакетов (${count})`;
    const format = file => {
      const number=Number(file.match(valid)[1]);
      return {title:window.guideResumeTitles?.[number-1]||copy.guide(number),label:file.startsWith("en/")?"EN":"RU"};
    };
    const filterBox=document.createElement("div");
    filterBox.className="saved-guide-filter";
    filterBox.hidden=true;
    const label=document.createElement("label");
    label.htmlFor="downloadedGuideFilter";
    label.textContent=english?"Find a downloaded guide":"Найти скачанную инструкцию";
    const controls=document.createElement("div");
    controls.className="saved-guide-filter-controls";
    const field=document.createElement("input");
    field.id=label.htmlFor;field.type="search";field.maxLength=100;field.autocomplete="off";
    const clear=document.createElement("button");
    clear.type="button";clear.textContent=english?"Clear":"Очистить";clear.hidden=true;
    controls.append(field,clear);
    const matchesText=document.createElement("p");
    matchesText.setAttribute("role","status");matchesText.hidden=true;
    filterBox.append(label,controls,matchesText);
    list.before(filterBox);
    const normalize=value=>String(value).normalize("NFKC").toLowerCase().replace(/ё/g,"е")
      .replace(/wi[\s‑–—-]*fi/g,"wifi").replace(/вай[\s‑–—-]*фай/g,"wifi")
      .replace(/битлок[еэ]р/g,"bitlocker").replace(/[^\p{L}\p{N}]+/gu," ").trim();
    let packBeforeSearch=null;
    const words=()=>normalize(field.value.slice(0,100)).split(" ").filter(Boolean);
    const keyFor=file=>{
      const {title,label}=format(file);
      const number=Number(file.match(valid)[1]);
      return normalize(`${title} ${label} ${number} ${String(number).padStart(2,"0")}`);
    };
    function updateOfflineFilter(){
      const search=words();
      const wanted=file=>search.every(word=>keyFor(file).includes(word));
      const all=[...new Set([...paths,...packedPaths])];
      const count=all.filter(wanted).length;
      const packedCount=packedPaths.filter(wanted).length;
      filterBox.hidden=!all.length;
      clear.hidden=field.value.length===0;
      matchesText.hidden=!search.length;
      matchesText.textContent=count?(english?`Downloaded matches: ${count}`:`Найдено среди скачанных: ${count}`)
        :(english?"No downloaded guides match.":"Нет совпадений среди скачанных инструкций.");
      for(const row of list.children)row.hidden=!wanted(row.dataset.pinFile);
      if(!packDetails||!packList)return;
      if(search.length&&packBeforeSearch===null)packBeforeSearch=packDetails.open;
      packDetails.hidden=!packedCount;
      if(search.length&&packedCount&&!packDetails.open)packDetails.open=true;
      else if(!search.length&&packBeforeSearch!==null){
        packDetails.open=packBeforeSearch;packBeforeSearch=null;
      }
      if(packSummary)packSummary.textContent=packedLabel(packedCount);
      fillPackList();
      for(const row of packList.children)row.hidden=!wanted(row.dataset.packShelfFile);
    }
    function clearOfflineFilter(){
      field.value="";
      updateOfflineFilter();
      field.focus();
    }
    field.addEventListener("input",updateOfflineFilter);
    field.addEventListener("keydown",event=>{
      if(event.key==="Escape"&&field.value){event.preventDefault();clearOfflineFilter();}
    });
    clear.addEventListener("click",clearOfflineFilter);
    const makeLink = file => {
      const {title,label}=format(file);
      const link=document.createElement("a");
      link.href=new URL(file,siteRoot).href;link.textContent=title;
      const language=document.createElement("span");
      language.className="pinned-language";language.textContent=label;
      link.append(" ",language);
      return link;
    };
    function fillPackList(){
      if(!packDetails?.open||!packList)return;
      const key=packedPaths.join("|");
      if(renderedPackKey===key)return;
      renderedPackKey=key;
      const focused=document.activeElement?.closest?.("[data-pack-shelf-file]")?.dataset.packShelfFile;
      const ordering=(a,b)=>{const aLocal=a.startsWith("en/")===english,bLocal=b.startsWith("en/")===english;
        return Number(bLocal)-Number(aLocal)||Number(a.match(valid)[1])-Number(b.match(valid)[1]);};
      const links=packedPaths.slice().sort(ordering).map(file=>{
        const item=document.createElement("li");item.dataset.packShelfFile=file;item.append(makeLink(file));return item;
      });
      packList.replaceChildren(...links);
      if(focused)(links.find(item=>item.dataset.packShelfFile===focused)?.querySelector("a")||packSummary)?.focus({preventScroll:true});
    }
    function syncPackVisibility(){
      if(packDetails){
        if(!packedPaths.length&&packDetails.contains(document.activeElement))heading.focus({preventScroll:true});
      }
      empty.hidden=paths.length!==0||packedPaths.length!==0;
      if(paths.length||packedPaths.length||location.hash==="#downloaded-guides")shelf.hidden=false;
      updateOfflineFilter();
    }
    packDetails?.addEventListener("toggle",() => { if(packDetails.open)updateOfflineFilter(); });
    function render(files, force = false) {
      const unique = [...new Set(files)].filter(file => typeof file === "string" && validFile(file))
        .sort((a,b) => Number(a.match(valid)[1]) - Number(b.match(valid)[1]) || a.localeCompare(b));
      if (!force && unique.length === paths.length && unique.every((file,i)=>file===paths[i])) return;
      const focusedFile = list.contains(document.activeElement)
        ? document.activeElement?.closest?.("[data-pin-file]")?.dataset.pinFile : null;
      const previousIndex = focusedFile ? paths.indexOf(focusedFile) : -1;
      paths = unique;
      const rows = paths.map(file => {
        const {title,label}=format(file);
        const row=document.createElement("li");
        row.dataset.pinFile=file;
        const link=makeLink(file);
        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = copy.remove;
        remove.setAttribute("aria-label", copy.removeTitle(`${title} (${label})`));
        remove.addEventListener("click", async () => {
          if (busy) return;
          busy = true;
          request++;
          remove.setAttribute("aria-disabled","true");
          status.textContent = "";
          try {
            const result = await sendPinnedGuide("REMOVE_PINNED_GUIDE", file);
            if (result.saved) throw new Error("Copy not removed");
            render(paths.filter(item=>item!==file), true);
            status.textContent = copy.removed;
          } catch (_) {
            remove.removeAttribute("aria-disabled");
            status.textContent = copy.failure;
          } finally { busy = false; }
        });
        row.append(link,remove);
        return row;
      });
      list.replaceChildren(...rows);
      if(force)shelf.hidden=false;
      syncPackVisibility();
      if (previousIndex >= 0) {
        const visible=[...list.children].filter(row=>!row.hidden);
        const next=visible.find(row=>row.dataset.pinFile===focusedFile) ||
          visible[Math.max(0, Math.min(previousIndex,visible.length-1))];
        const target=next?.querySelector("button") || (filterBox.hidden?heading:field);
        target.focus({preventScroll:true});
      }
    }
    const refresh = async () => {
      if (busy) return;
      const id = ++request;
      try {
        const data = await sendPinnedGuide("LIST_PINNED_GUIDES");
        if (!busy && id === request && Array.isArray(data.files)){
          packedPaths=Array.isArray(data.packed)?[...new Set(data.packed.slice(0,GUIDE_TOTAL*2))].filter(file=>typeof file==="string"&&validFile(file)):[];
          render(data.files);
          syncPackVisibility();
        }
      } catch (_) { /* Other saved sections still work without an active worker. */ }
    };
    navigator.serviceWorker.addEventListener?.("controllerchange", refresh);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("techpomoshnik:offline-pack-change",refresh);
    if (navigator.serviceWorker.controller) void refresh();
  }
  setupPinnedShelf();

  if (offlineLanguage && embeddedWebView) offlineLanguage.closest("label").hidden = true;
  if (offlineButton && embeddedWebView) offlineButton.hidden = true;
  if (removeOfflineButton && embeddedWebView) removeOfflineButton.hidden = true;
  if (removeOfflineButton) removeOfflineButton.textContent = offlineMessages.remove;
  if (button && standalone) {
    button.hidden = true;
    showStatus(messages.installed);
  } else if (button && embeddedWebView) {
    button.hidden = true;
  }

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    if (embeddedWebView) return;
    installPrompt = event;
    if (button && !standalone && !embeddedWebView) button.hidden = false;
  });

  if (button) {
    button.textContent = messages.install;
    button.addEventListener("click", async () => {
      if (embeddedWebView) return;
      if (!installPrompt) {
        const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
        showStatus(isIOS ? messages.ios : ("serviceWorker" in navigator ? messages.browser : messages.unsupported));
        return;
      }
      const prompt = installPrompt;
      installPrompt = null;
      try {
        await prompt.prompt();
        const result = await prompt.userChoice;
        showStatus(result.outcome === "accepted" ? messages.done : messages.dismissed);
        if (result.outcome === "accepted") button.hidden = true;
      } catch (_) {
        showStatus(messages.browser);
      }
    });
  }

  if (offlineButton && offlineStatus) {
    // At most one registered cancel handler per active download.
    let stopCurrent = null;
    cancelOfflineButton?.addEventListener("click", () => stopCurrent?.());
    offlineButton.addEventListener("click", async () => {
      if (!navigator.serviceWorker || typeof MessageChannel !== "function") {
        offlineStatus.textContent = offlineMessages.unavailable;
        offlineStatus.hidden = false;
        return;
      }
      if (navigator.onLine === false) {
        offlineStatus.textContent = offlineMessages.connection;
        offlineStatus.hidden = false;
        return;
      }
      const language = selectedPack();
      const restoreButton = removeOfflineButton && !removeOfflineButton.disabled;
      const moveFocus = document.activeElement === offlineButton;
      offlineButton.disabled = true;
      setPackBusy(true);
      if (removeOfflineButton) removeOfflineButton.disabled = true;
      offlineStatus.textContent = offlineMessages.start;
      offlineStatus.hidden = false;
      let timeout = 0, finished = false, channel = null, stopping = false;
      const finish = message => {
        if (finished) return;
        finished = true;
        stopCurrent = null;
        window.clearTimeout(timeout);
        offlineButton.disabled = false;
        setPackBusy(false);
        if (removeOfflineButton && restoreButton) removeOfflineButton.disabled = false;
        if (cancelOfflineButton) {
          const refocus = document.activeElement === cancelOfflineButton;
          cancelOfflineButton.hidden = true;
          cancelOfflineButton.removeAttribute("aria-disabled");
          if (refocus) offlineButton.focus();
        }
        offlineStatus.textContent = message;
        channel?.port1.close();
      };
      try {
        timeout = window.setTimeout(() => {
          channel?.port1.postMessage({ type: "CANCEL_OFFLINE_GUIDES" });
          finish(offlineMessages.timeout);
        }, 120000);
        const registration = await navigator.serviceWorker.ready;
        if (finished) return;
        const worker = registration.active || navigator.serviceWorker.controller;
        if (!worker) throw new Error("No active service worker");
        channel = new MessageChannel();
        stopCurrent = () => {
          if (stopping) return;
          stopping = true;
          // Keep the focused button available to assistive technology while waiting.
          cancelOfflineButton?.setAttribute("aria-disabled", "true");
          offlineStatus.textContent = offlineMessages.stopping;
          channel.port1.postMessage({ type: "CANCEL_OFFLINE_GUIDES" });
        };
        channel.port1.onmessage = event => {
          const data = event.data || {};
          if (data.type === "offline-guides-progress" && !stopping) offlineStatus.textContent = offlineMessages.progress(data.done, data.total);
          if (data.type === "offline-guides-complete" || data.type === "offline-guides-cancelled") {
            if (removeOfflineButton) removeOfflineButton.hidden = data.cached === 0;
            const message = data.type === "offline-guides-cancelled" ? offlineMessages.cancelled(data.cached, data.total)
              : data.failed ? offlineMessages.partial(data.cached, data.total) : offlineMessages.complete(data.cached, data.total);
            finish(message);
            window.dispatchEvent(new Event("techpomoshnik:offline-pack-change"));
          }
          if (data.type === "offline-guides-busy") finish(offlineMessages.busy);
          if (data.type === "offline-guides-error") finish(offlineMessages.failed);
        };
        worker.postMessage({ type: "CACHE_OFFLINE_GUIDES", language }, [channel.port2]);
        if (cancelOfflineButton) {
          cancelOfflineButton.removeAttribute("aria-disabled");
          cancelOfflineButton.hidden = false;
          if (moveFocus && (document.activeElement === document.body || document.activeElement === offlineButton)) cancelOfflineButton.focus();
        }
      } catch (_) {
        finish(offlineMessages.failed);
      }
    });
  }

  if (removeOfflineButton && offlineStatus) {
    removeOfflineButton.addEventListener("click", async () => {
      if (!navigator.serviceWorker || typeof MessageChannel !== "function") {
        offlineStatus.textContent = offlineMessages.unavailable;
        offlineStatus.hidden = false;
        return;
      }
      if (removeOfflineButton.disabled || offlineButton?.disabled) return;
      const language = selectedPack();
      const focus = document.activeElement === removeOfflineButton;
      if (offlineButton) offlineButton.disabled = true;
      removeOfflineButton.disabled = true;
      setPackBusy(true);
      offlineStatus.textContent = offlineMessages.removeStart;
      offlineStatus.hidden = false;
      let timeout = 0, finished = false, channel = null;
      const finish = (message, hidden = false) => {
        if (finished) return;
        finished = true;
        window.clearTimeout(timeout);
        removeOfflineButton.disabled = false;
        if (offlineButton) offlineButton.disabled = false;
        setPackBusy(false);
        removeOfflineButton.hidden = hidden;
        if (focus && (document.activeElement === document.body || document.activeElement === removeOfflineButton)) {
          (hidden ? offlineButton : removeOfflineButton)?.focus();
        }
        offlineStatus.textContent = message;
        channel?.port1.close();
      };
      try {
        const registration = await navigator.serviceWorker.ready;
        const worker = registration.active || navigator.serviceWorker.controller;
        if (!worker) throw new Error("No active service worker");
        channel = new MessageChannel();
        channel.port1.onmessage = event => {
          const data = event.data || {};
          if (data.type === "offline-guides-cleared"){
            finish(data.removed ? offlineMessages.removed(data.removed) : offlineMessages.none,true);
            window.dispatchEvent(new Event("techpomoshnik:offline-pack-change"));
          }
          if (data.type === "offline-guides-busy") finish(offlineMessages.busy);
          if (data.type === "offline-guides-error") finish(offlineMessages.clearFailed);
        };
        timeout = window.setTimeout(() => finish(offlineMessages.timeout), 30000);
        worker.postMessage({ type: "CLEAR_OFFLINE_GUIDES", language }, [channel.port2]);
      } catch (_) {
        finish(offlineMessages.clearFailed);
      }
    });
  }

  let libraryRequest = 0;
  function refreshOfflinePack(worker, announce = false) {
    if (!worker || !removeOfflineButton || embeddedWebView || typeof MessageChannel !== "function") return;
    if (offlineButton?.disabled || removeOfflineButton.disabled) return;
    const token = ++libraryRequest;
    const language = selectedPack();
    const channel = new MessageChannel();
    const timeout = window.setTimeout(() => channel.port1.close(),5000);
    channel.port1.onmessage = event => {
      const current = event.data;
      if (current?.type === "offline-guides-status" && token === libraryRequest && language === selectedPack() &&
          !offlineButton?.disabled && !removeOfflineButton.disabled) {
        removeOfflineButton.hidden = current.cached === 0;
        if (announce && offlineStatus) {
          offlineStatus.textContent = offlineMessages.ready(current.cached,current.total);
          offlineStatus.hidden = false;
        }
      }
      window.clearTimeout(timeout);
      channel.port1.close();
    };
    worker.postMessage({ type:"GET_OFFLINE_GUIDES_STATUS",language },[channel.port2]);
  }
  offlineLanguage?.addEventListener("change", () => {
    if (removeOfflineButton) removeOfflineButton.hidden = true;
    if (offlineStatus) offlineStatus.hidden = true;
    refreshOfflinePack(navigator.serviceWorker?.controller, true);
  });
  navigator.serviceWorker?.addEventListener?.("controllerchange", () => refreshOfflinePack(navigator.serviceWorker.controller));

  if (!embeddedWebView && "serviceWorker" in navigator && location.protocol === "https:") {
    const manifest = document.querySelector('link[rel="manifest"]');
    if (manifest) {
      const scope = new URL("./", manifest.href);
      const worker = new URL("service-worker.js", scope);
      const pathname=typeof location.pathname==="string"?location.pathname:"";
      const localFile=pathname.startsWith(scope.pathname)?pathname.slice(scope.pathname.length):"";
      let warmed=false;
      const warmCurrentPage=()=>{
        const controller=navigator.serviceWorker.controller;
        if(warmed||!controller||!localFile.endsWith(".html")||navigator.onLine===false)return;
        warmed=true;
        // Send only the page's public path. The worker only warms known local pages.
        controller.postMessage({type:"WARM_VISITED_PAGE",file:localFile});
      };
      window.addEventListener("load", () => {
        navigator.serviceWorker.addEventListener?.("controllerchange",warmCurrentPage);
        navigator.serviceWorker.register(worker.href, { scope: scope.href }).then(registration => {
          refreshOfflinePack(registration.active || navigator.serviceWorker.controller);
          warmCurrentPage();
        }).catch(() => {
          /* Offline caching is optional; keep the online site fully usable. */
        });
      }, { once: true });
    }
  }
})();
