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
  try {
    browser=await puppeteer.launch({
      executablePath:process.env.CHROME_BIN||await require("@sparticuz/chromium").executablePath(),
      args:["--no-sandbox","--disable-dev-shm-usage","--disable-background-networking",...(local?["--ignore-certificate-errors"]:[])],headless:true
    });
    const combos=[["ru",320,"light",130],["en",360,"dark",130],["ru",850,"dark",100],["en",1024,"light",100]];
    for(const [lang,width,theme,textSize] of combos){
      const ctx=await browser.createBrowserContext(), p=await ctx.newPage();p.setDefaultTimeout(20000);
      const errors=[];p.on("pageerror",error=>errors.push(String(error)));
      await p.setViewport({width,height:760,isMobile:width<600,hasTouch:width<600});
      await p.emulateMediaFeatures([{name:"prefers-color-scheme",value:theme},{name:"prefers-reduced-motion",value:"reduce"}]);
      const home=base+(lang==="en"?"en/":"");
      if(textSize!==100){
        await p.evaluateOnNewDocument(value=>localStorage.setItem("techpomoshnik-text-size",value),String(textSize));
      }
      await go(p,home);
      await p.waitForFunction(()=>navigator.serviceWorker.controller,{timeout:45000});

      const queries=lang==="ru" ?
        ["Cannot configure port COM3","ESP32 instead of ESP32-S2 wrong chip argument","на андроиде не работает автоповорот","часы wear os не подключаются к Wi-Fi","телефон завис на логотипе","windows 11 не загружается","виндовс просит ключ битлокер","апк не устанавливается конфликт пакета","на мониторе windows 60 гц вместо 144 гц","влага в usb порту телефон не заряжается","windows сам просыпается из сна ночью","на андроид не отправляются смс","как проверить износ батареи ноутбука windows","раздача интернета android подключено но нет интернета", "черный экран windows после входа курсор", "часы wear os не работает диктовка", "приложение андроид не видит фото","в windows сбивается время", "не появляется клавиатура gboard на андроид"] :
        ["esptool cannot configure port COM3","This chip is ESP32, not ESP32-S2","android phone screen wont rotate","Wear OS watch wont connect to Wi-Fi","android stuck on its boot logo","windows 11 wont boot","windows bitlocker recovery key","apk wont install package conflict","windows monitor stuck at 60 hz","android liquid or debris in usb port","windows wakes up by itself at night","android wont send sms","windows laptop battery health","android hotspot connected no internet", "windows black screen with cursor after login", "wear os watch microphone not working", "android app cant see photos","windows wrong time after shutdown", "android gboard keyboard wont appear"];
      const list=await p.$$eval("#new-guides li a",es=>es.map(e=>e.getAttribute("href")));
      assert.deepEqual(list,["guide-101.html","guide-100.html","guide-99.html","guide-98.html"]);
      for(const [index,query] of queries.entries()){
        await go(p,home);
        const input="#searchForm input";
        await p.$eval(input,(node,value)=>{node.value=value;node.dispatchEvent(new Event("input",{bubbles:true}));},query);
        const link="#grid article a", file='guide-'+(83+index)+'.html';
        await p.waitForSelector(link,{visible:true});
        assert.equal(await p.$eval(link,a=>a.getAttribute("href")),file,query);
        await p.$eval(link,a=>a.scrollIntoView({block:"center",behavior:"instant"}));
        // Use a real keyboard activation after moving the result into view.
        // A click at its old coordinates can miss as virtualized cards reflow.
        await p.focus(link);
        assert.equal(await p.$eval(link,a=>document.activeElement===a),true,query);
        try { await Promise.all([p.waitForNavigation({waitUntil:"load"}),p.keyboard.press("Enter")]); }
        catch(error) { throw Error(`Could not open the visible result for ${query} at ${width}px`,{cause:error}); }
        assert.equal(new URL(p.url()).pathname,new URL(home+file).pathname);
        const view=await p.evaluate(()=>({
          lang:document.documentElement.lang,theme:document.documentElement.dataset.theme,
          width:document.documentElement.scrollWidth, viewport:innerWidth,
          steps:document.querySelectorAll("article .step").length,checks:document.querySelectorAll("#more-checks li").length,
          links:[...document.querySelectorAll("#more-checks a")].map(x=>x.href)
        }));
        assert.equal(view.lang,lang);assert.equal(view.theme,theme);
        assert.equal(view.width,view.viewport);assert.equal(view.steps,4);assert.equal(view.checks,3);
        assert.ok(view.links[0].startsWith("https://"));
        await p.waitForFunction(async()=>!!await caches.match(location.href),{timeout:10000});
        await p.setOfflineMode(true);
        assert.ok((await p.reload({waitUntil:"load"}))?.ok());
        assert.equal(await p.$$eval("article .step",es=>es.length),4);
        await p.setOfflineMode(false);
      }
      await go(p,home+"connection-help.html#mobile");
      for(const id of ["hotspot-invisible","hotspot-client","hotspot-carrier"]){
        await p.setOfflineMode(true);
        assert.ok((await p.reload({waitUntil:"load"}))?.ok());
        const button='[data-connection-result="'+id+'"]';
        await p.waitForSelector(button,{visible:true});
        await p.$eval(button,a=>a.scrollIntoView({block:"center",behavior:"instant"}));
        await p.focus(button);await p.keyboard.press("Enter");
        const card='[data-connection-card="'+id+'"]';
        await p.waitForSelector(card,{visible:true});
        assert.equal(await p.$eval(card,el=>el.querySelector("h3")===document.activeElement),true);
        assert.equal(await p.$$eval(card+" input:not([disabled])",es=>es.length),3);
        assert.equal(await p.$eval(card+' a[href^="guide-"]',a=>a.getAttribute("href")),"guide-96.html");
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth===innerWidth),true);
        await p.setOfflineMode(false);
        await go(p,home+"connection-help.html#mobile");
      }
      // Open the real device page from a home result while offline.
      await go(p,home+"devices.html");
      await p.waitForFunction(async()=>!!await caches.match(location.href),{timeout:10000});
      await p.setOfflineMode(true);
      await go(p,home);
      const dockQuery=lang==="ru"?"док-станция USB-C для ноутбука":"USB-C dock laptop monitor";
      const dockResult='#toolSearchList a[href="devices.html#usb-c-dock"]';
      await p.$eval("#searchForm input",(node,value)=>{
        node.value=value;node.dispatchEvent(new Event("input",{bubbles:true}));
      },dockQuery);
      await p.waitForSelector(dockResult,{visible:true});
      await p.$eval(dockResult,a=>a.scrollIntoView({block:"center",behavior:"instant"}));
      await Promise.all([p.waitForNavigation({waitUntil:"load"}),p.click(dockResult)]);
      assert.equal(new URL(p.url()).hash,"#usb-c-dock");
      assert.equal(await p.$eval("#usb-c-dock",e=>e.hidden),false);
      assert.equal(await p.$eval('[data-port-task="usb-c-dock"]',e=>e.getAttribute("aria-current")),"location");
      assert.equal(await p.$eval("#usb-c-dock ol",e=>e.children.length),3);
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),await p.evaluate(()=>innerWidth));
      const dockTip=await p.$("#usb-c-dock .port-related a");
      assert.ok(dockTip);
      await p.$eval("#usb-c-dock .port-related a",a=>a.scrollIntoView({block:"center",behavior:"instant"}));
      await Promise.all([p.waitForNavigation({waitUntil:"load"}),dockTip.click()]);
      assert.equal(new URL(p.url()).hash,"#usb-drops");
      await p.waitForSelector('[data-connection-card=usb-drops]',{visible:true});
      await p.setOfflineMode(false);
      await go(p,home+"battery-tools.html#battery-capacity");
      await p.waitForFunction(async()=>!!await caches.match(location.href.split("#")[0]),{timeout:10000});
      await p.setOfflineMode(true);
      assert.ok((await p.reload({waitUntil:"load"}))?.ok());
      const sample="#battery-capacity [data-capacity-example]";
      await p.waitForSelector(sample,{visible:true});
      await p.focus(sample);await p.keyboard.press("Enter");
      assert.match(await p.$eval("[data-capacity-result]",e=>e.textContent),/80\s*%/);
      assert.ok(await p.$eval("[data-capacity-design]",e=>e.getBoundingClientRect().height>=44));
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),await p.evaluate(()=>innerWidth));
      await p.focus("#battery-capacity button[type=reset]");await p.keyboard.press("Enter");
      assert.equal(await p.$eval("[data-capacity-result]",e=>e.textContent),"");
      await p.setOfflineMode(false);
      const staticPage=await ctx.newPage();
      await staticPage.setViewport({width,height:760,isMobile:width<600,hasTouch:width<600});
      await staticPage.setJavaScriptEnabled(false);
      assert.ok((await go(staticPage,home))?.ok());
      const selector='#grid a[href="guide-89.html"]';
      const staticLink=await staticPage.$(selector);
      assert.ok(staticLink,"The guide is a real link without JavaScript");
      assert.equal(await staticPage.$eval(selector,el=>getComputedStyle(el.closest("article")).contentVisibility),"visible",
        "No-script guide cards remain in the accessibility tree even off screen");
      const heading=await staticPage.$eval('#grid #g89',el=>el.textContent);
      const session=await staticPage.createCDPSession();
      const backendNodeId=await staticLink.backendNodeId();
      const snapshot=await session.send("Accessibility.getPartialAXTree",{backendNodeId,fetchRelatives:false});
      await session.detach();
      const accessible=snapshot.nodes.find(node=>node.backendDOMNodeId===backendNodeId&&!node.ignored);
      assert.equal(accessible?.role?.value,"link","Static guide has a visible link role in the accessibility tree");
      assert.ok(accessible.name?.value.includes(heading),accessible.name?.value);
      assert.match(accessible.name?.value,lang==="en"?/^Read →/:/^Читать →/);
      assert.equal(await staticPage.$$eval('#grid article a',els=>new Set(els.map(a=>a.href)).size),101);
      assert.deepEqual(errors,[]);
      console.log(lang,width,theme,queries.length+" accurate guide results, exact links, no overflow, offline after first view");
      await ctx.close();
    }
  }finally{
    await browser?.close();
    if(local){local.server.closeAllConnections();await new Promise(r=>local.server.close(r));await fs.rm(local.tmp,{recursive:true,force:true});}
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
