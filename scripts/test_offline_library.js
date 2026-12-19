#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("service-worker.js", "utf8");
const PER_LANGUAGE = Number(source.match(/const GUIDE_TOTAL = (\d+)/)[1]) + 6;
const TOTAL = 2 * PER_LANGUAGE;

async function exerciseWorker(failingPath = "") {
  const listeners = {};
  const stored = new Map();
  const cacheNames = new Set();
  const requested = [];
  let offline = false, responseStatus = 0, rejectCacheWrites = false;
  const shellName = source.match(/CACHE_PREFIX\}v(\d+)/)?.[1];
  assert.ok(shellName);
  const self = {
    registration: { scope: "https://example.test/techpomoshnik/" },
    addEventListener(name, callback) { listeners[name] = callback; },
    skipWaiting() {},
    clients: { claim() {} }
  };
  const caches = {
    async open(name) {
      cacheNames.add(name);
      return {
        async put(key, response) {
          if (rejectCacheWrites) throw new Error("quota");
          stored.set(`${name}:${key}`, response);
        },
        async match(key) { return stored.get(`${name}:${key}`); },
        async keys(){return [...stored.keys()].filter(k=>k.startsWith(name+":")).map(k=>({url:k.slice(name.length+1)}));},
        async delete(key) { return stored.delete(`${name}:${key}`); }
      };
    },
  async match(key,{cacheName}) { return stored.get(`${cacheName}:${key}`); },
    async keys() { return [...cacheNames]; },
    async delete(name) {
      for(const key of stored.keys())if(key.startsWith(name+':'))stored.delete(key);
      return cacheNames.delete(name);
    }
  };
  const fetch = async (url, options) => {
    if (options?.signal?.aborted) throw new Error("cancelled");
    requested.push(String(url));
    if (offline) throw new Error("offline");
    const resource = typeof url === "string" ? url : url.url;
    const failed = Boolean(failingPath) && resource.endsWith(failingPath);
    const status = responseStatus || (failed ? 404 : 200);
    return { url: resource, status, ok: status < 300, type: "basic", clone() { return this; } };
  };
  vm.runInNewContext(source, { self, caches, fetch, URL, Promise, Array, AbortController, Response, setTimeout, clearTimeout });
  async function navigate(file) {
    let response;
    listeners.fetch({
      request: { method: "GET", mode: "navigate", url: `https://example.test/techpomoshnik/${file}` },
      respondWith(promise) { response = promise; }
    });
    return response;
  }
  async function send(type, cancelAt = Infinity, language) {
    const messages = [];
    let task;
    const port = { postMessage(message) {
      messages.push(message);
      if (message.type === "offline-guides-progress" && message.done >= cancelAt) {
        this.onmessage?.({data:{type:"CANCEL_OFFLINE_GUIDES"}});
      }
    }};
    listeners.message({
      data: { type, language },
      ports: [port],
      waitUntil(promise) { task = promise; }
    });
    await task;
    return messages;
  }
  async function install(){
    let task;
    listeners.install({ waitUntil(promise) { task=promise; } });
    await task;
  }
  async function activate(){let task;listeners.activate({waitUntil(promise){task=promise;}});await task;}
  return { stored, requested, send, navigate, install, activate, shellName, setOffline(value) { offline = value; },
    setResponseStatus(value) { responseStatus = value; }, stopCacheWrites() { rejectCacheWrites = true; } };
}

(async () => {
  const freshInstall = await exerciseWorker();
  await freshInstall.install();
  freshInstall.setOffline(true);
  for (const [url, expected] of [["", "index.html"], ["en/", "en/index.html"], ["en", "en/index.html"],
      ["en/?old=1", "en/index.html"]]) {
    const response = await freshInstall.navigate(url);
    assert.equal(response.url, "https://example.test/techpomoshnik/" + expected,
      "the cached home opens from its public launch URL before any controlled online visit");
  }
  const outage = await exerciseWorker();
  await outage.install();
  outage.setResponseStatus(503);
  assert.equal((await outage.navigate("")).status, 200, "a temporarily unavailable gateway can still serve the cached home");
  assert.equal((await outage.navigate("unknown.html")).status, 503, "an unsaved transient error retains its HTTP status");
  outage.setResponseStatus(404);
  assert.equal((await outage.navigate("")).status, 404, "a genuine 404 never shows a cached version as if it still existed");
  outage.setResponseStatus(200);
  outage.stopCacheWrites();
  assert.equal((await outage.navigate("uncached.html")).status, 200, "a successful online response is not lost when the cache is full");

  const result = await exerciseWorker();
  const downloadMessages = await result.send("CACHE_OFFLINE_GUIDES");
  const complete = downloadMessages.find(message => message.type === "offline-guides-complete");
  assert.equal(complete.total, TOTAL, "the offline pack includes all guides and 12 reference/tool pages");
  assert.equal(complete.cached, TOTAL);
  assert.equal(complete.failed, 0);
  assert.equal(result.requested.length, TOTAL);
  assert.ok(result.requested.includes("https://example.test/techpomoshnik/guide-30.html"));
  assert.ok(result.requested.includes("https://example.test/techpomoshnik/guide-31.html"));
  assert.ok(result.requested.includes("https://example.test/techpomoshnik/en/guide-50.html"));
  assert.ok(result.requested.includes("https://example.test/techpomoshnik/en/devices.html"));
  assert.ok(downloadMessages.some(message => message.type === "offline-guides-progress" && message.done === TOTAL));
  assert.equal([...result.stored.keys()].filter(key => key.startsWith("techpomoshnik-shell-offline-v1:")).length, TOTAL,
    "explicit offline downloads use a dedicated cache");
  assert.equal([...result.stored.keys()].filter(key => key === `techpomoshnik-shell-v${result.shellName}:https://example.test/techpomoshnik/guide-01.html`).length, 0,
    "the offline pack does not overwrite normal runtime guide cache entries");

  const status = await result.send("GET_OFFLINE_GUIDES_STATUS");
  assert.equal(status[0].cached, TOTAL, "saved pack status is discoverable after a reload");
  result.setOffline(true);
  const offlineGuide = await result.navigate("en/guide-03.html");
  assert.equal(offlineGuide.url, "https://example.test/techpomoshnik/en/guide-03.html",
    "the service worker serves a saved guide when the network is unavailable");
  result.setOffline(false);
  const cleared = await result.send("CLEAR_OFFLINE_GUIDES");
  assert.equal(cleared[0].type, "offline-guides-cleared");
  assert.equal(cleared[0].removed, TOTAL);
  assert.equal([...result.stored.keys()].filter(key => key.startsWith("techpomoshnik-shell-offline-v1:")).length, 0);
  const emptyStatus = await result.send("GET_OFFLINE_GUIDES_STATUS");
  assert.equal(emptyStatus[0].cached, 0, "the pack is hidden after it is removed");

  const localized = await exerciseWorker();
  const onlyRu = await localized.send("CACHE_OFFLINE_GUIDES",Infinity,"ru");
  assert.equal(onlyRu.at(-1).cached,PER_LANGUAGE);
  assert.equal(onlyRu.at(-1).total,PER_LANGUAGE);
  assert.equal(localized.requested.length,PER_LANGUAGE);
  assert.ok(localized.requested.every(url=>!url.includes("/en/")));
  assert.equal((await localized.send("GET_OFFLINE_GUIDES_STATUS",Infinity,"en"))[0].cached,0);
  assert.equal((await localized.send("GET_OFFLINE_GUIDES_STATUS",Infinity,"all"))[0].cached,PER_LANGUAGE);
  assert.equal((await localized.send("CACHE_OFFLINE_GUIDES",Infinity,"xx")).at(-1).type,"offline-guides-error");
  assert.equal((await localized.send("CACHE_OFFLINE_GUIDES",Infinity,"en")).at(-1).cached,PER_LANGUAGE);
  assert.equal((await localized.send("CLEAR_OFFLINE_GUIDES",Infinity,"ru"))[0].removed,PER_LANGUAGE);
  assert.equal((await localized.send("GET_OFFLINE_GUIDES_STATUS",Infinity,"ru"))[0].cached,0);
  assert.equal((await localized.send("GET_OFFLINE_GUIDES_STATUS",Infinity,"en"))[0].cached,PER_LANGUAGE);
  assert.equal((await localized.send("GET_OFFLINE_GUIDES_STATUS"))[0].cached,PER_LANGUAGE,
    "older pages without a locale still use the full library view");
  const resume = await exerciseWorker();
  const stopped = await resume.send("CACHE_OFFLINE_GUIDES", 8);
  assert.equal(stopped.at(-1).type, "offline-guides-cancelled");
  assert.equal(stopped.at(-1).cached, 8);
  assert.equal(resume.requested.length, 8);
  const resumed = await resume.send("CACHE_OFFLINE_GUIDES");
  assert.equal(resumed.at(-1).cached, TOTAL);
  assert.equal(resume.requested.length, TOTAL, "Retry only downloads missing pages in this version");
  await resume.send("CLEAR_OFFLINE_GUIDES");
  await resume.send("CACHE_OFFLINE_GUIDES");
  assert.equal(resume.requested.length, TOTAL * 2, "A removed page is downloaded again despite an old marker");

  const starter=await exerciseWorker();
  assert.equal((await starter.send("GET_OFFLINE_GUIDES_STATUS",Infinity,"starter-en"))[0].total,8);
  assert.equal((await starter.send("CACHE_OFFLINE_GUIDES",Infinity,"starter-en")).at(-1).cached,8);
  assert.ok(starter.requested.every(url=>url.includes("/en/")));
  assert.equal((await starter.send("GET_OFFLINE_GUIDES_STATUS",Infinity,"en"))[0].cached,0,"Starter does not count as a full download");
  await starter.send("CACHE_OFFLINE_GUIDES",Infinity,"ru");
  await starter.send("CACHE_OFFLINE_GUIDES",Infinity,"starter-ru");
  const removals=await starter.send("CLEAR_OFFLINE_GUIDES",Infinity,"starter-ru");
  assert.equal(removals[0].removed,8);
  assert.equal((await starter.send("GET_OFFLINE_GUIDES_STATUS",Infinity,"ru"))[0].cached,PER_LANGUAGE);
  assert.equal((await starter.send("GET_OFFLINE_GUIDES_STATUS",Infinity,"starter-en"))[0].cached,8);
  starter.setOffline(true);
  assert.ok((await starter.navigate("en/guide-77.html")).url.endsWith("en/guide-77.html"));
  assert.notEqual((await starter.navigate("en/guide-01.html")).status,200,"An unsaved guide is not treated as part of the starter pack");
  const invalid=await starter.send("CACHE_OFFLINE_GUIDES",Infinity,"custom-path");
  assert.equal(invalid[0].type,"offline-guides-error");

  const device=await exerciseWorker();
  const ids={
    android:[2,3,4,51,63,77,85,87],windows:[6,33,52,54,56,81,88,89],watches:[8,9,42,45,53,59,79,86]
  };
  for(const [name,guideIds] of Object.entries(ids))for(const loc of ["ru","en"]){
    const pack=name+"-"+loc,prefix=loc==="en"?"en/":"",start=device.requested.length;
    const finished=(await device.send("CACHE_OFFLINE_GUIDES",Infinity,pack)).at(-1);
    assert.deepEqual([finished.total,finished.cached,finished.failed],[8,8,0],pack);
    assert.deepEqual(device.requested.slice(start).sort(),guideIds.map(id=>
       "https://example.test/techpomoshnik/"+prefix+"guide-"+String(id).padStart(2,"0")+".html").sort());
    assert.equal((await device.send("GET_OFFLINE_GUIDES_STATUS",Infinity,pack))[0].cached,8);
  }
  await device.send("CACHE_OFFLINE_GUIDES",Infinity,"starter-en");
  await device.activate();
  const picks=(await device.send("LIST_PINNED_GUIDES"))[0];
  assert.equal(picks.type,"guide-pin-list");
  assert.equal(picks.files.length,0,"Device and starter packs are not individually pinned");
  assert.equal(picks.packed.length,new Set(picks.packed).size,"Pack scope overlaps appear only once");
  for(const path of ["en/guide-89.html","guide-87.html","en/guide-86.html"])assert.ok(picks.packed.includes(path));
  assert.equal(picks.packed.some(path=>! /^(?:en\/)?guide-(?:\d{2}|[1-9]\d{2})\.html$/.test(path)),false);
  device.setOffline(true);
  for(const [path,pack] of [["en/guide-89.html","windows-en"],["guide-87.html","android-ru"],["en/guide-86.html","watches-en"]]){
    assert.equal((await device.navigate(path)).status,200,pack);
    assert.equal((await device.send("GET_OFFLINE_GUIDES_STATUS",Infinity,pack))[0].cached,8,pack);
  }
  assert.equal((await device.send("CLEAR_OFFLINE_GUIDES",Infinity,"windows-en"))[0].removed,8);
  const removedShelf=(await device.send("LIST_PINNED_GUIDES"))[0].packed;
  assert.ok(!removedShelf.includes("en/guide-89.html"));
  assert.ok(removedShelf.includes("guide-89.html"));assert.ok(removedShelf.includes("en/guide-06.html"));

  assert.notEqual((await device.navigate("en/guide-89.html")).status,200,"Only the selected pack is removed");
  assert.equal((await device.navigate("guide-89.html")).status,200,"Russian equivalent remains");
  assert.equal((await device.navigate("en/guide-06.html")).status,200,"A shared guide still opens from Essentials");
  assert.equal((await device.send("GET_OFFLINE_GUIDES_STATUS",Infinity,"en"))[0].cached,0,"Device packs do not count as a full download");
  const partial = await exerciseWorker("en/guide-03.html");
  const partialMessages = await partial.send("CACHE_OFFLINE_GUIDES");
  const partialDone = partialMessages.find(message => message.type === "offline-guides-complete");
  assert.equal(partialDone.cached, TOTAL - 1);
  assert.equal(partialDone.failed, 1, "a failed page is reported while the remaining library is still cached");
  console.log("Offline guide library tests passed: all targets, progress, partial failures, persistent status, isolated cache and removal.");
})().catch(error => { console.error(error); process.exitCode = 1; });
