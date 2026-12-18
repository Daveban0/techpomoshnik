/* Only checked step IDs are saved; no forms, free text, or network requests. */
(() => {
  "use strict";
  const page=document.querySelector("[data-prep]");
  if(!page)return;
  const en=document.documentElement.lang==="en", key="techpomoshnik-prep-v1";
  const panels=[...page.querySelectorAll("[data-prep-list]")];
  const checkboxes=[...page.querySelectorAll("[data-prep-step]")];
  const valid=new Set(checkboxes.map(box=>box.dataset.prepStep));
  const status=page.querySelector("[data-prep-status]");
  const unavailable=en?"Checkmarks can be used, but could not be saved in this browser.":"Можно отмечать шаги, но сохранить их в этом браузере не удалось.";
  let selection=new Set();
  function read(){
    const raw=localStorage.getItem(key);
    if(raw===null)return new Set();
    if(raw.length>1200)throw Error("checklist too large");
    const list=JSON.parse(raw);
    if(!Array.isArray(list)||list.length>valid.size||!list.every(id=>typeof id==="string"&&valid.has(id)))throw Error("invalid checklist data");
    return new Set(list);
  }
  function update(ids,checked){
    try{
      const latest=read();
      ids.forEach(id=>checked?latest.add(id):latest.delete(id));
      if(latest.size)localStorage.setItem(key,JSON.stringify([...latest].sort()));
      else localStorage.removeItem(key);
      selection=latest;status.textContent="";
    }catch(_){
      ids.forEach(id=>checked?selection.add(id):selection.delete(id));
      status.textContent=unavailable;
    }
    render();
  }
  function render(){
    for(const box of checkboxes)box.checked=selection.has(box.dataset.prepStep);
    for(const panel of panels){
      const ids=[...panel.querySelectorAll("[data-prep-step]")].map(box=>box.dataset.prepStep);
      const n=ids.filter(id=>selection.has(id)).length;
      panel.querySelector("progress").value=n;
      panel.querySelector("[data-prep-count]").textContent=en?`Checked: ${n} of ${ids.length}`:`Отмечено: ${n} из ${ids.length}`;
      const reset=panel.querySelector("[data-prep-reset]");
      reset.hidden=n===0;
      panel.querySelector("[data-prep-draft]").hidden=n===0||!window.TechPomoshnikCaseDraft;
      if(n===0&&!panel.querySelector("[data-prep-confirm]").hidden){
        panel.querySelector("[data-prep-confirm]").hidden=true;
        reset.disabled=false;
      }
    }
  }
  checkboxes.forEach(box=>box.addEventListener("change",()=>update([box.dataset.prepStep],box.checked)));
  panels.forEach(panel=>{
    const reset=panel.querySelector("[data-prep-reset]"), confirmation=panel.querySelector("[data-prep-confirm]");
    const keep=panel.querySelector("[data-prep-keep]"), clear=panel.querySelector("[data-prep-clear]");
    const boxes=[...panel.querySelectorAll("[data-prep-step]")];
    reset.addEventListener("click",()=>{confirmation.hidden=false;reset.disabled=true;keep.focus();});
    keep.addEventListener("click",()=>{confirmation.hidden=true;reset.disabled=false;reset.focus();});
    clear.addEventListener("click",()=>{
      confirmation.hidden=true;reset.disabled=false;
      update(boxes.map(box=>box.dataset.prepStep),false);boxes[0].focus();
    });
    panel.querySelector("[data-prep-draft]").addEventListener("click",()=>{
      const selected=boxes.filter(box=>selection.has(box.dataset.prepStep));
      if(!selected.length||!window.TechPomoshnikCaseDraft)return;
      const title=panel.querySelector("h2").textContent;
      const lines=selected.map(box=>"• "+box.closest("label").querySelector("strong").textContent);
      const note=en?"Steps checked in the preparation checklist.":"Отмеченные шаги из чек-листа подготовки.";
      window.TechPomoshnikCaseDraft.open(title,panel.dataset.prepList==="transfer"?"android":"other","doing",note+"\n"+lines.join("\n"));
    });
    panel.querySelector("[data-prep-progress]").hidden=false;
  });
  function reload(){
    try{selection=read();status.textContent="";}catch(_){status.textContent=unavailable;}
    render();
  }
  window.addEventListener("storage",event=>{if(event.key===key||event.key===null)reload();});
  reload();
})();
