#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("diagnostics-progress.js", "utf8");
const storage = new Map();
function loadHelper() {
  const sessionStorage = {
    getItem: key => storage.has(key) ? storage.get(key) : null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: key => storage.delete(key)
  };
  const window = { sessionStorage };
  vm.runInNewContext(source, { window, Set, JSON, Number, Array, URL });
  return window.TechPomoshnikDiagnosticsProgress;
}

const data = {
  Android: [
    { id: "wifi", category: "Подключение", steps: [{}, {}, {}, {}] },
    { id: "battery", category: "Питание", steps: [{}, {}] }
  ],
  "Умные часы": [{ id: "watch", category: "Подключение", steps: [{}, {}] }]
};
const ru = loadHelper();
assert.equal(ru.restore(data, "ru"), null, "empty tab starts with no saved progress");
ru.save({ device: "Android", issue: data.Android[0], filter: "Подключение", query: "wi-fi", checked: new Set([0, 2]) }, "detail", "ru");
const afterReload = loadHelper().restore(data, "ru");
assert.equal(afterReload.issue.id, "wifi");
assert.equal(afterReload.screen, "detail");
assert.equal(afterReload.filter, "Подключение");
assert.equal(afterReload.query, "wi-fi");
assert.deepEqual(Array.from(afterReload.checked), [0, 2]);
assert.deepEqual({ ...ru.pending("ru") }, { checked: 2, total: 4 });
assert.equal(ru.pending("en"), null, "continue shortcut does not expose progress in other locales");
ru.save({ device: "Android", issue: data.Android[0], checked: new Set([0]) }, "issues", "ru");
assert.equal(ru.restoreInitial(data, "ru", "https://example.test/diagnostics.html").screen, "issues");
assert.equal(ru.restoreInitial(data, "ru", "https://example.test/diagnostics.html#detail-title").screen, "detail");
ru.save({ device: "Android", issue: data.Android[0], checked: new Set([0,1,2,3]) }, "detail", "ru");
assert.equal(ru.pending("ru"), null, "the homepage doesn't advertise a completed checklist");
ru.save({ device: "Android", issue: data.Android[0], checked: new Set([0,2]) }, "done", "ru");
assert.equal(ru.pending("ru"), null, "explicitly solved diagnostics vanish from the homepage");
ru.save({ ...afterReload, checked: new Set(afterReload.checked) }, "detail", "ru");

assert.equal(loadHelper().restore(data, "en"), null, "languages use isolated tab state");
const shared = ru.restoreFromURL(data, "https://example.test/techpomoshnik/diagnostics.html?device=Android&issue=wifi&keep=1");
assert.equal(shared.issue.id, "wifi");
const matchingLink = ru.restoreInitial(data, "ru", "https://example.test/diagnostics.html?device=Android&issue=wifi");
assert.deepEqual(Array.from(matchingLink.checked), [0, 2], "opening the same scenario via its URL preserves the current tab's progress");
const differentLink = ru.restoreInitial(data, "ru", "https://example.test/diagnostics.html?device=Android&issue=battery");
assert.deepEqual(Array.from(differentLink.checked), [], "unrelated scenarios do not inherit checkmarks");
assert.equal(ru.restoreInitial(data, "ru", "https://example.test/diagnostics.html?device=Android&issue=wrong").issueId,
  "wifi", "invalid shortcuts leave current progress unchanged");

assert.equal(new URL(shared.cleanUrl).searchParams.get("device"), null, "consumed deep links return a clean URL");
assert.equal(new URL(shared.cleanUrl).searchParams.get("keep"), "1", "unrelated query parameters are preserved");
assert.equal(ru.restoreFromURL(data, "https://example.test/diagnostics.html?device=Android&issue=missing"), null);
assert.equal(ru.createShareURL("https://daveban0.github.io/techpomoshnik/diagnostics.html", { device: "Android", issue: data.Android[0] }), "https://daveban0.github.io/techpomoshnik/diagnostics.html?device=Android&issue=wifi");
assert.equal(ru.createShareURL("https://daveban0.github.io/techpomoshnik/diagnostics.html", { device: "Умные часы", issue: data["Умные часы"][0] }), "https://daveban0.github.io/techpomoshnik/diagnostics.html?device=%D0%A3%D0%BC%D0%BD%D1%8B%D0%B5+%D1%87%D0%B0%D1%81%D1%8B&issue=watch", "non-Latin device ids are encoded in share links");
assert.equal(ru.createLanguageSwitchURL("https://example.test/en/diagnostics.html", { device: "Умные часы", issue: data["Умные часы"][0] }), "https://example.test/en/diagnostics.html?device=Smartwatches&issue=watch", "switching to English maps the localized smartwatch id while preserving the issue");
assert.equal(ru.createLanguageSwitchURL("https://example.test/diagnostics.html", { device: "Smartwatches", issue: { id: "watch" } }), "https://example.test/diagnostics.html?device=%D0%A3%D0%BC%D0%BD%D1%8B%D0%B5+%D1%87%D0%B0%D1%81%D1%8B&issue=watch", "switching to Russian maps the smartwatch id");
assert.equal(ru.createLanguageSwitchURL("https://example.test/en/diagnostics.html", { device: "Android", issue: data.Android[0], checked: new Set([1]) }), "https://example.test/en/diagnostics.html?device=Android&issue=wifi", "language-switch links contain the issue but not checked-step data");
ru.save({ device: null, issue: null, checked: new Set() }, "device", "ru");
assert.equal(storage.has("techpomoshnik-diagnostics-v1-ru"), false, "starting over clears this tab's saved flow");

storage.set("techpomoshnik-diagnostics-v1-ru", JSON.stringify({
  version: 1, device: "Android", issueId: "wifi", screen: "detail", filter: "Removed category", checked: [0, 99, -1, "1", 0]
}));
const sanitized = loadHelper().restore(data, "ru");
assert.deepEqual(Array.from(sanitized.checked), [0], "stale and invalid check indexes are discarded");
assert.equal(sanitized.filter, "", "removed categories do not trap the user in an empty result set");
storage.set("techpomoshnik-diagnostics-v1-ru", "not-json");
assert.equal(loadHelper().restore(data, "ru"), null, "corrupt state is safely ignored");

const blockedWindow = { sessionStorage: { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); }, removeItem() { throw new Error("blocked"); } } };
vm.runInNewContext(source, { window: blockedWindow, Set, JSON, Number, Array });
assert.equal(blockedWindow.TechPomoshnikDiagnosticsProgress.restore(data, "ru"), null);
assert.doesNotThrow(() => blockedWindow.TechPomoshnikDiagnosticsProgress.save({ device: "Android", checked: new Set() }, "issues", "ru"));

const { JSDOM } = require("jsdom");
for(const locale of ["ru","en"]){
  const prefix=locale==="en"?"en/":"";
  const { window } = new JSDOM(fs.readFileSync(prefix+"index.html","utf8"), {
    url:"https://example.test/techpomoshnik/"+prefix,runScripts:"outside-only"
  });
  const doc=window.document;
  window.eval(source);
  const a=doc.getElementById("continue-diagnostics");
  assert.equal(a.hidden,true);
  assert.equal(a.getAttribute("href"),"diagnostics.html#detail-title","the link does not encode the issue or answers");
  const sessionKey="techpomoshnik-diagnostics-v1-"+locale;
  window.sessionStorage.setItem(sessionKey,JSON.stringify({
    version:1,device:"Android",issueId:"wifi",screen:"detail",checked:[0,1,1,42],total:4
  }));
  window.dispatchEvent(new window.Event("pageshow"));
  assert.equal(a.hidden,false);
  assert.match(a.textContent,locale==="en"?/2 of 4/:/2 из 4/);
  window.sessionStorage.removeItem(sessionKey);
  window.dispatchEvent(new window.Event("pageshow"));
  assert.equal(a.hidden,true);
  assert.equal(window.localStorage.length,0);
  window.close();
}
for(const locale of ["ru","en"]){
  const prefix=locale==="en"?"en/":"";
  const { window } = new JSDOM(fs.readFileSync(prefix+"diagnostics.html","utf8"), {
    url:"https://example.test/techpomoshnik/"+prefix+"diagnostics.html",runScripts:"outside-only"
  });
  const doc=window.document;
  window.matchMedia=()=>({matches:true,addEventListener(){}});
  for(const name of ["site-theme.js","smart-search.js","diagnostics-progress.js","diagnostics-navigation.js","diagnostics-summary.js"]){
    window.eval(fs.readFileSync(name,"utf8"));
  }
  window.eval([...doc.scripts].find(script=>script.textContent.startsWith("\nconst data=")).textContent);
  doc.querySelector("#device-grid button").click();
  const input=doc.getElementById("issue-search");
  const type=query=>{input.value=query;input.dispatchEvent(new window.Event("input",{bubbles:true}));};
  doc.querySelector("#filters button:nth-child(2)").click();
  type(locale==="en"?"Bluetooth device will not connect":"Bluetooth-устройство не подключается");
  const clear=doc.querySelector(".diagnostic-empty-actions button");
  assert.ok(clear,"a match in a different topic offers a category reset");
  clear.click();
  assert.ok(doc.querySelector("#issue-grid .issue-card"));
  assert.equal(doc.activeElement,input);
  const query=locale==="en"?"restore deleted file from Recycle Bin":"восстановить файл из корзины";
  type(query);
  const url=new URL(doc.querySelector(".diagnostic-empty-actions a").href);
  assert.equal(url.pathname,"/techpomoshnik/"+prefix+"index.html");
  assert.equal(url.search,"","no diagnostic queries go in the HTTP request");
  assert.equal(new URLSearchParams(url.hash.slice(1)).get("q"),query);
  window.close();
}
console.log("Diagnostics: local same-tab continuation, private fallback search, and category recovery pass in both languages.");
