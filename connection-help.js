/* A reversible, personal-data-free checklist. Answers are held only in this page. */
(() => {
  "use strict";
  const page=document.querySelector("[data-connection-help]");
  if(!page)return;
  const get=(name,root=page)=>root.querySelector("[data-connection-"+name+"]");
  const wizard=get("wizard"), start=get("start"), cardsPanel=get("cards");
  const back=get("back"), reset=get("reset"), all=get("all"), status=get("status");
  const title=cardsPanel.querySelector("h2");
  const topics=[...page.querySelectorAll("[data-connection-group]")];
  const questions=new Map([...page.querySelectorAll("[data-connection-question]")].map(el=>[el.dataset.connectionQuestion,el]));
  const cards=new Map([...page.querySelectorAll("[data-connection-card]")].map(el=>[el.dataset.connectionCard,el]));
  const en=document.documentElement.lang==="en";
  const messages=en?{
    first:"Step 1 of 3: choose a connection.",
    next:"Step 2 of 3: choose the symptom.",
    plan:"Step 3 of 3: follow your plan.",
    all:"Showing all checks.",
    show:"Show all checks",
    hide:"Hide all checks",
    copied:"Plan copied.",
    manual:"Clipboard not available. Copy the selected plan.",
    draftNote:"Checks marked in the connection helper."
  }:{
    first:"Шаг 1 из 3: выбери тип связи.",
    next:"Шаг 2 из 3: выбери симптом.",
    plan:"Шаг 3 из 3: пройди план проверки.",
    all:"Показаны все проверки.",
    show:"Показать все проверки",
    hide:"Свернуть все проверки",
    copied:"План скопирован.",
    manual:"Буфер обмена недоступен. Скопируй выделенный план вручную.",
    draftNote:"Отмеченные шаги из помощника по связи."
  };
  let group="", result="", showAll=false, visitor=0;
  let previous=null;
  const summary=card=>{
    const heading=card.querySelector("[data-connection-title]").textContent;
    const steps=[...card.querySelectorAll("ol li span")].map((el,i)=>(i+1)+". "+el.textContent);
    return [heading,...steps].join("\n");
  };
  function render(focus){
    visitor++;
    const current=group&&questions.get(group);
    const card=result&&cards.get(result);
    start.hidden=Boolean(current);
    for(const panel of questions.values())panel.hidden=panel!==current||Boolean(card);
    back.hidden=!current;
    reset.hidden=!current&&!showAll;
    all.hidden=false;
    all.textContent=showAll?messages.hide:messages.show;
    all.setAttribute("aria-expanded",String(showAll));
    cardsPanel.hidden=!card&&!showAll;
    cardsPanel.classList.toggle("connection-single",Boolean(card&&!showAll));
    title.hidden=!showAll;
    for(const entry of cards.values()){
      entry.hidden=!showAll&&entry!==card;
      const active=entry===card&&!showAll;
      get("check-label",entry).hidden=!active;
      get("card-actions",entry).hidden=!active;
      for(const check of entry.querySelectorAll("[data-connection-step]"))check.hidden=check.disabled=!active;
      get("output",entry).hidden=true;
      get("card-status",entry).textContent="";
      const marked=entry.querySelector("[data-connection-step]:checked");
      get("journal",entry).hidden=!active||!marked||!window.TechPomoshnikCaseDraft;
    }
    status.textContent=showAll?messages.all:card?messages.plan:current?messages.next:messages.first;
    if(focus==="result"&&card)get("title",card).focus();
    if(focus==="question"&&current)(previous?.isConnected ? previous : current.querySelector("h2")).focus();
    if(focus==="start")start.querySelector("h2").focus();
    if(focus==="group"&&current)current.querySelector("h2").focus();
    if(focus==="all")title.focus();
  }
  function choose(key,focus){
    if(!questions.has(key))return;
    group=key;result="";showAll=false;previous=null;
    render(focus);
  }
  function hashEntry(){
    const key=window.location.hash.slice(1);
    if(questions.has(key))choose(key,"group");
  }
  topics.forEach(link=>link.addEventListener("click",event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    choose(link.dataset.connectionGroup,"group");
  }));
  for(const [key,panel] of questions){
    for(const button of panel.querySelectorAll("button[data-connection-result]")){
      button.addEventListener("click",()=>{
        const id=button.dataset.connectionResult;
        if(group!==key||!cards.has(id))return;
        showAll=false;previous=button;result=id;render("result");
      });
    }
  }
  for(const [id,card] of cards){
    const checks=[...card.querySelectorAll("[data-connection-step]")];
    const journal=get("journal",card),output=get("output",card),copy=get("copy",card);
    checks.forEach(check=>check.addEventListener("change",()=>{
      journal.hidden=result!==id||showAll||!checks.some(item=>item.checked)||!window.TechPomoshnikCaseDraft;
    }));
    journal.addEventListener("click",()=>{
      const marked=checks.filter(check=>check.checked).map(check=>"• "+check.nextElementSibling.textContent);
      if(result!==id||showAll||!marked.length)return;
      window.TechPomoshnikCaseDraft?.open(get("title",card).textContent,card.dataset.device,"doing",messages.draftNote+"\n"+marked.join("\n"));
    });
    copy.addEventListener("click",async()=>{
      if(result!==id||showAll)return;
      const text=summary(card),ticket=visitor;
      try{
        await navigator.clipboard.writeText(text);
        if(ticket===visitor)get("card-status",card).textContent=messages.copied;
      }catch{
        if(ticket!==visitor)return;
        output.hidden=false;output.value=text;output.focus();output.select();
        get("card-status",card).textContent=messages.manual;
      }
    });
  }
  back.addEventListener("click",()=>{
    if(result){result="";showAll=false;render("question");}
    else {group="";showAll=false;previous=null;render("start");}
  });
  reset.addEventListener("click",()=>{
    group=result="";showAll=false;previous=null;
    for(const check of page.querySelectorAll("[data-connection-step]"))check.checked=false;
    render("start");
  });
  all.addEventListener("click",()=>{showAll=!showAll;render(showAll?"all":result?"result":"");});
  window.addEventListener("hashchange",hashEntry);
  wizard.hidden=false;
  render();
  if(questions.has(window.location.hash.slice(1)))choose(window.location.hash.slice(1),"");
})();
