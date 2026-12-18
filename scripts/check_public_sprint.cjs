"use strict";
const assert=require("node:assert/strict");
const puppeteer=require("puppeteer-core");
const base="https://daveban0.github.io/techpomoshnik/";
(async()=>{
 const executablePath=process.env.CHROME_BIN;
 assert.ok(executablePath);
 const browser=await puppeteer.launch({executablePath,args:["--no-sandbox","--disable-dev-shm-usage","--disable-background-networking"],headless:true});
 const mobile={width:393,height:854,isMobile:true,hasTouch:true};
 const card="[data-connection-card=wifi-android]";
 try {
  const page=await browser.newPage();
  await page.setViewport(mobile);
  await page.setCacheEnabled(false);
  for(const [locale,theme,phrase] of [["","light","андроид подключен к вайфай но нет интернета"],["en/","dark","android connected to wifi but no internet"]]){
   await page.emulateMediaFeatures([{name:"prefers-color-scheme",value:theme},{name:"prefers-reduced-motion",value:"reduce"}]);
   await page.goto(base+locale,{waitUntil:"load"});
   await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{timeout:35000});
   const siteBuild=await page.evaluate(()=>new Promise(resolve=>{
     const channel=new MessageChannel(),timer=setTimeout(()=>resolve(null),5000);
     channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data);};
     navigator.serviceWorker.controller.postMessage({type:"GET_SITE_BUILD"},[channel.port2]);
   }));
   assert.deepEqual(siteBuild,{type:"site-build",shell:100,guides:79});
   const found=await page.$eval("#searchForm input",(input,query)=>{
     input.value=query;input.dispatchEvent(new Event("input",{bubbles:true}));
     return [document.querySelector("#toolSearchList a").getAttribute("href"),location.search];
   },phrase);
   assert.deepEqual(found,["connection-help.html#wifi-android",""]);
   assert.equal(await page.$$eval("#first-checks details",all=>all.length),6);
   const first="#first-checks details:first-child";
   await page.$eval(first+" summary",e=>e.scrollIntoView({block:"center",behavior:"instant"}));
   await page.click(first+" summary");
   await page.waitForSelector(first+" a",{visible:true});
   await page.$eval(first+" a",e=>e.scrollIntoView({block:"center",behavior:"instant"}));
   await page.click(first+" a");
   await page.waitForSelector(card,{visible:true});
   assert.equal(page.url(),base+locale+"connection-help.html#wifi-android");
   assert.equal(await page.$$eval("[data-connection-card]:not([hidden])",all=>all.length),1);
   const copied=await page.$eval(card+" [data-connection-share]",button=>new Promise(resolve=>{
     Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>resolve(text)}});
     button.click();
   }));
   assert.equal(copied,base+locale+"connection-help.html#wifi-android");
  }
  await page.goto(base+"en/",{waitUntil:"load"});
  await page.select("#offlineLibraryLanguage","starter-en");
  const download="#downloadOfflineGuides";
  await page.$eval(download,e=>e.scrollIntoView({block:"center",behavior:"instant"}));
  await page.click(download);
  await page.waitForFunction(async()=>{
    const cache=await caches.open("techpomoshnik-shell-starter-v1");
    return (await cache.keys()).length===8&&!document.querySelector("#downloadOfflineGuides").disabled;
  },{timeout:30000,polling:150});
  const cold=await browser.newPage();
  await cold.setViewport(mobile);await cold.setCacheEnabled(false);await cold.setOfflineMode(true);
  const offline=await cold.goto(base+"en/guide-78.html",{waitUntil:"load",timeout:15000});
  assert.ok(offline?.ok()&&offline.fromServiceWorker(),"The unvisited guide opens from its starter download");
  const check=".guide-step-checkbox";
  await cold.waitForSelector(check);
  await cold.$eval(check,e=>e.scrollIntoView({block:"center",behavior:"instant"}));
  await cold.click(check);
  assert.equal(await cold.$eval(check,e=>e.checked),true);
  await cold.goto(base+"en/",{waitUntil:"load",timeout:15000});
  const resume="[data-guide-resume-shortcut]";
  await cold.waitForSelector(resume,{visible:true});
  await cold.$eval(resume,e=>e.scrollIntoView({block:"center",behavior:"instant"}));
  await cold.click(resume);
  await cold.waitForFunction(()=>location.hash==="#continue-checks"&&document.activeElement?.classList.contains("guide-step-checkbox"),{timeout:8000});
  assert.equal(cold.url(),base+"en/guide-78.html#continue-checks");
  assert.equal(await cold.$eval(check,e=>e.checked),true);
  console.log("Published v100: verified both first-check panels and exact queries, direct share link, eight-guide pack, and home resume in a fresh offline Chrome tab.");
 }finally{await browser.close();}
})().catch(err=>{console.error(err.stack);process.exitCode=1;});
