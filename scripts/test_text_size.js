#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");
const source = fs.readFileSync("site-theme.js", "utf8");
const appShellSource = fs.readFileSync("android-app/app-shell.js", "utf8");

function boot({ language = "ru", saved = null, blocked = false, headOrder = false } = {}) {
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
  const main = headOrder ? window.document.querySelector("main") : null;
  if (main) {
    main.remove();
    Object.defineProperty(window.document, "readyState", { configurable: true, value: "loading" });
  }
  vm.runInNewContext(source, { window, document: window.document });
  if (main) window.document.body.append(main);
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
assert.equal(ru.decrease.getAttribute("aria-label"), "A−: Уменьшить размер текста");
assert.equal(ru.increase.getAttribute("aria-label"), "A+: Увеличить размер текста");
assert.equal(ru.window.document.documentElement.style.fontSize, "100%");
assert.equal(ru.window.document.querySelector("main").style.zoom, "1");
ru.increase.click();
assert.equal(ru.value.textContent, "110%");
assert.equal(ru.window.document.documentElement.style.fontSize, "100%");
assert.equal(ru.window.document.querySelector("main").style.zoom, "1.1", "main reading content scales visually");
assert.equal(ru.window.localStorage.getItem("techpomoshnik-text-size"), "110");
for (let i = 0; i < 5; i++) ru.increase.click();
assert.equal(ru.value.textContent, "130%", "the increase action stops at the supported maximum");
assert.equal(ru.window.document.querySelector("main").style.zoom, "1.3");
assert.equal(ru.increase.disabled, true);
for (let i = 0; i < 8; i++) ru.decrease.click();
assert.equal(ru.value.textContent, "90%", "the decrease action stops at the supported minimum");
assert.equal(ru.window.document.querySelector("main").style.zoom, "0.9");
assert.equal(ru.decrease.disabled, true);
ru.dom.window.close();

const en = boot({ language: "en", saved: 120 });
assert.equal(en.value.textContent, "120%", "saved text size is restored on another page");
assert.equal(en.window.document.documentElement.style.fontSize, "100%");
assert.equal(en.window.document.querySelector("main").style.zoom, "1.2");
assert.equal(en.controls.getAttribute("aria-label"), "Reading text size");
assert.equal(en.increase.getAttribute("aria-label"), "A+: Increase text size");
en.window.localStorage.setItem("techpomoshnik-text-size", "90");
en.window.dispatchEvent(new en.window.StorageEvent("storage", { key: "techpomoshnik-text-size", newValue: "90" }));
assert.equal(en.value.textContent, "90%", "text-size changes from another tab synchronize immediately");
assert.equal(en.window.document.querySelector("main").style.zoom, "0.9");
assert.equal(en.decrease.disabled, true);
en.dom.window.close();

for (const language of ["ru", "en"]) {
  const reloaded = boot({ language, saved: 130, headOrder: true });
  assert.equal(reloaded.value.textContent, "130%");
  assert.equal(reloaded.window.document.querySelector("main").style.zoom, "1.3",
    "a saved size applies to the reading region even when the script loads in the head");
  assert.equal(reloaded.window.document.documentElement.style.fontSize, "100%",
    "reloading at a large size must not zoom the navigation");
  reloaded.window.close();
}

const blocked = boot({ blocked: true });
assert.doesNotThrow(() => blocked.increase.click(), "font size can be changed when local storage is blocked");
assert.equal(blocked.value.textContent, "110%");
assert.equal(blocked.window.document.documentElement.style.fontSize, "100%");
assert.equal(blocked.window.document.querySelector("main").style.zoom, "1.1");
blocked.dom.window.close();

const nativeDom = new JSDOM(`<!doctype html><html lang="ru"><body><header><div class="top"><nav><button id="themeToggle" type="button"></button></nav></div></header><main><article><h1>Native app text-size test</h1><p>Readable guide text.</p></article></main></body></html>`, {
  url: "https://appassets.androidplatform.net/assets/site/guide-01.html",
  pretendToBeVisual: true
});
const nativeWindow = nativeDom.window;
const nativeZoomCalls = [];
nativeWindow.matchMedia = () => ({ matches: false, addEventListener() {} });
nativeWindow.scrollTo = () => {};
nativeWindow.localStorage.setItem("techpomoshnik-text-size", "110");
nativeWindow.TechPomoshnikAndroid = {
  usesNativeBottomNavigation: () => true,
  setTextZoom: value => nativeZoomCalls.push(value),
  setTheme: () => {}
};
const nativeContext = {
  window: nativeWindow, document: nativeWindow.document, navigator: nativeWindow.navigator,
  location: nativeWindow.location, history: nativeWindow.history, URL, URLSearchParams,
  DOMParser: nativeWindow.DOMParser, fetch: async () => ({ ok: false })
};
vm.runInNewContext(source, nativeContext);
vm.runInNewContext(appShellSource, nativeContext);
if (nativeWindow.document.readyState === "loading") {
  nativeWindow.document.dispatchEvent(new nativeWindow.Event("DOMContentLoaded"));
}
assert.ok(nativeWindow.document.documentElement.classList.contains("native-bottom-nav"),
  "the Android shell detects the native Activity bridge");
assert.equal(nativeWindow.document.documentElement.style.fontSize, "100%",
  "native text zoom avoids double-scaling the root font size");
assert.ok(nativeZoomCalls.includes(110), "saved text size is applied to Android WebView's native text zoom");
const nativeReadingSize = nativeWindow.document.querySelector(".app-reading-size");
assert.equal(nativeReadingSize.querySelector(".app-reading-size-value").textContent, "110%");
assert.equal(nativeReadingSize.querySelector("button:last-child").getAttribute("aria-label"), "A+: Увеличить размер текста");
nativeReadingSize.querySelector("button:last-child").click();
assert.equal(nativeReadingSize.querySelector(".app-reading-size-value").textContent, "120%");
assert.equal(nativeWindow.localStorage.getItem("techpomoshnik-text-size"), "120");
assert.equal(nativeZoomCalls.at(-1), 120, "Android More controls update WebView text zoom immediately");
nativeDom.window.close();
console.log("Text-size controls pass bilingual labels, persistence, range limits, blocked storage and Android WebView zoom.");
