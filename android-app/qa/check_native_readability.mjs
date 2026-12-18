import fs from "node:fs/promises";
import assert from "node:assert/strict";

const [expected, dir] = process.argv.slice(2);
assert.ok(["light","dark"].includes(expected) && dir);
const endpoint = "http://127.0.0.1:9225";
let target;
for (let i=0; i<25 && !target; i++) {
  try {
    const pages = await (await fetch(endpoint + "/json/list",{signal:AbortSignal.timeout(1500)})).json();
    target = pages.find(page => page.url === "https://appassets.androidplatform.net/assets/site/index.html" &&
      page.webSocketDebuggerUrl?.startsWith("ws://127.0.0.1:9225/"));
  } catch {
    // The embedded WebView may take a moment to expose its local debug target.
  }
  if (!target) await new Promise(resolve => setTimeout(resolve,500));
}
assert.ok(target, "APK opened its bundled, local WebView home page");
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error("WebView DevTools did not open")),5000);
  socket.addEventListener("open",()=>{clearTimeout(timer);resolve();},{once:true});
  socket.addEventListener("error",error=>{clearTimeout(timer);reject(error);},{once:true});
});
let id=0;
const evalWeb = expression => new Promise((resolve,reject)=>{
  const current=++id;
  const onMessage=event=>{
    const message=JSON.parse(event.data);
    if(message.id!==current) return;
    socket.removeEventListener("message",onMessage);
    clearTimeout(timer);
    if(message.error || message.result.exceptionDetails) reject(Error(JSON.stringify(message.error || message.result.exceptionDetails)));
    else resolve(message.result.result.value);
  };
  const timer=setTimeout(()=>{socket.removeEventListener("message",onMessage);reject(Error("WebView evaluation timed out"));},16000);
  socket.addEventListener("message",onMessage);
  socket.send(JSON.stringify({id:current,method:"Runtime.evaluate",params:{expression,returnByValue:true}}));
});
try {
  let readiness;
  for (let i=0; i<60; i++){
    try {
      readiness=await evalWeb(`({ready:document.readyState,theme:document.documentElement.dataset.theme,
        native:document.documentElement.classList.contains("native-bottom-nav"),header:!!document.querySelector(".app-topbar"),
        journal:document.querySelector(".case-entry-point>a")?.offsetHeight>0})`);
      if(readiness?.ready==="complete"&&readiness.theme===expected&&readiness.native&&readiness.header&&readiness.journal) break;
    } catch { /* Android can expose the DevTools socket before the first page finishes loading. */ }
    await new Promise(resolve=>setTimeout(resolve,500));
  }
  console.log("Finished startup status: "+JSON.stringify(readiness));
  assert.ok(readiness?.ready==="complete" && readiness.native && readiness.header && readiness.journal,
    "The bundled document completed its native shell startup");
  const data=await evalWeb(`({
      theme:document.documentElement.dataset.theme,
      device:window.TechPomoshnikAndroid.systemTheme(),
      native:document.documentElement.classList.contains("native-bottom-nav"),
      width:innerWidth, scrollWidth:document.documentElement.scrollWidth,
      mark:window.readabilityCheckMarker || null,
      nodes:[...document.querySelectorAll(".hero-platforms>p,.hero-platforms a:not(.hero-web-offline),.case-entry-point>a")].map(e=>{
        let n=e;
        while(n&&getComputedStyle(n).backgroundColor==="rgba(0, 0, 0, 0)") n=n.parentElement;
        return {label:e.innerText,fg:getComputedStyle(e).color,bg:n&&getComputedStyle(n).backgroundColor,height:e.getBoundingClientRect().height,link:e.tagName==="A"};
      })
  })`);
  assert.equal(data.theme,expected,"The WebView follows the current Android theme in System mode");
  assert.equal(data.device,expected,"The native theme bridge returns the current Android preference");
  assert.equal(data.native,true);
  assert.equal(data.width,data.scrollWidth);
  assert.equal(data.nodes.length,6);
  if(expected==="dark")assert.equal(data.mark,"synthetic-open-page","Android theme change does not replace the current page");
  const L=color=>color.match(/[0-9]+/g).slice(0,3).map(Number).map(n=>{
    const x=n/255;
    return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
  }).reduce((previous,current,index)=>previous+current*[.2126,.7152,.0722][index],0);
  for(const n of data.nodes){
    const a=L(n.fg),b=L(n.bg);
    n.ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    assert.ok(n.ratio>=4.5,`${n.label}: ${n.ratio.toFixed(2)}:1`);
    if(n.link)assert.ok(n.height>=44,n.label);
  }
  await fs.writeFile(dir+"/contrast-"+expected+".json",JSON.stringify(data,null,2));
  console.log(JSON.stringify(data));
  if(expected==="light") {
    await evalWeb('window.readabilityCheckMarker="synthetic-open-page";document.querySelector(".case-entry-point").scrollIntoView({block:"center",behavior:"instant"});null');
  } else {
    const manual=await evalWeb(`(()=>{
      const theme=document.querySelector("#app-theme-mode");
      theme.value="light";theme.dispatchEvent(new Event("change",{bubbles:true}));
      const overridden=document.documentElement.dataset.theme;
      theme.value="system";theme.dispatchEvent(new Event("change",{bubbles:true}));
      const reset=document.documentElement.dataset.theme;
      window.scrollTo(0,0);
      return [overridden,reset,localStorage.getItem("techpomoshnik-theme")];
    })()`);
    assert.deepEqual(manual,["light","dark",null],"Manual theme works and System follows Android again");
    if(process.env.CHECK_GUIDE_BROWSING==="1"){
      const waitFor=async expression=>{
        for(let i=0;i<32;i++){
          try { if(await evalWeb(expression))return; } catch { /* document is changing */ }
          await new Promise(resolve=>setTimeout(resolve,300));
        }
        throw Error("The new local page did not become ready: "+expression);
      };
      const proof=[];
      const sets=[
        ["ru",["экран не тухнет на андроиде","ноутбук быстро уходит в сон","экран часов не просыпается от поднятия руки"]],
        ["en",["android screen times out too soon","laptop screen turns off too quickly","watch will not wake with a gesture"]]
      ];
      for(const [language,queries] of sets){
        if(language==="en"){
          await evalWeb(`location.assign("https://appassets.androidplatform.net/assets/site/en/index.html");null`);
        }
        await waitFor(`document.documentElement.lang===${JSON.stringify(language)} && document.querySelectorAll("#grid article").length===12 && !document.querySelector("[data-guide-pager]").hidden`);
        const pager=await evalWeb(`(()=>{
          const grid=document.getElementById("grid"),button=document.querySelector("[data-guide-pager] button");
          const rect=button.getBoundingClientRect();
          button.click();
          return {width:rect.width,height:rect.height,cards:grid.children.length,focus:document.activeElement===grid.children[12].querySelector("a")};
        })()`);
        assert.equal(pager.cards,24);
        assert.equal(pager.focus,true);
        assert.ok(pager.width>=44&&pager.height>=44);
        for(const [index,query] of queries.entries()){
          const href="guide-"+(74+index)+".html";
          const found=await evalWeb(`(()=>{
            const field=document.querySelector("#searchForm input");
            field.value=${JSON.stringify(query)};
            field.dispatchEvent(new Event("input",{bubbles:true}));
            return {quick:document.querySelector("#guideAssistList a").getAttribute("href"),
              first:document.querySelector("#grid a").getAttribute("href"),sent:location.search.includes("q=")};
          })()`);
          assert.deepEqual(found,{quick:href,first:href,sent:false});
        }
        await evalWeb(`document.querySelector("#guideAssistList a").click();null`);
        await waitFor(`document.documentElement.lang===${JSON.stringify(language)} && location.pathname.endsWith("/guide-76.html") && document.querySelector("[data-guide-favorite]")?.dataset.guideId==="76"`);
        const title=await evalWeb(`document.querySelector("h1").textContent`);
        assert.match(title,/Wear OS/);
        const prefix=language==="en"?"en/":"";
        const base="https://appassets.androidplatform.net/assets/site/"+prefix;
        await evalWeb(`location.assign(${JSON.stringify(base+"index.html")});null`);
        await waitFor(`location.href===${JSON.stringify(base+"index.html")} && document.querySelector("#grid a")`);
        const code=await evalWeb(`(()=>{
          const field=document.querySelector("#searchForm input");
          field.value="80070070";
          field.dispatchEvent(new Event("input",{bubbles:true}));
          return document.querySelector("#guideAssistList a").getAttribute("href");
        })()`);
        assert.equal(code,"windows-errors.html#code-80070070");
        await evalWeb(`document.querySelector("#guideAssistList a").click();null`);
        await waitFor(`location.href===${JSON.stringify(base+code)} && document.getElementById("heading-80070070")`);
        await evalWeb(`location.assign(${JSON.stringify(base+"diagnostics.html#screen-test")});null`);
        await waitFor(`location.href===${JSON.stringify(base+"diagnostics.html#screen-test")} && document.querySelector("#screen-help summary")`);
        const routes=await evalWeb(`(()=>{
          const details=document.getElementById("screen-help");
          details.querySelector("summary").click();
          return {open:details.open,links:[...details.querySelectorAll("a")].map(a=>a.getAttribute("href"))};
        })()`);
        assert.equal(routes.open,true);
        assert.equal(routes.links.length,4);
        await evalWeb(`document.querySelector('#screen-help a[href="guide-74.html"]').click();null`);
        await waitFor(`location.href===${JSON.stringify(base+"guide-74.html")} && document.querySelector("[data-guide-favorite]")?.dataset.guideId==="74"`);
        proof.push({language,cardsAfterShowMore:pager.cards,title,queries:queries.length,code,displayRoutes:routes.links.length});
      }
      await fs.writeFile(dir+"/native-browse-search.json",JSON.stringify(proof,null,2));
      console.log("Exact bundled APK guides and search work offline: "+JSON.stringify(proof));
    }
  }
} finally { socket.close(); }
