#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");
const source = fs.readFileSync("related-guides.js", "utf8");

function boot({ native = false } = {}) {
  const publicUrl = "https://daveban0.github.io/techpomoshnik/guide-05.html";
  const dom = new JSDOM(`<!doctype html><html lang="en"><head><link rel="canonical" href="${publicUrl}"></head><body><main><article><div class="kicker">Android</div><h1>Fix Android notifications</h1><p class="intro">Check notification settings safely.</p><h2>Steps</h2><ol><li>Open notification settings.</li><li>Review app permissions.</li><li>Restart the app.</li></ol></article></main></body></html>`, {
    url: "https://appassets.androidplatform.net/assets/site/guide-05.html",
    pretendToBeVisual: true
  });
  const { window } = dom;
  window.matchMedia = () => ({ matches: false });
  window.scrollTo = () => {};
  const nativeCalls = [];
  if (native) {
    window.TechPomoshnikAndroid = {
      shareGuide: (title, url) => nativeCalls.push({ title, url })
    };
  }
  vm.runInNewContext(source, {
    window, document: window.document, navigator: window.navigator, location: window.location,
    URL, URLSearchParams, DOMParser: window.DOMParser, fetch: async () => ({ ok: false })
  });
  return { dom, window, nativeCalls, publicUrl };
}

(async () => {
  const app = boot({ native: true });
  const shareButtons = app.window.document.querySelectorAll(".guide-share-button");
  assert.equal(shareButtons.length, 3);
  shareButtons[0].click();
  assert.deepEqual(app.nativeCalls, [{ title: "Fix Android notifications", url: app.publicUrl }],
    "Android sharing uses the public canonical URL, not the appassets WebView address");
  assert.equal(app.window.document.querySelector(".guide-share-status").textContent, "Share panel opened.");
  app.dom.window.close();

  const web = boot();
  let sharedData = null;
  web.window.navigator.share = async data => { sharedData = data; };
  web.window.document.querySelector(".guide-share-button").click();
  await new Promise(resolve => web.window.setTimeout(resolve, 0));
  assert.equal(sharedData.url, web.publicUrl, "browser share uses the canonical link too");
  assert.equal(sharedData.title, "Fix Android notifications");
  assert.equal(web.window.document.querySelector(".guide-share-status").textContent, "Share panel opened.");
  web.dom.window.close();

  console.log("Guide sharing tests pass native Android share-sheet routing and canonical public links.");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

(async () => {
  const { JSDOM } = require("jsdom");
  const fs = require("node:fs");
  const { window } = new JSDOM(fs.readFileSync("en/guide-53.html","utf8"), {
    url:"https://example.test/techpomoshnik/en/guide-53.html?q=private#guide-section-2",runScripts:"outside-only",pretendToBeVisual:true
  });
  const doc = window.document, received = [];
  window.matchMedia=()=>({matches:true,addEventListener(){}});
  window.TechPomoshnikAndroid={shareGuide:(title,url)=>received.push(url)};
  doc.execCommand=()=>false;
  window.eval(fs.readFileSync("related-guides.js","utf8"));
  const share=doc.querySelector(".guide-share-button");
  assert.equal(share.textContent,"Share this section");
  share.click();
  const canonical="https://daveban0.github.io/techpomoshnik/en/guide-53.html";
  assert.deepEqual(received,[canonical+"#guide-section-2"]);
  const copy=doc.querySelector(".guide-share-button.secondary");
  copy.click();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(doc.getElementById("guide-share-link").value,canonical+"#guide-section-2");
  assert.equal(doc.activeElement.id,"guide-share-link");
  for(const hash of ["#guide-note-input","#continue-checks","#q=private"]){
    window.history.replaceState(null,"",hash);
    window.dispatchEvent(new window.Event("hashchange"));
    share.click();
    assert.equal(received.at(-1),canonical,"unrecognized or local-only anchors must not be shared");
  }
  window.close();
  console.log("Public guide section links preserve the selected heading while stripping private anchors and search data.");
})().catch(err=>{console.error(err);process.exitCode=1;});
