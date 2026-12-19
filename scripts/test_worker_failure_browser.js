"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs/promises"),https=require("node:https"),os=require("node:os"),path=require("node:path");
const {execFileSync}=require("node:child_process"),{performance}=require("node:perf_hooks");
const chromium=require("@sparticuz/chromium"),puppeteer=require("puppeteer-core");
const root=path.resolve(__dirname,".."),prefix="/techpomoshnik/";
const types={".html":"text/html; charset=utf-8",".js":"application/javascript",".css":"text/css",".ico":"image/x-icon",".png":"image/png",".webmanifest":"application/manifest+json"};
(async()=>{
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),"tp-worker-fail-"));
  execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=localhost","-addext","subjectAltName=IP:127.0.0.1","-keyout",path.join(tmp,"key"),"-out",path.join(tmp,"cert")],{stdio:"ignore"});
  const [key,cert]=await Promise.all([fs.readFile(path.join(tmp,"key")),fs.readFile(path.join(tmp,"cert"))]);
  let state=200,dropEverything=false,slowDownloaded=false,socketOffline=false,recoveredUrl="";
  const server=https.createServer({key,cert},async(req,res)=>{
    try{
      const n=new URL(req.url,"https://127.0.0.1").pathname;
      if(!n.startsWith(prefix)){res.writeHead(404).end();return;}
      const relative=n.slice(prefix.length)||"index.html";
      if(recoveredUrl && req.url===recoveredUrl){
        res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"});
        res.end("<!doctype html><title>Ready</title><h1>Origin recovered</h1>");return;
      }
      if(socketOffline){req.socket.destroy();return;}
      if(dropEverything){res.writeHead(503).end();return;}
      if(relative==="index.html"||relative==="network-signal.txt"){
        if(state==="stall"){
          const t=setTimeout(()=>res.writeHead(503).end(),12000);
          res.on("close",()=>clearTimeout(t));return;
        }
        if(state!==200){res.writeHead(state).end("Test origin unavailable");return;}
      }
      const file=path.resolve(root,relative);
      if(!file.startsWith(root+path.sep))throw Error("outside test files");
      if(slowDownloaded && relative==="en/guide-81.html"){
        if(slowDownloaded===404){res.writeHead(404).end("removed");return;}
        const timer=setTimeout(()=>res.writeHead(503).end(),12000);
        res.on("close",()=>clearTimeout(timer));return;
      }
      if(slowDownloaded && relative==="en/guide-95.html"){
        // This uncached guide must be allowed to finish beyond the offline fast deadline.
        await new Promise(resolve=>setTimeout(resolve,4500));
      }
      const bytes=await fs.readFile(file);
      res.writeHead(200,{"Content-Type":types[path.extname(file)]||"text/plain","Cache-Control":"no-store"}).end(bytes);
    }catch{res.writeHead(404).end();}
  });
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const base=`https://127.0.0.1:${server.address().port}${prefix}`;
  let browser;
  try{
    const chrome=process.env.CHROME_BIN;
    browser=await puppeteer.launch({executablePath:chrome||await chromium.executablePath(),args:chrome?["--no-sandbox","--disable-dev-shm-usage","--ignore-certificate-errors"]:[...chromium.args.filter(x=>x!=="--single-process"),"--ignore-certificate-errors"],headless:true});
    const tab=await browser.newPage();await tab.setViewport({width:393,height:850,isMobile:true,hasTouch:true});await tab.setCacheEnabled(false);
    await tab.goto(base+"index.html",{waitUntil:"load"});
    await tab.waitForFunction(()=>!!navigator.serviceWorker.controller,{timeout:30000});
    for(const fault of [429,500,503,"stall"]){
      state=fault;const t=performance.now();
      const reply=await tab.goto(base+"index.html",{waitUntil:"load",timeout:10000});
      assert.ok(reply?.ok()&&reply.fromServiceWorker(),`fallback for ${fault}`);
      assert.ok(await tab.$("#first-checks"),"the actual interactive homepage survived the outage");
      if(fault==="stall")assert.ok(performance.now()-t<7400,"a silent origin did not stall the already cached homepage");
    }
    state=404;
    const missing=await tab.goto(base+"index.html",{waitUntil:"load"});
    assert.equal(missing.status(),404,"a genuine 404 is not hidden by an offline cache");
    state=503;
    const actualProbe=await tab.evaluate(url=>fetch(url,{cache:"no-store"}).then(x=>x.status),base+"network-signal.txt");
    assert.equal(actualProbe,503,"a network test still sees the origin's actual failure");

    state=200;
    const cold=await browser.createBrowserContext();const tool=await cold.newPage();await tool.setCacheEnabled(false);
    await tool.goto(base+"en/battery-tools.html",{waitUntil:"load"});
    await tool.waitForFunction(async()=>{
      const registration=await navigator.serviceWorker.ready;
      const names=await caches.keys();
      const shell=names.find(name=>/^techpomoshnik-shell-v\d+$/.test(name));
      if(!shell||!registration.active)return false;
      const cache=await caches.open(shell);
      return !!(await cache.match(location.href))&&!!(await cache.match(new URL("../battery-tools.js",location.href).href));
    },{timeout:10000});
    // Store a Windows mini-pack without first visiting a contained guide.
    const downloaded=await tab.evaluate(async()=>{
      const controller=navigator.serviceWorker.controller;
      return new Promise((resolve,reject)=>{
        const channel=new MessageChannel();
        const timer=setTimeout(()=>reject(Error("Device pack was not downloaded")),12500);
        channel.port1.onmessage=e=>{
          if(e.data.type==="offline-guides-progress")return;
          clearTimeout(timer);channel.port1.close();resolve(e.data);
        };
        controller.postMessage({type:"CACHE_OFFLINE_GUIDES",language:"windows-en"},[channel.port2]);
      });
    });
    assert.equal(downloaded.type,"offline-guides-complete");
    assert.equal(downloaded.cached,8);
    const probe=await tab.evaluate(async url=>{
      const names=await caches.keys();
      const shell=names.find(name=>/^techpomoshnik-shell-v\d+$/.test(name));
      return {names,inShell:!!(await caches.match(url,{cacheName:shell})),
        inPack:!!(await caches.match(url,{cacheName:"techpomoshnik-shell-device-v1-windows-en"}))};
    },base+"en/guide-81.html");
    assert.equal(probe.inShell,false);assert.equal(probe.inPack,true);
    slowDownloaded=true;
    const start=performance.now();
    const localCopy=await tab.goto(base+"en/guide-81.html",{waitUntil:"load",timeout:10000});
    const elapsedMs=Math.round(performance.now()-start);
    assert.ok(localCopy?.ok()&&localCopy.fromServiceWorker());
    assert.match(await tab.$eval("h1",e=>e.textContent),/charg/i);
    assert.ok(elapsedMs<6800,`the device download waited too long for the silent origin: ${elapsedMs} ms`);
    assert.deepEqual((await tab.evaluate(()=>caches.keys())).sort(),probe.names.sort(),"opening a device-pinned page must not create empty caches");
    const delayed=await tab.goto(base+"en/guide-95.html",{waitUntil:"load",timeout:11000});
    assert.ok(delayed?.ok());assert.match(await tab.$eval("h1",e=>e.textContent),/battery wear/i);
    slowDownloaded=404;
    const gone=await tab.goto(base+"en/guide-81.html",{waitUntil:"load"});
    assert.equal(gone?.status(),404,"an origin 404 still beats a downloaded copy");
    slowDownloaded=false;
    console.log(`Actual Chromium: a guide only in the device pack opened after ${elapsedMs} ms; an uncached slow request and a genuine 404 were preserved.`);
    dropEverything=true;
    await tool.setOfflineMode(true);
    const saved=await tool.goto(base+"en/battery-tools.html",{waitUntil:"load"});
    assert.ok(saved?.ok()&&saved.fromServiceWorker(),"the first directly visited optional tool is available offline, with its script");
    assert.match(await tool.$eval("h1",e=>e.textContent),/battery/i);
    socketOffline=true;
    for(const [locale,folder,archive] of [["ru","","archive/en/"],["en","en/","archive/"]]){
      const target=base+folder+archive+"offline.html?session=synthetic";
      await tool.goto(target,{waitUntil:"load"});
      assert.equal(new URL(tool.url()).pathname,new URL(target).pathname,"Retry must keep the original missing page address");
      assert.equal(await tool.$eval("html",e=>e.lang),locale);
      const info=await tool.evaluate(()=>({
        tools:document.querySelector(".recovery-primary").href,
        shelf:document.querySelector('a[href$="#downloaded-guides"]').href,
        retry:!document.querySelector("[data-recovery-retry]").hidden,
        css:getComputedStyle(document.body).display
      }));
      assert.equal(info.tools,base+folder+"tools.html");
      assert.equal(info.shelf,base+folder+"index.html#downloaded-guides");
      assert.equal(info.retry,true);
      assert.equal(info.css,"grid");
      assert.equal(await tool.$eval("[data-recovery-status]",e=>e.hidden),false);
      await tool.setJavaScriptEnabled(false);
      await tool.goto(target,{waitUntil:"load"});
      const link=".recovery-primary";
      await tool.focus(link);
      await Promise.all([tool.waitForNavigation({waitUntil:"load"}),tool.keyboard.press("Enter")]);
      assert.equal(new URL(tool.url()).pathname,new URL(base+folder+"tools.html").pathname);
      await tool.setJavaScriptEnabled(true);
    }
    await tool.goto(base+"en/archive/offline.html?session=synthetic",{waitUntil:"load"});
    await tool.setOfflineMode(false);
    socketOffline=false;dropEverything=false;
    recoveredUrl=prefix+"en/archive/offline.html?session=synthetic";
    await tool.focus("[data-recovery-retry]");
    await Promise.all([tool.waitForNavigation({waitUntil:"load"}),tool.keyboard.press("Enter")]);
    assert.equal(new URL(tool.url()).search,"?session=synthetic");
    assert.equal(await tool.$eval("h1",e=>e.textContent),"Origin recovered");
    console.log("Actual Chromium: nested bilingual offline recovery renders, opens local tools without JavaScript and retries the exact address only on request.");
    console.log("Actual Chromium: cached homepage survived 429/500/503 and a stalled origin; true 404 and live network probe were preserved; a directly visited tool reopened offline.");
  }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));await fs.rm(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
