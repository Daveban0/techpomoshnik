"use strict";
const assert=require("node:assert/strict"),puppeteer=require("puppeteer-core");
const base="https://daveban0.github.io/techpomoshnik/";
(async()=>{
 const executablePath=process.env.CHROME_BIN;
 const browser=await puppeteer.launch({executablePath,args:["--no-sandbox","--disable-dev-shm-usage","--disable-background-networking"],headless:true});
 try {
  const tab=await browser.newPage();await tab.setViewport({width:393,height:854,isMobile:true,hasTouch:true});await tab.setCacheEnabled(false);
  const errors=[];tab.on("pageerror",e=>errors.push(e.message));
  await tab.goto(base,{waitUntil:"load"});
  await tab.waitForFunction(()=>!!navigator.serviceWorker.controller,{timeout:35000});
  const site=await tab.evaluate(()=>new Promise(resolve=>{
    const channel=new MessageChannel(),t=setTimeout(()=>resolve(null),5000);
    channel.port1.onmessage=e=>{clearTimeout(t);channel.port1.close();resolve(e.data);};
    navigator.serviceWorker.controller.postMessage({type:"GET_SITE_BUILD"},[channel.port2]);
  }));
  assert.deepEqual(site,{type:"site-build",shell:101,guides:79});
  const indexed=await tab.$eval("#searchForm input",input=>{
    input.value="андроид подключен к вайфаю но нет интернета";
    input.dispatchEvent(new Event("input",{bubbles:true}));
    return [document.querySelector("#toolSearchList a").getAttribute("href"),location.search];
  });
  assert.deepEqual(indexed,["connection-help.html#wifi-android",""]);
  await tab.goto(base+"diagnostics.html#network-test",{waitUntil:"load"});
  await tab.waitForSelector("[data-network-start]",{visible:true});
  await tab.$eval("[data-network-start]",button=>button.click());
  await tab.waitForFunction(()=>document.querySelector("[data-network-status]").dataset.result==="success",{timeout:10000});
  await tab.goto(base+"en/battery-tools.html",{waitUntil:"load"});
  await tab.waitForSelector("h1",{visible:true});
  const offline=await browser.newPage();await offline.setViewport({width:393,height:854,isMobile:true,hasTouch:true});
  await offline.setCacheEnabled(false);await offline.setOfflineMode(true);
  const fallback=await offline.goto(base+"en/connection-help.html#wifi-android",{waitUntil:"load",timeout:15000});
  assert.ok(fallback?.ok()&&fallback.fromServiceWorker());
  await offline.waitForSelector("[data-connection-card=wifi-android]",{visible:true});
  const external=await offline.goto(base+"en/battery-tools.html",{waitUntil:"load",timeout:15000});
  assert.ok(external?.ok()&&external.fromServiceWorker());
  assert.match(await offline.$eval("h1",e=>e.textContent),/battery/i);
  assert.deepEqual(errors,[]);
  console.log("Published v101 checked in Chromium: precise search, genuine live probe, offline connection help and a visited tool remained usable.");
 }finally{await browser.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
