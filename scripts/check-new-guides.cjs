const assert=require("node:assert/strict"),path=require("node:path"),https=require("node:https"),os=require("node:os"),cp=require("node:child_process"),fs=require("node:fs/promises");
const root=process.cwd();
const expectLinks=(actual,expected)=>assert.deepEqual(actual,expected);
const puppeteer=require(root+"/node_modules/puppeteer-core");
const MIME={html:"text/html; charset=utf-8",js:"application/javascript",css:"text/css",webmanifest:"application/manifest+json",png:"image/png",svg:"image/svg+xml"};
(async()=>{
 let origin=process.env.TP_LIVE, server, tmp;
 if(!origin){
  tmp=await fs.mkdtemp(path.join(os.tmpdir(),"tp-content-"));
  cp.execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=localhost","-addext","subjectAltName=IP:127.0.0.1","-keyout",tmp+"/key","-out",tmp+"/cert"],{stdio:"ignore"});
  server=https.createServer({key:await fs.readFile(tmp+"/key"),cert:await fs.readFile(tmp+"/cert")},async(req,res)=>{
   try {const n=new URL(req.url,"http://localhost").pathname;
    const p=path.resolve(root,"."+n+(n.endsWith("/")?"index.html":""));
    if(!p.startsWith(root+path.sep))throw Error("scope");
    const b=await fs.readFile(p);
    res.writeHead(200,{"content-type":MIME[p.split(".").pop()]||"text/plain","content-length":b.length}).end(b);
   }catch(e){if(!res.headersSent)res.writeHead(404);res.end();}
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));origin="https://127.0.0.1:"+server.address().port;
 }
 const browser=await puppeteer.launch({executablePath:process.env.CHROME_BIN||await require(root+"/node_modules/@sparticuz/chromium").executablePath(),args:["--no-sandbox","--disable-dev-shm-usage","--disable-background-networking",...(server?["--ignore-certificate-errors"]:[])],headless:true});
 try {
 const scenarios={
   ru:["андроид в звонке не слышно собеседника","ноутбук подключен но не заряжается","часы не реагируют на касания"],
   en:["Android phone calls I cant hear the other person","laptop plugged in but not charging","wear os watch touchscreen unresponsive"]
 };
 const platforms=["android-guides.html","windows-guides.html","smartwatch-guides.html"];
 for(const [language,width,theme] of [["ru",320,"light"],["ru",393,"dark"],["en",930,"light"],["en",360,"dark"]]){
  const context=await browser.createBrowserContext(), page=await context.newPage();page.setDefaultTimeout(16000);
  await page.setViewport({width,height:820,isMobile:width<600,hasTouch:width<600});
  await page.emulateMediaFeatures([{name:"prefers-color-scheme",value:theme},{name:"prefers-reduced-motion",value:"reduce"}]);
  const home=origin+(language==="en"?"/en/":"/");
  const check=async(i)=>{
   const href="guide-"+(i+80)+".html";
   assert.ok(new URL(page.url()).pathname.endsWith("/"+href));
   await page.waitForSelector("article .step",{visible:true});
   const local=await page.evaluate(()=>({lang:document.documentElement.lang,theme:document.documentElement.dataset.theme,steps:document.querySelectorAll("article .step").length,checks:document.querySelectorAll("#more-checks li").length,width:document.documentElement.scrollWidth,viewport:innerWidth,heading:document.querySelector("h1").textContent}));
   assert.equal(local.lang,language);
   assert.equal(local.theme,theme);
   assert.equal(local.steps,4);
   assert.equal(local.checks,3);
   assert.equal(local.width,local.viewport);
   assert.ok(local.heading.length>20);
  };
  await page.goto(home+"#new-guides",{waitUntil:"load"});
  await page.click("#new-guides summary");
  expectLinks(await page.$$eval("#new-guides li a",es=>es.map(e=>e.getAttribute("href"))),["guide-82.html","guide-81.html","guide-80.html"]);
  if(width<=700) assert.ok(await page.$$eval("#new-guides li a",as=>as.every(a=>a.getBoundingClientRect().height>=44)));
  await page.waitForFunction(()=>navigator.serviceWorker.controller,{timeout:35000});
  for(const [i,query] of scenarios[language].entries()){
   const href="guide-"+(i+80)+".html";
   await page.goto(home,{waitUntil:"load"});
   const sel="#searchForm input";
   await page.$eval(sel,(e,q)=>{e.value=q;e.dispatchEvent(new Event("input",{bubbles:true}));},query);
   await page.waitForSelector("#grid article a",{visible:true});
   assert.equal(await page.$eval("#grid article a",a=>a.getAttribute("href")),href);
   if(width<=700) assert.ok(await page.$eval("#grid article a",a=>a.getBoundingClientRect().height>=44));
   await page.$eval("#grid article a",a=>a.scrollIntoView({block:"center",behavior:"instant"}));
   await Promise.all([page.waitForNavigation({waitUntil:"load"}),page.click("#grid article a")]);
   await check(i);
   await page.goto(home+platforms[i],{waitUntil:"load"});
   assert.ok(await page.$('main a[href="'+href+'"]'));
   // Only small ordinary page visits, then verify the exact same route offline.
   const cached=await page.evaluate(async url=>!!(await caches.match(new URL(url,location.href))),href);
   assert.equal(cached,true);
   await page.setOfflineMode(true);
   await page.goto(home+href,{waitUntil:"load"});
   await check(i);
   await page.setOfflineMode(false);
  }
  await context.close();
  console.log(language,width,theme,"three guides rank first, open from search, belong to the correct library, and load offline");
 }
 }finally{await browser.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));await fs.rm(tmp,{recursive:true,force:true});}}
})().catch(e=>{console.error(e);process.exit(1);})
