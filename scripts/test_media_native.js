"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const root = path.join(__dirname, "..");
for (const locale of ["", "en/"]) {
  const { window: w } = new JSDOM(fs.readFileSync(path.join(root, locale, "diagnostics.html"), "utf8"), {
    url: "https://appassets.androidplatform.net/assets/site/" + locale + "diagnostics.html",
    runScripts: "outside-only", pretendToBeVisual: true
  });
  const doc = w.document;
  const meta=doc.createElement("meta");
  meta.name="techpomoshnik-native-app";meta.content="true";doc.head.append(meta);
  Object.defineProperty(w, "isSecureContext", { value: true });
  let calls = 0;
  Object.defineProperty(w.navigator, "mediaDevices", {
    value: { getUserMedia() { calls++; throw Error("No synthetic capture"); } }
  });
  w.AudioContext = class { constructor() { calls++; } };
  for (const [file, kind] of [["camera", "camera"], ["microphone", "mic"]]) {
    w.eval(fs.readFileSync(path.join(root, file+"-check.js"), "utf8"));
    assert.equal(doc.querySelector("[data-"+kind+"-controls]").hidden, false);
    assert.equal(doc.querySelector("[data-"+kind+"-unavailable]").hidden, true);
    doc.querySelector("[data-"+kind+"-start]").click();
    assert.equal(calls, 0, "Opening the page or synthetic clicks do not ask for Android permissions");
  }
  assert.equal(w.localStorage.length, 0);
  assert.equal(w.sessionStorage.length, 0);
  w.close();
}
console.log("Both native media tests are available without initiating capture. Synthetic clicks are ignored.");
