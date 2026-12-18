"use strict";
const assert=require("node:assert/strict"),path=require("node:path");
const root=path.resolve(__dirname,"..");
const puppeteer=require(path.join(root,"node_modules/puppeteer-core")),chromium=require(path.join(root,"node_modules/@sparticuz/chromium"));
const base="https://daveban0.github.io/techpomoshnik/";
(async()=>{
 const chrome=process.env.CHROME_BIN;
 const browser=await puppeteer.launch({
   executablePath:chrome||await chromium.executablePath(),
   args:chrome?["--no-sandbox","--disable-dev-shm-usage","--disable-background-networking"]:
     chromium.args.filter(a=>a!=="--single-process"),headless:true});
 let page;
 try{
  page=await browser.newPage();
  await page.setViewport({width:393,height:854,isMobile:true,hasTouch:true});
  await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
  await page.setCacheEnabled(false);
  await page.goto(base,{waitUntil:"load",timeout:40000});
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{timeout:35000});
  const siteBuild=await page.evaluate(()=>new Promise(resolve=>{
    const channel=new MessageChannel(),timer=setTimeout(()=>resolve(null),3000);
    channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data);};
    navigator.serviceWorker.controller.postMessage({type:"GET_SITE_BUILD"},[channel.port2]);
  }));
  assert.deepEqual(siteBuild,{type:"site-build",shell:98,guides:79});
  const actions=await page.evaluate(()=>{
    const input=document.querySelector("#searchForm input");
    input.value="80070070";
    input.dispatchEvent(new Event("input",{bubbles:true}));
    return [...document.querySelectorAll("#guideAssistList a")].map(e=>e.getAttribute("href"));
  });
  assert.equal(actions[0],"windows-errors.html#code-80070070");
  await page.goto(base+"diagnostics.html#network-test",{waitUntil:"load",timeout:40000});
  await page.waitForSelector("[data-network-start]",{visible:true});
  await page.$eval("[data-network-start]",button=>button.click());
  await page.waitForFunction(()=>document.querySelector("[data-network-status]").dataset.result==="success",{timeout:9000});
  await page.goto(base+"about.html#whats-new",{waitUntil:"load",timeout:40000});
  assert.equal(await page.$eval("#whats-new h2",h=>h.textContent),"Что нового");
  const liveLinks=await page.$$eval("#whats-new a",all=>all.map(a=>a.getAttribute("href")));
  assert.ok(liveLinks.includes("privacy.html#guide-backup"));
  await page.setOfflineMode(true);
  const older=await browser.newPage();
  await older.evaluateOnNewDocument(()=>{
    delete Element.prototype.replaceChildren;
    delete Array.prototype.at;
    delete Object.hasOwn;
  });
  await older.goto(base,{waitUntil:"load",timeout:40000});
  const olderResult=await older.evaluate(()=>{
    const input=document.querySelector("#searchForm input");
    input.value="80070070";
    input.dispatchEvent(new Event("input",{bubbles:true}));
    return [document.querySelector("#guideAssistList a").getAttribute("href"),typeof Element.prototype.replaceChildren];
  });
  assert.deepEqual(olderResult,["windows-errors.html#code-80070070","function"]);
  const offlineUrl=base+"en/connection-help.html";
  const cacheContainsPage=await page.evaluate(async url=>!!(await caches.match(url)),offlineUrl);
  assert.equal(cacheContainsPage,true,"the public service worker cached the English assistant");
  const offpage=await browser.newPage();
  await offpage.setViewport({width:393,height:854,isMobile:true,hasTouch:true});
  await offpage.setCacheEnabled(false);
  await offpage.setOfflineMode(true);
  const offline=await offpage.goto(offlineUrl+"#mobile",{waitUntil:"load",timeout:16000});
  assert.ok(offline?.ok(),"fresh offline tab receives the assistant HTML");
  assert.equal(offline.fromServiceWorker(),true);
  page=offpage;
  await page.waitForSelector("[data-connection-question=mobile]",{visible:true});
  await page.$eval("[data-connection-question=mobile] button",button=>button.click());
  await page.waitForSelector("[data-connection-card=mobile-no-signal]",{visible:true});
  console.log("Published v98 in Chromium: precise update-code search, explicit live connection probe, release notes, and the English connection assistant offline.");
 }finally{await browser.close();}
})().catch(err=>{console.error(err.stack);process.exitCode=1;});
