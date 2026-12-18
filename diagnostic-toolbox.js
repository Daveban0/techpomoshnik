/* A local, optional filter for the static diagnostic tool shortcuts. */
(() => {
  "use strict";
  const menu=document.querySelector("#quick-checks");
  if(!menu)return;
  const controls=menu.querySelector("[data-diagnostic-tool-filters]");
  const status=menu.querySelector("[data-diagnostic-tool-count]");
  const filters=[...menu.querySelectorAll("[data-diagnostic-tool-filter]")];
  const tools=[...menu.querySelectorAll("[data-diagnostic-tool-group]")];
  if(!controls||!status||!filters.length||!tools.length)return;
  const all=filters.find(btn=>btn.dataset.diagnosticToolFilter==="all");
  const en=document.documentElement.lang==="en";
  let active=null;
  function select(button) {
    if(!filters.includes(button))return;
    const group=button.dataset.diagnosticToolFilter;
    active=button;
    let shown=0;
    for(const link of tools) {
      link.hidden=group!=="all"&&link.dataset.diagnosticToolGroup!==group;
      if(!link.hidden)shown++;
    }
    filters.forEach(filter=>filter.setAttribute("aria-pressed",String(filter===button)));
    status.textContent=en?`Quick checks shown: ${shown}`:`Показано проверок: ${shown}`;
  }
  for(const button of filters) button.addEventListener("click",()=>select(button));
  menu.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&active!==all&&all){event.preventDefault();select(all);all.focus();}
  });
  controls.hidden=false;status.hidden=false;select(all);
})();
