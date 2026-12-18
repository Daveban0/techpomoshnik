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
  // Control the story clock and visibility so replay is verified without wall-time sleeps.
  const scheduled = new Map();
  let tick = 0;
  window.setTimeout = (fn, delay) => { scheduled.set(++tick, {fn, delay}); return tick; };
  window.clearTimeout = id => scheduled.delete(id);
  window.IntersectionObserver = class { observe() {} disconnect() {} };
  window.eval(code);
  const at = phase => {
    for (const [id, timer] of [...scheduled]) {
      if (timer.delay > phase) continue;
      scheduled.delete(id);
      timer.fn();
    }
  };
  return { window, doc: window.document, seen, setting, at };
}
(async () => {
  for (const prefix of ["", "en/"]) {
    const home = boot(prefix + "index.html");
    const meter = home.doc.querySelector(".motion-scope");
    assert.equal(meter.querySelector("svg[viewBox='0 0 350 112']").getAttribute("aria-hidden"), "true");
    assert.equal(meter.querySelectorAll(".motion-scope-node").length, 3);
    assert.equal(home.doc.querySelector("[data-open-home-example]").getAttribute("href"), "#"+meter.id);
    assert.equal(meter.getAttribute("tabindex"), "-1");
    const search = home.doc.getElementById("searchForm");
    assert.equal(search.getAttribute("role"), "search");
    assert.ok(search.compareDocumentPosition(meter) & home.window.Node.DOCUMENT_POSITION_FOLLOWING,
      "The hero prioritizes search ahead of the optional demo in keyboard order");
    assert.ok(home.doc.querySelector(".quick-guides").compareDocumentPosition(meter) & home.window.Node.DOCUMENT_POSITION_FOLLOWING,
      "The optional demo does not precede active quick tools in keyboard order");
    assert.ok(home.doc.querySelector(".hero-platforms").compareDocumentPosition(meter) & home.window.Node.DOCUMENT_POSITION_FOLLOWING);
    assert.ok(home.seen.some(a => a.options.id === "tp-sequence"));
    for (const animation of home.seen.filter(a => a.options.id === "tp-sequence"))
      assert.ok(animation.frames.every(frame => !("opacity" in frame)), "Text remains fully opaque during entrance");
    const replay = meter.querySelector(".motion-replay");
    const cardLink = home.doc.querySelectorAll(".start-card-primary")[0];
    home.doc.querySelectorAll(".start-card-primary")[1].dispatchEvent(new home.window.FocusEvent("focusin", { bubbles: true }));
    assert.equal(meter.dataset.stage, "2");
    assert.ok(home.seen.some(a => a.options.id === "tp-signal-focus"));
    replay.click();
    assert.equal(meter.dataset.stage, "1");
    assert.ok(meter.classList.contains("motion-scene-playing"));
    home.at(850);
    assert.equal(meter.dataset.stage, "2");
    replay.click();
    assert.equal(meter.dataset.stage, "1", "replaying restarts the running scene");
    home.at(2080);
    assert.equal(meter.dataset.stage, "3");
    assert.equal(meter.querySelector(".motion-scope-stages [aria-current]").textContent.trim().slice(0, 2), "03");
    home.at(3450);
    assert.ok(!meter.classList.contains("motion-scene-playing"), "the story finishes rather than looping");
    const steps = [...meter.querySelectorAll(".motion-scope-stages button")];
    assert.equal(steps.length, 3);
    replay.click();
    steps[1].focus();
    steps[1].click();
    assert.equal(meter.dataset.stage, "2");
    assert.equal(home.doc.activeElement, steps[1]);
    assert.ok(home.seen.some(a => a.options.id === "tp-stage-preview"));
    cardLink.dispatchEvent(new home.window.FocusEvent("focusin", { bubbles: true }));
    home.at(3450);
    assert.equal(meter.dataset.stage, "2", "User-chosen stages are not overwritten by auto timers or card focus");
    replay.click();
    home.setting.matches = true;
    const changed = new home.window.Event("change");
    changed.matches = true;
    home.setting.dispatchEvent(changed);
    assert.ok(home.seen.every(a => a.animation.cancelled), "changing system preference cancels in-flight motion");
    assert.ok(!meter.classList.contains("motion-scene-playing"));
    home.at(4000);
    assert.equal(meter.dataset.stage, "1", "changing the preference clears old timeline callbacks");
    home.window.close();

    const quiet = boot(prefix + "index.html", true);
    const quietMeter = quiet.doc.querySelector(".motion-scope");
    assert.equal(quietMeter.dataset.stage, "1");
    quietMeter.querySelector(".motion-replay").click();
    assert.equal(quietMeter.dataset.stage, "2", "each step remains usable without animation");
    quietMeter.querySelector(".motion-scope-stages button:last-child").click();
    assert.equal(quietMeter.dataset.stage, "3", "Reduced-motion visitors may jump directly to a stage");
    assert.ok(!quietMeter.classList.contains("motion-scene-playing"));
    quietMeter.querySelector('[data-motion-example="1"]').click();
    assert.equal(quietMeter.dataset.stage, "1");
    assert.match(quietMeter.querySelector(".motion-example-open").getAttribute("href"), /device=Windows&issue=pc-bluetooth-audio/);
    quietMeter.querySelector('[data-motion-example="2"]').click();
    assert.match(quietMeter.querySelector(".motion-example-open").getAttribute("href"), /issue=watch-workout-map/);
    assert.equal(quietMeter.querySelectorAll('.motion-example-choices [aria-pressed="true"]').length,1);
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
    assert.deepEqual(flow.seen.map(a => a.options.id), ["tp-stage-panel", "tp-stage-forward"],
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
