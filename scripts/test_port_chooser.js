"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");
const source = fs.readFileSync("port-chooser.js", "utf8");

for (const locale of ["", "en/"]) {
  const { window } = new JSDOM(fs.readFileSync(locale + "devices.html", "utf8"), {
    url: "https://example.test/techpomoshnik/" + locale + "devices.html#usb-c-data",
    runScripts: "outside-only"
  });
  const doc = window.document;
  const panels = [...doc.querySelectorAll("[data-port-panel]")];
  const visible = () => panels.filter(el => !el.hidden).map(el => el.id);
  assert.deepEqual(visible(), ["usb-c-charge", "usb-c-data", "usb-c-display", "usb-c-dock"], "unstyled and no-script content stays available");
  let scrolled = false;
  window.requestAnimationFrame = (fn) => fn();
  doc.getElementById("usb-c-check").scrollIntoView = () => { scrolled = true; };
  window.eval(source);
  assert.deepEqual(visible(), ["usb-c-data"]);
  assert.ok(scrolled);
  const a = doc.querySelector('[data-port-task="usb-c-display"]');
  a.focus();
  a.click();
  assert.equal(doc.activeElement, a);
  assert.equal(a.getAttribute("aria-current"), "location");
  assert.deepEqual(visible(), ["usb-c-display"]);
  assert.equal(window.location.hash, "#usb-c-display");
  assert.equal(window.location.search, "");
  assert.equal(doc.querySelector("[data-port-status]").textContent, doc.querySelector("#usb-c-display h3").textContent);
  window.history.replaceState(null, "", "#usb-c-charge");
  window.dispatchEvent(new window.Event("hashchange"));
  assert.deepEqual(visible(), ["usb-c-charge"]);
  const dock=doc.querySelector('[data-port-task="usb-c-dock"]');
  dock.focus();dock.click();
  assert.equal(doc.activeElement,dock);
  assert.equal(dock.getAttribute("aria-current"),"location");
  assert.equal(window.location.hash,"#usb-c-dock");
  assert.deepEqual(visible(),["usb-c-dock"]);
  assert.equal(doc.querySelector("#usb-c-dock ol").children.length,3);
  assert.equal(doc.querySelector("#usb-c-dock .port-related a").getAttribute("href"),"connection-help.html#usb-drops");
  assert.equal(window.localStorage.length, 0);
  assert.ok(panels.every(el => /^https:\/\//.test(el.querySelector(".port-source").href)));
  window.close();
}
console.log("USB-C chooser: bilingual deep links, keyboard focus, local switching and no-script access pass.");
