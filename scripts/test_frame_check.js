"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const { JSDOM }=require("jsdom");
const source=fs.readFileSync("frame-check.js","utf8");
for(const prefix of ["","en/"]){
 const {window}=new JSDOM(fs.readFileSync(prefix+"diagnostics.html","utf8"),{
  url:"https://example.test/techpomoshnik/"+prefix+"diagnostics.html#frame-test",runScripts:"outside-only",pretendToBeVisual:true
 });
 const doc=window.document;
 let hidden=false, reduced=!!prefix, seq=0;
 Object.defineProperty(doc,"hidden",{get:()=>hidden});
 const pending=new Map();
 window.requestAnimationFrame=fn=>{pending.set(++seq,fn);return seq;};
 window.cancelAnimationFrame=id=>pending.delete(id);
 window.matchMedia=()=>({matches:reduced,addEventListener(){}});
 window.eval(source);
 const stat=window.TechPomoshnikFrameCheck.summarize;
 assert.equal(stat([0,5]),null);
 const r=stat([16,16,16,16,16,45]);
 assert.equal(r.count,6);
 assert.equal(r.median,16);
 assert.equal(r.longest,45);
 assert.equal(r.slow,1);
 assert.equal(r.threshold,32);
 const s=name=>doc.querySelector("[data-frame-"+name+"]");
 const f=stamp=>{const batch=[...pending.values()];pending.clear();batch.forEach(cb=>cb(stamp));};
 assert.equal(s("motion").checked,!reduced);
 assert.equal(s("track").hidden,reduced);
 s("start").focus();s("start").click();
 assert.equal(doc.activeElement,s("stop"));
 for(let t=0;t<=3250;t+=16.67) f(t);
 assert.equal(s("metrics").hidden,false);
 assert.match(s("fps").textContent,/60/);
 assert.equal(doc.activeElement,s("start"));
 assert.equal(pending.size,0);
 s("start").click();f(0);f(200);
 hidden=true;doc.dispatchEvent(new window.Event("visibilitychange"));
 assert.equal(pending.size,0);
 assert.equal(s("metrics").hidden,true);
 assert.match(s("status").textContent,prefix?/stopped/:/остановлен/);
 assert.equal(window.sessionStorage.length,0);
 assert.equal(window.localStorage.length,0);
 window.close();
}
console.log("Browser frame check: correct intervals, reduced motion, focus, hidden-page cancellation, no storage.");
