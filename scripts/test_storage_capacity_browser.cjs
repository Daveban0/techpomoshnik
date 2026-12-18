"use strict";
const assert=require("node:assert/strict"),path=require("node:path"),https=require("node:https"),fs=require("node:fs/promises"),os=require("node:os"),cp=require("node:child_process");
const root=path.dirname(__dirname);
const puppeteer=require("puppeteer-core");
const MIME={html:"text/html; charset=utf-8",js:"application/javascript",css:"text/css",webmanifest:"application/manifest+json",png:"image/png",svg:"image/svg+xml"};
const route="/techpomoshnik/";
async function localServer(){
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),"tp-capacity-"));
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
const type=async (page,selector,value)=>{
  await page.$eval(selector,el=>el.value="");
  await page.type(selector,value);
};
(async()=>{
  const local=process.env.TP_LIVE?null:await localServer();
  const base=(process.env.TP_LIVE||"https://127.0.0.1:"+local.server.address().port+route).replace(/\/$/,"")+"/";
  let browser;
  try {
    browser=await puppeteer.launch({
      executablePath:process.env.CHROME_BIN||await require("@sparticuz/chromium").executablePath(),
      args:["--no-sandbox","--disable-dev-shm-usage","--disable-background-networking",...(local?["--ignore-certificate-errors"]:[])],headless:true
    });
    const combos=[["ru",320,"light",130],["en",375,"dark",120],["ru",850,"dark",100],["en",1024,"light",100]];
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
      const query=lang==="en"?"will the files fit":"хватит ли места для файлов";
      await type(p,"#searchForm input",query);
      const resultLink='#toolSearchList a[href="file-tools.html#file-capacity"]';
      await p.waitForSelector(resultLink);
      await p.$eval(resultLink,e=>e.scrollIntoView({block:"center",behavior:"instant"}));
      await Promise.all([p.waitForNavigation({waitUntil:"load"}),p.click(resultLink)]);
      assert.equal(p.url(),home+"file-tools.html#file-capacity");
      const form="[data-file-capacity-form]", sel=k=>"[data-capacity-"+k+"]";
      await p.waitForSelector(form,{visible:true});
      const focus=await p.$eval("#file-capacity h2",h=>h.textContent);
      assert.match(focus,lang==="en"?/Will the files fit/:/Хватит ли места/);
      const dims=await p.evaluate(()=>({
        width:document.documentElement.scrollWidth, viewport:innerWidth,theme:document.documentElement.dataset.theme,
        heights:[...document.querySelectorAll("[data-file-capacity-form] :is(button,input,select)")].filter(e=>!e.hidden).map(e=>e.getBoundingClientRect().height)
      }));
      assert.equal(dims.width,dims.viewport,JSON.stringify(dims));
      assert.equal(dims.theme,theme);
      assert.match(await p.$eval("body",e=>getComputedStyle(e).fontFamily),/system-ui/);

      assert.ok(dims.heights.every(h=>h>=44),JSON.stringify(dims));
      assert.equal(await p.$eval("main",el=>Number(getComputedStyle(el).zoom)),textSize/100);
      const dataRequests=[];
      p.on("request",r=>dataRequests.push(r.url()));
      const click=async selector=>{
        await p.$eval(selector,e=>e.scrollIntoView({block:"center",behavior:"instant"}));await p.click(selector);
      };
      await click(form+" button[type=submit]");
      assert.equal(await p.$eval(sel("free"),e=>document.activeElement===e&&e.getAttribute("aria-invalid")==="true"),true);
      await click(sel("example"));
      assert.match(await p.$eval(sel("summary"),e=>e.textContent),/5.*GB/);
      assert.deepEqual(await p.$$eval("[data-capacity-size]",es=>es.map(e=>e.style.inlineSize)),["100%","56.25%","12.5%"]);
      assert.equal(await p.$eval(".file-capacity-track",e=>getComputedStyle(e).animationName),"none");
      assert.equal(await p.$eval(sel("scale"),e=>e.hidden),false);

      await type(p,sel("file"),"4");
      await p.select(sel("file-unit"),"GiB");
      await type(p,sel("number"),"1");
      await p.select(sel("disk"),"fat32");
      await click(form+" button[type=submit]");
      assert.match(await p.$eval(sel("summary"),e=>e.textContent),/FAT32/);
      assert.equal(await p.$eval(sel("fat"),e=>!e.hidden),true);
      await type(p,sel("free"),"1");
      await click(form+" button[type=submit]");
      assert.ok(await p.$eval(sel("short"),e=>!e.hidden&&e.querySelectorAll("a").length===2));
      await type(p,sel("free"),"16");

      await p.select(sel("file-unit"),"GB");
      await click(form+" button[type=submit]");
      assert.equal(await p.$eval(sel("summary"),e=>e.dataset.result),"match");
      await p.$eval("[data-file-input]", el=>{
        const dt=new DataTransfer();
        dt.items.add(new File(["1234567890123"],"synthetic.txt",{type:"text/plain"}));
        el.files=dt.files;el.dispatchEvent(new Event("change",{bubbles:true}));
      });
      await p.waitForSelector(sel("use"),{visible:true});
      await click(sel("use"));
      assert.deepEqual(await p.evaluate(()=>[
        document.querySelector("[data-capacity-file]").value,
        document.querySelector("[data-capacity-file-unit]").value,
        document.activeElement.dataset.capacityFree
      ]),["13","B",""]);
      await p.$eval(form,f=>{
        const set=(key,v)=>f.querySelector("[data-capacity-"+key+"]").value=v;
        set("free","999999999999999999");set("free-unit","B");
        set("file","123456789012345679");set("file-unit","B");set("number","1");set("reserve","");set("disk","");
      });
      await click(form+" button[type=submit]");
      assert.ok(await p.$eval(sel("summary"),e=>e.dataset.result==="match"&&e.scrollWidth<=e.clientWidth+1));
      await click(form+" button[type=reset]");
      assert.equal(await p.$eval(sel("output"),e=>e.hidden),true);
      assert.equal(await p.$eval(sel("free"),e=>e.value),"");
      assert.deepEqual(dataRequests,[]);
      await p.waitForFunction(async(url,scope)=>!!await caches.match(url+"file-tools.html")&&!!await caches.match(scope+"file-tools.js"),{},home,base);
      await p.setOfflineMode(true);
      await go(p,home+"file-tools.html#file-capacity");
      await click(sel("example"));
      assert.equal(await p.$eval(sel("summary"),e=>e.dataset.result),"match");
      assert.match(await p.$eval(sel("summary"),e=>e.textContent),/5.*GB/);
      await p.setOfflineMode(false);
      for(const doc of ["guide-04.html","guide-22.html","guide-31.html","guide-34.html","guide-37.html","guide-54.html"]){
        await go(p,home+doc);
        assert.ok(await p.$('a[href="file-tools.html#file-capacity"]'),doc);
      }
      await go(p,home+"tools.html#tools-utility");
      await type(p,"[data-tools-query]",lang==="en"?"fat32":"fat32");
      assert.equal(await p.$$eval("[data-tool-entry]:not([hidden])",els=>els.length),1);
      assert.ok(await p.$('[data-tool-entry]:not([hidden]) a[href="file-tools.html#file-capacity"]'));
      assert.deepEqual(errors,[]);
      await ctx.close();
      console.log(lang,width,theme,"search, capacity estimate, FAT32 byte units, zero data requests, offline reload and six guide links");
    }
  }finally{
    await browser?.close();
    if(local){local.server.closeAllConnections();await new Promise(r=>local.server.close(r));await fs.rm(local.tmp,{recursive:true,force:true});}
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
