"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{JSDOM}=require("jsdom");
const root=path.join(__dirname,".."),read=file=>fs.readFileSync(path.join(root,file),"utf8");
const pairs=[
 ["Android","Android","android-touch","фантомные касания","ghost touches","58"],
 ["Windows","Windows","pc-bluetooth-audio","наушники подключены нет звука","headphones connected but no sound","57"],
 ["Умные часы","Smartwatches","watch-workout-map","часы не пишут gps","workout has no map","59"]
];
for(const locale of ["","en/"]){
 const en=Boolean(locale);
 for(const [ruGroup,enGroup,id,ruQuery,enQuery,guide] of pairs){
  const group=en?enGroup:ruGroup;
  const route=new URLSearchParams({device:group,issue:id});
  const {window:w}=new JSDOM(read(locale+"diagnostics.html"),{
   url:"https://example.test/techpomoshnik/"+locale+"diagnostics.html?"+route+"#guided-check",
   runScripts:"outside-only",pretendToBeVisual:true
  });
  const doc=w.document;
  w.matchMedia=()=>({matches:true,addEventListener(){}});
  for(const js of ["smart-search.js","diagnostics-progress.js","diagnostics-navigation.js","diagnostics-search.js","diagnostics-summary.js"]) w.eval(read(js));
  w.eval([...doc.scripts].find(s=>s.textContent.includes("const data=")).textContent);
  assert.equal(doc.querySelector("#detail-screen").hidden,false,"public direct route opens the right checklist");
  assert.equal(doc.querySelectorAll("#step-list .check-item").length,4);
  assert.ok(doc.querySelector(`#related-list a[href="guide-${guide}.html"]`));
  doc.querySelector("#diag-step-0").click();
  assert.match(doc.querySelector("#check-progress").textContent,/1 \/ 4/);
  assert.equal(doc.querySelector("#stop-text").textContent.length>30,true);
  doc.querySelector("#restart-detail").click();
  const input=doc.querySelector("#all-diagnostic-input");
  input.value=en?enQuery:ruQuery;input.dispatchEvent(new w.Event("input",{bubbles:true}));
  const first=doc.querySelector("#all-diagnostic-results button");
  assert.ok(first, id);
  first.click();
  assert.equal(doc.querySelector("#detail-screen").hidden,false);
  assert.ok(doc.querySelector(`#related-list a[href="guide-${guide}.html"]`),"natural language goes to the matching new scenario");
  assert.ok(!w.location.href.includes(encodeURIComponent(en?enQuery:ruQuery)));
  w.close();
 }
}
console.log("New Android, Windows and watch scenarios: bilingual deep links, searches, checklists, and safe guides passed.");
