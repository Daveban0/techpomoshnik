"use strict";

const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {JSDOM}=require("jsdom");
const source=fs.readFileSync(path.join(__dirname,"..","pwa.js"),"utf8");

for(const en of [false,true]){
 for(const native of [false,true]){
  const {window:w}=new JSDOM(`<!doctype html><html lang="${en?"en":"ru"}"><head>${native?'<meta name="techpomoshnik-native-app" content="true">':""}</head><body><main><input id="unchanged"></main></body></html>`,{url:"https://example.test/techpomoshnik/",runScripts:"outside-only"});
  const d=w.document;
  const serviceWorker=new w.EventTarget();
  serviceWorker.controller=null;
  Object.defineProperty(w.navigator,"serviceWorker",{value:serviceWorker});
  w.matchMedia=()=>({matches:false});
  const input=d.getElementById("unchanged");
  input.value="keep editing";
  input.focus();
  w.eval(source);
  const control=()=>{
   serviceWorker.controller={};
   serviceWorker.dispatchEvent(new w.Event("controllerchange"));
  };
  control();
  assert.equal(d.querySelector(".site-update"),null,"First activation does not show an update");
  control();
  const region=d.querySelector(".site-update");
  assert.equal(!!region,!native,"Only an existing website shows an update");
  if(!native){
   assert.match(region.querySelector("[role=status]").textContent,en?/newer version/:/Новая версия/);
   assert.equal(d.activeElement,input,"An update does not interrupt editing");
   assert.equal(input.value,"keep editing");
   control();
   assert.equal(d.querySelectorAll(".site-update").length,1,"Only one notice is shown");
   const dismiss=region.querySelector(".site-update-later");
   dismiss.focus();
   dismiss.click();
   assert.equal(d.querySelector(".site-update"),null);
   assert.equal(d.activeElement,input);
   assert.equal(input.value,"keep editing");
  }
  w.close();
 }
}
console.log("Bilingual PWA update notice: first visit, existing controller, dismissal, focus and native exclusion pass.");
