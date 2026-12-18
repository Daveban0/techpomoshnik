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
  let state=200,dropEverything=false;
  const server=https.createServer({key,cert},async(req,res)=>{
    try{
      const n=new URL(req.url,"https://127.0.0.1").pathname;
      if(!n.startsWith(prefix)){res.writeHead(404).end();return;}
      const relative=n.slice(prefix.length)||"index.html";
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
    dropEverything=true;
    await tool.setOfflineMode(true);
    const saved=await tool.goto(base+"en/battery-tools.html",{waitUntil:"load"});
    assert.ok(saved?.ok()&&saved.fromServiceWorker(),"the first directly visited optional tool is available offline, with its script");
    assert.match(await tool.$eval("h1",e=>e.textContent),/battery/i);
    console.log("Actual Chromium: cached homepage survived 429/500/503 and a stalled origin; true 404 and live network probe were preserved; a directly visited tool reopened offline.");
  }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));await fs.rm(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
