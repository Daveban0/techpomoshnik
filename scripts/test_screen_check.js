"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

for (const locale of ["", "en/"]) {
  const {window} = new JSDOM(read(locale + "diagnostics.html"), {
    url: "https://example.test/techpomoshnik/" + locale + "diagnostics.html#screen-test", runScripts:"outside-only"
  });
  const doc = window.document;
  const get = name => doc.querySelector("[data-screen-" + name + "]");
  const modal = doc.querySelector("#screen-test dialog");
  const help = doc.getElementById("screen-help");
  assert.equal(help.open,false,"Keep the troubleshooting alternatives compact by default");
  assert.ok(help.querySelector("summary").textContent.trim());
  assert.deepEqual([...help.querySelectorAll("a")].map(link=>link.getAttribute("href")),
    ["guide-74.html","guide-75.html","guide-76.html","diagnostics.html?device=Windows&issue=external-display"]);
  for(const a of help.querySelectorAll('a[href^="guide-"]')){
    assert.ok(read(locale+a.getAttribute("href")).includes("<h1>"));
  }

  modal.showModal = () => { modal.open = true; };
  modal.close = () => { modal.open = false; modal.dispatchEvent(new window.Event("close")); };
  window.eval(read("screen-check.js"));
  get("start").click();
  assert.equal(modal.open, true);
  assert.equal(modal.style.getPropertyValue("--screen-sample"), "#ffffff");
  assert.equal(get("scale-help").hidden, true);
  for (const [pattern, color] of [["grayscale","#fff"],["near-black","#404040"]]) {
    const button = doc.querySelector('[data-screen-color="' + pattern + '"]');
    button.click();
    assert.match(modal.style.getPropertyValue("--screen-sample"), /linear-gradient\(90deg/);
    assert.ok(modal.style.getPropertyValue("--screen-sample").includes(color));
    assert.equal(button.getAttribute("aria-pressed"), "true");
    assert.equal(get("scale-help").hidden, false);
  }
  get("hide").click();
  assert.equal(get("panel").hidden, true);
  assert.equal(doc.activeElement, get("reveal"));
  get("reveal").click();
  assert.equal(get("panel").hidden, false);
  doc.querySelector('[data-screen-color="gray"]').click();
  assert.equal(modal.style.getPropertyValue("--screen-sample"), "#808080");
  assert.equal(get("scale-help").hidden, true);
  get("close").click();
  assert.equal(doc.activeElement, get("start"));
  assert.equal(window.localStorage.length, 0);
  window.close();
}
console.log("Bilingual display tests pass: solid colors, two grayscale patterns, hide/reveal and keyboard focus.");
