"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{JSDOM}=require("jsdom");
const root=path.join(__dirname,".."), code=fs.readFileSync(path.join(root,"diagnostic-toolbox.js"),"utf8");
for(const locale of ["","en/"]){
 const {window:w}=new JSDOM(fs.readFileSync(path.join(root,locale,"diagnostics.html"),"utf8"),{url:"https://example.test/techpomoshnik/"+locale+"diagnostics.html#camera-test",runScripts:"outside-only"});
 const doc=w.document, links=[...doc.querySelectorAll("[data-diagnostic-tool-group]")];
 const groups=[["input",4],["media",3],["connection",2],["all",9]];
 assert.equal(doc.querySelector("[data-diagnostic-tool-filters]").hidden,true);
 assert.equal(links.length,9);
 const traffic=[];w.fetch=(...x)=>{traffic.push(x);throw Error()};
 w.eval(code);
 for(const [group,count] of groups){
  const filter=doc.querySelector(`[data-diagnostic-tool-filter="${group}"]`);filter.click();
  assert.equal(filter.getAttribute("aria-pressed"),"true");
  assert.equal(links.filter(a=>!a.hidden).length,count);
  assert.match(doc.querySelector("[data-diagnostic-tool-count]").textContent,new RegExp(count+"$"));
  assert.equal(w.location.hash,"#camera-test");
 }
 const media=doc.querySelector('[data-diagnostic-tool-filter="media"]');media.click();media.focus();
 media.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Escape",bubbles:true,cancelable:true}));
 assert.equal(doc.activeElement.dataset.diagnosticToolFilter,"all");assert.ok(links.every(a=>!a.hidden));
 assert.equal(w.localStorage.length,0);assert.deepEqual(traffic,[]);w.close();
}
console.log("Bilingual diagnostic shortcut filters preserve origin, anchors, keyboard focus, and local-only operation.");
