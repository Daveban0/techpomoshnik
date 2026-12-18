"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const root = path.join(__dirname, "..");
const code = readFileSync(path.join(root, "keyboard-check.js"), "utf8");

for (const file of ["guide-38.html", "en/guide-38.html"]) {
  const { window } = new JSDOM(readFileSync(path.join(root, file), "utf8"),
    { runScripts: "outside-only", pretendToBeVisual: true });
  const doc = window.document;
  const panel = doc.querySelector("[data-keyboard-check]");
  const input = panel.querySelector("textarea");
  const clear = panel.querySelector("button");
  const status = panel.querySelector("[role=status]");
  const info = () => [...panel.querySelectorAll("dd")].map(node => node.textContent);
  const press = (target, init) => target.dispatchEvent(new window.KeyboardEvent("keydown",
    { bubbles: true, cancelable: true, ...init }));

  assert.equal(panel.hidden, true, "The guide must work without the tester script");
  window.eval(code);
  assert.equal(panel.hidden, false);
  assert.deepEqual(info(), ["—", "—", "—"]);
  press(doc.querySelector(".site-nav-search input"), { key: "x", code: "KeyX" });
  assert.deepEqual(info(), ["—", "—", "—"]);

  input.focus();
  assert.ok(press(input, { key: "a", code: "KeyA" }), "The field must not cancel normal typing");
  assert.deepEqual(info(), ["a", "KeyA", "—"]);
  assert.ok(press(input, { key: "Ф", code: "KeyA", shiftKey: true, modifierCapsLock: true }));
  assert.deepEqual(info(), ["Ф", "KeyA", "Shift + Caps Lock"]);
  assert.ok(press(input, { key: "Tab", code: "Tab" }), "Tab must remain usable");
  assert.deepEqual(info(), ["Ф", "KeyA", "Shift + Caps Lock"]);
  press(input, { key: "Ф", code: "KeyA", repeat: true });
  assert.deepEqual(info(), ["Ф", "KeyA", "Shift + Caps Lock"]);
  press(input, { key: " ", code: "Space" });
  assert.deepEqual(info(), [panel.dataset.space, "Space", "—"]);
  press(input, { key: "Unidentified" });
  assert.deepEqual(info(), ["—", "—", "—"]);
  assert.equal(status.textContent, panel.dataset.noKey);

  press(input,{key:"@",code:"KeyQ",ctrlKey:true,altKey:true,modifierAltGraph:true,modifierNumLock:true});
  assert.deepEqual(info(),["@","KeyQ","AltGr + Num Lock"]);
  input.dispatchEvent(new window.KeyboardEvent("keyup",{key:"AltGraph",code:"AltRight",modifierNumLock:true}));
  assert.deepEqual(info(),["@","KeyQ","Num Lock"],"Releasing a modifier never replaces the last character");
  input.blur();
  assert.deepEqual(info(),["@","KeyQ","—"],"Focus loss clears stale held state");
  input.focus();
  input.value = "Test 123";
  press(input, { key: "<", code: "Comma", shiftKey: true });
  assert.equal(info()[0], "<", "The key is displayed as text, never HTML");
  clear.click();
  assert.equal(doc.activeElement, input);
  assert.equal(input.value, "");
  assert.equal(status.textContent, panel.dataset.cleared);
  assert.deepEqual(info(), ["—", "—", "—"]);

  press(input, { key: "5", code: "Numpad5" });
  input.value = "5";
  window.dispatchEvent(new window.Event("pagehide"));
  assert.equal(input.value, "");
  assert.deepEqual(info(), ["—", "—", "—"]);
  assert.equal(status.textContent, "");
  window.close();
}

console.log("Keyboard test passes bilingual key/code separation, modifiers, Tab, field scope, and clearing.");
