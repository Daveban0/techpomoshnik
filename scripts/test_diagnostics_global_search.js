"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const { JSDOM }=require("jsdom");
for(const prefix of ["","en/"]){
 const {window}=new JSDOM(fs.readFileSync(prefix+"diagnostics.html","utf8"),{
  url:"https://example.test/techpomoshnik/"+prefix+"diagnostics.html",runScripts:"outside-only"
 });
 const doc=window.document;
 window.matchMedia=()=>({matches:true,addEventListener(){}});
 for(const script of ["site-theme.js","diagnostics-progress.js","diagnostics-navigation.js","diagnostics-summary.js","smart-search.js","diagnostics-search.js"]){
  window.eval(fs.readFileSync(script,"utf8"));
 }
 window.eval([...doc.scripts].find(s=>s.textContent.includes("const data=")).textContent);
 const form=doc.getElementById("all-diagnostic-search");
 const input=doc.getElementById("all-diagnostic-input");
 const list=doc.getElementById("all-diagnostic-results");
 const type=query=>{input.value=query;input.dispatchEvent(new window.Event("input",{bubbles:true}));};
 assert.equal(form.hidden,false);
 assert.equal(list.hidden,true);
 type("zznotfoundzz");
 assert.equal(list.hidden,true);
 assert.match(doc.getElementById("all-diagnostic-status").textContent,prefix?/No scenario/:/не найден/);
 for(const [query,target] of (prefix
  ? [["laptop won't boot","pc-startup"],["Android phone won't turn on","phone-startup"],["watch will not pair","watch-pairing"]]
  : [["ноутбук не загружается","pc-startup"],["телефон не включается","phone-startup"],["часы не подключаются","watch-pairing"]])){
  type(query);
  assert.ok(list.querySelector(`[data-scenario="${target}"]`),query);
  assert.ok(list.children.length<=6);
  assert.equal(window.location.search,"");
  assert.equal(window.sessionStorage.length,0);
 }
 type(prefix?"laptop won't boot":"ноутбук не загружается");
 form.dispatchEvent(new window.Event("submit",{bubbles:true,cancelable:true}));
 assert.ok(list.contains(doc.activeElement));
 const pick=list.querySelector('[data-scenario="pc-startup"]');
 pick.click();
 assert.equal(doc.getElementById("detail-screen").hidden,false);
 assert.match(doc.getElementById("detail-title").textContent,prefix?/Computer won’t/:/Компьютер не включается/);
 assert.equal(window.location.search,"");
 window.close();
}
console.log("Bilingual cross-device diagnostic search: platform routing, capped results, keyboard entry and no query storage pass.");
