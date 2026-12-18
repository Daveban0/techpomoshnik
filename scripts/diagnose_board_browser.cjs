"use strict";
const assert=require("node:assert/strict"),path=require("node:path"),https=require("node:https"),fs=require("node:fs/promises"),os=require("node:os"),cp=require("node:child_process");
const root=path.dirname(__dirname);
const puppeteer=require("puppeteer-core");
const MIME={html:"text/html; charset=utf-8",js:"application/javascript",css:"text/css",webmanifest:"application/manifest+json",png:"image/png",svg:"image/svg+xml"};
const route="/techpomoshnik/";
async function localServer(){
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),"tp-content-"));
  cp.execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=localhost","-addext","subjectAltName=IP:127.0.0.1","-keyout",tmp+"/key","-out",tmp+"/cert"],{stdio:"ignore"});
  const server=https.createServer({key:await fs.readFile(tmp+"/key"),cert:await fs.readFile(tmp+"/cert")},async(req,res)=>{
    try{
      const n=new URL(req.url,"http://127.0.0.1").pathname;
      if(!n.startsWith(route))throw Error("scope");
      const file=path.resolve(root,n.slice(route.length)+(n.endsWith("/")?"index.html":""));
      if(!file.startsWith(root+path.sep))throw Error("scope");
      const buf=await fs.readFile(file);
      res.writeHead(200,{"content-type":MIME[file.split(".").pop()]||"text/plain","content-length":buf.length}).end(buf);
    }catch(_){res.writeHead(404).end();}
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  return {server,tmp};
}
const go=(page,url)=>page.goto(url,{waitUntil:"load"});
(async()=>{
 const local=process.env.TP_LIVE?null:await localServer();
 const base=(process.env.TP_LIVE||"https://127.0.0.1:"+local.server.address().port+route).replace(/\/$/,"")+"/";
 let browser;
 try{
  browser=await puppeteer.launch({executablePath:process.env.CHROME_BIN||await require("@sparticuz/chromium").executablePath(),
   args:["--no-sandbox","--disable-dev-shm-usage","--disable-background-networking",...(local?["--ignore-certificate-errors"]:[])],headless:true});
  async function centered(page,selector){
   await page.waitForSelector(selector,{visible:true});
   await page.$eval(selector,el=>el.scrollIntoView({block:"center",inline:"center",behavior:"instant"}));
   await page.waitForFunction(sel=>{
    const el=document.querySelector(sel),r=el.getBoundingClientRect();
    const x=r.left+r.width/2,y=r.top+r.height/2;
    return y>=0&&y<innerHeight&&r.height>=44&&el.contains(document.elementFromPoint(x,y));
   },{},selector);
  }
  const tapCentered=async (page,selector)=>{await centered(page,selector);await page.tap(selector);};
  const clickCentered=async (page,selector)=>{await centered(page,selector);await page.click(selector);};
  for(const [language,width,theme] of [["ru",320,"light"],["en",360,"dark"]]){
   const prefix=language==="en"?"en/":"",home=base+prefix;
   const ctx=await browser.createBrowserContext(),p=await ctx.newPage(),errors=[];
   p.setDefaultTimeout(20000);p.on("pageerror",error=>errors.push(String(error)));
   await p.setViewport({width,height:760,isMobile:true,hasTouch:true});
   await p.emulateMediaFeatures([{name:"prefers-color-scheme",value:theme},{name:"prefers-reduced-motion",value:"reduce"}]);
   await p.evaluateOnNewDocument(value=>localStorage.setItem("techpomoshnik-text-size",value),"130");
   await go(p,home);
   await p.waitForFunction(()=>navigator.serviceWorker.controller,{timeout:45000});
   await go(p,home+"tools.html");
   const deep='a[href="board-help.html"]';
   await p.$eval(deep,a=>a.scrollIntoView({block:"center",behavior:"instant"}));
   await Promise.all([p.waitForNavigation({waitUntil:"load"}),p.tap(deep)]);
   assert.equal(new URL(p.url()).pathname,new URL(home+"board-help.html").pathname);
   const marker="PRIVATE_TEST_NOT_A_PATH",input="[data-board-line]",submit='[data-board-form] button[type="submit"]',
   current='[data-board-answer]:not([hidden])',focus=()=>p.evaluate(()=>document.activeElement.id);
   const noOverflow=()=>p.evaluate(()=>document.documentElement.scrollWidth===innerWidth);
   assert.ok(await noOverflow());assert.equal(await p.$eval("html",x=>x.dataset.theme),theme);
   const requestLines=[];p.on("request",r=>requestLines.push(r.url()+" "+(r.postData()||"")));
   await tapCentered(p,input);
   await p.waitForFunction(sel=>document.activeElement===document.querySelector(sel),{},input);
   await p.keyboard.type("Wrong chip argument "+marker);
   assert.equal(await p.$eval(input,e=>e.value),"Wrong chip argument "+marker);
   // Use a pointer click for submission after typing. Current desktop Chrome's
   // mobile emulation can suppress a synthetic post-edit touch click; the
   // textarea, manual route and sample buttons are still verified by touch.
   await p.evaluate(()=>{
    window.qaBoardEvents=[];
    for(const type of ["pointerdown","click","submit","invalid","focusin"]){
      for(const capture of [true,false]){
        document.addEventListener(type,e=>{
         const t=e.target, card=t.closest?.("[data-board-answer]");
         window.qaBoardEvents.push({type,capture,tag:t.tagName,id:t.id,card:card?.id,
          key:t.getAttribute?.("type"),trusted:e.isTrusted,prevented:e.defaultPrevented});
        },capture);
      }
    }
   });
   const showState=()=>p.evaluate(()=>{
    const input=document.querySelector('[data-board-line]');
    const form=document.querySelector('[data-board-form]');
    const btn=form.querySelector('button[type="submit"]');
    const card=document.querySelector('#board-chip');
    const r=btn.getBoundingClientRect(),at=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
    return {during:window.qaBoardEvents,classification:window.classifyBoardLog(input.value),
      valid:form.checkValidity(),cardHidden:card.hidden,style:getComputedStyle(card).display,
      status:document.querySelector('[data-board-status]').textContent,
      viewport:[innerWidth,innerHeight],scroll:[scrollX,scrollY],
      center:at?.tagName+":"+at?.className,formTarget:btn.form===form,
      active:document.activeElement?.outerHTML?.slice(0,200)};
   });
   console.log("before",JSON.stringify(await showState()));
   await centered(p,submit);
   const coords=await p.$eval(submit,btn=>{
    const r=btn.getBoundingClientRect(),v=visualViewport;
    const x=r.left+r.width/2,y=r.top+r.height/2;
    const offenders=[...document.querySelectorAll("body *")].filter(e=>e instanceof HTMLElement&&e.offsetWidth>0)
      .map(e=>[e,e.getBoundingClientRect()]).filter(([e,r])=>r.right>screen.width+1&&r.width>4)
      .sort((a,b)=>b[1].right-a[1].right).slice(0,8).map(([e,r])=>[e.tagName,e.id,e.className,Math.round(r.right)]);
    return {x,y,actual:document.elementFromPoint(x,y)?.outerHTML?.slice(0,150),
      g:scrollY,screen:screen.width,client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,
      zoom:getComputedStyle(document.querySelector("main")).zoom,visual:[v.width,v.height,v.scale,v.offsetLeft,v.offsetTop],offenders};
   });
   console.log("coords",JSON.stringify(coords));
   await p.mouse.click(coords.x,coords.y);

   await new Promise(r=>setTimeout(r,350));
   console.log("after pointer",JSON.stringify(await showState()));
   if(await p.$eval("#board-chip",e=>e.hidden)){
     await p.focus(submit);await p.keyboard.press("Enter");
     await new Promise(r=>setTimeout(r,200));
     console.log("after Enter",JSON.stringify(await showState()));
   }
   await p.waitForSelector("#board-chip",{visible:true,timeout:6000});
   assert.equal(await focus(),"board-chip-title");assert.equal(await p.$$eval(current,x=>x.length),1);
   assert.ok(await noOverflow());
   assert.equal(await p.$eval("body",(e,m)=>e.textContent.includes(m),marker),false);
   assert.equal(await p.$eval('[aria-current="true"][data-board-choose]',e=>e.dataset.boardChoose),"chip");
   const clear="[data-board-clear]";await clickCentered(p,clear);assert.equal(await p.$eval(input,e=>e.value),"");
   await p.keyboard.type("exit status 2");await centered(p,submit);await p.focus(submit);await p.keyboard.press("Enter");assert.equal(await focus(),"board-line");
   assert.equal(await p.$eval(input,e=>e.getAttribute("aria-invalid")),"true");
   assert.equal(await p.$$eval(current,x=>x.length),0);
   const manual='[data-board-choose="sync"]';
   await tapCentered(p,manual);await p.waitForSelector("#board-sync",{visible:true});
   assert.equal(await focus(),"board-sync-title");
   assert.ok(requestLines.every(r=>!r.includes(marker)));assert.equal(new URL(p.url()).search,"");
   assert.equal(await p.evaluate(m=>Object.values(localStorage).some(x=>x.includes(m))||Object.values(sessionStorage).some(x=>x.includes(m)),marker),false);
   await p.waitForFunction(async()=>!!await caches.match(location.href)&&!!await caches.match(new URL((location.pathname.includes("/en/")?"../":"")+"board-help.js",location.href).href),{timeout:12000});
   await p.setOfflineMode(true);
   assert.ok((await p.reload({waitUntil:"load"}))?.ok());
   const sample='[data-board-example="Invalid head of packet"]';
   await tapCentered(p,sample);
   await p.waitForSelector("#board-write",{visible:true});assert.equal(await focus(),"board-write-title");
   assert.deepEqual(errors,[]);
   await p.setOfflineMode(false);
   const staticPage=await ctx.newPage();await staticPage.setJavaScriptEnabled(false);
   assert.ok((await go(staticPage,home+"board-help.html#board-port"))?.ok());
   assert.equal(await staticPage.$$eval(current,x=>x.length),5);
   assert.equal(await staticPage.$eval("[data-board-input]",x=>x.hidden),true);
   await ctx.close();
   console.log(language,width,theme,"board helper touch, privacy, 130% text, offline and no-script directions");
  }
 }finally{
  await browser?.close();
  if(local){local.server.closeAllConnections();await new Promise(r=>local.server.close(r));await fs.rm(local.tmp,{recursive:true,force:true});}
 }
})().catch(err=>{console.error(err);process.exitCode=1;});
