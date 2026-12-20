"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const https=require("node:https");
const os=require("node:os");
const {execFileSync}=require("node:child_process");
const path=require("node:path");
const chromium=require("@sparticuz/chromium");
const puppeteer=require("puppeteer-core");
const root=path.resolve(__dirname,"..");
const types={".html":"text/html; charset=utf-8",".js":"application/javascript",".css":"text/css",".png":"image/png",".ico":"image/x-icon",".svg":"image/svg+xml",".webmanifest":"application/manifest+json"};
const prefix="/techpomoshnik/";
async function main(){
  let disconnected=false, cameOnline=0, disconnectedCalls=0, browser;
  const tls=await fs.mkdtemp(path.join(os.tmpdir(),"techpomoshnik-test-"));
  execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=localhost",
    "-addext","subjectAltName=IP:127.0.0.1","-keyout",path.join(tls,"test.key"),"-out",path.join(tls,"test.crt")],
    {stdio:"ignore"});
  const [key,cert]=await Promise.all(["test.key","test.crt"].map(f=>fs.readFile(path.join(tls,f))));
  const server=https.createServer({key,cert},async(req,res)=>{
    try{
      const url=new URL(req.url,"http://127.0.0.1");
      if(!url.pathname.startsWith(prefix)){res.writeHead(404).end();return;}
      if(disconnected){disconnectedCalls++;res.writeHead(503).end("Test connection unavailable");return;}
      const relative=decodeURIComponent(url.pathname.slice(prefix.length));
      const file=path.resolve(root,relative.endsWith("/")?relative+"index.html":relative||"index.html");
      const type=types[path.extname(file)]||"text/plain";
      if(!file.startsWith(root+path.sep)){res.writeHead(404).end();return;}
      cameOnline++;
      const bytes=await fs.readFile(file);
      res.writeHead(200,{"Content-Type":type,"Cache-Control":"no-store"}).end(bytes);
    }catch{res.writeHead(404).end();}
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const base="https://127.0.0.1:"+server.address().port+prefix;
  try{
    const chrome=process.env.CHROME_BIN;
    browser=await puppeteer.launch({
      executablePath:chrome||await chromium.executablePath(),
      args:chrome?["--no-sandbox","--disable-dev-shm-usage","--disable-background-networking","--ignore-certificate-errors"]:
        [...chromium.args.filter(a=>a!=="--single-process"),"--disable-dev-shm-usage","--ignore-certificate-errors"]
    });
    const page=await browser.newPage();
    await page.setViewport({width:393,height:850,isMobile:true,hasTouch:true});
    await page.goto(base+"index.html",{waitUntil:"load"});
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    assert.ok(cameOnline>10);
    await page.click(".quick-guides-more summary");
    await page.click(".quick-guides a[href='connection-help.html']");
    await page.waitForSelector("[data-connection-group=wifi]",{visible:true});
    assert.equal(page.url(),base+"connection-help.html");
    await page.goto(base+"index.html",{waitUntil:"load"});
    await page.select("#offlineLibraryLanguage","starter-en");
    await page.click("#downloadOfflineGuides");
    await page.waitForFunction(async()=>{
      const cache=await caches.open("techpomoshnik-shell-starter-v1");
      return (await cache.keys()).length===8&&!document.getElementById("downloadOfflineGuides").disabled;
    },{timeout:30000,polling:120});
    await page.setOfflineMode(true);
    await page.setOfflineMode(false);
    await page.goto(base+"index.html",{waitUntil:"load"});
    const windowsPack="techpomoshnik-shell-device-v1-windows-en";
    await page.select("#offlineLibraryLanguage","windows-en");
    await page.click("#downloadOfflineGuides");
    await page.waitForFunction(async key=>{
      const cache=await caches.open(key);
      return (await cache.keys()).length===8&&!document.querySelector("#downloadOfflineGuides").disabled;
    },{timeout:30000,polling:120},windowsPack);
    await page.waitForSelector("#downloaded-guides [data-pack-shelf]>summary",{visible:true});
    const shelf="[data-pack-shelf]", packLinks=shelf+" li a";
    await page.$eval(shelf+">summary",a=>a.scrollIntoView({block:"center",behavior:"instant"}));
    await page.click(shelf+">summary");
    await page.waitForFunction(sel=>document.querySelectorAll(sel).length===15,{},packLinks);
    const duplicates=await page.$$eval(packLinks,els=>new Set(els.map(e=>e.href)).size);
    assert.equal(duplicates,15,"A guide already included elsewhere is listed once");
    assert.ok(await page.$(packLinks+'[href$="en/guide-89.html"]'));
    assert.equal(await page.$$eval("#downloaded-guides [data-pinned-guides-list] a",e=>e.length),0);
    disconnected=true;
    const onlineReads=cameOnline;
    await page.setOfflineMode(true);
    for(const [locale,word] of [["","битлокер"],["en/","bitlocker"]]){
      await page.goto(base+locale+"index.html#downloaded-guides",{waitUntil:"load"});
      const filter="#downloadedGuideFilter";
      await page.waitForSelector(filter,{visible:true});
      assert.equal(await page.$eval(filter,field=>field.value),"");
      const received=await page.evaluate(()=>[location.href,JSON.stringify(localStorage)]);
      const query=async value=>page.$eval(filter,(el,v)=>{el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}));},value);
      const visible='[data-pack-shelf]:not([hidden]) li:not([hidden]) a';
      await query(word);
      await page.waitForFunction(sel=>document.querySelectorAll(sel).length===1,{},visible);
      assert.equal(await page.$eval(visible,a=>a.getAttribute("href")),base+"en/guide-89.html");
      await query("unsaved synthetic no match");
      assert.equal(await page.$(visible),null);
      assert.equal(await page.$eval('[data-pack-shelf]',el=>el.hidden),true);
      assert.match(await page.$eval('#downloaded-guides .saved-guide-filter [role=status]',el=>el.textContent),
        locale?/No downloaded guides/:/Нет совпадений/);
      await page.focus(filter);await page.keyboard.press("Escape");
      assert.equal(await page.$eval(filter,el=>el.value),"");
      assert.equal(await page.$eval(filter,el=>document.activeElement===el),true);
      assert.deepEqual(await page.evaluate(()=>[location.href,JSON.stringify(localStorage)]),received);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth),true);
    }
    const windowsGuide=await page.goto(base+"en/guide-89.html",{waitUntil:"load"});
    assert.equal(windowsGuide.fromServiceWorker(),true);
    await page.waitForSelector('[data-guide-favorite][data-guide-id="89"]');
    await page.goto(base+"index.html",{waitUntil:"load"});
    await page.select("#offlineLibraryLanguage","windows-en");
    await page.waitForSelector("#removeOfflineGuides",{visible:true});
    await page.click("#removeOfflineGuides");
    await page.waitForFunction(async key=>!(await caches.keys()).includes(key),
      {timeout:10000},windowsPack);
    const removed=await page.goto(base+"en/guide-89.html",{waitUntil:"load"});
    assert.equal(removed.fromServiceWorker(),true);
    assert.ok(removed.status()===503||await page.$("[data-offline-recovery]"),
      "After clearing the pack the uncached guide cannot be opened");
    await page.goto(base+"index.html#downloaded-guides",{waitUntil:"load"});
    await page.waitForSelector(shelf+">summary",{visible:true});
    await page.$eval(shelf+">summary",a=>a.scrollIntoView({block:"center",behavior:"instant"}));
    await page.click(shelf+">summary");
    await page.waitForFunction(sel=>document.querySelectorAll(sel).length===8,{},packLinks);
    assert.equal(await page.$(packLinks+'[href$="en/guide-89.html"]'),null);
    assert.ok(await page.$(packLinks+'[href$="en/guide-78.html"]'));
    assert.equal(cameOnline,onlineReads,"The topic pack, its removal and the fallback did not read the origin");
    disconnected=false;
    const basic=await page.goto(base+"en/guide-78.html",{waitUntil:"load"});
    assert.equal(basic.fromServiceWorker(),true);
    await page.waitForSelector('[data-guide-favorite][data-guide-id="78"]');
    await page.setOfflineMode(false);
    await page.goto(base+"index.html",{waitUntil:"load"});
    await page.select("#offlineLibraryLanguage","all");
    await page.click("#downloadOfflineGuides");
    await page.waitForFunction(async()=>{
      const reg=await navigator.serviceWorker.ready;
      const cache=await caches.open("techpomoshnik-shell-offline-v1");
      const saved=await Promise.all(["guide-77.html","guide-78.html","guide-79.html","en/guide-77.html","en/guide-78.html","en/guide-79.html"]
        .map(target=>cache.match(new URL(target,reg.scope).href)));
      return saved.every(Boolean)&&!document.getElementById("downloadOfflineGuides").disabled;
    },{timeout:30000,polling:120});
    disconnected=true;
    const served=cameOnline;
    await page.setOfflineMode(true);
    for(const [locale,language] of [["","ru"],["en/","en"]]){
      for(const [width,theme] of [[320,"light"],[393,"dark"],[1024,"light"]]){
        await page.setViewport({width,height:850,isMobile:width<600,hasTouch:width<600});
        await page.emulateMediaFeatures([{name:"prefers-color-scheme",value:theme},{name:"prefers-reduced-motion",value:"reduce"}]);
        await page.goto(base+locale+"index.html#first-checks",{waitUntil:"load"});
        const area=await page.$eval(".first-checks-grid",grid=>({count:grid.children.length,width:document.documentElement.scrollWidth,viewport:innerWidth}));
        assert.equal(area.count,8);assert.equal(area.width,area.viewport,"No mobile overflow from the quick start cards");
        const item=".first-checks details:first-child";
        await page.click(item+" summary");
        await page.waitForSelector(item+" .first-checks-body",{visible:true});
        assert.ok(await page.$eval(item+" summary",e=>e.getBoundingClientRect().height>=44));
        await page.click(item+" a");
        await page.waitForSelector('[data-connection-card=wifi-android]',{visible:true});
        assert.equal(page.url(),base+locale+"connection-help.html#wifi-android");
        await page.waitForFunction(()=>document.activeElement?.dataset.connectionTitle==="",{timeout:4000});
        const onPage=await page.$$eval('[data-connection-card]:not([hidden])',els=>els.length);
        assert.equal(onPage,1);
        await page.goBack({waitUntil:"load"});
        await page.waitForSelector("#first-checks",{visible:true});
      }
      await page.setViewport({width:393,height:850,isMobile:true,hasTouch:true});
      await page.evaluate(()=>{
        const key="techpomoshnik-guide-progress-78";
        localStorage.setItem(key,"[true,false,false]");
        window.dispatchEvent(new StorageEvent("storage",{key}));
      });
      const shortcut="[data-guide-resume-shortcut]";
      await page.waitForSelector(shortcut,{visible:true});
      await page.$eval(shortcut,el=>el.scrollIntoView({block:"center",behavior:"instant"}));
      await page.click(shortcut);
      await page.waitForFunction(()=>location.hash==="#continue-checks" && document.activeElement?.classList.contains("guide-step-checkbox"));
      assert.equal(page.url(),base+locale+"guide-78.html#continue-checks");
      assert.equal(await page.$eval(".guide-step-checkbox",first=>first.checked),true);
      await page.evaluate(()=>localStorage.removeItem("techpomoshnik-guide-progress-78"));
      const r=await page.goto(base+locale+"connection-help.html#wifi",{waitUntil:"load"});
      assert.equal(r.fromServiceWorker(),true,"Offline navigation was served by the site worker");
      assert.equal(r.status(),200);
      assert.equal(await page.$eval("html",el=>el.lang),language);
      const choice="[data-connection-question=wifi] [data-connection-result=wifi-android]";
      await page.click(choice);
      const card="[data-connection-card=wifi-android]";
      await page.waitForSelector(card,{visible:true});
      const active=await page.evaluate(()=>document.activeElement?.dataset.connectionTitle);
      assert.equal(active,"","The visible result receives focus");
      const before=await page.evaluate(()=>({state:history.state,length:history.length,url:location.href}));
      await page.evaluate(()=>history.back());
      await page.waitForFunction(s=>document.activeElement===document.querySelector(s),{timeout:3000},choice).catch(async()=>{
        const after=await page.evaluate(s=>({state:history.state,length:history.length,url:location.href,
          active:document.activeElement?.outerHTML.slice(0,200), hidden:document.querySelector(s)?.closest("[hidden]")?.outerHTML.slice(0,100)}),choice);
        assert.fail("History restored the previous screen and focus: "+JSON.stringify({before,after}));
      });
      await page.evaluate(()=>history.forward());
      await page.waitForSelector(card,{visible:true});
      await page.click(card+" a[href='guide-77.html']");
      await page.waitForSelector('[data-guide-favorite][data-guide-id="77"]');
      assert.equal(page.url(),base+locale+"guide-77.html");
      const usb=await page.goto(base+locale+"connection-help.html#usb",{waitUntil:"load"});
      assert.equal(usb.fromServiceWorker(),true,"USB wizard is present offline");
      assert.equal(await page.$$eval('[data-connection-question=usb] [data-connection-result]',x=>x.length),4);
      await page.emulateMediaFeatures([{name:"prefers-color-scheme",value:"dark"},{name:"prefers-reduced-motion",value:"no-preference"}]);
      const flash="[data-connection-result=usb-drive]";
      await page.$eval(flash,el=>el.scrollIntoView({block:"center",behavior:"instant"}));
      await page.tap(flash);
      const usbResult="[data-connection-card=usb-drive]";
      await page.waitForSelector(usbResult,{visible:true});
      const trace=usbResult+" .usb-trace";
      const effect=await page.$eval(trace,e=>({
        name:getComputedStyle(e).animationName,duration:getComputedStyle(e).animationDuration,
        count:e.getAnimations().length,caption:e.closest("figure").querySelector("figcaption").textContent
      }));
      assert.equal(effect.name,"usb-route-draw");assert.equal(effect.duration,"0.9s");
      assert.ok(effect.count===1);assert.match(effect.caption,language==="en"?/not a measured/:/не результат/);
      await page.emulateMediaFeatures([{name:"prefers-color-scheme",value:"dark"},{name:"prefers-reduced-motion",value:"reduce"}]);
      assert.equal(await page.$eval(trace,e=>getComputedStyle(e).animationName),"none");
      assert.equal(await page.$eval(trace,e=>e.getAnimations().length),0);

      const result=await page.$eval(usbResult,e=>({
        focus:e.querySelector("h3")===document.activeElement,
        guide:e.querySelector("a[href^='guide']").getAttribute("href"),
        width:document.documentElement.scrollWidth,
        viewport:innerWidth
      }));
      assert.deepEqual(result,{focus:true,guide:"guide-54.html",width:result.viewport,viewport:result.viewport});
      await page.$eval(usbResult+" a[href='guide-54.html']",a=>a.scrollIntoView({block:"center",behavior:"instant"}));
      await page.click(usbResult+" a[href='guide-54.html']");
      await page.waitForSelector('[data-guide-favorite][data-guide-id="54"]');
      const status=await page.goto(base+locale+"about.html#site-status",{waitUntil:"load"});
      assert.equal(status.fromServiceWorker(),true);
      await page.waitForSelector("[data-site-build]",{visible:true});
    }
    assert.equal(cameOnline,served,"No origin content was served during offline verification");
    console.log("Device-pack download/removal, USB/Wi-Fi flows, Back/Forward and saved guides work with Chromium's real service worker offline ("+disconnectedCalls+" intercepted fallback attempts).");
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));await fs.rm(tls,{recursive:true,force:true});}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
