"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),{JSDOM}=require("jsdom");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
const step=()=>new Promise(setImmediate);
(async()=>{
 const listener={};
 vm.runInNewContext(read("service-worker.js"),{URL,self:{registration:{scope:"https://example.test/techpomoshnik/"},addEventListener(key,fn){listener[key]=fn;}}});
 let response;listener.message({data:{type:"GET_SITE_BUILD"},ports:[{postMessage(m){response=m;}}]});
 assert.equal(response.type,"site-build");
 assert.ok(Number.isInteger(response.shell)&&response.shell>=79);
 assert.ok(Number.isInteger(response.guides)&&response.guides>=70);
 for(const locale of ["","en/"]){
  const {window:w}=new JSDOM(read(locale+"about.html"),{url:"https://example.test/techpomoshnik/"+locale+"about.html",runScripts:"outside-only"});
  const d=w.document,q=s=>d.querySelector(s),button=q("[data-site-build-check]");
  let sent=0,updates=0,connected=true;
  const sw=new w.EventTarget();
  sw.controller={postMessage(m,ports){assert.equal(m.type,"GET_SITE_BUILD");sent++;ports[0].postMessage(response);}};
  sw.getRegistration=async()=>({waiting:null,installing:null,update:async()=>{updates++;}});
  Object.defineProperty(w.navigator,"serviceWorker",{value:sw});
  Object.defineProperty(w.navigator,"onLine",{get:()=>connected});
  w.MessageChannel=class{
    constructor(){this.port1={close(){}};this.port2={postMessage:value=>queueMicrotask(()=>this.port1.onmessage?.({data:value}))};}
  };
  w.eval(read("site-status.js"));await step();
  assert.equal(q("[data-site-build]").hidden,false);
  assert.match(q("[data-site-build-version]").textContent,new RegExp(String(response.shell)));
  assert.equal(updates,0);
  connected=false;button.click();await step();assert.equal(updates,0);
  connected=true;button.click();button.click();await step();
  assert.equal(updates,1);assert.equal(sent,2);
  assert.equal(button.getAttribute("aria-disabled"),null);
  assert.equal(w.localStorage.length,0);
  sw.controller=null;sw.dispatchEvent(new w.Event("controllerchange"));
  assert.match(q("[data-site-build-version]").textContent,locale?/not controlled/:/не управляется/);
  w.close();
 }
 for(const locale of ["","en/"]){
  const {window:w}=new JSDOM(read(locale+"about.html"),{url:"https://example.test/techpomoshnik/"+locale+"about.html",runScripts:"outside-only"});
  const d=w.document,meta=d.createElement("meta");
  meta.name="techpomoshnik-native-app";d.head.append(meta);
  const bundle=d.createElement("meta");bundle.name="techpomoshnik-site-build";bundle.content="97";d.head.append(bundle);
  w.TechPomoshnikAndroid={installedVersion:()=>"1.1.190"};
  w.eval(read("site-status.js"));
  assert.match(d.querySelector("[data-site-build-version]").textContent,/1\.1\.190/);
  assert.match(d.querySelector("[data-app-site-bundle]").textContent,/97/);
  assert.equal(d.querySelector("[data-site-build-check]").hidden,true);
  assert.equal(d.querySelector("[data-site-build] a").href,"https://github.com/Daveban0/techpomoshnik/releases/latest");
  assert.ok(d.querySelector("[data-site-build] a[href='#whats-new']"));
  assert.deepEqual([...d.querySelectorAll("#whats-new a")].map(e=>e.getAttribute("href")),
    ["file-tools.html#file-capacity", "board-help.html", "guide-90.html", "guide-91.html", "guide-87.html", "guide-83.html","guide-06.html#interpret-result","index.html#searchForm","index.html#install-options","index.html#first-checks","connection-help.html","diagnostics.html#camera-test","diagnostics.html#mic-test","guide-79.html","privacy.html#guide-backup"]);
  assert.ok(d.querySelector('#whats-new a[href="index.html#install-options"]').closest('.hero-web-offline'));
  w.close();
 }
 console.log("Site status reads bounded build metadata, never checks automatically and does not reload or touch local storage.");
})().catch(err=>{console.error(err);process.exitCode=1;});
