"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const { JSDOM }=require("jsdom");
for(const prefix of ["","en/"]){
 const {window}=new JSDOM(fs.readFileSync(prefix+"apps.html","utf8"),{
  url:"https://example.test/techpomoshnik/"+prefix+"apps.html",runScripts:"outside-only"
 });
 const doc=window.document;
 window.matchMedia=()=>({matches:true,addEventListener(){}});
 for(const name of ["site-theme.js","app-search.js"])window.eval(fs.readFileSync(name,"utf8"));
 window.eval([...doc.scripts].find(s=>s.textContent.includes("const apps")).textContent);
 const input=doc.getElementById("search"), select=doc.getElementById("sort");
 const results=()=>[...doc.querySelectorAll("#grid h2")].map(x=>x.textContent);
 const type=query=>{input.value=query;input.dispatchEvent(new window.Event("input",{bubbles:true}));};
 const original=results(); assert.equal(original.length,20);
 for(const [query,result] of (prefix
  ? [["extract zip archive","7-Zip"],["send photos without internet","LocalSend"],["2fa codes","Google Authenticator"],["capture part of a screen","ShareX"]]
  : [["распаковать архив zip","7-Zip"],["как передать фото без интернета","LocalSend"],["двухфакторные коды входа","Google Authenticator"],["сделать скрин выбранной области","ShareX"]])){
  type(query);
  assert.equal(results()[0],result,query);
  assert.equal(window.location.search,"");
  assert.equal(new URLSearchParams(window.location.hash.slice(1)).get("q"),query);
 }
 type("unrelatedunfindablephrase");
 assert.equal(results().length,0);
 type("");
 select.value="za";select.dispatchEvent(new window.Event("change",{bubbles:true}));
 assert.deepEqual(results(),[...original].reverse());
 assert.equal(new URLSearchParams(window.location.search).get("sort"),"za");
 type(prefix?"extract zip":"распаковать zip");
 const exclude=doc.querySelector('.filters [data-filter="Wear OS"]');
 exclude.click();
 assert.equal(results().length,0,"Task, saved and platform filters continue to constrain search");
 window.close();
}
console.log("Bilingual app search understands task wording, keeps alphabetical controls, respects platform filters and uses private fragments.");
