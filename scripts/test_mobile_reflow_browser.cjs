"use strict";
const fs=require("node:fs"),http=require("node:http"),path=require("node:path"),assert=require("node:assert/strict");
const root=path.dirname(__dirname);
const c=require(require.resolve("@sparticuz/chromium",{paths:[root]})), puppeteer=require(require.resolve("puppeteer-core",{paths:[root]}));
const bundled=path.join(root,"android-app/app/src/main/assets/site");
const types={"html":"text/html; charset=utf-8","css":"text/css; charset=utf-8","js":"application/javascript","svg":"image/svg+xml","png":"image/png"};
const pages=["index.html","diagnostics.html","apps.html","devices.html","connection-help.html","board-help.html","tools.html","cases.html","file-tools.html","prep.html","battery-tools.html","privacy.html","about.html","contact.html","guide-51.html","guide-87.html","guide-89.html","smartwatch-guides.html","android-guides.html","windows-guides.html"];
const server=http.createServer((rq,rs)=>{
 try{
  const [,env,...n]=new URL(rq.url,"http://127.0.0.1").pathname.split("/");
  if(!["web","apk"].includes(env))return rs.writeHead(404).end();
  const base=env==="apk"?bundled:root, file=path.resolve(base,n.join("/"));
  if(!file.startsWith(base+path.sep))return rs.writeHead(404).end();
  return rs.writeHead(200,{"content-type":types[file.split(".").pop()]||"application/octet-stream"}).end(fs.readFileSync(file));
 }catch{return rs.writeHead(404).end();}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const origin="http://127.0.0.1:"+server.address().port+"/";
 let b;
 try{
  b=await puppeteer.launch({executablePath:process.env.CHROME_BIN||await c.executablePath(),headless:true,
   args:["--no-sandbox","--disable-dev-shm-usage","--disable-background-networking"]});
  let tested=0;
  const failures=[];
  for(const [env,locale,theme] of [["web","","light"],["web","en/","dark"],["apk","","dark"],["apk","en/","light"]]){
   const context=await b.createBrowserContext(), p=await context.newPage();
   await p.setViewport({width:320,height:680,isMobile:true,hasTouch:true});
   await p.emulateMediaFeatures([{name:"prefers-color-scheme",value:theme},{name:"prefers-reduced-motion",value:"reduce"}]);
   await p.evaluateOnNewDocument(()=>localStorage.setItem("techpomoshnik-text-size","130"));
   for(const name of pages){
    const res=await p.goto(origin+env+"/"+locale+name,{waitUntil:"load"});
    assert.equal(res?.status(),200);
    const layout=await p.evaluate(()=>{
     const width=innerWidth, scroll=document.documentElement.scrollWidth;
     const offenders=[...document.querySelectorAll("body *")].filter(el=>el instanceof HTMLElement&&el.offsetWidth>0)
      .map(e=>[e,e.getBoundingClientRect()]).filter(([e,r])=>r.right>screen.width+1&&r.width>4)
      .sort((a,b)=>b[1].right-a[1].right).slice(0,8).map(([e,r])=>[e.tagName,e.id,e.className,Math.round(r.right),Math.round(r.width),getComputedStyle(e).paddingRight,getComputedStyle(e).boxSizing]);
     return {width,scroll,client:document.documentElement.clientWidth,screen:screen.width,offenders};
    });
    if(layout.screen!==320||layout.client!==320||layout.width!==320||layout.scroll>320){
     failures.push({env,locale,theme,name,...layout});
    }
    tested++;
   }
   await context.close();
  }
  assert.equal(failures.length,0,"Mobile content expanded past 320 CSS pixels: "+JSON.stringify(failures));
  console.log("No horizontal expansion in "+tested+" narrow web and Android views at 130% reading size.");
 }finally{await b?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(err=>{console.error(err);process.exitCode=1;});
