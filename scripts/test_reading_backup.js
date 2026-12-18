"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {JSDOM}=require("jsdom");
const root=path.join(__dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");
const keys={theme:"techpomoshnik-theme",scale:"techpomoshnik-text-size",outlines:"techpomoshnik-stronger-outlines"};
function open(prefix){
  const {window:w}=new JSDOM(read(prefix+"privacy.html"),{
    url:"https://example.test/techpomoshnik/"+prefix+"privacy.html",runScripts:"outside-only",pretendToBeVisual:true
  });
  const doc=w.document;
  const get=id=>doc.querySelector("[data-backup-"+id+"]");
  const requests=[];
  w.fetch=(...args)=>{requests.push(args);throw Error("unexpected network");};
  w.eval(read("case-store.js"));
  w.eval(read("privacy-backup.js"));
  const text=()=>{get("create").click();return get("output").value;};
  const load=value=>{
    get("input").value=typeof value==="string"?value:JSON.stringify(value);
    get("input").dispatchEvent(new w.Event("input",{bubbles:true}));
    get("check").click();
  };
  return {w,s:w.localStorage,get,load,text,requests};
}
for(const prefix of ["","en/"]){
  const a=open(prefix),b=open(prefix);
  assert.equal(a.get("include-reading").checked,false,"Exporting reading preferences is opt-in");
  a.get("include-reading").checked=true;
  assert.equal(JSON.parse(a.text()).version,2,"Defaults produce the usual older-compatible backup");
  a.s.setItem(keys.theme,"dark");
  a.s.setItem(keys.scale,"130");
  a.s.setItem(keys.outlines,"true");
  a.s.setItem("unrelated-user-setting","Never export this");
  a.get("include-reading").checked=false;
  assert.equal(JSON.parse(a.text()).reading,undefined);
  a.get("include-reading").checked=true;
  const data=JSON.parse(a.text());
  assert.equal(data.version,5);
  assert.deepEqual(data.reading,{theme:"dark",scale:"130",outlines:"true"});
  assert.deepEqual(data.cases,[],"Selecting reading settings does not include any journal data");
  assert.doesNotMatch(JSON.stringify(data),/Never export this/);
  const old=JSON.parse(JSON.stringify(data));
  delete old.reading;
  delete old.cases;
  old.version=3;
  b.load(old);
  assert.equal(b.get("restore").disabled,true,"An empty older backup is a no-op");
  b.s.setItem(keys.theme,"light");
  b.load(data);
  assert.equal(b.s.getItem(keys.scale),null,"Preview alone changes nothing");
  assert.match(b.get("preview").textContent,prefix?/reading size and stronger|reading size, stronger outlines/:/размер текста, чёткие границы/);
  assert.equal(b.get("restore").disabled,false);
  b.s.setItem(keys.outlines,"false");
  b.get("restore").click();
  assert.equal(b.s.getItem(keys.scale),null,"A concurrent change asks the reader to confirm the revised selection");
  assert.match(b.get("status").textContent,prefix?/changed after the preview/:/изменились после проверки/);
  b.get("restore").click();
  assert.equal(b.s.getItem(keys.theme),"light","Do not overwrite an existing theme");
  assert.equal(b.s.getItem(keys.outlines),"false","Do not overwrite an existing outline setting");
  assert.equal(b.s.getItem(keys.scale),"130");
  assert.match(b.get("status").textContent,prefix?/Reopen the page to apply/:/откройте страницу заново/);
  b.load(data);
  assert.equal(b.get("restore").disabled,true,"The same settings are not applied twice");
  for(const reading of [[],{},null,{theme:"system"},{theme:"dark",secret:"leak"},{scale:130},
        {scale:"999"},{outlines:true},{outlines:"0"},JSON.parse('{"__proto__":"dark"}')]){
    b.load({...data,reading});
    assert.equal(b.get("restore").disabled,true);
    assert.match(b.get("status").textContent,prefix?/not valid/:/не поддерживается/);
  }
  assert.deepEqual(a.requests,[]);
  assert.deepEqual(b.requests,[]);
  a.w.close();b.w.close();
}
console.log("Optional RU/EN reading preferences: compatible default export, strict v5 fields, no network, preview, concurrent change checks and merge-only import.");
