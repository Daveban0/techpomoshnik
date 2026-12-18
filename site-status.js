/* Report the controlling offline bundle and check for updates only on click. */
(() => {
  "use strict";
  const panel=document.querySelector("[data-site-build]");
  if(!panel)return;
  const en=document.documentElement.lang==="en",native=Boolean(document.querySelector('meta[name="techpomoshnik-native-app"]'));
  if(native){
    panel.querySelector("h2").textContent=en?"Installed Android app":"Установленное приложение Android";
    panel.querySelector("[data-site-build-help]").textContent=en
      ?"Each site release is matched to an APK. This installed copy does not update by itself."
      :"Для каждого выпуска сайта есть соответствующий APK. Установленная копия сама не обновляется.";
    let label="";
    try { label=window.TechPomoshnikAndroid?.installedVersion?.()??""; }catch(_){}
    panel.querySelector("[data-site-build-version]").textContent=typeof label==="string"&&/^\d+(?:\.\d+){1,3}(?:[-+][a-z0-9._-]{1,24})?$/i.test(label)
      ?(en?"Installed version: ":"Установленная версия: ")+label
      :(en?"The version is available in Android app settings.":"Версию можно посмотреть в сведениях о приложении в Android.");
    const build=document.querySelector('meta[name="techpomoshnik-site-build"]')?.content;
    if(/^\d{1,6}$/.test(build||"")&&Number(build)>=1&&Number(build)<=100000){
      const site=document.createElement("p");
      site.textContent=(en?"Website bundle in this APK: ":"Материалы сайта в этом APK: ")+build;
      site.dataset.appSiteBundle="";
      panel.append(site);
    }
    const link=document.createElement("a");
    link.href="https://github.com/Daveban0/techpomoshnik/releases/latest";
    link.textContent=en?"See the current APK release":"Посмотреть актуальный выпуск APK";
    panel.append(link);
    if(document.getElementById("whats-new")){
      const row=document.createElement("p"),summary=document.createElement("a");
      summary.href="#whats-new";
      summary.textContent=en?"See what’s new in this version":"Что нового в этой версии";
      row.append(summary);panel.append(row);
    }
    panel.hidden=false;return;
  }
  if(!navigator.serviceWorker||typeof MessageChannel!=="function")return;
  const sw=navigator.serviceWorker,version=panel.querySelector("[data-site-build-version]");
  const button=panel.querySelector("[data-site-build-check]"),result=panel.querySelector("[data-site-build-result]");
  const words=en?{
    pending:"Looking up the active offline copy…",unknown:"The active copy does not report a version yet.",
    none:"This tab is not controlled by an offline copy yet.",
    version:(shell,guides)=>`Offline copy: ${shell}. Guides per language: ${guides}.`,
    checking:"Checking for an update without reloading…",
    offline:"Reconnect before checking for updates.",
    ready:"A new copy is ready or installing. Reload when you are ready.",
    clear:"Check completed. No new copy was reported.",
    failed:"Could not check for an update. Try again when online."
  }:{
    pending:"Уточняем версию активной офлайн-копии…",unknown:"Активная копия пока не сообщает свою версию.",
    none:"Вкладка пока не управляется офлайн-копией сайта.",
    version:(shell,guides)=>`Офлайн-копия: ${shell}. Инструкций на каждом языке: ${guides}.`,
    checking:"Проверяем обновления без перезагрузки…",
    offline:"Для проверки обновлений нужно подключение.",
    ready:"Новая копия готова или устанавливается. Обнови страницу, когда закончишь работу.",
    clear:"Проверка завершилась. Новая копия не обнаружена.",
    failed:"Не удалось проверить обновление. Повтори при подключении к сети."
  };
  let ticket=0,busy=false;
  function showBuild(){
    const worker=sw.controller,tag=++ticket;
    if(!worker){version.textContent=words.none;return;}
    version.textContent=words.pending;
    const channel=new MessageChannel();
    const timeout=window.setTimeout(()=>{
      channel.port1.close();if(tag===ticket)version.textContent=words.unknown;
    },1500);
    channel.port1.onmessage=event=>{
      window.clearTimeout(timeout);channel.port1.close();
      if(tag!==ticket)return;
      const data=event.data;
      if(data?.type!=="site-build"||!Number.isInteger(data.shell)||data.shell<1||data.shell>100000||
         !Number.isInteger(data.guides)||data.guides<1||data.guides>1000){version.textContent=words.unknown;return;}
      version.textContent=words.version(data.shell,data.guides);
    };
    try{worker.postMessage({type:"GET_SITE_BUILD"},[channel.port2]);}
    catch(_){window.clearTimeout(timeout);channel.port1.close();if(tag===ticket)version.textContent=words.unknown;}
  }
  button.addEventListener("click",async()=>{
    if(busy)return;
    if(navigator.onLine===false){result.textContent=words.offline;return;}
    busy=true;button.setAttribute("aria-disabled","true");result.textContent=words.checking;
    const before=sw.controller;
    try{
      const registration=await sw.getRegistration();
      if(!registration){result.textContent=words.none;return;}
      await registration.update();
      result.textContent=(registration.waiting||registration.installing||sw.controller!==before)?words.ready:words.clear;
      showBuild();
    }catch(_){result.textContent=words.failed;}
    finally{busy=false;button.removeAttribute("aria-disabled");}
  });
  sw.addEventListener("controllerchange",showBuild);
  panel.hidden=false;button.hidden=false;showBuild();
})();
