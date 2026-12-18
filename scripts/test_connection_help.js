"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{JSDOM, VirtualConsole}=require("jsdom");
const root=path.join(__dirname,".."),read=f=>fs.readFileSync(path.join(root,f),"utf8");
const catalogue=JSON.parse(read("scripts/connection_help.json"));
const tick=()=>new Promise(setImmediate);
const until=async (check,message)=>{
  for(let i=0;i<60;i++){
    if(check())return;
    await new Promise(resolve=>setTimeout(resolve,6));
  }
  assert.fail(message);
};

(async()=>{
 for(const locale of ["","en/"]){
  const en=!!locale,language=en?"en":"ru";
  for(const native of [false,true]){
   const scriptErrors=[];
   const virtualConsole=new VirtualConsole();
   virtualConsole.on("jsdomError",error=>scriptErrors.push(error.message));
   const {window:w}=new JSDOM(read(locale+"connection-help.html"),{url:"https://example.test/techpomoshnik/"+locale+"connection-help.html",runScripts:"outside-only",pretendToBeVisual:true,virtualConsole});
   const d=w.document,q=s=>d.querySelector(s),get=k=>q("[data-connection-"+k+"]");
   if(native){const meta=d.createElement("meta");meta.name="techpomoshnik-native-app";d.head.append(meta);}
   const seen=[],copied=[],drafts=[];
   w.fetch=(...args)=>{seen.push(args);throw Error("unexpected network");};
   Object.defineProperty(w.navigator,"clipboard",{value:{writeText:async text=>{copied.push(text);}} ,configurable:true});
   w.TechPomoshnikCaseDraft={open(...args){drafts.push(args);return true;}};
   assert.equal(get("wizard").hidden,true);
   assert.equal(d.querySelectorAll("[data-connection-card]:not([hidden])").length,catalogue.items.length);
   for(const article of d.querySelectorAll("[data-connection-card]")){
    for(const ref of article.querySelectorAll('a[href^="guide-"]'))assert.ok(read(locale+ref.getAttribute("href")).includes("<h1>"));
   }
   w.eval(read("connection-help.js"));
   assert.equal(get("wizard").hidden,false);
   assert.equal(get("cards").hidden,true);
   for(const group of catalogue.groups){
    q('[data-connection-group="'+group.id+'"]').click();
    assert.equal(d.activeElement.id,"question-"+group.id);
    for(const id of group.ids){
     const choice=q('[data-connection-question="'+group.id+'"] [data-connection-result="'+id+'"]');
     choice.click();
     const card=q('[data-connection-card="'+id+'"]');
     assert.equal(card.hidden,false);
     assert.equal(d.querySelectorAll("[data-connection-card]:not([hidden])").length,1);
     assert.equal(d.activeElement,card.querySelector("h3"));
     assert.equal(card.querySelector("h3").textContent,catalogue.items.find(item=>item.id===id)[language].title);
     assert.equal(card.querySelectorAll('input[type="checkbox"]:not([hidden])').length,3);
     const diagram=card.querySelector("[data-usb-route]");
     assert.equal(Boolean(diagram),id.startsWith("usb-"));
     if(diagram){
       assert.ok(diagram.classList.contains("usb-route-active"));
       assert.equal(diagram.querySelectorAll(".usb-labels span").length,3);
       assert.equal(diagram.querySelector("svg").getAttribute("aria-hidden"),"true");
       assert.match(diagram.querySelector("figcaption").textContent,en?/not a measured test result/:/не результат измерения/);
     }

     if(id===group.ids[0])w.history.back();
     else if(id===group.ids[1])card.querySelector("[data-connection-answer-back]").click();
     else get("back").click();
     await until(()=>d.activeElement===choice,"Browser/Android back and both buttons restore the selected symptom");
     assert.equal(get("cards").hidden,true);
    }
    get("back").click();
    await until(()=>d.activeElement.id==="connection-choose","Going back again restores the connection chooser");
   }
   q('[data-connection-group="wifi"]').click();
   q('[data-connection-question="wifi"] [data-connection-result="wifi-android"]').click();
   const panel=q('[data-connection-card="wifi-android"]');
   const [first,second]=panel.querySelectorAll("[data-connection-step]");
   const button=panel.querySelector("[data-connection-journal]");
   assert.equal(button.hidden,true);
   first.click();assert.equal(button.hidden,false);
   button.click();assert.equal(drafts.length,1);
   assert.equal(drafts[0][1],"android");assert.equal(drafts[0][2],"doing");
   assert.ok(drafts[0][3].includes(first.nextElementSibling.textContent));
   assert.ok(!drafts[0][3].includes(second.nextElementSibling.textContent));
   panel.querySelector("[data-connection-copy]").click();await tick();
   assert.equal(copied.length,1);assert.ok(copied[0].includes(first.nextElementSibling.textContent));
   panel.querySelector("[data-connection-share]").click();await tick();
   assert.equal(copied[1],"https://daveban0.github.io/techpomoshnik/"+locale+"connection-help.html#wifi-android");
   Object.defineProperty(w.navigator,"clipboard",{value:{writeText:async()=>{throw Error("blocked");}},configurable:true});
   panel.querySelector("[data-connection-copy]").click();await tick();
   const output=panel.querySelector("[data-connection-output]");
   assert.equal(output.hidden,false);assert.equal(d.activeElement,output);assert.equal(output.selectionEnd,output.value.length);
   get("all").click();assert.equal(d.querySelectorAll("[data-connection-card]:not([hidden])").length,catalogue.items.length);
   get("all").click();assert.equal(d.querySelectorAll("[data-connection-card]:not([hidden])").length,1);
   get("reset").click();
   await until(()=>d.activeElement.id==="connection-choose","Reset returns to the start without leaving the tool");
   assert.equal(first.checked,false);assert.equal(output.hidden,true);
   w.location.hash="#bluetooth";
   await until(()=>!q('[data-connection-question="bluetooth"]').hidden,"A new symptom hash enters the chosen group");
   assert.equal(q('[data-connection-question="bluetooth"]').hidden,false);
   w.location.hash="#bt-call";
   await until(()=>!q('[data-connection-card="bt-call"]').hidden,"Result hash shows a precise result");
   assert.equal(d.activeElement,q('[data-connection-card="bt-call"] h3'));
   q('[data-connection-card="bt-call"] [data-connection-answer-back]').click();
   assert.equal(q('[data-connection-question="bluetooth"]').hidden,false);
   assert.deepEqual(seen,[]);assert.equal(w.location.search,"");assert.equal(w.localStorage.length,0);assert.equal(w.sessionStorage.length,0);
   assert.deepEqual(scriptErrors,[],"No exceptions inside the connection controls");
   w.close();
  }
 }
 console.log(catalogue.items.length+" bilingual connection outcomes passed, including diagnostic back/reset, copy fallback, opt-in journal and deep links without network/storage.");
})().catch(err=>{console.error(err);process.exitCode=1;});
