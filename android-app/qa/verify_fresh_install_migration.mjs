import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";

const [mode,fixture]=process.argv.slice(2);
assert.ok(mode==="export"||mode==="restore");
assert.ok(fixture);
const nativeFile=process.env.QA_NATIVE_FILE==="1";
const pick=(action)=>execFileSync("python3",[fileURLToPath(new URL("./pick_synthetic_backup.py",import.meta.url)),action],{stdio:"inherit",timeout:110000});
const endpoint="http://127.0.0.1:9225";
const origin="https://appassets.androidplatform.net/assets/site/";
let target;
for(let i=0;i<32&&!target;i++){
  try{
    const list=await (await fetch(endpoint+"/json/list",{signal:AbortSignal.timeout(1500)})).json();
    target=list.find(page=>page.url.startsWith(origin)&&page.webSocketDebuggerUrl?.startsWith("ws://127.0.0.1:9225/"));
  }catch{ /* Wait for the isolated WebView after install. */ }
  if(!target)await new Promise(resolve=>setTimeout(resolve,350));
}
assert.ok(target);
const ws=new WebSocket(target.webSocketDebuggerUrl);
await new Promise((ok,fail)=>{
 const timer=setTimeout(()=>fail(Error("No local WebView debugger")),4500);
 ws.addEventListener("open",()=>{clearTimeout(timer);ok();},{once:true});
 ws.addEventListener("error",event=>{clearTimeout(timer);fail(event);},{once:true});
});
let serial=0;
const cdp=(method,params)=>new Promise((resolve,reject)=>{
 const id=++serial;
 const done=event=>{
  const message=JSON.parse(event.data);
  if(message.id!==id)return;
  ws.removeEventListener("message",done);
  clearTimeout(timer);
  if(message.error||message.result.exceptionDetails)reject(Error(JSON.stringify(message.error||message.result.exceptionDetails)));
  else resolve(message.result);
 };
 const timer=setTimeout(()=>{ws.removeEventListener("message",done);reject(Error("Timed out reading local WebView"));},6000);
 ws.addEventListener("message",done);
 ws.send(JSON.stringify({id,method,params}));
});
const evaluate=async expression=>(await cdp("Runtime.evaluate",{expression,returnByValue:true})).result.value;
async function scrollToControl(selector){
 await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({behavior:"instant",block:"center"});null`);
 await new Promise(resolve=>setTimeout(resolve,300));
}
async function waitFor(expression){
 for(let i=0;i<45;i++){
  try{if(await evaluate(expression))return;}catch{ /* Navigation is settling. */ }
  await new Promise(resolve=>setTimeout(resolve,250));
 }
 throw Error("The mobile backup UI did not load");
}
async function go(path,ready){
 await evaluate(`location.assign(${JSON.stringify(origin+path)});null`);
 await waitFor(`location.href===${JSON.stringify(origin+path)} && (${ready})`);
}
try{
 if(mode==="export"){
  await go("guide-02.html",'document.querySelector("#guide-note-input")');
  await evaluate(`(()=>{
    const note=document.querySelector("#guide-note-input");
    note.value="Synthetic backup note";
    note.dispatchEvent(new Event("input",{bubbles:true}));
    document.querySelector("[data-guide-favorite]").click();
    localStorage.setItem("techpomoshnik-guide-notes-3","Old note should not overwrite a newer copy");
    return null;
  })()`);
  await go("index.html",'document.querySelector(".app-tab[href=\'#app-more\']")');
  await evaluate(`document.querySelector(".app-tab[href='#app-more']").click();null`);
  await waitFor('document.querySelector(".app-more-panel a[href$=\'privacy.html#guide-backup\']")?.offsetHeight>0');
  await evaluate(`document.querySelector(".app-more-panel a[href$='privacy.html#guide-backup']").click();null`);
  await waitFor('location.pathname.endsWith("/privacy.html") && document.querySelector("[data-guide-backup]:not([hidden])")');
  const result=await evaluate(`(()=>{
    TechPomoshnikCaseStore.write([{id:"a".repeat(32),title:"Synthetic journal record",device:"android",state:"doing",observation:"Synthetic intermittent screen",attempts:"Synthetic cable check",created:10,updated:20}]);
    document.querySelector("[data-backup-create]").click();
    const optional=JSON.parse(document.querySelector("[data-backup-output]").value);
    document.querySelector("[data-backup-include-cases]").checked=true;
    document.querySelector("[data-backup-create]").click();
    return {omitted:!optional.cases, exportText:document.querySelector("[data-backup-output]").value,
      fileOption:!document.querySelector("[data-backup-native-actions]").hidden};
  })()`);
  assert.equal(result.omitted,true);
  assert.equal(result.fileOption,true);
  const data=JSON.parse(result.exportText);
  assert.ok(data.notes.some(x=>x.id===2&&x.text==="Synthetic backup note"));
  assert.ok(data.savedGuides.some(x=>x.id===2));
  assert.equal(data.cases.length,1);
  await fs.writeFile(fixture,result.exportText,{mode:0o600});
  if(nativeFile){
    await scrollToControl("[data-backup-native-save]");
    pick("trigger-save");
    try{pick("save");}catch(e){console.error("Backup status",await evaluate('document.querySelector("[data-backup-status]").textContent'));throw e;}
    await waitFor('document.querySelector("[data-backup-status]").textContent.includes("Файл копии сохранён")');
  }
  console.log("The old app's backup opened from More, and a checked journal was copied outside the app.");
 }else{
  const backup=await fs.readFile(fixture,"utf8");
  await go("privacy.html#guide-backup",'document.querySelector("[data-guide-backup]:not([hidden])")');
  if(nativeFile){
    await scrollToControl("[data-backup-native-open]");
    pick("trigger-open");
    try{pick("open");}catch(e){console.error("Restore status",await evaluate('document.querySelector("[data-backup-status]").textContent'));throw e;}
    await waitFor('document.querySelector("[data-backup-status]").textContent.includes("Файл прочитан")');
    const actual=await evaluate('document.querySelector("[data-backup-input]").value');
    assert.deepEqual(JSON.parse(actual).notes,JSON.parse(backup).notes);
    assert.deepEqual(JSON.parse(actual).cases,JSON.parse(backup).cases);
  }
  const state=await evaluate(`(()=>{
    const storage=localStorage, q=s=>document.querySelector("[data-backup-"+s+"]");
    const fresh=!storage.getItem("techpomoshnik-guide-notes-2");
    storage.setItem("techpomoshnik-guide-notes-3","New note stays");
    const input=q("input");if(!${nativeFile})input.value=${JSON.stringify(backup)};
    input.dispatchEvent(new Event("input",{bubbles:true}));
    const disabledFirst=q("restore").disabled;
    q("check").click();
    const preview=q("preview").textContent;
    const beforeConfirm=storage.getItem("techpomoshnik-guide-notes-2");
    q("restore").click();
    const result={fresh,disabledFirst,beforeConfirm,preview,note:storage.getItem("techpomoshnik-guide-notes-2"),
      newer:storage.getItem("techpomoshnik-guide-notes-3"),favorites:JSON.parse(storage.getItem("techpomoshnik-saved-guides")),
      journal:TechPomoshnikCaseStore.read()};
    q("check").click(); result.noDuplicate=q("restore").disabled;
    return result;
  })()`);
  assert.equal(state.fresh,true);
  assert.equal(state.disabledFirst,true);
  assert.equal(state.beforeConfirm,null);
  assert.match(state.preview,/Записей журнала: 1/i);
  assert.equal(state.note,"Synthetic backup note");
  assert.equal(state.newer,"New note stays");
  assert.ok(state.favorites.some(x=>x.id===2));
  assert.equal(state.journal.length,1);
  assert.equal(state.journal[0].title,"Synthetic journal record");
  assert.equal(state.noDuplicate,true);
  await go("cases.html",'document.querySelector(".case-entry details")');
  assert.match(await evaluate('document.querySelector(".case-entry").textContent'),/Synthetic journal record/);
  console.log("Fresh installation restored the note, favorite and journal only after confirmation, without replacing an existing note.");
  if(process.env.CHECK_READING_BACKUP==="1"){
    await go("privacy.html#guide-backup",'document.querySelector("[data-guide-backup]:not([hidden]) [data-backup-include-reading]")');
    const preferences=await evaluate(`(()=>{
      const keys=["theme","text-size","stronger-outlines"].map(name=>"techpomoshnik-"+name);
      localStorage.setItem(keys[0],"dark");
      localStorage.removeItem(keys[1]);localStorage.removeItem(keys[2]);
      const item=name=>document.querySelector("[data-backup-"+name+"]");
      item("input").value=JSON.stringify({
        format:"techpomoshnik-guide-backup",version:5,notes:[],savedGuides:[],checklists:[],savedApps:[],cases:[],
        reading:{theme:"light",scale:"130",outlines:"true"}
      });
      item("input").dispatchEvent(new Event("input",{bubbles:true}));
      item("check").click();
      const before=keys.map(key=>localStorage.getItem(key)),preview=item("preview").textContent;
      item("restore").click();
      return {before,after:keys.map(key=>localStorage.getItem(key)),preview};
    })()`);
    assert.deepEqual(preferences.before,["dark",null,null]);
    assert.deepEqual(preferences.after,["dark","130","true"]);
    assert.match(preferences.preview,/размер текста, чёткие границы/);
    await go("index.html",'document.querySelector(".app-reading-size-value")?.textContent==="130%"');
    assert.equal(await evaluate('document.documentElement.dataset.theme==="dark" && document.documentElement.dataset.strongerOutlines==="true"'),true);
    await go("privacy.html#guide-backup",'document.querySelector("[data-guide-backup]:not([hidden]) [data-backup-include-reading]")');
    const exported=await evaluate(`(()=>{
      document.querySelector("[data-backup-include-reading]").checked=true;
      document.querySelector("[data-backup-create]").click();
      const record=JSON.parse(document.querySelector("[data-backup-output]").value);
      return {version:record.version,reading:record.reading,cases:record.cases.length};
    })()`);
    assert.deepEqual(exported,{version:5,reading:{theme:"dark",scale:"130",outlines:"true"},cases:0});
    console.log("Reading settings merged offline without replacing the device’s theme, then applied in the actual Android app and exported on request.");
  }

  for(const [language,route,expected] of [
    ["ru","index.html","нет звука"],["en","en/index.html","no sound on Windows"]
  ]){
    await go(route,'document.querySelector("meta[name=techpomoshnik-native-app]") && document.querySelector("#searchForm input") && document.querySelector("#grid .card")');
    const result=await evaluate(`(()=>{
      const input=document.querySelector("#searchForm input");
      const filter=document.querySelector('.filters [data-cat="Windows"], .filters [data-filter="Windows"]');
      filter.click();
      input.value="qxzznpz";
      input.dispatchEvent(new Event("input",{bubbles:true}));
      const buttons=[...document.querySelectorAll("#guideAssistList li button")];
      const count=buttons.length;
      const label=buttons[0]?.textContent;
      const noMatches=!document.querySelector("#grid .card");
      buttons[0]?.click();
      const guide=Boolean(document.querySelector('#grid .card a[href="guide-06.html"]'));
      return {count,label,noMatches,guide,query:input.value,privacy:!location.search.includes("qxzznpz")};
    })()`);
    assert.deepEqual(result,{count:3,label:expected,noMatches:true,guide:true,query:expected,privacy:true});
    console.log(language+": installed APK offers useful search examples offline.");
  }

 }
}finally{ws.close();}
