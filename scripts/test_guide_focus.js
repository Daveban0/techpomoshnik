"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{JSDOM}=require("jsdom");
const root=path.join(__dirname,".."),code=fs.readFileSync(path.join(root,"related-guides.js"),"utf8");
for(const locale of ["","en/"])for(const file of ["guide-03.html","guide-57.html"]){
 const {window:w}=new JSDOM(fs.readFileSync(path.join(root,locale,file),"utf8"),{
  url:"https://example.test/techpomoshnik/"+locale+file,runScripts:"outside-only",pretendToBeVisual:true
 });
 const doc=w.document,id=Number(file.slice(6,8));
 w.matchMedia=()=>({matches:true,addEventListener(){}});
 const k="techpomoshnik-guide-progress-"+id;
 w.localStorage.setItem(k,"[true,false]");
 w.eval(code);
 const toggle=doc.querySelector(".guide-focus-toggle"),panel=doc.querySelector(".guide-step-focus");
 const steps=[...doc.querySelectorAll(".guide-step-checkbox")],count=panel.querySelector(".guide-focus-count");
 assert.ok(toggle&&panel.hidden&&steps.length>=3);
 toggle.click();
 assert.equal(toggle.getAttribute("aria-expanded"),"true");
 assert.match(count.textContent,locale?/Step 2 of/:/Шаг 2 из/);
 assert.equal(doc.activeElement,panel.querySelector("h3"));
 const snapshot=w.localStorage.getItem(k);
 panel.querySelector(".guide-focus-prev").click();
 assert.match(count.textContent,locale?/Step 1 of/:/Шаг 1 из/);
 panel.querySelector(".guide-focus-next").click();
 assert.equal(w.localStorage.getItem(k),snapshot,"browsing does not mark steps");
 panel.querySelector(".guide-focus-check").click();
 assert.equal(steps[1].checked,true);
 assert.match(count.textContent,locale?/Step 3 of/:/Шаг 3 из/);
 assert.equal(JSON.parse(w.localStorage.getItem(k))[1],true);
 panel.querySelector(".guide-focus-original").click();
 assert.equal(doc.activeElement,steps[2]);
 panel.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Escape",bubbles:true,cancelable:true}));
 assert.equal(panel.hidden,true);
 assert.equal(doc.activeElement,toggle);
 assert.equal(doc.querySelector("article > ol > .guide-step-focus"),null);
 assert.equal(w.location.hash,"");
 w.close();
}
console.log("One-step reading preserves bilingual ordered/section structure, real checklist persistence, original focus, and optional Escape dismissal.");
