"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http");
const puppeteer=require("puppeteer-core"),chromium=require("@sparticuz/chromium");
const root=path.dirname(__dirname), native=path.join(root,"android-app/app/src/main/assets/site");
const mime={".html":"text/html; charset=utf-8",".css":"text/css",".js":"application/javascript",".svg":"image/svg+xml",".png":"image/png",".webmanifest":"application/manifest+json"};
const server=http.createServer((req,res)=>{
 const match=new URL(req.url,"http://127.0.0.1").pathname.match(/^\/(web|apk)\/(.+)$/);
 if(!match){res.writeHead(404).end();return;}
 const base=match[1]==="apk"?native:root, file=path.resolve(base,match[2]);
 if(!file.startsWith(base+path.sep)){res.writeHead(404).end();return;}
 try{res.writeHead(200,{"content-type":mime[path.extname(file)]||"application/octet-stream"}).end(fs.readFileSync(file));}
 catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const origin="http://127.0.0.1:"+server.address().port;
 let browser;
 try{
  const installedChrome=process.env.CHROME_BIN;
  const args=installedChrome?["--no-sandbox","--disable-dev-shm-usage"]:chromium.args.filter(a=>a!=="--single-process");
  browser=await puppeteer.launch({executablePath:installedChrome||await chromium.executablePath(),headless:true,
   args:[...args,"--disable-background-networking"]});
  for(const [env,locale,width,theme] of [["web","",390,"light"],["web","en/",390,"dark"],["web","",1280,"dark"],["web","en/",1280,"light"],["apk","",390,"dark"],["apk","en/",390,"light"]]){
   const context=await browser.createBrowserContext(),page=await context.newPage();
   const errors=[];page.on("pageerror",error=>errors.push(error.message));
   await page.setViewport({width,height:width===390?844:900,isMobile:width===390,hasTouch:width===390});
   await page.emulateMediaFeatures([{name:"prefers-color-scheme",value:theme},{name:"prefers-reduced-motion",value:"reduce"}]);
   await page.setRequestInterception(true);
   page.on("request",r=>void (r.url().startsWith(origin+"/")||r.url().startsWith("data:")?r.continue():r.abort()).catch(()=>{}));
   const base=origin+"/"+env+"/"+locale, search=locale?"#q":"#search";
   await page.goto(base+"index.html",{waitUntil:"load"});
   assert.equal(await page.$$eval('form[role="search"] input[type="search"]',n=>n.filter(x=>x.getClientRects().length).length),1);
   const more=".quick-guides-more";assert.equal(await page.$eval(more,n=>n.open),false);
   assert.equal(await page.$$eval(".quick-guides > ul > li",n=>n.length),4);
   await page.click(more+" summary");assert.equal(await page.$eval(more,n=>n.open),true);
   if(env==="web"&&width===390){
    await page.click(".mobile-nav-toggle");
    assert.equal(await page.$eval(".mobile-nav-toggle",n=>n.getAttribute("aria-expanded")),"true");
    await page.keyboard.press("Escape");assert.equal(await page.$eval(".mobile-nav-toggle",n=>n.getAttribute("aria-expanded")),"false");
    const beforeJump=page.url();
    await page.click(".site-nav-search-jump"); assert.equal(await page.$eval(search,n=>document.activeElement===n),true);
    assert.equal(page.url(),beforeJump,"Search shortcut should focus without fragment navigation");
   }
   const expectedQuery=locale?"phone battery drains fast":"телефон быстро садится";
   await page.type(search,expectedQuery);
   assert.equal(await page.$eval(search,n=>n.value),expectedQuery,"Search input must retain the full typed query");
   const links=await page.$$eval("#grid article a",els=>els.map(e=>e.getAttribute("href")));
   assert.deepEqual(links,["guide-02.html","guide-67.html"]);
   await page.focus("#grid article a");
   await Promise.all([page.waitForNavigation({waitUntil:"load",timeout:12000}),page.keyboard.press("Enter")]);
   assert.equal(page.url(),base+"guide-02.html");
   await page.waitForSelector(".guide-step-checkbox",{timeout:8000}).catch(error=>{throw new Error(page.url()+" "+JSON.stringify(errors)+": "+error.message);});
   const order=await page.evaluate(()=>{
    const first=document.querySelector("article > ol > li,article > section.step");
    const count=document.querySelector("#guide-checklist"),list=[...document.querySelectorAll(".guide-audio,.guide-offline-pin,.guide-contents,.guide-find")];
    return {first:Math.round(first.getBoundingClientRect().top+scrollY),title:document.querySelector("h1").textContent,
     after:[...list,count].filter(Boolean).every(n=>Boolean(first.compareDocumentPosition(n)&Node.DOCUMENT_POSITION_FOLLOWING)),
     scroll:document.documentElement.scrollWidth,width:innerWidth};
   });
   assert.equal(order.after,true);assert.ok(order.first<=844,JSON.stringify(order));assert.equal(order.scroll,order.width);
   assert.match(order.title,locale?/battery/i:/разряж/i);
   // Both generators must retain working interior search without sending the query.
   for(const interior of env==="web"?["guide-51.html","android-guides.html"]:[]){
    await page.goto(base+interior,{waitUntil:"load"});
    assert.equal(await page.$(".site-nav-search-jump"),null);
    const field=".site-nav-search input[type=search]";
    await page.type(field,locale?"phone battery drains fast":"телефон быстро садится");
    await Promise.all([page.waitForNavigation({waitUntil:"load",timeout:12000}),page.click(".site-nav-search button")]);
    const target=new URL(page.url());
    assert.equal(target.href.split("#")[0],base+"index.html");
    assert.equal(target.search,"");
    assert.equal(new URLSearchParams(target.hash.slice(1)).get("q"),locale?"phone battery drains fast":"телефон быстро садится");
    await page.waitForFunction(()=>document.querySelectorAll("#grid article").length===2,{timeout:8000});
    assert.deepEqual(await page.$$eval("#grid article a",els=>els.map(e=>e.getAttribute("href"))),links);
   }
   await page.goto(base+"index.html",{waitUntil:"load"});
   const typeAndCheck=async(query,urls)=>{
    await page.focus(search);
    await page.keyboard.down("Control");
    await page.keyboard.press("a");
    await page.keyboard.up("Control");
    await page.keyboard.press("Backspace");
    await page.type(search,query);
    assert.deepEqual(await page.$$eval("#grid article a",els=>els.map(e=>e.getAttribute("href"))),urls,query);
   };
   await typeAndCheck(locale?"laptop battery drains fast":"ноутбук быстро разряжается",["guide-95.html"]);
   await typeAndCheck(locale?"windows cannot see wifi":"винда не видит вайфай",["guide-56.html"]);
   await typeAndCheck("!!!",[]);
   assert.deepEqual(errors,[]);
   console.log(env,locale||"ru",width,theme,"2 on-topic results; first step at",order.first,"px");
   await context.close();
  }
 } finally {await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(err=>{console.error(err);process.exitCode=1;});
