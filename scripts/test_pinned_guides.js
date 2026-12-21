"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const base = "https://example.test/techpomoshnik/";
const named = new Map(), listeners = new Map(), requests = [];
let offline = false, badMime = false;
const self = { registration:{scope:base}, addEventListener:(name,fn)=>listeners.set(name,fn), clients:{claim(){}}, skipWaiting(){} };
const caches = {
  async open(name) {
    if (!named.has(name)) named.set(name, new Map());
    const cache = named.get(name);
    return {
      async match(key) { return cache.get(key); },
      async put(key,value) { cache.set(key,value); },
      async delete(key) { return cache.delete(key); },
      async keys() { return [...cache.keys()].map(url=>({url})); }
    };
  },
  async match(key,{cacheName}) { return named.get(cacheName)?.get(key); },
  async keys() { return [...named.keys()]; },
  async delete(name) { return named.delete(name); }
};
async function fetchResource(request, options) {
  const url = typeof request === "string" ? request : request.url;
  if (offline) throw new Error("offline");
  requests.push([url,options]);
  return { url, status:200, ok:true, type:"basic", headers:new Headers({"Content-Type":badMime?"text/plain":"text/html; charset=utf-8"}), clone(){return this;} };
}
vm.runInNewContext(fs.readFileSync("service-worker.js","utf8"), {
  self,caches,fetch:fetchResource,URL,AbortController,setTimeout,clearTimeout,Response
});
async function message(type,file) {
  let promise,result;
  listeners.get("message")({data:{type,file},ports:[{postMessage(value){result=value;}}], waitUntil(p){promise=p;}});
  await promise;
  return result;
}
async function event(name) {
  let promise;
  listeners.get(name)({waitUntil(p){promise=p;}});
  await promise;
}
async function navigate(path) {
  let result;
  listeners.get("fetch")({request:{method:"GET",mode:"navigate",url:base+path},respondWith(p) { result=p; }});
  return result;
}
(async()=>{
  const ru="guide-03.html", en="en/guide-03.html";
  await event("install");
  for (const invalid of ["../guide-03.html","https://example.test/techpomoshnik/guide-03.html","guide-3.html","guide-00.html","guide-999.html","guide-001.html","guide-03.html?note=x","en/../../guide-03.html",null]) {
    const before=requests.length;
    assert.equal((await message("SAVE_PINNED_GUIDE",invalid)).type,"guide-pin-error");
    assert.equal(requests.length,before);
  }
  assert.equal((await message("GET_PINNED_GUIDE",ru)).saved,false);
  assert.equal((await message("SAVE_PINNED_GUIDE",ru)).saved,true);
  assert.equal(requests.at(-1)[1].redirect,"error","do not follow a redirect instead of storing the requested guide");
  const count=requests.length;
  assert.equal((await message("SAVE_PINNED_GUIDE",ru)).saved,true);
  assert.equal(requests.length,count,"do not download a pinned guide twice");
  assert.equal((await message("GET_PINNED_GUIDE",en)).saved,false,"language choices are independent");
  badMime=true;
  assert.equal((await message("SAVE_PINNED_GUIDE",en)).type,"guide-pin-error");
  assert.equal((await message("GET_PINNED_GUIDE",en)).saved,false);
  badMime=false;
  await (await caches.open("techpomoshnik-shell-pinned-guides-v1")).put("https://other.invalid/guide-03.html", new Response("foreign"));
  const shelf=await message("LIST_PINNED_GUIDES");
  assert.deepEqual(Array.from(shelf.files),[ru],"only whitelisted saved guides from this site's cache scope can be listed");
  await event("activate");
  assert.equal((await message("GET_PINNED_GUIDE",ru)).saved,true,"activating a new site version preserves explicitly pinned files");
  await message("CLEAR_OFFLINE_GUIDES");
  assert.equal((await message("GET_PINNED_GUIDE",ru)).saved,true,"library removal does not delete a separately pinned file");
  const boundary="en/guide-100.html";
  assert.equal((await message("SAVE_PINNED_GUIDE",boundary)).saved,true);
  assert.ok(Array.from((await message("LIST_PINNED_GUIDES")).files).includes(boundary));
  await event("activate");
  assert.equal((await message("GET_PINNED_GUIDE",boundary)).saved,true);
  offline=true;
  assert.equal((await navigate(boundary)).url,base+boundary,"Three-digit guides also open from pinned cache");
  assert.equal((await message("REMOVE_PINNED_GUIDE",boundary)).saved,false);

  assert.equal((await navigate(ru+"?changed=1")).url,base+ru,"a pinned guide opens offline independently of the library");
  assert.equal((await navigate(en)).url,base+"en/offline.html");
  assert.equal((await message("REMOVE_PINNED_GUIDE",ru)).saved,false);
  assert.equal((await navigate(ru)).url,base+"offline.html");
  console.log("Pinned guides: bounded file validation, language separation, offline launch, upgrade persistence and selective removal pass.");
})().catch(err=>{console.error(err);process.exitCode=1;});
