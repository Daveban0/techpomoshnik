"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const root = path.join(__dirname, "..");
const code = readFileSync(path.join(root, "input-check.js"), "utf8");

for (const file of ["diagnostics.html", "en/diagnostics.html"]) {
  const { window } = new JSDOM(readFileSync(path.join(root, file), "utf8"), {
    url: "https://example.test/techpomoshnik/" + file, runScripts: "outside-only"
  });
  const doc = window.document;
  const panel = doc.querySelector("[data-input-test]");
  const controls = panel.querySelector("[data-input-controls]");
  const zones = [...panel.querySelectorAll("[data-input-zone]")];
  const target = panel.querySelector("[data-input-target]");
  const count = key => panel.querySelector('[data-input-count="' + key + '"]').textContent;
  const mark = () => panel.querySelector("[data-input-marked]").textContent;
  const pointer = (node, type, init = {}) => node.dispatchEvent(new window.PointerEvent(type,
    { bubbles: true, cancelable: true, pointerId: 1, pointerType: "touch", isPrimary: true, button: 0, ...init }));
  const wheel = init => target.dispatchEvent(new window.WheelEvent("wheel",
    { bubbles: true, cancelable: true, ...init }));
  let hit;
  doc.elementFromPoint = () => hit;

  const original = window.PointerEvent;
  window.PointerEvent = undefined;
  window.eval(code);
  assert.equal(controls.hidden, true, "Unsupported browsers retain the fallback");
  assert.equal(panel.querySelector("[data-input-unavailable]").hidden, false);
  window.PointerEvent = original;
  window.eval(code);
  assert.equal(controls.hidden, false);
  assert.equal(panel.querySelector("[data-input-unavailable]").hidden, true);

  hit = zones[0];
  pointer(zones[0], "pointerup"); // No tap started in the test.
  pointer(zones[0], "pointerdown");
  pointer(zones[0], "pointercancel");
  pointer(zones[0], "pointerup");
  assert.equal(mark(), "0 / 9");
  pointer(zones[0], "pointerdown");
  hit = zones[1];
  pointer(zones[0], "pointerup");
  assert.equal(mark(), "0 / 9", "Dragging off the starting zone does not register");
  for (const zone of zones) {
    hit = zone;
    pointer(zone, "pointerdown");
    pointer(zone, "pointerup");
    assert.equal(zone.querySelector(".input-test-tick").hidden, false);
  }
  pointer(zones[8], "pointerdown");
  pointer(zones[8], "pointerup");
  assert.equal(mark(), "9 / 9", "Repeated taps do not inflate coverage");

  pointer(target, "pointerdown");
  assert.equal(count("left"), "0", "Touches are not counted as mouse clicks");
  const outside = doc.getElementById("themeToggle");
  pointer(outside, "pointerdown", { pointerType: "mouse" });
  assert.equal(count("left"), "0", "Other page clicks are ignored");
  for (const [button, key] of ["left", "middle", "right"].entries()) {
    pointer(target, "pointerdown", { pointerType: "mouse", button });
    assert.equal(count(key), "1");
  }
  assert.ok(wheel({ deltaY: 70 }), "Wheel does not trap page scrolling");
  assert.ok(wheel({ deltaY: -10 }));
  wheel({ deltaY: 70, deltaX: 100 });
  wheel({ deltaY: 100, ctrlKey: true });
  assert.equal(count("up"), "1");
  assert.equal(count("down"), "1");
  assert.equal(target.dispatchEvent(new window.MouseEvent("contextmenu", { cancelable: true })), false);
  assert.equal(outside.dispatchEvent(new window.MouseEvent("contextmenu", { cancelable: true })), true);

  const clickPad=panel.querySelector("[data-input-click-pad]");
  const clickTotals=()=>["first","second","later"].map(key=>panel.querySelector('[data-input-click-count="'+key+'"]').textContent);
  const simulateClick=(type,detail)=>{
    pointer(clickPad,"pointerdown",{pointerType:type});
    clickPad.dispatchEvent(new window.PointerEvent("click",{bubbles:true,pointerType:type,detail}));
  };
  simulateClick("touch",1);
  clickPad.click();
  assert.deepEqual(clickTotals(),["0","0","0"],"Neither touch nor keyboard activation is a mouse click");
  simulateClick("mouse",1);
  simulateClick("mouse",2);
  simulateClick("mouse",3);
  assert.deepEqual(clickTotals(),["1","1","1"]);
  assert.notEqual(panel.querySelector("[data-input-click-last]").textContent,"—");
  const pad = panel.querySelector("[data-input-touch]");
  const touchState = () => ["now", "peak"].map(key =>
    panel.querySelector("[data-input-touch-" + key + "]").textContent);
  const touch = (element, type, id, extras = {}) =>
    pointer(element, type, { pointerId: id, isPrimary: id === 10, ...extras });
  touch(outside, "pointerdown", 10);
  touch(pad, "pointerdown", 11, { pointerType: "mouse" });
  touch(pad, "pointerdown", 12, { pointerType: "pen" });
  assert.deepEqual(touchState(), ["0", "0"]);
  touch(pad, "pointerdown", 10);
  touch(pad, "pointerdown", 11);
  touch(pad, "pointerdown", 11);
  touch(pad, "pointerdown", 12);
  assert.deepEqual(touchState(), ["3", "3"], "All unique simultaneous finger contacts count");
  touch(outside, "pointerup", 10);
  touch(pad, "pointercancel", 11);
  assert.deepEqual(touchState(), ["1", "3"]);
  touch(pad, "lostpointercapture", 12);
  assert.deepEqual(touchState(), ["0", "3"]);
  touch(pad, "pointerdown", 13);
  window.dispatchEvent(new window.Event("blur"));
  assert.deepEqual(touchState(), ["0", "3"]);
  touch(pad, "pointerdown", 14);
  assert.deepEqual(touchState(), ["1", "3"]);

  panel.querySelector("[data-input-reset]").click();
  assert.deepEqual(touchState(), ["0", "0"], "Reset clears active touches and peak");
  touch(pad, "pointerup", 14);
  assert.deepEqual(touchState(), ["0", "0"]);
  assert.equal(mark(), "0 / 9");
  assert.ok(zones.every(zone => zone.querySelector(".input-test-tick").hidden));
  for (const key of ["left", "middle", "right", "up", "down"]) assert.equal(count(key), "0");
  assert.equal(window.localStorage.length, 0);
  assert.equal(window.sessionStorage.length, 0);
  assert.deepEqual(clickTotals(),["0","0","0"]);
  assert.equal(panel.querySelector("[data-input-click-last]").textContent,"—");
  window.close();
}

console.log("Touchscreen and mouse checks pass in both languages.");
