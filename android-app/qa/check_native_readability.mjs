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
  const timer=setTimeout(()=>{socket.removeEventListener("message",onMessage);reject(Error("WebView evaluation timed out"));},6500);
  socket.addEventListener("message",onMessage);
  socket.send(JSON.stringify({id:current,method:"Runtime.evaluate",params:{expression,returnByValue:true}}));
});
try {
  for (let i=0; i<30; i++){
    const ready=await evalWeb(`document.documentElement.dataset.theme===${JSON.stringify(expected)} && document.querySelector(".case-entry-point>a")?.offsetHeight>0`);
    if(ready) break;
    await new Promise(resolve=>setTimeout(resolve,350));
  }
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
  }
} finally { socket.close(); }
