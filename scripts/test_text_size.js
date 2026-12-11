#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");
const source = fs.readFileSync("site-theme.js", "utf8");

function boot({ language = "ru", saved = null, blocked = false } = {}) {
  const dom = new JSDOM(`<!doctype html><html lang="${language}"><body><nav><button id="themeToggle" type="button"></button><a href="index.html">Home</a></nav><main><p>Readable text</p></main></body></html>`, {
    url: "https://example.test/techpomoshnik/guide-01.html",
    pretendToBeVisual: true
  });
  const { window } = dom;
  window.matchMedia = () => ({ matches: false, addEventListener() {} });
  if (saved !== null) window.localStorage.setItem("techpomoshnik-text-size", String(saved));
  if (blocked) {
    Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new Error("storage blocked"); } });
  }
  vm.runInNewContext(source, { window, document: window.document });
  if (window.document.readyState === "loading") {
    window.document.dispatchEvent(new window.Event("DOMContentLoaded"));
  }
  const controls = window.document.querySelector(".text-size-controls");
  return {
    dom, window, controls,
    value: controls?.querySelector(".text-size-value"),
    decrease: controls?.querySelector("button:first-child"),
    increase: controls?.querySelector("button:last-child")
  };
}

const ru = boot();
assert.ok(ru.controls, "text-size controls are inserted beside the theme toggle");
assert.equal(ru.controls.getAttribute("role"), "group");
assert.equal(ru.controls.getAttribute("aria-label"), "Размер текста для чтения");
assert.equal(ru.value.textContent, "100%");
assert.equal(ru.decrease.getAttribute("aria-label"), "Уменьшить размер текста");
assert.equal(ru.increase.getAttribute("aria-label"), "Увеличить размер текста");
assert.equal(ru.window.document.documentElement.style.fontSize, "100%");
ru.increase.click();
assert.equal(ru.value.textContent, "110%");
assert.equal(ru.window.document.documentElement.style.fontSize, "110%");
assert.equal(ru.window.localStorage.getItem("techpomoshnik-text-size"), "110");
for (let i = 0; i < 5; i++) ru.increase.click();
assert.equal(ru.value.textContent, "130%", "the increase action stops at the supported maximum");
assert.equal(ru.increase.disabled, true);
for (let i = 0; i < 8; i++) ru.decrease.click();
assert.equal(ru.value.textContent, "90%", "the decrease action stops at the supported minimum");
assert.equal(ru.decrease.disabled, true);
ru.dom.window.close();

const en = boot({ language: "en", saved: 120 });
assert.equal(en.value.textContent, "120%", "saved text size is restored on another page");
assert.equal(en.window.document.documentElement.style.fontSize, "120%");
assert.equal(en.controls.getAttribute("aria-label"), "Reading text size");
assert.equal(en.increase.getAttribute("aria-label"), "Increase text size");
en.window.localStorage.setItem("techpomoshnik-text-size", "90");
en.window.dispatchEvent(new en.window.StorageEvent("storage", { key: "techpomoshnik-text-size", newValue: "90" }));
assert.equal(en.value.textContent, "90%", "text-size changes from another tab synchronize immediately");
assert.equal(en.decrease.disabled, true);
en.dom.window.close();

const blocked = boot({ blocked: true });
assert.doesNotThrow(() => blocked.increase.click(), "font size can be changed when local storage is blocked");
assert.equal(blocked.value.textContent, "110%");
assert.equal(blocked.window.document.documentElement.style.fontSize, "110%");
blocked.dom.window.close();
console.log("Text-size controls pass bilingual labels, saved preference, range limits and blocked-storage checks.");
