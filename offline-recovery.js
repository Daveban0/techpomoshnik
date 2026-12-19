/* A fallback page never retries a request until explicitly asked. */
(() => {
  "use strict";
  const page=document.querySelector("[data-offline-recovery]");
  if(!page)return;
  const en=document.documentElement.lang==="en",button=page.querySelector("[data-recovery-retry]");
  const status=page.querySelector("[data-recovery-status]");
  const sync=()=>{
    status.hidden=false;
    status.textContent=navigator.onLine===false
      ?(en?"Your browser reports no connection. Downloaded tools can still open.":"Браузер сообщает, что сети нет. Загруженные инструменты можно открыть.")
      :(en?"The browser sees a connection, but this page may still be unavailable.":"Браузер видит подключение, но страница всё ещё может быть недоступна.");
  };
  button.addEventListener("click",()=>{
    if(new URL("offline.html",document.baseURI).pathname===location.pathname){
      location.assign(new URL("index.html",document.baseURI).href);
    }else{
      location.reload();
    }
  });
  window.addEventListener("online",sync);
  window.addEventListener("offline",sync);
  button.hidden=false;sync();
})();
