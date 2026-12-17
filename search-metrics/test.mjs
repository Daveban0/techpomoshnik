import assert from "node:assert/strict";
import { mkdtemp,readFile,rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { makeMetricsServer } from "./server.mjs";
import { prepareEvent } from "./client.mjs";

const root=await mkdtemp(join(tmpdir(),"tp-metrics-"));
const file=join(root,"counts.json");
const origin="https://daveban0.github.io";
const app=await makeMetricsServer({file,origin});
try{
 await new Promise(resolve=>app.listen(0,"127.0.0.1",resolve));
 const url="http://127.0.0.1:"+app.address().port+"/search-metrics";
 const headers={Origin:origin,"Content-Type":"application/json"};
 const raw="Bluetooth help: visitor@example.invalid";
 const event=prepareEvent(raw,true,"en");
 assert.deepEqual(event,{topic:"bluetooth",result:"found",lang:"en"});
 assert.deepEqual(prepareEvent("Не работает Wi-Fi",false,"ru"),{topic:"wifi",result:"empty",lang:"ru"});
 assert.equal(prepareEvent(" ",false,"ru"),null);
 assert.equal(prepareEvent("visitor@example.invalid",false,"ru").topic,"other");
 const post=payload=>fetch(url,{method:"POST",headers,body:JSON.stringify(payload)});
 assert.equal((await fetch(url,{method:"OPTIONS",headers})).status,204);
 assert.equal((await fetch(url,{headers})).status,405);
 assert.equal((await fetch(url+"?q=demo",{headers})).status,404);
 assert.equal((await fetch(url,{method:"POST",headers:{...headers,Origin:"https://other.invalid"},body:JSON.stringify(event)})).status,403);
 assert.equal((await post({...event,query:raw})).status,400);
 assert.equal((await post({...event,topic:"outside-the-list"})).status,400);
 assert.equal((await post({...event,topic:"a".repeat(300)})).status,413);
 assert.deepEqual((await Promise.all([post(event),post(event),post(event),post(prepareEvent("wifi",false,"en"))])).map(r=>r.status),[204,204,204,204]);
 const saved=await readFile(file,"utf8");
 assert(!saved.includes(raw)&&!saved.includes("visitor")&&!saved.includes("query"));
 assert.deepEqual(JSON.parse(saved),{"en:bluetooth:found":3,"en:wifi:empty":1});
 console.log("Both languages, no raw text, opt-in payload, exact origin, rejected invalid data and concurrent counts passed.");
}finally{
 await new Promise(resolve=>app.close(resolve));
 await rm(root,{recursive:true,force:true});
}

const originalFetch=globalThis.fetch;
let optIn, sendSearch, onReady, events=[], rendered=0;
const search={value:"Не работает экран: visitor@example.invalid"};
let meta=null;
const storage=new Map();
globalThis.localStorage={
 getItem:key=>storage.get(key)??null,
 setItem:(key,value)=>storage.set(key,value),
 removeItem:key=>storage.delete(key),
};
globalThis.document={
 documentElement:{lang:"ru"},
 querySelector(selector){
  if(selector.startsWith("meta["))return meta;
  if(selector==="#grid .card")return {};
  return null;
 },
 getElementById:()=>({
  querySelector:()=>search,
  addEventListener:(type,fn)=>{if(type==="submit")sendSearch=fn;},
  insertAdjacentElement:()=>{rendered++;},
 }),
 createElement(tag){
  if(tag==="input"){
   optIn={checked:false,addEventListener:(type,fn)=>{if(type==="change")optIn.changed=fn;}};
   return optIn;
  }
  return {style:{},append(){}};
 },
 createTextNode:text=>text,
 addEventListener:(type,fn)=>{if(type==="DOMContentLoaded")onReady=fn;},
};
globalThis.fetch=async (url,options)=>{events.push([url.toString(),options]);};
try {
 await import("./client.mjs?browser-test");
 onReady();
 assert.equal(rendered,0); assert.equal(sendSearch,undefined);
 meta={content:"https://metrics.example.invalid/search-metrics"};
 onReady();
 assert.equal(rendered,1);
 sendSearch();assert.equal(events.length,0);
 optIn.checked=true;optIn.changed();sendSearch();
 assert.equal(events.length,1);
 const [url,opts]=events[0];
 assert.equal(url,meta.content);
 assert.equal(opts.credentials,"omit");
 assert.equal(opts.referrerPolicy,"no-referrer");
 assert.deepEqual(JSON.parse(opts.body),{topic:"display",result:"found",lang:"ru"});
 optIn.checked=false;optIn.changed();sendSearch();
 assert.equal(events.length,1);
 assert.equal(storage.size,0);
 console.log("Client: no requests without configuration or opt-in, no raw text, opt-out works.");
}finally{
 globalThis.fetch=originalFetch;
 delete globalThis.document;delete globalThis.localStorage;
}
