"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{JSDOM}=require("jsdom");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
const set=[
 ["\x1b[31mCannot configure port COM3\x1b[0m","port"],
 ["failed to open serial port /dev/ttyUSB0","port"],
 ["A fatal error occurred: This chip is ESP32, not ESP32-S2.","chip"],
 ["Failed to connect to ESP32: No serial data received.","sync"],
 ["Invalid head of packet (0x78): Possible serial noise or corruption.","write"],
 ["missing FQBN","build"],
 ["Failed to connect to ESP32\nCould not open port COM6","port"],
 ["Compilation error:\nWrong chip argument","chip"],
 ["Compilation error:\nInvalid head of packet\nThis chip is ESP32, not ESP32-S2","write"],
 ["exit status 2\nConnecting…","unknown"],["   ","empty"],["x".repeat(1601),"long"],[null,"empty"]
];
for(const prefix of ["","en/"]){
 const {window:w}=new JSDOM(read(prefix+"board-help.html"),{url:"https://example.test/techpomoshnik/"+prefix+"board-help.html#board-chip",runScripts:"outside-only"});
 const d=w.document,q=s=>d.querySelector(s),visible=()=>[...d.querySelectorAll("[data-board-answer]:not([hidden])")].map(e=>e.dataset.boardAnswer);
 const form=q("[data-board-form]"),input=q("[data-board-line]"),panel=q("[data-board-input]"),status=q("[data-board-status]");
 const requests=[];
 w.fetch=(...data)=>{requests.push(data);throw Error("unexpected network");};
 w.XMLHttpRequest=function(){throw Error("unexpected XHR");};
 assert.equal(visible().length,5);
 assert.ok(panel.hidden);assert.equal(input.name,"");assert.equal(input.maxLength,1600);
 w.eval(read("board-help.js"));assert.deepEqual(visible(),["chip"]);assert.ok(!panel.hidden);
 for(const [sample,result] of set)assert.equal(w.classifyBoardLog(sample),result,String(sample).slice(0,100));
 const enter=value=>{input.value=value;input.dispatchEvent(new w.Event("input",{bubbles:true}));};
 const submit=()=>assert.equal(form.dispatchEvent(new w.Event("submit",{bubbles:true,cancelable:true})),false);
 const marker="PRIVATE_TEST_NOT_A_PATH";
 enter("Cannot configure port COM3 "+marker);submit();
 assert.deepEqual(visible(),["port"]);assert.equal(d.activeElement.id,"board-port-title");
 assert.equal(q('[data-board-choose="port"]').getAttribute("aria-current"),"true");
 assert.equal(q('[data-board-choose="chip"]').getAttribute("aria-current"),null);
 assert.ok(!status.textContent.includes(marker));assert.ok(!d.body.textContent.includes(marker));
 for(const [sample,key] of [["<img src=x>"+marker,"unknown"],[" ","empty"],["x".repeat(1601),"truncate"]]){
  enter(sample);submit();
  assert.equal(input.getAttribute("aria-invalid"),"true");assert.equal(d.activeElement,input);
  assert.deepEqual(visible(),[]);assert.equal(status.textContent,q("[data-board-help]").dataset[key]);
 }
 q('[data-board-example="Invalid head of packet"]').click();assert.deepEqual(visible(),["write"]);
 q('[data-board-choose="sync"]').click();assert.deepEqual(visible(),["sync"]);assert.equal(d.activeElement.id,"board-sync-title");
 q("[data-board-clear]").click();assert.equal(input.value,"");assert.deepEqual(visible(),[]);assert.equal(d.activeElement,input);
 enter("Cannot configure port COM3 "+marker);submit();w.dispatchEvent(new w.Event("pagehide"));
 assert.equal(input.value,"");assert.deepEqual(visible(),["chip"]);
 assert.deepEqual(requests,[]);assert.equal(w.localStorage.length,0);assert.equal(w.sessionStorage.length,0);
 assert.equal(w.location.search,"");assert.equal(d.cookie,"");w.close();
}
console.log("Board upload helper: five stages in two languages, specific errors beat generic footers, manual fallback, focus and no persistence.");
