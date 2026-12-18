const assert=require("node:assert/strict"),path=require("node:path"),https=require("node:https"),os=require("node:os"),cp=require("node:child_process"),fs=require("node:fs/promises");
const root=path.resolve(__dirname,"..");
const puppeteer=require(root+"/node_modules/puppeteer-core"),chrome=require(root+"/node_modules/@sparticuz/chromium");
const MIME={html:"text/html; charset=utf-8",js:"application/javascript",css:"text/css",webmanifest:"application/manifest+json",png:"image/png",svg:"image/svg+xml"};
(async()=>{
 const origin="https://daveban0.github.io/techpomoshnik";
 const browser=await puppeteer.launch({executablePath:process.env.CHROME_BIN,args:["--no-sandbox","--disable-dev-shm-usage","--disable-background-networking"],headless:true});
 try {
 for(const [language,width] of [["ru",360],["en",930]]){
 const en=language==="en",page=await browser.newPage();await page.setViewport({width,height:820,isMobile:width<400,hasTouch:width<400});
 const initial=origin;await page.goto(initial+(en?"/en/":"/"),{waitUntil:"domcontentloaded"});
 console.log(language,"loaded");page.setDefaultTimeout(11000);await page.bringToFront();
 await page.click(en?'.filters [data-cat="Windows"]':'.filters [data-filter="Windows"]');
 const sel="#searchForm input";
 await page.click(sel);await page.type(sel,"qxzznpz");
 await page.waitForSelector("#guideAssistList li button",{visible:true});
 const queries=await page.$$eval("#guideAssistList button",a=>a.map(x=>x.textContent));
 assert.equal(queries.length,3);assert.equal(queries[0],en?"no sound on Windows":"нет звука");
 const visible=await page.$eval("#guideAssistList button",e=>e.getBoundingClientRect().width <= document.documentElement.clientWidth&&e.getBoundingClientRect().height>=44);
 assert.equal(visible,true);
 await page.keyboard.press("ArrowDown");assert.equal(await page.evaluate(()=>document.activeElement?.textContent),queries[0]);
 await page.keyboard.press("ArrowDown");assert.equal(await page.evaluate(()=>document.activeElement?.textContent),queries[1]);
 await page.keyboard.press("ArrowUp");await page.keyboard.press("Enter");
 await page.waitForSelector('#grid .card a[href="guide-06.html"]');
 assert.equal(await page.$eval(sel,e=>e.value),queries[0]);
 assert.equal(await page.evaluate(()=>window.location.search),"?topic=Windows");
 await page.keyboard.press("ArrowDown");assert.equal(await page.evaluate(()=>document.activeElement?.tagName),"A");
 await page.keyboard.press("Escape");assert.equal(await page.$eval("#guideSearchAssist",e=>e.hidden),true);
 assert.equal(await page.$eval(sel,e=>e===document.activeElement),true);
 console.log(language,"keyboard passed; waiting for offline shell");await page.waitForFunction(()=>navigator.serviceWorker.controller,{timeout:35000});
 await page.waitForFunction(()=>navigator.serviceWorker.controller);
 await page.setOfflineMode(true);
 await page.reload({waitUntil:"domcontentloaded"});
 await page.click(sel);await page.$eval(sel,e=>{e.value="zzzqxzznpz";e.dispatchEvent(new Event("input",{bubbles:true}));});
 await page.waitForSelector("#guideAssistList li button",{visible:true});
 assert.equal(await page.$eval("#guideAssistList li button",e=>e.textContent),queries[0]);
 await page.close();
 console.log(language,width,"real Chromium: recovery, keyboard, first guide and offline passed");
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);})
