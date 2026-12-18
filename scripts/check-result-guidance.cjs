const assert=require("node:assert/strict"),path=require("node:path"),https=require("node:https"),os=require("node:os"),cp=require("node:child_process"),fs=require("node:fs/promises");
const root=process.cwd();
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
 for(const [language,width,theme] of [["ru",320,"light"],["ru",393,"dark"],["en",930,"light"],["en",360,"dark"]]){
  const context=await browser.createBrowserContext(), page=await context.newPage();page.setDefaultTimeout(16000);
  await page.setViewport({width,height:820,isMobile:width<600,hasTouch:width<600});
  await page.emulateMediaFeatures([{name:"prefers-color-scheme",value:theme},{name:"prefers-reduced-motion",value:"reduce"}]);
  const home=origin+(language==="en"?"/en/":"/");
  const check=async(id)=>{
   await page.waitForSelector("#"+id,{visible:true});
   const info=await page.$eval("#"+id,e=>({theme:document.documentElement.dataset.theme,lang:document.documentElement.lang,count:e.querySelectorAll("li").length,overflow:document.documentElement.scrollWidth>innerWidth,text:e.querySelector("h2")?.textContent}));
   assert.equal(info.lang,language);
   assert.equal(info.theme,theme);
   assert.equal(info.count,3);
   assert.equal(info.overflow,false);
   assert.ok(info.text);
  };
  await page.goto(home+"#first-checks",{waitUntil:"load"});
  const row='#first-checks details:nth-child(7)';
  await page.click(row+" summary");await page.waitForSelector(row+" a",{visible:true});
  await page.click(row+" a");await check("interpret-result");
  assert.ok(page.url().endsWith("/guide-06.html#interpret-result"));
  assert.match(await page.$eval("#interpret-result",e=>e.textContent),language==="ru"?/микшере громкости/:/volume mixer/);
  const routes=[["guide-04.html","interpret-result"],["guide-08.html","interpret-result"],["apps.html","before-install"],["devices.html","check-compatibility"],["diagnostics.html","choose-check"]];
  for(const [route,id] of routes){
   const result=await page.goto(home+route+"#"+id,{waitUntil:"load"});
   assert.equal(result.status(),200);
   await check(id);
  }
  await page.waitForFunction(()=>navigator.serviceWorker.controller,{timeout:35000});
  await page.setOfflineMode(true);
  await page.goto(home+"guide-06.html#interpret-result",{waitUntil:"load"});await check("interpret-result");
  await context.close();
  console.log(language,width,theme,"homepage link, guide sections, three hubs, and offline navigation passed");
 }
 }finally{await browser.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));await fs.rm(tmp,{recursive:true,force:true});}}
})().catch(e=>{console.error(e);process.exit(1);})
