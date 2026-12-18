(() => {
  "use strict";
  const panel = document.querySelector("[data-network-check]");
  if (!panel) return;
  const get = name => panel.querySelector("[data-network-" + name + "]");
  if (typeof window.fetch !== "function" || !window.AbortController ||
      document.querySelector('meta[name="techpomoshnik-native-app"]')) return;

  const start = get("start"), status = get("status"), journal=get("journal");
  const en = document.documentElement.lang === "en";
  const texts = en ? {
    waiting: "Waiting for a fresh response from Tech Helper…",
    success: "Tech Helper responded over the network. A different website may still be unavailable.",
    offline: "Your browser reports being offline. Reconnect to Wi-Fi or mobile data and try again.",
    unexpected: "The test received an unexpected reply. If this is public Wi-Fi, check whether you need to sign in.",
    unreachable: "No reply arrived from Tech Helper. Try a different website before changing your connection settings.",
    timeout: "No reply within 6 seconds. Try a different website, then retry here."
  } : {
    waiting: "Ждём ответ от «Техпомощника» по сети…",
    success: "«Техпомощник» ответил по сети. Другие сайты всё равно могут быть недоступны.",
    offline: "Браузер сообщает, что он офлайн. Подключись к Wi-Fi или мобильному интернету и попробуй снова.",
    unexpected: "Пришёл неожиданный ответ. Если это публичный Wi-Fi, проверь, не нужно ли войти в сеть.",
    unreachable: "Ответа от «Техпомощника» нет. Попробуй открыть другой сайт, прежде чем менять настройки подключения.",
    timeout: "За 6 секунд ответа не было. Попробуй открыть другой сайт, а затем повтори проверку."
  };
  const manifest = document.querySelector('link[rel="manifest"]');
  if (!manifest) return;
  const endpoint = new URL("network-signal.txt", manifest.href);
  if (endpoint.origin !== window.location.origin) return;
  let active;
  function show(key) {
    status.dataset.result = key;
    status.textContent = texts[key];
    if(journal) journal.hidden = key==="waiting"||!window.TechPomoshnikCaseDraft;
  }
  function finish(run, key) {
    if (active !== run) return;
    active = undefined;
    window.clearTimeout(run.limit);
    start.removeAttribute("aria-disabled");
    show(key);
  }

  journal?.addEventListener("click",()=>{
    const key=status.dataset.result;
    if(!key || key==="waiting" || !Object.hasOwn(texts,key))return;
    window.TechPomoshnikCaseDraft?.open(en?"Connection check":"Проверка подключения","other","doing",texts[key]);
  });
  get("unavailable").hidden = true;
  get("controls").hidden = false;
  start.addEventListener("click", async () => {
    if (active) return; // Keep keyboard focus, but ignore repeated clicks.
    if (navigator.onLine === false) { show("offline"); return; }
    const run = { controller: new AbortController() };
    active = run;
    start.setAttribute("aria-disabled", "true");
    show("waiting");
    run.limit = window.setTimeout(() => {
      run.controller.abort();
      finish(run, "timeout");
    }, 6000);
    try {
      const response = await window.fetch(endpoint.href, {
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "manual",
        signal: run.controller.signal
      });
      if (response.type === "opaqueredirect" || response.redirected) { finish(run, "unexpected"); return; }
      if (!response.ok) { finish(run, "unreachable"); return; }
      if (!/^text\/plain(?:;|$)/i.test(response.headers.get("content-type") || "")) {
        finish(run, "unexpected"); return;
      }
      const payload = (await response.text()).trim();
      finish(run, payload === "techpomoshnik-network-check-v1" ? "success" : "unexpected");
    } catch (_) {
      finish(run, navigator.onLine === false ? "offline" : "unreachable");
    }
  });
  window.addEventListener("pagehide", () => {
    const run = active;
    if (!run) return;
    run.controller.abort();
    finish(run, "unreachable");
  });
})();
