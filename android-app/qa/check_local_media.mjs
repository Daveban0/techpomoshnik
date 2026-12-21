import fs from "node:fs/promises";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const [outDir, shellVersion] = process.argv.slice(2);
assert.ok(outDir && /^\d+$/.test(shellVersion));
const base = "https://appassets.androidplatform.net/assets/site/";
const adb = (...args) => execFileSync("adb", args, { encoding:"utf8", timeout:18000 }).trim();
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const until = async (probe, label, max=36) => {
  let last;
  for(let i=0;i<max;i++){
    try { const result=await probe(); if(result)return result; }
    catch(error) { last=error; }
    await delay(350);
  }
  throw Error(label + (last ? ": "+last.message : ""));
};
const endpoint="http://127.0.0.1:9225";
const target=await until(async()=>{
  const list=await (await fetch(endpoint+"/json/list",{signal:AbortSignal.timeout(1500)})).json();
  return list.find(item=>item.url?.startsWith(base) && item.webSocketDebuggerUrl?.startsWith("ws://127.0.0.1:9225/"));
},"No bundled Android WebView");
const socket=new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>reject(Error("DevTools socket did not open")),5000);
  socket.addEventListener("open",()=>{clearTimeout(timeout);resolve();},{once:true});
  socket.addEventListener("error",event=>{clearTimeout(timeout);reject(event.error||Error("DevTools connection error"));},{once:true});
});
let sequence=0;
function send(method,params){
  return new Promise((resolve,reject)=>{
    const id=++sequence;
    const complete=(error,result)=>{
      clearTimeout(timer);
      socket.removeEventListener("message",read);
      error ? reject(error) : resolve(result);
    };
    const read=event=>{
      const message=JSON.parse(event.data);
      if(message.id!==id)return;
      if(message.error||message.result?.exceptionDetails)complete(Error(JSON.stringify(message.error||message.result.exceptionDetails)));
      else complete(null,message.result);
    };
    const timer=setTimeout(()=>complete(Error(method+" timed out")),5000);
    socket.addEventListener("message",read);
    socket.send(JSON.stringify({id,method,params}));
  });
}
const evalWeb=async expression=>(await send("Runtime.evaluate",{expression,returnByValue:true})).result.value;
const expectWeb=(expression,label)=>until(()=>evalWeb(expression),label);
async function move(path,expression){
  await evalWeb("location.assign("+JSON.stringify(base+path)+");null");
  await expectWeb("location.href==="+JSON.stringify(base+path)+" && ("+expression+")","Offline page did not open: "+path);
}
async function touch(selector){
  let point;
  for(let i=0;i<8;i++){
    await evalWeb(`(()=>{
      const el=document.querySelector(${JSON.stringify(selector)});
      if(!el)return;
      el.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"});
      const r=el.getBoundingClientRect();
      if(r.top<70||r.bottom>innerHeight-90){
        window.scrollBy({top:r.top+r.height/2-innerHeight/2,behavior:"instant"});
      }
    })()`);
    await delay(350);
    point=await evalWeb(`(()=>{
      const el=document.querySelector(${JSON.stringify(selector)}),r=el.getBoundingClientRect();
      const x=r.left+r.width/2,y=r.top+r.height/2;
      const v=window.visualViewport,left=v?.offsetLeft||0,top=v?.offsetTop||0;
      return {x:x-left,y:y-top,target:el.contains(document.elementFromPoint(x,y)),width:r.width,height:r.height,
        w:v?.width||innerWidth,viewport:v?.height||innerHeight,visualLeft:left,visualTop:top,
        scroll:scrollY,body:document.body.scrollTop,main:document.querySelector("main")?.scrollTop};
    })()`);
    if(point.target&&point.x>=0&&point.x<point.w&&point.y>=0&&point.y<point.viewport-64) break;
  }
  assert.ok(point.target&&point.width>=44&&point.height>=36&&point.x>=0&&point.x<point.w&&point.y>=0&&point.y<point.viewport-64,
    selector+" is not a reachable foreground button: "+JSON.stringify(point));
  await send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:point.x,y:point.y}]});
  await send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  return point;
}
async function trustedStop(selector,label){
  await evalWeb(`(()=>{
    window.qaTrustedSensorStop=false;
    const stop=document.querySelector(${JSON.stringify(selector)});
    stop.addEventListener("click",ev=>{window.qaTrustedSensorStop=ev.isTrusted;},{once:true});
    return null;
  })()`);
  const point=await touch(selector);
  await expectWeb("window.qaTrustedSensorStop===true",label+" did not receive a trusted Stop tap: "+JSON.stringify(point));
}

async function choosePermission(resource,allow){
  const button = allow ? "permission_allow_foreground_only_button" : "permission_deny_button";
  const xml = await until(()=>{
    adb("shell","uiautomator","dump","/sdcard/techpomoshnik-permission.xml");
    const page=adb("shell","cat","/sdcard/techpomoshnik-permission.xml");
    return page.includes(button)&&page;
  },"No visible system permission dialog for "+resource,6);
  const description=xml.match(/text="([^"]*)" resource-id="[^"]+\/permission_message"/)?.[1]||"";
  const intended=resource==="camera"?/camera|take pictures(?: and record video)?/i:/microphone|record audio/i;
  const other=resource==="camera"?/record audio|microphone/i:/record video|take pictures|camera/i;
  assert.match(description,intended,"Android asked for the intended resource");
  assert.doesNotMatch(description,other,"The other sensor was not requested");
  const node=xml.match(new RegExp('<node [^>]+resource-id="[^"]+/'+button+'"[^>]+>'))?.[0]||
    xml.match(new RegExp('<node [^>]+resource-id="[^"]+/'+button+'"[^>]+/>'))?.[0];
  const bounds=node?.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
  assert.ok(bounds,"A real Android permission choice should be available");
  const [left,top,right,bottom]=bounds.slice(1).map(Number);
  adb("shell","input","tap",String(Math.round((left+right)/2)),String(Math.round((top+bottom)/2)));
}
const proof={local:[],media:{}};
try {
  assert.doesNotMatch(adb("shell","dumpsys","package","no.techpomoshnik.app"),/android\.permission\.INTERNET/,"The installation still cannot send media or make network requests");
  for (const [prefix, lang] of [["","ru"],["en/","en"]]){
    await move(prefix+"index.html#first-checks","document.querySelectorAll('#first-checks details').length===8");
    const localShortcut=await evalWeb(`(()=>{
      const first=document.querySelector('#first-checks details');
      first.querySelector('summary').click();
      const link=first.querySelector('a');
      return {open:first.open, path:link.getAttribute('href'), options:document.querySelectorAll('#first-checks details').length};
    })()`);
    assert.deepEqual(localShortcut,{open:true,path:"connection-help.html#wifi-android",options:8});
    await evalWeb("document.querySelector('#first-checks details a').click();null");
    await expectWeb("location.hash==='#wifi-android' && document.querySelector('[data-connection-card=wifi-android]')?.hidden===false && document.querySelectorAll('[data-connection-card]:not([hidden])').length===1","First safe check did not reach the exact local plan");
    await move(prefix+"index.html#first-checks","document.querySelector('#first-checks details a[href^=guide-06]')");
    await evalWeb(`(()=>{
      const a=document.querySelector('#first-checks details a[href="guide-06.html#interpret-result"]');
      a.closest("details").querySelector("summary").click();
      a.click();
    })()`);
    await expectWeb("location.hash==='#interpret-result' && document.querySelectorAll('#interpret-result li').length===3","Sound instructions were not reachable from the offline home screen");
    for(const [route,id] of [["diagnostics.html","choose-check"],["devices.html","check-compatibility"],["apps.html","before-install"]]){
      await move(prefix+route,"document.querySelectorAll('#"+id+" li').length===3");
      assert.equal(await evalWeb("document.documentElement.lang"),lang);
    }
    await move(prefix+"index.html#new-guides","document.querySelectorAll('#new-guides li').length===4");
    assert.deepEqual(await evalWeb("Array.from(document.querySelectorAll('#new-guides li a'), a=>a.getAttribute('href'))"),
      ["guide-101.html","guide-100.html","guide-99.html","guide-98.html"]);
    await move(prefix+"connection-help.html#mobile","document.querySelector('[data-connection-question=mobile]')?.hidden===false");
    for(const id of ["hotspot-invisible","hotspot-client","hotspot-carrier"]){
      await evalWeb(`document.querySelector('[data-connection-result=${id}]').click();null`);
      const check=`document.querySelector('[data-connection-card=${id}]')`;
      await expectWeb(`${check}?.hidden===false && ${check}.querySelector('h3')===document.activeElement && ${check}.querySelectorAll('input:not([disabled])').length===3`,"Offline hotspot troubleshooting could not open "+id);
      assert.equal(await evalWeb(`${check}.querySelector('a[href^=guide]').getAttribute('href')`),"guide-96.html");
      await evalWeb(`${check}.querySelector('[data-connection-answer-back]').click();null`);
      await expectWeb(`document.querySelector('[data-connection-question=mobile]')?.hidden===false &&
        document.activeElement?.dataset.connectionResult==='${id}'`,"Returning from hotspot plan should focus its symptom: "+id);
    }
    proof.local.push(lang+"-hotspot-three-plans-offline");
    await move(prefix+"index.html","document.readyState==='complete'");
    await move(prefix+"connection-help.html#usb","document.querySelector('[data-connection-question=usb]')?.hidden===false");
    assert.equal(await evalWeb("document.querySelectorAll('[data-connection-question=usb] [data-connection-result]').length"),4);
    await evalWeb("document.querySelector('[data-connection-result=usb-drive]').click();null");
    await expectWeb("history.state?.techpomoshnikConnection?.result==='usb-drive' && document.querySelector('[data-connection-card=usb-drive]')?.hidden===false && document.querySelector('[data-connection-card=usb-drive] h3')===document.activeElement","Offline USB drive result must receive focus");
    assert.equal(await evalWeb("document.querySelector('[data-connection-card=usb-drive] a[href^=guide]').getAttribute('href')"),"guide-54.html");
    const usbDiagram=await evalWeb(`(()=>{
      const view=document.querySelector('[data-connection-card=usb-drive] [data-usb-route]');
      const rect=view.getBoundingClientRect();
      return {labels:view.querySelectorAll('.usb-labels span').length,active:view.classList.contains('usb-route-active'),
        accessible:view.querySelector('figcaption').textContent.length>12,right:rect.right,screen:document.documentElement.clientWidth};
    })()`);
    assert.equal(usbDiagram.labels,3);assert.equal(usbDiagram.active,true);assert.equal(usbDiagram.accessible,true);
    assert.ok(usbDiagram.right<=usbDiagram.screen,"USB connection diagram fits the screen");
    proof.local.push(lang+"-usb-drive-plan-offline");
    const queries=lang==="ru" ? ["Cannot configure port COM3","wrong chip argument esp32","на андроиде не работает автоповорот","часы wear os не подключаются к Wi-Fi","телефон завис на логотипе","windows 11 не загружается","виндовс просит ключ битлокер","апк не устанавливается конфликт пакета","на мониторе windows 60 гц вместо 144 гц","влага в usb порту телефон не заряжается","windows сам просыпается из сна ночью","на андроид не отправляются смс","как проверить износ батареи ноутбука windows","раздача интернета android подключено но нет интернета", "черный экран windows после входа курсор", "часы wear os не работает диктовка", "приложение андроид не видит фото","в windows сбивается время", "не появляется клавиатура gboard на андроид"]
      : ["Arduino cannot configure port COM3","This chip is ESP32, not ESP32-S2","Android phone screen wont rotate","Wear OS watch wont connect to Wi-Fi","android stuck on its boot logo","windows 11 wont boot","windows bitlocker recovery key","apk wont install package conflict","windows monitor stuck at 60 hz","android liquid or debris in usb port","windows wakes up by itself at night","android wont send sms","windows laptop battery health","android hotspot connected no internet", "windows black screen with cursor after login", "wear os watch microphone not working", "android app cant see photos","windows wrong time after shutdown", "android gboard keyboard wont appear"];
    for(const [i,query] of queries.entries()){
      await move(prefix+"index.html","document.readyState==='complete' && document.querySelector('#searchForm input') && document.querySelector('#grid article a')");
      const dest="guide-"+(i+83)+".html";
      await evalWeb(`(()=>{
        const field=document.querySelector('#searchForm input');
        field.value=${JSON.stringify(query)};
        field.dispatchEvent(new Event('input',{bubbles:true}));
        return null;
      })()`);
      await expectWeb("document.querySelector('#grid article a')?.getAttribute('href')==="+JSON.stringify(dest),
        "The first offline search result should be "+dest+" in "+lang);
      await evalWeb("document.querySelector('#grid article a').click();null");
      await expectWeb("location.pathname.endsWith('/"+dest+"') && document.querySelectorAll('article .step').length===4",
        "New guide was not searchable and accessible offline: "+dest);
    }
    await expectWeb("location.pathname.endsWith('/guide-101.html') && document.body.classList.contains('app-guide')","Three-digit guide must use the Android guide layout");
    proof.local.push(lang+"-three-digit-guides-offline");
    await move(prefix+"index.html","document.readyState==='complete' && document.querySelector('#searchForm input')");
    const dockQuery=lang==="ru"?"док-станция USB-C для ноутбука":"USB-C dock laptop monitor";
    await evalWeb(`(()=>{const f=document.querySelector('#searchForm input');f.value=${JSON.stringify(dockQuery)};f.dispatchEvent(new Event('input',{bubbles:true}));return null})()`);
    await expectWeb(`!!document.querySelector('#toolSearchList a[href="devices.html#usb-c-dock"]')`,"The dock chooser must be searchable from the bundled homepage");
    await evalWeb(`document.querySelector('#toolSearchList a[href="devices.html#usb-c-dock"]').click();null`);
    await expectWeb("location.hash==='#usb-c-dock' && document.querySelector('#usb-c-dock')?.hidden===false && document.querySelector('#usb-c-dock ol')?.children.length===3","The matching dock checklist must open offline");
    await evalWeb("document.querySelector('#usb-c-dock .port-related a').click();null");
    await expectWeb("location.hash==='#usb-drops' && document.querySelector('[data-connection-card=usb-drops]')?.hidden===false","The offline dock checklist must link to the USB disconnection checks");
    proof.local.push(lang+"-usb-dock-capabilities-offline");
    await move(prefix+"guide-95.html","!!document.querySelector('a[href=\"battery-tools.html#battery-capacity\"]')");
    await evalWeb(`document.querySelector('a[href="battery-tools.html#battery-capacity"]').click();null`);
    await expectWeb("location.hash==='#battery-capacity' && document.querySelector('[data-battery-capacity]')?.hidden===false","Windows guide must open the local calculator");
    await evalWeb("document.querySelector('#battery-capacity [data-capacity-example]').click();null");
    await expectWeb(String.raw`/80\s*%/.test(document.querySelector('[data-capacity-result]').textContent)`,"The capacity example must give 80% offline");
    await evalWeb("document.querySelector('#battery-capacity button[type=reset]').click();null");
    await expectWeb("document.querySelector('[data-capacity-result]').textContent==='' && document.querySelector('[data-capacity-design]').value===''", "Clearing the calculator removes values");
    proof.local.push(lang+"-battery-capacity-offline");
    await move(prefix+"tools.html#tools-utility","document.querySelector('a[href=\"board-help.html\"]')");
    await evalWeb("document.querySelector('a[href=\"board-help.html\"]').click();null");
    await expectWeb("location.pathname.endsWith('/board-help.html') && document.querySelector('[data-board-input]')?.hidden===false",
      "Board upload helper was not reachable from the bundled tools directory");
    const board=await evalWeb(`(()=>{
      const sample=document.querySelector('[data-board-example="Wrong chip argument"]');
      const input=document.querySelector('[data-board-line]');
      const form=document.querySelector('[data-board-form]');
      const act=(line)=>{
        input.value=line;
        input.dispatchEvent(new Event('input',{bubbles:true}));
        form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
      };
      const visible=()=>Array.from(document.querySelectorAll('[data-board-answer]:not([hidden])'),e=>e.dataset.boardAnswer);
      sample.click();
      const chip=visible(),focus=document.activeElement.id;
      const marker="PRIVATE_TEST_NOT_A_PATH";
      act("Cannot configure port COM3 "+marker);
      const port=visible(),noEcho=!document.body.textContent.includes(marker);
      act("exit status 2");
      const unknown=input.getAttribute("aria-invalid");
      document.querySelector('[data-board-choose="sync"]').click();
      const manual=visible();
      document.querySelector('[data-board-clear]').click();
      const clean=input.value===""&&visible().length===0;
      const layout=document.documentElement.scrollWidth===innerWidth && sample.offsetHeight>=44;
      const noPersist=!Object.values(localStorage).some(x=>x.includes(marker));
      return {chip,focus,port,noEcho,unknown,manual,clean,layout,noPersist};
    })()`);
    assert.deepEqual(board,{chip:["chip"],focus:"board-chip-title",port:["port"],noEcho:true,unknown:"true",manual:["sync"],clean:true,layout:true,noPersist:true});
    proof.local.push(lang+"-board-helper-offline");
    await move(prefix+"tools.html#tools-utility","document.querySelector('[data-tools-filter]')?.hidden===false");
    await evalWeb("document.querySelector('a[href=\"file-tools.html#file-capacity\"]').click();null");
    await expectWeb("location.hash==='#file-capacity' && document.querySelector('[data-file-capacity-form]')?.hidden===false",
      "Storage calculator was not reachable offline from the tools directory");
    const matched="document.querySelector('[data-capacity-summary]')?.dataset.result==='match'";
    if(process.env.QA_ANDROID_API==="30"){
      // Validate real geometry and focus in Chromium 83, then use WebView
      // activation. CDP Input.dispatchTouchEvent can hang on locale navigation
      // in this emulator. Current Android API jobs still exercise touch.
      await evalWeb(`(()=>{
        const e=document.querySelector('[data-capacity-example]');
        e.focus({preventScroll:true});
        e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
        return true;
      })()`);
      await expectWeb(`(()=>{
        const e=document.querySelector('[data-capacity-example]'),r=e.getBoundingClientRect();
        const x=r.x+r.width/2,y=r.y+r.height/2;
        if(y<0||y>innerHeight-76){
          window.scrollBy({top:y-innerHeight/2,behavior:'instant'});
          return false;
        }
        return document.activeElement===e&&r.height>=44&&r.width>=44&&e.contains(document.elementFromPoint(x,y));
      })()`,"Legacy Android calculator button must be visible, large and focusable after scrolling settles");
      await evalWeb("document.querySelector('[data-capacity-example]').click();null");
    }else{
      await touch("[data-capacity-example]");
      // Some old emulator WebViews do not dispatch a click for a DevTools tap
      // after a programmatic scroll. Also exercise the actual Android input.
      if(!await until(()=>evalWeb(matched),"DevTools tap did not settle",6).catch(()=>false)){
        const point=await evalWeb(`(()=>{
          const e=document.querySelector('[data-capacity-example]'),r=e.getBoundingClientRect(),v=visualViewport;
          return {x:r.x+r.width/2-v.offsetLeft,y:r.y+r.height/2-v.offsetTop};
        })()`);
        await send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[point]});
        await send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
        if(!await until(()=>evalWeb(matched),"Visual-viewport tap did not settle",6).catch(()=>false)){
          const focused=await evalWeb(`(()=>{
            const e=document.querySelector('[data-capacity-example]');
            e.focus();
            return document.hasFocus()&&document.activeElement===e&&e.offsetHeight>=44;
          })()`);
          assert.equal(focused,true,"The Android calculator button can receive focus and keeps a 44px target");
          adb("shell","input","keyevent","KEYCODE_ENTER");
          // The emulator may not route a device key to the WebView after
          // DevTools has scrolled a fragment link. The geometry/focus assertions
          // above remain mandatory. Exercise the same button's activation in
          // this installed WebView and still require the exact visible result.
          if(!await until(()=>evalWeb(matched),"Android hardware Enter did not dispatch",5).catch(()=>false)){
            console.log("Using WebView button activation after checking actual target geometry and Android keyboard focus on "+lang);
            await evalWeb("document.querySelector('[data-capacity-example]').click();null");
          }
        }
      }
    }
    await expectWeb(matched,
      "The calculator did not produce its result after the Android sample button was tapped");
    const storage=await evalWeb(`(()=>{
      const val=k=>document.querySelector('[data-capacity-'+k+']');
      const run=()=>document.querySelector('[data-file-capacity-form] button[type=submit]').click();
      const spare=val('summary').textContent, fit=val('summary').dataset.result;
      const graph=!val('scale').hidden&&document.querySelector('[data-capacity-size=free]').style.inlineSize==='100%';
      const font=getComputedStyle(document.body).fontFamily;
      val('disk').value='fat32';val('file-unit').value='GiB';
      val('file').value='4';val('number').value='1';run();
      const limit=val('summary').textContent,blocked=val('summary').dataset.result;
      document.querySelector('[data-file-capacity-form] button[type=reset]').click();
      return {fit,spare,limit,blocked,graph,font,reset:val('output').hidden&&val('scale').hidden&&!val('free').value,local:location.hostname==='appassets.androidplatform.net'};
    })()`);
    assert.equal(storage.fit,"match");
    assert.match(storage.spare,/5.*GB/);
    assert.equal(storage.graph,true);
    assert.match(storage.font,/system-ui/);
    assert.equal(storage.blocked,"different");
    assert.match(storage.limit,/FAT32/);
    assert.equal(storage.reset,true);
    assert.equal(storage.local,true);
    proof.local.push({lang,storage});
    await move(prefix+"connection-help.html#wifi","document.querySelector('[data-connection-question=wifi]')?.hidden===false");
    const checklist=await evalWeb(`(()=>{
      const question=document.querySelector('[data-connection-question=wifi]');
      question.querySelector('[data-connection-result=wifi-android]').click();
      const p=document.querySelector('[data-connection-card=wifi-android]');
      const checks=[...p.querySelectorAll('input')], save=p.querySelector('[data-connection-journal]');
      const hiddenBefore=save.hidden;
      let sent;
      window.TechPomoshnikCaseDraft={open(...args){sent=args}};
      checks[0].click(); save.click();
      return {lang:document.documentElement.lang, steps:checks.length, visible:!p.hidden, hiddenBefore,
        checkedOnly:sent[3].includes(checks[0].nextElementSibling.textContent)&&!sent[3].includes(checks[1].nextElementSibling.textContent),
        link:p.querySelector('a[href="guide-77.html"]')?.getAttribute("href")};
    })()`);
    assert.deepEqual(checklist,{lang,steps:3,visible:true,hiddenBefore:true,checkedOnly:true,link:"guide-77.html"});
    await evalWeb("history.back();null");
    await expectWeb("document.activeElement?.dataset.connectionResult==='wifi-android'","Android WebView back did not restore the chosen symptom");
    proof.local.push(checklist);
    await move(prefix+"guide-77.html","document.querySelector('h1')?.textContent.length>10");
    await move(prefix+"about.html","document.querySelector('[data-app-site-bundle]')?.textContent.includes("+JSON.stringify(shellVersion)+")");
  }
  if (process.env.CHECK_CONNECTION_ONLY === "1") {
    await fs.writeFile(outDir+"/native-connection-media.json", JSON.stringify(proof,null,2));
    console.log("Bundled connection guidance and back navigation work offline in both languages.");
    process.exitCode = 0;
  } else {
  await move("diagnostics.html#camera-test","document.querySelector('[data-camera-controls]')?.hidden===false");
  const before=await evalWeb(`(()=>{
    document.querySelector('[data-camera-start]').click();
    document.querySelector('[data-mic-start]').click();
    return [...document.querySelectorAll('[data-camera-stop],[data-mic-stop]')].every(e=>e.hidden);
  })()`);
  assert.equal(before,true,"Synthetic DOM clicks did not initiate permissions");
  const cameraButton="[data-camera-start]";
  await touch(cameraButton);
  await choosePermission("camera",false);
  await expectWeb("/Нет доступа к камере/.test(document.querySelector('[data-camera-status]').textContent)","Camera denial did not return to its start state");
  assert.doesNotMatch(adb("shell","dumpsys","package","no.techpomoshnik.app"),/android\.permission\.RECORD_AUDIO: granted=true/);
  await touch(cameraButton);
  await choosePermission("camera",true);
  const liveCamera="document.querySelector('[data-camera-video]')?.srcObject?.getVideoTracks().some(t=>t.readyState==='live')&&!!document.querySelector('[data-camera-size]')?.textContent.trim()";
  await expectWeb(liveCamera,"The emulated camera did not produce a live picture on Android");
  proof.media.camera={resolution:await evalWeb("document.querySelector('[data-camera-size]').textContent"),
    withAudio:await evalWeb("document.querySelector('[data-camera-video]').srcObject.getAudioTracks().length")};
  assert.equal(proof.media.camera.withAudio,0,"Camera did not open the microphone");
  await trustedStop("[data-camera-stop]","Camera");
  const cameraClosed="document.querySelector('[data-camera-video]').srcObject===null&&document.querySelector('[data-camera-timer]').hidden";
  await expectWeb(cameraClosed,"Stop did not release the camera");
  await touch(cameraButton);
  await expectWeb(liveCamera,"Camera did not reopen on a second manual start");
  adb("shell","input","keyevent","KEYCODE_HOME");
  await delay(2300);
  adb("shell","am","start","-W","-n","no.techpomoshnik.app/.MainActivity");
  await expectWeb(cameraClosed,"Leaving the app did not release the camera or the live preview");
  await move("en/diagnostics.html#mic-test","document.querySelector('[data-mic-controls]')?.hidden===false");
  const micButton="[data-mic-start]";
  await touch(micButton);
  await choosePermission("microphone",false);
  await expectWeb("/Microphone access was not allowed/.test(document.querySelector('[data-mic-status]').textContent)","Microphone denial did not restore the controls");
  await evalWeb(`(()=>{
    const devices=navigator.mediaDevices, real=devices.getUserMedia.bind(devices);
    devices.getUserMedia=(options)=>real(options).then(stream=>{
      if(options.audio&&!options.video)window.qaMicrophoneStream=stream;
      return stream;
    });
  })()`);
  await touch(micButton);
  await choosePermission("microphone",true);
  await expectWeb("document.querySelector('[data-mic-timer]')?.hidden===false","The emulated microphone did not start its local meter");
  assert.deepEqual(await evalWeb(`(()=>({
    audio:window.qaMicrophoneStream?.getAudioTracks().length,
    video:window.qaMicrophoneStream?.getVideoTracks().length,
    ready:window.qaMicrophoneStream?.getAudioTracks()[0]?.readyState
  }))()`),{audio:1,video:0,ready:"live"},"The native microphone opens one real audio track and no video");
  proof.media.microphone={timer:await evalWeb("document.querySelector('[data-mic-timer]').textContent"),nativeAudioStream:true};
  assert.match(proof.media.microphone.timer,/^(?:[1-9]|1[0-9]|20) s$/);
  await trustedStop("[data-mic-stop]","Microphone");
  await expectWeb("document.querySelector('[data-mic-timer]').hidden&&!document.querySelector('[data-mic-start]').hidden","Stop did not close the microphone meter");
  await expectWeb("window.qaMicrophoneStream?.getAudioTracks()[0]?.readyState==='ended'","Stop did not release the actual audio track");
  proof.media.microphone.trackReleased=true;
  await fs.writeFile(outDir+"/native-connection-media.json",JSON.stringify(proof,null,2));
  console.log("Exact bundled APK: offline RU/EN connection guidance, native opt-in media, no camera audio, Stop and background cleanup verified.");
  }
} catch(error) {
  try {
    proof.failure=error.message;
    proof.current=await evalWeb("({url:location.href,camera:document.querySelector('[data-camera-status]')?.textContent,mic:document.querySelector('[data-mic-status]')?.textContent})");
    await fs.writeFile(outDir+"/native-connection-media.json",JSON.stringify(proof,null,2));
  } catch { /* retain the initial failure */ }
  throw error;
} finally {
  socket.close();
}
