(() => {
  "use strict";
  const panel = document.querySelector("[data-network-check]");
  if (!panel) return;
  const get = name => panel.querySelector("[data-network-" + name + "]");
  if (typeof window.fetch !== "function" || !window.AbortController ||
      document.querySelector('meta[name="techpomoshnik-native-app"]')) return;

  const start = get("start"), repeat = get("repeat"), status = get("status"), journal=get("journal");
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
  const attempts = get("attempts");
  const outcomes = en ? {
    success:"Expected reply",timeout:"No reply within 3 seconds",offline:"Browser offline",
    unexpected:"Unexpected reply or redirect",unreachable:"Could not get a reply"
  } : {
    success:"Получен ожидаемый ответ",timeout:"Ответа нет за 3 секунды",offline:"Браузер офлайн",
    unexpected:"Неожиданный ответ или перенаправление",unreachable:"Не удалось получить ответ"
  };
  function renderAttempts(list) {
    attempts.replaceChildren();
    for(const entry of list){
      const item=document.createElement("li");
      item.dataset.outcome=entry;
      item.textContent=outcomes[entry];
      attempts.append(item);
    }
    attempts.hidden=list.length===0;
  }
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
    repeat?.removeAttribute("aria-disabled");
    show(key);
  }

  journal?.addEventListener("click",()=>{
    const key=status.dataset.result;
    if(key==="series"&&seriesSummary){
      const summary=baseline&&latest&&latest!==baseline?comparisonText():seriesSummary;
      window.TechPomoshnikCaseDraft?.open(en?"Repeated connection check":"Повторная проверка подключения","other","doing",summary);
      return;
    }
    if(!key || key==="waiting" || !Object.prototype.hasOwnProperty.call(texts,key))return;
    window.TechPomoshnikCaseDraft?.open(en?"Connection check":"Проверка подключения","other","doing",texts[key]);
  });
  get("unavailable").hidden = true;
  get("controls").hidden = false;
  start.addEventListener("click", async () => {
    if (active || series) return;
    renderAttempts([]); // Keep keyboard focus, but ignore repeated clicks.
    if (navigator.onLine === false) { show("offline"); return; }
    const run = { controller: new AbortController() };
    active = run;
    start.setAttribute("aria-disabled", "true");
    repeat?.setAttribute("aria-disabled", "true");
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
  let series,seriesSummary="",baseline=null,latest=null;
  const pin=get("pin"),clear=get("clear"),comparison=get("comparison"),value=get("comparison-value");
  function counts(sample){return `${sample.successful} / 3`;}
  function comparisonText(){
    if(!baseline)return "";
    const first=en?"A: ":"А: ",second=en?" B: ":" Б: ";
    return first+counts(baseline)+". "+(latest&&latest!==baseline
      ?second.trimStart()+counts(latest)+"."
      :(en?"Run the check again after leaving your settings unchanged or switching networks.":"Запусти проверку снова с теми же настройками или после переключения сети."));
  }
  function drawComparison(){
    const pinFocused=document.activeElement===pin, clearFocused=document.activeElement===clear;
    pin.hidden=!latest||latest===baseline||!!series;
    clear.hidden=!baseline;
    comparison.hidden=!baseline;
    value.textContent=comparisonText();
    if(pinFocused&&pin.hidden&&!clear.hidden)clear.focus();
    if(clearFocused&&clear.hidden)repeat.focus();
  }
  pin.addEventListener("click",()=>{if(latest&&!series){baseline=latest;drawComparison();}});
  clear.addEventListener("click",()=>{baseline=null;drawComparison();});
  const stop = get("cancel");
  function cancelSeries(report){
    if(!series)return;
    const run=series;series=undefined;
    run.controller?.abort();
    start.removeAttribute("aria-disabled");repeat.removeAttribute("aria-disabled");
    stop.hidden=true;
    if(journal)journal.hidden=true;
    if(report){
      status.dataset.result="cancelled";
      status.textContent=en?`Stopped after ${run.attempts.length} of 3 attempts.`:`Остановлено. Завершено попыток: ${run.attempts.length} из 3.`;
      repeat.focus();
    }else{
      status.textContent="";delete status.dataset.result;renderAttempts([]);
    }
  }
  stop?.addEventListener("click",()=>cancelSeries(true));
  async function sample(run) {
    const controller=new AbortController();
    run.controller=controller;
    let timedOut=false;
    const limit=window.setTimeout(()=>{timedOut=true;controller.abort();},3000);
    try {
      const response=await window.fetch(endpoint.href,{
        cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer",redirect:"manual",signal:controller.signal
      });
      if(timedOut)return "timeout";
      if(response.redirected||response.type==="opaqueredirect")return "unexpected";
      if(!response.ok)return "unreachable";
      if(!/^text\/plain(?:;|$)/i.test(response.headers.get("content-type")||""))return "unexpected";
      const text=(await response.text()).trim();
      if(timedOut)return "timeout";
      return text==="techpomoshnik-network-check-v1"?"success":"unexpected";
    }catch(_){return timedOut?"timeout":navigator.onLine===false?"offline":"unreachable";}
    finally {window.clearTimeout(limit);if(run.controller===controller)run.controller=null;}
  }
  repeat?.addEventListener("click",async()=>{
    if(active||series)return;
    renderAttempts([]);
    if(navigator.onLine===false){show("offline");return;}
    const run={controller:null,attempts:[]};
    series=run;seriesSummary="";latest=null;drawComparison();
    stop.hidden=false;
    start.setAttribute("aria-disabled","true");repeat.setAttribute("aria-disabled","true");
    if(journal)journal.hidden=true;
    let successful=0;
    for(let index=1;index<=3;index++){
      status.dataset.result="waiting";
      status.textContent=en?`Checking ${index} of 3…`:`Проверка ${index} из 3…`;
      const outcome=await sample(run);
      if(series!==run)return;
      run.attempts.push(outcome);renderAttempts(run.attempts);
      if(outcome==="success")successful++;
      if(index<3)await new Promise(resolve=>window.setTimeout(resolve,450));
      if(series!==run)return;
    }
    series=undefined;
    const hadStopFocus=document.activeElement===stop;
    stop.hidden=true;
    if(hadStopFocus)repeat.focus();
    start.removeAttribute("aria-disabled");repeat.removeAttribute("aria-disabled");
    const guide=successful===3
      ?(en?"All three worked here. This does not measure speed or guarantee other sites work.":"Сайт ответил каждый раз. Это не замер скорости и не гарантия, что другие сайты работают.")
      :successful===0
        ?(en?"Try a different site, then switch networks if available.":"Открой другой сайт и по возможности сравни с другой сетью.")
        :(en?"Results were mixed. Repeat on the same network, then compare with another if available.":"Ответ пришёл не каждый раз. Повтори на этой сети, затем сравни с другой, если есть возможность.");
    seriesSummary=(en?`This site responded ${successful} out of 3 times. `:`Сайт ответил ${successful} из 3 раз. `)+guide;
    status.dataset.result="series";status.textContent=seriesSummary;
    latest={successful};drawComparison();
    if(journal)journal.hidden=!window.TechPomoshnikCaseDraft;
  });
  window.addEventListener("pagehide", () => {
    cancelSeries(false);
    latest=null;baseline=null;drawComparison();
    const run = active;
    if (!run) return;
    run.controller.abort();
    finish(run, "unreachable");
  });
})();
