"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");
const code = fs.readFileSync("motion.js", "utf8");
function boot(file, reduced = false) {
  const { window } = new JSDOM(fs.readFileSync(file, "utf8"), {
    url: "https://example.test/techpomoshnik/" + file, runScripts: "outside-only", pretendToBeVisual: true
  });
  const setting = new window.EventTarget();
  setting.matches = reduced;
  window.matchMedia = () => setting;
  const seen = [];
  window.Element.prototype.animate = function (frames, options) {
    const animation = new window.EventTarget();
    animation.cancel = () => { animation.cancelled = true; animation.dispatchEvent(new window.Event("cancel")); };
    seen.push({ target: this, frames, options, animation });
    return animation;
  };
  window.eval(code);
  return { window, doc: window.document, seen, setting };
}
(async () => {
  for (const prefix of ["", "en/"]) {
    const home = boot(prefix + "index.html");
    const meter = home.doc.querySelector(".motion-scope");
    assert.equal(meter.getAttribute("aria-hidden"), "true");
    assert.equal(meter.querySelectorAll(".motion-scope-node").length, 3);
    assert.equal(home.doc.getElementById("searchForm").getAttribute("role"), "search");
    assert.ok(home.seen.some(a => a.options.id === "tp-sequence"));
    const cardLink = home.doc.querySelectorAll(".start-card-primary")[2];
    cardLink.dispatchEvent(new home.window.FocusEvent("focusin", { bubbles: true }));
    assert.equal(meter.dataset.stage, "3");
    assert.ok(home.seen.some(a => a.options.id === "tp-signal-focus"));
    home.setting.matches = true;
    const changed = new home.window.Event("change");
    changed.matches = true;
    home.setting.dispatchEvent(changed);
    assert.ok(home.seen.every(a => a.animation.cancelled), "changing system preference cancels in-flight motion");
    home.window.close();

    const quiet = boot(prefix + "index.html", true);
    assert.ok(quiet.doc.querySelector(".motion-scope"), "a static visual remains with motion reduced");
    assert.equal(quiet.doc.documentElement.classList.contains("motion-home-entrance"), false);
    assert.equal(quiet.seen.length, 0);
    quiet.window.close();

    const flow = boot(prefix + "diagnostics.html");
    const device = flow.doc.getElementById("device-screen");
    const issues = flow.doc.getElementById("issues-screen");
    const detail = flow.doc.getElementById("detail-screen");
    device.hidden = true;
    issues.hidden = false;
    issues.hidden = true;
    detail.hidden = false;
    await Promise.resolve();
    assert.deepEqual(flow.seen.map(a => a.options.id), ["tp-stage-forward"],
      "opening a shortcut animates the final stage only");
    detail.hidden = true;
    issues.hidden = false;
    await Promise.resolve();
    assert.ok(flow.seen[0].animation.cancelled);
    assert.equal(flow.seen.at(-1).options.id, "tp-stage-back");
    flow.window.close();
  }
  console.log("Shared motion passes bilingual choreography, native HTML compatibility, and reduced-motion checks.");
})().catch(error => { console.error(error); process.exitCode = 1; });
