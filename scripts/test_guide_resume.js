"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const stepKey = id => `techpomoshnik-guide-progress-${id}`;

for (const locale of ["", "en/"]) {
  const { window } = new JSDOM(read(locale + "index.html"), {
    url: "https://example.test/techpomoshnik/" + locale, runScripts: "outside-only"
  });
  const doc = window.document;
  window.matchMedia = () => ({ matches: false, addEventListener() {} });
  window.eval(read("site-theme.js"));
  window.eval(read("smart-search.js"));
  window.eval([...doc.scripts].find(s=>s.textContent.includes("function render(){")).textContent);
  const local = window.localStorage;
  local.setItem(stepKey(3), "[true,false,true]");
  local.setItem(stepKey(4), "[true,true]");
  local.setItem(stepKey(5), "[]");
  local.setItem(stepKey(6), "[false,false]");
  local.setItem(stepKey(7), "{not json}");
  local.setItem(stepKey(8), "[true,\"false\"]");
  local.setItem(stepKey(9), "[false,true]");
  local.setItem("techpomoshnik-recent-guides", JSON.stringify([
    {id: 9, ruTitle: "recent one", enTitle: "recent one", openedAt: 1234}
  ]));
  const get = () => [...doc.querySelectorAll("[data-resume-list] a")].map(el=>el.getAttribute("href"));
  const section = doc.getElementById("continue-guides");
  window.eval(read("site-favorites.js"));
  assert.equal(section.hidden, false);
  const shortcut=doc.querySelector("[data-guide-resume-shortcut]");
  assert.equal(shortcut.hidden,false);
  assert.equal(shortcut.getAttribute("href"),"guide-09.html#continue-checks");
  assert.match(shortcut.textContent,locale?/1 of 2/:/1 из 2/);
  assert.deepEqual(get(), ["guide-09.html#continue-checks", "guide-03.html#continue-checks"]);
  assert.match(doc.querySelector(".guide-resume-count").textContent,locale?/1 of 2/:/1 из 2/);
  const changed = key => window.dispatchEvent(new window.StorageEvent("storage", { key }));
  for (let id=10; id<17; id++) local.setItem(stepKey(id),"[true,false]");
  changed(stepKey(10));
  assert.equal(get().length,5);
  doc.querySelector("[data-resume-more]").click();
  assert.equal(get().length,9);
  for (let id=1; id <=50; id++) local.removeItem(stepKey(id));
  changed(null);
  assert.equal(section.hidden,true);
  assert.equal(shortcut.hidden,true);
  assert.equal(shortcut.getAttribute("href"),"#continue-guides");
  assert.deepEqual(get(),[]);
  assert.equal(local.length,1,"The resume list does not create stored user records");
  window.close();
}
console.log("Continue guides passes both real homepage catalogues: unfinished only, cross-tab refresh and no new storage.");

for (const locale of ["", "en/"]) {
  const { window } = new JSDOM(read(locale + "guide-51.html"), {
    url:"https://example.test/techpomoshnik/"+locale+"guide-51.html#continue-checks",runScripts:"outside-only",pretendToBeVisual:true
  });
  const doc = window.document;
  window.matchMedia = ()=>({matches:true, addEventListener(){}});
  window.requestAnimationFrame = callback=>{callback();return 1;};
  window.localStorage.setItem("techpomoshnik-guide-progress-51","[true,true,false,true]");
  window.eval(read("related-guides.js"));
  const steps = [...doc.querySelectorAll(".guide-step-checkbox")];
  assert.ok(steps.length>=4);
  assert.equal(doc.activeElement,steps[2], "Resume focuses the first incomplete local step");
  assert.equal(window.location.hash,"#continue-checks", "The link reveals no personal check state");
  window.close();
}
console.log("Continue jumps directly to the first unfinished guide step in either language.");
