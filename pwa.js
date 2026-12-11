(() => {
  "use strict";
  const english = document.documentElement.lang === "en";
  const button = document.getElementById("installSite");
  const status = document.getElementById("installStatus");
  const offlineButton = document.getElementById("downloadOfflineGuides");
  const removeOfflineButton = document.getElementById("removeOfflineGuides");
  const offlineStatus = document.getElementById("offlineLibraryStatus");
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
        start: "Downloading the bilingual guide library for offline use…",
        progress: (done, total) => `Saved ${done} of ${total} pages…`,
        complete: (cached, total) => `Offline library ready: ${cached} of ${total} pages saved.`,
        partial: (cached, total) => `Saved ${cached} of ${total} pages. Reconnect and try again to download the remaining pages.`,
        unavailable: "Offline saving is not available in this browser. Install the site or open pages while online.",
        connection: "Connect to the internet before downloading the offline library.",
        failed: "The download could not start. Reload the page and try again.",
        timeout: "The download is taking too long. Check your connection and try again.",
        remove: "Remove offline library copy",
        removeStart: "Removing the downloaded library…",
        removed: count => `Removed ${count} offline pages.`,
        none: "There is no downloaded library to remove.",
        clearFailed: "Could not remove the offline library. Reload and try again."
      }
    : {
        start: "Загружаем библиотеку инструкций для офлайн-доступа…",
        progress: (done, total) => `Сохранено страниц: ${done} из ${total}…`,
        complete: (cached, total) => `Библиотека готова: сохранено ${cached} из ${total} страниц.`,
        partial: (cached, total) => `Сохранено ${cached} из ${total} страниц. Подключись к интернету и повтори загрузку недостающих страниц.`,
        unavailable: "Этот браузер не поддерживает офлайн-загрузку. Установи сайт или открывай страницы при подключении к интернету.",
        connection: "Для загрузки библиотеки подключись к интернету.",
        failed: "Не удалось начать загрузку. Обнови страницу и попробуй снова.",
        timeout: "Загрузка выполняется слишком долго. Проверь подключение и попробуй снова.",
        remove: "Удалить офлайн-копию библиотеки",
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
      offlineButton.disabled = true;
      offlineStatus.textContent = offlineMessages.start;
      offlineStatus.hidden = false;
      let timeout = 0, finished = false, channel = null;
      const finish = message => {
        if (finished) return;
        finished = true;
        window.clearTimeout(timeout);
        offlineButton.disabled = false;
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
          if (data.type === "offline-guides-progress") offlineStatus.textContent = offlineMessages.progress(data.done, data.total);
          if (data.type === "offline-guides-complete") {
            if (removeOfflineButton) removeOfflineButton.hidden = data.cached === 0;
            finish(data.failed ? offlineMessages.partial(data.cached, data.total) : offlineMessages.complete(data.cached, data.total));
          }
          if (data.type === "offline-guides-error") finish(offlineMessages.failed);
        };
        timeout = window.setTimeout(() => finish(offlineMessages.timeout), 120000);
        worker.postMessage({ type: "CACHE_OFFLINE_GUIDES" }, [channel.port2]);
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
      removeOfflineButton.disabled = true;
      offlineStatus.textContent = offlineMessages.removeStart;
      offlineStatus.hidden = false;
      let timeout = 0, finished = false, channel = null;
      const finish = (message, hidden = false) => {
        if (finished) return;
        finished = true;
        window.clearTimeout(timeout);
        removeOfflineButton.disabled = false;
        removeOfflineButton.hidden = hidden;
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
          if (data.type === "offline-guides-cleared") finish(data.removed ? offlineMessages.removed(data.removed) : offlineMessages.none, true);
          if (data.type === "offline-guides-error") finish(offlineMessages.clearFailed);
        };
        timeout = window.setTimeout(() => finish(offlineMessages.timeout), 30000);
        worker.postMessage({ type: "CLEAR_OFFLINE_GUIDES" }, [channel.port2]);
      } catch (_) {
        finish(offlineMessages.clearFailed);
      }
    });
  }

  if (!embeddedWebView && "serviceWorker" in navigator && location.protocol === "https:") {
    const manifest = document.querySelector('link[rel="manifest"]');
    if (manifest) {
      const scope = new URL("./", manifest.href);
      const worker = new URL("service-worker.js", scope);
      window.addEventListener("load", () => {
        navigator.serviceWorker.register(worker.href, { scope: scope.href }).then(registration => {
          if (!removeOfflineButton || embeddedWebView || typeof MessageChannel !== "function") return;
          const activeWorker = registration.active || navigator.serviceWorker.controller;
          if (!activeWorker) return;
          const channel = new MessageChannel();
          channel.port1.onmessage = event => {
            const data = event.data || {};
            if (data.type === "offline-guides-status") removeOfflineButton.hidden = data.cached === 0;
            channel.port1.close();
          };
          activeWorker.postMessage({ type: "GET_OFFLINE_GUIDES_STATUS" }, [channel.port2]);
        }).catch(() => {
          /* Offline caching is optional; keep the online site fully usable. */
        });
      }, { once: true });
    }
  }
})();
