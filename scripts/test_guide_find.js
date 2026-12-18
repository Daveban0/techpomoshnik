"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const { JSDOM }=require("jsdom");
const source=fs.readFileSync("related-guides.js","utf8");
for(const prefix of ["","en/"]){
 const {window}=new JSDOM(fs.readFileSync(prefix+"guide-51.html","utf8"),{
  url:"https://example.test/techpomoshnik/"+prefix+"guide-51.html",runScripts:"outside-only",pretendToBeVisual:true
 });
 const doc=window.document;
 window.matchMedia=()=>({matches:true,addEventListener(){}});
 window.localStorage.setItem("techpomoshnik-guide-notes-51","PrivateNeedle");
 window.eval(source);
 const field=doc.querySelector(".guide-find input"),list=doc.querySelector(".guide-find ul");
 assert.equal(field.spellcheck,false);
 const type=q=>{field.value=q;field.dispatchEvent(new window.Event("input",{bubbles:true}));};
 type("PrivateNeedle");
 assert.equal(list.hidden,true,"search must not index stored private notes");
 type(prefix?"data cable":"передача файлов");
 assert.ok(!list.hidden&&list.children.length<=6);
 assert.ok([...list.querySelectorAll("a")].every(a=>a.hash.startsWith("#guide-")));
 assert.equal(window.location.search,"");
 assert.equal(window.location.hash,"");
 doc.querySelector(".guide-find form").dispatchEvent(new window.Event("submit",{bubbles:true,cancelable:true}));
 assert.ok(list.contains(doc.activeElement));
 doc.querySelector(".guide-find button").click();
 assert.equal(doc.activeElement,field);
 assert.equal(list.hidden,true);
 window.close();
}
console.log("Guide find searches authored bilingual content only, leaves private notes and URLs untouched, and supports keyboard focus.");
for (const prefix of ["","en/"]) {
  const {window}=new JSDOM(fs.readFileSync(prefix+"guide-03.html","utf8"),{
    url:"https://example.test/techpomoshnik/"+prefix+"guide-03.html",runScripts:"outside-only"
  });
  const doc=window.document;
  window.matchMedia=()=>({matches:true,addEventListener(){}});
  window.eval(source);
  const search=doc.querySelector(".guide-find");
  assert.ok(search, "older list-based guides still have a search");
  assert.equal(search.closest("ol, ul"),null,"search must not interrupt ordered step lists");
  assert.ok([...doc.querySelectorAll("article > ol > *")].every(el=>el.tagName==="LI"));
  window.close();
}
