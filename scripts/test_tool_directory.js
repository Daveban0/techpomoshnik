"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{JSDOM}=require("jsdom");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
for(const locale of ["","en/"]){
 for(const native of [false,true]){
  const {window:w}=new JSDOM(read(locale+"tools.html"),{url:"https://example.test/techpomoshnik/"+locale+"tools.html",runScripts:"outside-only"});
  const d=w.document,q=s=>d.querySelector(s),count=()=>d.querySelectorAll("[data-tool-entry]:not([hidden])").length;
  if(native){const meta=d.createElement("meta");meta.name="techpomoshnik-native-app";d.head.append(meta);}
  let requests=[];w.fetch=(...data)=>{requests.push(data);throw Error("unexpected network");};
  const query=q("[data-tools-query]"),category=q("[data-tools-category]"),access=q("[data-tools-access]");
  const act=(target,value,event)=>{target.value=value;target.dispatchEvent(new w.Event(event));};
  assert.equal(q("[data-tools-filter]").hidden,true);
  assert.equal(count(),16);
  w.eval(read("tools-directory.js"));
  assert.equal(q("[data-tools-filter]").hidden,false);
  const camera=q('a[href$="diagnostics.html#camera-test"]');
  assert.equal(camera.getAttribute("href"),"diagnostics.html#camera-test");
  const network=q('a[href$="diagnostics.html#network-test"]');
  assert.equal(network.getAttribute("href"),(native?"https://daveban0.github.io/techpomoshnik/"+locale:"")+"diagnostics.html#network-test");
  const mic=locale?"microphone":"микрофон";
  act(query,mic,"input");assert.equal(count(),1);
  act(access,"local","change");assert.equal(count(),0);assert.equal(q("[data-tools-empty]").hidden,false);
  act(access,"permission","change");assert.equal(count(),1);
  act(category,"display","change");assert.equal(count(),0);
  q("[data-tools-clear]").click();assert.equal(count(),16);assert.equal(d.activeElement,query);
  act(access,"live","change");assert.equal(count(),1);
  assert.equal(q("[data-tools-count]").textContent.includes("16"),true);
  assert.deepEqual(requests,[]);assert.equal(w.location.search,"");assert.equal(w.localStorage.length,0);
  w.close();
 }
}
console.log("Tool directory bilingual search, combined filters, native browser fallback and local-only queries checked.");
