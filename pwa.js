(() => {
  "use strict";
  const english = document.documentElement.lang === "en";
  const button = document.getElementById("installSite");
  const status = document.getElementById("installStatus");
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

  if (!embeddedWebView && "serviceWorker" in navigator && location.protocol === "https:") {
    const manifest = document.querySelector('link[rel="manifest"]');
    if (manifest) {
      const scope = new URL("./", manifest.href);
      const worker = new URL("service-worker.js", scope);
      window.addEventListener("load", () => {
        navigator.serviceWorker.register(worker.href, { scope: scope.href }).catch(() => {
          /* Offline caching is optional; keep the online site fully usable. */
        });
      }, { once: true });
    }
  }
})();
