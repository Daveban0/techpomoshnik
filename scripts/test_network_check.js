"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");
const root = path.join(__dirname, "..");
const read = file => readFileSync(path.join(root, file), "utf8");
const step = () => new Promise(resolve => setImmediate(resolve));

async function test(locale) {
  const { window } = new JSDOM(read(locale + "diagnostics.html"), {
    url: "https://example.test/techpomoshnik/" + locale + "diagnostics.html#network-test",
    runScripts: "outside-only"
  });
  const doc = window.document;
  const get = label => doc.querySelector("[data-network-" + label + "]");
  const state = () => get("status").dataset.result;
  let requests = 0, latest, resolveRequest, rejectRequest, timeout, online = true;
  Object.defineProperty(window.navigator, "onLine", { get: () => online });
  window.fetch = (url, opts) => {
    requests++;
    latest = opts;
    assert.equal(url, "https://example.test/techpomoshnik/network-signal.txt");
    assert.equal(opts.cache, "no-store");
    assert.equal(opts.credentials, "omit");
    assert.equal(opts.referrerPolicy, "no-referrer");
    assert.equal(opts.redirect, "manual");
    return new Promise((resolve, reject) => {resolveRequest = resolve; rejectRequest = reject;});
  };
  window.setTimeout = (cb, ms) => { assert.equal(ms,6000); timeout=cb; return 123; };
  window.clearTimeout = () => { timeout=null; };
  const meta = doc.createElement("meta");
  meta.name = "techpomoshnik-native-app";
  doc.head.append(meta);
  window.eval(read("network-check.js"));
  assert.equal(get("controls").hidden, true);
  meta.remove();
  window.eval(read("network-check.js"));
  assert.equal(get("controls").hidden, false);
  assert.equal(requests, 0, "Opening page never pings the server");
  online = false;
  get("start").click();
  assert.equal(requests,0);
  assert.equal(state(),"offline");
  online = true;

  get("start").focus();
  get("start").click();
  get("start").click();
  assert.equal(requests,1);
  assert.equal(state(),"waiting");
  assert.equal(doc.activeElement,get("start"));
  const body = read("network-signal.txt");
  resolveRequest({ok:true,headers:new Map([["content-type","text/plain; charset=utf-8"]]),text:async()=>body});
  await step();
  assert.equal(state(),"success");

  get("start").click();
  resolveRequest({type:"opaqueredirect",ok:false});
  await step();
  assert.equal(state(),"unexpected");

  get("start").click();
  resolveRequest({ok:true,headers:new Map([["content-type","text/html"]]),text:async()=>"<html>Login</html>"});
  await step();
  assert.equal(state(),"unexpected");

  get("start").click();
  rejectRequest(new TypeError("fetch failed"));
  await step();
  assert.equal(state(),"unreachable");

  get("start").click();
  timeout();
  assert.equal(state(),"timeout");
  assert.equal(latest.signal.aborted,true);
  resolveRequest({ok:true,headers:new Map([["content-type","text/plain"]]),text:async()=>body});
  await step();
  assert.equal(state(),"timeout", "Late replies cannot replace the visible timeout");
  window.setTimeout=(cb,ms)=>{
    if(ms===450){setImmediate(cb);return 456;}
    assert.equal(ms,3000);return 123;
  };
  let draft;
  window.TechPomoshnikCaseDraft={open:(...args)=>{draft=args;}};
  const firstSeries=requests;
  get("repeat").click();
  get("start").click();get("repeat").click();
  assert.equal(requests,firstSeries+1,"Only one series activates");
  assert.equal(get("journal").hidden,true);
  resolveRequest({ok:true,headers:new Map([["content-type","text/plain"]]),text:async()=>body});
  await step();await step();
  assert.equal(requests,firstSeries+2);
  resolveRequest({ok:false});
  await step();await step();
  assert.equal(requests,firstSeries+3);
  resolveRequest({ok:true,headers:new Map([["content-type","text/plain"]]),text:async()=>body});
  await step();
  assert.equal(state(),"series");
  assert.deepEqual([...get("attempts").children].map(el=>el.dataset.outcome),["success","unreachable","success"]);
  assert.match(get("status").textContent,locale?/2 out of 3/:/2 из 3/);
  assert.equal(get("repeat").getAttribute("aria-disabled"),null);
  assert.equal(draft,undefined,"The result is not transferred automatically");
  get("journal").click();
  assert.equal(draft[3],get("status").textContent);
  get("pin").click();
  assert.match(get("comparison-value").textContent,/2 \/ 3/);
  get("repeat").click();
  for(let i=0;i<3;i++){
    resolveRequest({ok:true,headers:new Map([["content-type","text/plain"]]),text:async()=>body});
    await step();await step();
  }
  assert.match(get("comparison-value").textContent,/2 \/ 3.*3 \/ 3/);
  get("journal").click();
  assert.match(draft[3],/2 \/ 3.*3 \/ 3/);
  get("clear").click();
  assert.equal(get("comparison").hidden,true);

  get("repeat").click();
  assert.equal(get("cancel").hidden,false);
  const was=requests;
  get("cancel").focus();get("cancel").click();
  assert.equal(latest.signal.aborted,true);
  assert.equal(state(),"cancelled");
  assert.equal(doc.activeElement,get("repeat"));
  assert.equal(get("cancel").hidden,true);
  assert.equal(get("journal").hidden,true);
  rejectRequest(new Error("Abort"));
  await step();await step();
  assert.equal(requests,was,"A cancelled series does not try the remaining requests");
  assert.equal(get("attempts").children.length,0);
  get("repeat").click();
  const pending=requests;
  window.dispatchEvent(new window.Event("pagehide"));
  assert.equal(latest.signal.aborted,true);
  rejectRequest(new Error("Abort"));
  await step();await step();
  assert.equal(requests,pending);
  assert.equal(get("repeat").getAttribute("aria-disabled"),null);
  assert.equal(window.sessionStorage.length,0);
  assert.equal(window.localStorage.length,0);
  window.close();
}

function checkWorker() {
  const listeners = {};
  const self = {registration:{scope:"https://example.test/techpomoshnik/"},addEventListener(key,fn){listeners[key]=fn;}};
  vm.runInNewContext(read("service-worker.js"),{self,URL});
  listeners.fetch({
    request:{method:"GET",mode:"cors",cache:"no-store",url:"https://example.test/techpomoshnik/network-signal.txt"},
    respondWith(){assert.fail("Service worker intercepted the live-only probe");}
  });
}

checkWorker();
Promise.all(["", "en/"].map(test)).then(() => console.log("Connection check passes in both languages: opt-in, no cache/cookies/referrer, offline, timeout, captive responses and retry.")).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
