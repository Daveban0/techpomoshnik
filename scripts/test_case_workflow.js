"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{JSDOM}=require("jsdom");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
const step=()=>new Promise(setImmediate);
(async()=>{
for(const locale of ["","en/"]){
 const {window:w}=new JSDOM(read(locale+"cases.html"),{url:"https://example.test/techpomoshnik/"+locale+"cases.html",runScripts:"outside-only"});
 const d=w.document,q=s=>d.querySelector(s),details=()=>[...d.querySelectorAll(".case-entry details")];
 const base={created:1,updated:1};
 const items=[
  {id:"a".repeat(32),title:"Тёмный экран",device:"windows",state:"doing",observation:"private-ID <img src=secret>",attempts:"private notes",...base},
  {id:"b".repeat(32),title:"Заряд Android",device:"android",state:"done",observation:"",attempts:"",...base}
 ];
 w.eval(read("case-store.js"));
 w.TechPomoshnikCaseStore.write(items);
 const snapshot=w.localStorage.getItem(w.TechPomoshnikCaseStore.KEY);
 let files=[],urls=[],revoked=[],copies=[],traffic=[];
 w.fetch=(...data)=>{traffic.push(data);throw Error("unexpected network");};
 w.URL.createObjectURL=blob=>{files.push(blob);return "blob:https://example.test/"+files.length;};
 w.URL.revokeObjectURL=url=>{revoked.push(url);};
 w.HTMLAnchorElement.prototype.click=function(){urls.push([this.href,this.download]);};
 Object.defineProperty(w.navigator,"clipboard",{value:{writeText:async text=>{copies.push(text);}}});
 w.eval(read("cases.js"));
 assert.equal(details().length,2);
 const filter=q("[data-case-title-filter]");
 filter.value="екран темный";filter.dispatchEvent(new w.Event("input"));
 assert.equal(details().length,0,"Different letters do not match");
 filter.value="экран темный";filter.dispatchEvent(new w.Event("input"));
 assert.equal(details().length,1,"Words in either order and ё/е match");
 const platform=q("[data-case-platform-filter]");
 platform.value="android";platform.dispatchEvent(new w.Event("change"));
 assert.equal(details().length,0,"Platform combines with title");
 assert.match(q("[data-case-filter-count]").textContent,/0.*2/);
 q("[data-case-filter-clear]").click();
 assert.equal(d.activeElement,filter);
 assert.equal(details().length,2);
 details()[0].open=true;q("[data-case-summary-open]").click();
 const preview=q("[data-case-summary]"),summary=q("[data-case-summary-text]");
 assert.equal(preview.hidden,false);
 assert.equal(d.activeElement,summary);
 assert.match(summary.value,/Windows/);
 assert.doesNotMatch(summary.value,/private|Тёмный|img|^https/im);
 assert.deepEqual(copies,[]);assert.deepEqual(files,[]);
 for(const field of ["title","details"]){
   const el=q("[data-case-summary-"+field+"]");el.checked=true;el.dispatchEvent(new w.Event("change"));
 }
 assert.match(summary.value,/private-ID <img src=secret>/);
 assert.equal(q("img[src=secret]"),null);
 summary.value="Edited public text\r\nChecked cable";
 summary.dispatchEvent(new w.Event("input"));
 q("[data-case-summary-copy]").click();await step();
 assert.deepEqual(copies,["Edited public text\nChecked cable"]);
 q("[data-case-summary-download]").click();
 assert.deepEqual(urls,[["blob:https://example.test/1","techpomoshnik-summary.txt"]]);
 assert.equal(files[0].type,"text/plain;charset=utf-8");
 const fileText=await new Promise(ok=>{const r=new w.FileReader();r.onload=()=>ok(r.result);r.readAsText(files[0]);});
 assert.equal(fileText,copies[0]);
 assert.deepEqual(traffic,[]);
 assert.equal(w.localStorage.getItem(w.TechPomoshnikCaseStore.KEY),snapshot,"Preview and export never overwrite cases");
 summary.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
 assert.equal(preview.hidden,true);
 assert.equal(summary.value,"");
 assert.equal(d.activeElement,q("[data-case-summary-open]"));
 w.dispatchEvent(new w.Event("pagehide"));
 assert.deepEqual(revoked,["blob:https://example.test/1"]);
 w.close();
 }
 console.log("Journal filters, opt-in case details, edited preview, local text files and no external traffic passed in both languages.");
})().catch(err=>{console.error(err);process.exitCode=1;});
