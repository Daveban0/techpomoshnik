#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("site-theme.js", "utf8");

function boot({ language = "ru", systemDark = false, storedTheme = null, storageBlocked = false, nativeTheme = null } = {}) {
  const listeners = {};
  const mediaListeners = {};
  const windowListeners = {};
  const values = new Map(storedTheme ? [["techpomoshnik-theme", storedTheme]] : []);
  const button = {
    textContent: language === "en" ? "Dark theme" : "Тёмная тема",
    attrs: {},
    setAttribute(name, value) { this.attrs[name] = value; }
  };
  const root = { dataset: {}, lang: language, style: {} };
  const document = {
    documentElement: root,
    readyState: "loading",
    getElementById(id) { return id === "themeToggle" ? button : null; },
    addEventListener(name, callback) { listeners[name] = callback; }
  };
  const media = {
    matches: systemDark,
    addEventListener(name, callback) { mediaListeners[name] = callback; }
  };
  const window = {
    matchMedia(query) { return query.includes("prefers-contrast") ? { matches: false } : media; },
    TechPomoshnikAndroid: nativeTheme ? { systemTheme: () => nativeTheme } : undefined,
    addEventListener(name, fn) { windowListeners[name] = fn; },
    localStorage: {
      getItem(key) { if (storageBlocked) throw new Error("blocked"); return values.get(key) || null; },
      setItem(key, value) { if (storageBlocked) throw new Error("blocked"); values.set(key, value); },
      removeItem(key) { if (storageBlocked) throw new Error("blocked"); values.delete(key); }
    }
  };
  vm.runInNewContext(source, { window, document });
  listeners.DOMContentLoaded?.();
  const click = () => listeners.click({ target: { closest: selector => selector === "#themeToggle" ? button : null } });
  const changeDeviceTheme = mode => {
    nativeTheme = mode;
    windowListeners["techpomoshnik-system-theme-change"]();
  };
  return { root, button, click, mediaListeners, values, settings: window.TechPomoshnikTheme, changeDeviceTheme };
}

const ru = boot();
assert.equal(ru.button.textContent, "Тёмная тема", "light mode offers the action to switch to dark");
assert.equal(ru.button.attrs["aria-label"], "Тёмная тема", "accessible name matches the light-theme action");
assert.equal(ru.button.attrs["aria-pressed"], "false");
ru.settings.setPreference("system");
assert.equal(ru.root.dataset.themePreference, "system");
assert.equal(ru.values.has("techpomoshnik-theme"), false);
ru.settings.setStrongerOutlines(true);
assert.equal(ru.root.dataset.strongerOutlines, "true");
assert.equal(ru.values.get("techpomoshnik-stronger-outlines"), "true");
ru.settings.setStrongerOutlines(false);
assert.equal(ru.root.dataset.strongerOutlines, "false");
assert.equal(ru.values.has("techpomoshnik-stronger-outlines"), false);
ru.click();
assert.equal(ru.root.dataset.theme, "dark");
assert.equal(ru.button.textContent, "Светлая тема", "dark mode offers the action to switch back to light");
assert.equal(ru.button.attrs["aria-label"], "Светлая тема");
assert.equal(ru.button.attrs["aria-pressed"], "true");
assert.equal(ru.values.get("techpomoshnik-theme"), "dark");
ru.click();
assert.equal(ru.button.textContent, "Тёмная тема", "light mode offers the action to switch to dark");
assert.equal(ru.button.attrs["aria-label"], "Тёмная тема");
assert.equal(ru.button.attrs["aria-pressed"], "false");

const en = boot({ language: "en", systemDark: true });
assert.equal(en.root.dataset.theme, "dark");
assert.equal(en.button.textContent, "Light theme", "dark mode offers the action to switch back to light");
assert.equal(en.button.attrs["aria-label"], "Light theme");
en.mediaListeners.change({ matches: false });
assert.equal(en.root.dataset.theme, "light", "unmodified theme follows system preference changes");
assert.equal(en.button.textContent, "Dark theme", "light mode offers the action to switch to dark");
assert.equal(en.button.attrs["aria-label"], "Dark theme");

const blocked = boot({ storageBlocked: true });
assert.doesNotThrow(() => blocked.click(), "theme still toggles when browser storage is unavailable");
assert.equal(blocked.button.textContent, "Светлая тема");
assert.equal(blocked.button.attrs["aria-label"], "Светлая тема");
assert.equal(blocked.button.attrs["aria-pressed"], "true");
const native = boot({ systemDark:false, nativeTheme:"dark" });
assert.equal(native.root.dataset.theme, "dark", "Android's actual device mode takes priority over its fixed WebView media theme");
native.settings.setPreference("light");
native.changeDeviceTheme("dark");
assert.equal(native.root.dataset.theme, "light", "an explicit preference survives device theme changes");
native.settings.setPreference("system");
assert.equal(native.root.dataset.theme, "dark");
native.changeDeviceTheme("light");
assert.equal(native.root.dataset.theme, "light", "auto mode follows device changes without reloading");
console.log("Theme-toggle tests passed: bilingual action labels, pressed state, persistence, system preference and blocked storage.");
