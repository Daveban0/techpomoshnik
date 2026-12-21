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
    shared:"Direct link copied.",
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
    shared:"Прямая ссылка скопирована.",
    manual:"Буфер обмена недоступен. Скопируй выделенный план вручную.",
    draftNote:"Отмеченные шаги из помощника по связи."
  };
  const historyKey="techpomoshnikConnection";
  let group="", result="", showAll=false, visitor=0, depth=0, moving=false, resetPending=false;
  let previous=null;
  const stateForHash=()=>{
    const key=window.location.hash.slice(1);
    if (questions.has(key)) return {group:key,result:"",depth:0};
    if (cards.has(key)) {
      for (const name of questions.keys()) {
        if (buttonFor(name,key)) return {group:name,result:key,depth:0};
      }
    }
    return {group:"",result:"",depth:0};
  };
  const buttonFor=(key,id)=>[...(questions.get(key)?.querySelectorAll("[data-connection-result]")||[])]
    .find(button=>button.dataset.connectionResult===id);
  function validState(value) {
    if(!value||!Number.isInteger(value.depth)||value.depth<0||value.depth>2||
      (value.group!==""&&!questions.has(value.group))||
      (value.result!==""&&!buttonFor(value.group,value.result)))return null;
    return value;
  }
  function bookmark(state,replace) {
    try {
      const current=window.history.state;
      const next={...(current&&typeof current==="object"?current:{}),[historyKey]:state};
      if(replace)window.history.replaceState(next,"");
      else window.history.pushState(next,"");
      return true;
    } catch { return false; }
  }
  function apply(state,focus) {
    const priorGroup=group,priorResult=result;
    group=state.group;result=state.result;depth=state.depth;showAll=false;
    previous=buttonFor(group,result||(priorGroup===group?priorResult:""))||null;
    render(focus);
  }
  function advance(key,next,focus) {
    const state={group:key,result:next,depth:Math.min(depth+1,2)};
    if(!bookmark(state,false))state.depth=0;
    apply(state,focus);
  }
  function returnToStart() {
    const state={group:"",result:"",depth:0};
    bookmark(state,true);
    apply(state,"start");
  }
  function finishTraversedFocus() {
    // Chromium can restore the old session focus after popstate runs.
    const element=document.activeElement, renderNumber=visitor;
    window.setTimeout(()=>{
      if(visitor===renderNumber&&document.activeElement===document.body&&
        element?.isConnected&&!element.closest("[hidden]"))element.focus({preventScroll:true});
    },0);
  }
  function popState(event) {
    const state=validState(event.state?.[historyKey]);
    if(resetPending) {
      resetPending=moving=false;
      returnToStart();
      finishTraversedFocus();
      return;
    }
    const explicitBack=moving;
    moving=false;
    if(!state||(!explicitBack&&state.group===group&&state.result===result))return;
    apply(state,state.result?"result":state.group?"question":"start");
    finishTraversedFocus();
  }
  function goBack() {
    if(moving)return;
    if(depth>0&&validState(window.history.state?.[historyKey])) {
      moving=true;
      window.history.back();
      return;
    }
    if(!result){returnToStart();return;}
    const state={group,result:"",depth:0};
    bookmark(state,true);
    apply(state,"question");
  }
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
      const route=entry.querySelector("[data-usb-route]");
      if(route)route.classList.toggle("usb-route-active",active);
      get("check-label",entry).hidden=!active;
      get("card-actions",entry).hidden=!active;
      for(const check of entry.querySelectorAll("[data-connection-step]"))check.hidden=check.disabled=!active;
      get("output",entry).hidden=true;
      get("card-status",entry).textContent="";
      const marked=entry.querySelector("[data-connection-step]:checked");
      get("journal",entry).hidden=!active||!marked||!window.TechPomoshnikCaseDraft;
    }
    status.textContent=showAll?messages.all:card?messages.plan:current?messages.next:messages.first;
    if(focus==="result"&&card){
      get("title",card).focus();
      const view=visitor;
      window.requestAnimationFrame?.(()=>{
        if(view===visitor&&!card.hidden)card.scrollIntoView?.({block:"start",behavior:"instant"});
      });
    }
    if(focus==="question"&&current)(previous?.isConnected ? previous : current.querySelector("h2")).focus();
    if(focus==="start")start.querySelector("h2").focus();
    if(focus==="group"&&current)current.querySelector("h2").focus();
    if(focus==="all")title.focus();
  }
  function hashEntry(){
    const state=stateForHash();
    if(!state.group||validState(window.history.state?.[historyKey]))return;
    bookmark(state,true);
    apply(state,state.result?"result":"group");
  }
  topics.forEach(link=>link.addEventListener("click",event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    if(!moving&&questions.has(link.dataset.connectionGroup))advance(link.dataset.connectionGroup,"","group");
  }));
  for(const [key,panel] of questions){
    for(const button of panel.querySelectorAll("button[data-connection-result]")){
      button.addEventListener("click",()=>{
        const id=button.dataset.connectionResult;
        if(moving||group!==key||!cards.has(id))return;
        advance(key,id,"result");
      });
    }
  }
  for(const [id,card] of cards){
    const checks=[...card.querySelectorAll("[data-connection-step]")];
    const journal=get("journal",card),output=get("output",card),copy=get("copy",card);
    get("answer-back",card)?.addEventListener("click",goBack);
    checks.forEach(check=>check.addEventListener("change",()=>{
      journal.hidden=result!==id||showAll||!checks.some(item=>item.checked)||!window.TechPomoshnikCaseDraft;
    }));
    journal.addEventListener("click",()=>{
      const marked=checks.filter(check=>check.checked).map(check=>"• "+check.nextElementSibling.textContent);
      if(result!==id||showAll||!marked.length)return;
      window.TechPomoshnikCaseDraft?.open(get("title",card).textContent,card.dataset.device,"doing",messages.draftNote+"\n"+marked.join("\n"));
    });
    const copyResult=async(text, confirmation)=>{
      if(result!==id||showAll)return;
      const ticket=visitor;
      output.hidden=true;
      try{
        await navigator.clipboard.writeText(text);
        if(ticket===visitor)get("card-status",card).textContent=confirmation;
      }catch{
        if(ticket!==visitor)return;
        output.hidden=false;output.value=text;output.focus();output.select();
        get("card-status",card).textContent=messages.manual;
      }
    };
    copy.addEventListener("click",()=>copyResult(summary(card),messages.copied));
    get("share",card).addEventListener("click",()=>{
      const address="https://daveban0.github.io/techpomoshnik/"+(en?"en/":"")+"connection-help.html#"+id;
      copyResult(address,messages.shared);
    });
  }
  back.addEventListener("click",goBack);
  reset.addEventListener("click",()=>{
    if(moving)return;
    for(const check of page.querySelectorAll("[data-connection-step]"))check.checked=false;
    if(depth>0&&validState(window.history.state?.[historyKey])) {
      resetPending=moving=true;
      window.history.go(-depth);
    } else returnToStart();
  });
  all.addEventListener("click",()=>{if(!moving){showAll=!showAll;render(showAll?"all":result?"result":"");}});
  window.addEventListener("hashchange",hashEntry);
  window.addEventListener("popstate",popState);
  const initial=validState(window.history.state?.[historyKey])||stateForHash();
  bookmark(initial,true);
  wizard.hidden=false;
  apply(initial,"");
  if(initial.result&&initial.depth===0){
    const entry=visitor;
    const focusInitial=()=>window.setTimeout(()=>{
      if(entry===visitor&&result===initial.result)render("result");
    },0);
    if(document.readyState==="complete")focusInitial();
    else window.addEventListener("load",focusInitial,{once:true});
  }
})();
