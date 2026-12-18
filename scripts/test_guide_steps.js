#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");
const source = fs.readFileSync("related-guides.js", "utf8");

function boot({ language = "ru", id = 5, saved = null, blocked = false, includeSteps = true, sectionSteps = false } = {}) {
  const steps = !includeSteps ? "<p>No troubleshooting steps.</p>" : sectionSteps
    ? "<h2>Steps</h2><section class=\"step\"><h2>1. Open device settings.</h2><p>Review the relevant options.</p></section><section class=\"step\"><h2>2. Check the connection.</h2><p>Confirm the network status.</p></section><section class=\"step\"><h2>3. Restart safely.</h2><p>Save your work first.</p></section>"
    : "<h2>Steps</h2><ol><li>Open device settings.</li><li>Check the connection.</li><li>Restart the device safely.</li></ol>";
  const dom = new JSDOM(`<!doctype html><html lang="${language}"><head><title>Guide test</title></head><body><main><article><div class="kicker">Android</div><h1>Guide ${id}</h1><p class="intro">A short guide introduction.</p>${steps}<button class="guide-favorite" data-guide-favorite>Save guide</button></article></main></body></html>`, {
    url: `https://example.test/techpomoshnik/guide-${String(id).padStart(2, "0")}.html`,
    pretendToBeVisual: true
  });
  const { window } = dom;
  window.matchMedia = () => ({ matches: false });
  window.scrollTo = () => {};
  if (saved !== null) window.localStorage.setItem(`techpomoshnik-guide-progress-${id}`, JSON.stringify(saved));
  if (blocked) Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new Error("storage blocked"); } });
  vm.runInNewContext(source, {
    window, document: window.document, navigator: window.navigator, location: window.location,
    URL, URLSearchParams, DOMParser: window.DOMParser, fetch: async () => ({ ok: false })
  });
  const panel = window.document.querySelector(".guide-step-progress");
  return { dom, window, panel };
}

const ru = boot();
assert.ok(ru.panel, "ordered troubleshooting steps get a checklist");
assert.equal(ru.panel.getAttribute("role"), "group");
assert.equal(ru.panel.querySelector("strong").textContent, "Отметки шагов");
assert.equal(ru.panel.querySelector("progress").getAttribute("aria-label"), "Выполненные шаги");
const ruChecks = [...ru.window.document.querySelectorAll(".guide-step-checkbox")];
assert.equal(ruChecks.length, 3);
assert.equal(ruChecks[0].getAttribute("aria-label"), "Отметить шаг 1 выполненным");
const ruStatus = ru.panel.querySelector("[role=status]");
const ruReset = ru.panel.querySelector(".guide-step-reset");
assert.equal(ruStatus.textContent, "Выполнено шагов: 0 из 3.");
assert.equal(ruReset.disabled, true);
ruChecks[0].click();
assert.equal(ruStatus.textContent, "Выполнено шагов: 1 из 3.");
assert.equal(ru.panel.querySelector("progress").value, 1);
assert.equal(ruReset.disabled, false);
assert.equal(ru.window.localStorage.getItem("techpomoshnik-guide-progress-5"), "[true,false,false]");
const finished = ru.window.document.querySelector(".guide-step-finished");
assert.ok(finished.hidden);
assert.ok(ruChecks[0].parentElement.classList.contains("step-is-checked"));
assert.ok(ruChecks[0].parentElement.classList.contains("step-check-pulse"));
ruChecks[1].click(); ruChecks[2].click();
assert.equal(finished.hidden,false,"show the follow-up only after all steps are checked");
assert.match(finished.textContent,/Проблема осталась/);
assert.equal(ruChecks[2].checked,true);
ruChecks[1].click();
assert.equal(finished.hidden,true,"unchecking a step removes the follow-up");
ru.dom.window.close();

const restored = boot({ id: 5, saved: [true, false, true] });
const restoredChecks = [...restored.window.document.querySelectorAll(".guide-step-checkbox")];
assert.deepEqual(restoredChecks.map(check => check.checked), [true, false, true], "checks persist when the guide is reopened");
assert.equal(restored.panel.querySelector("progress").value, 2);
restored.panel.querySelector(".guide-step-next").click();
assert.equal(restored.window.document.activeElement, restoredChecks[1], "the next-step button focuses the first unchecked step");
restored.panel.querySelector(".guide-step-reset").click();
assert.deepEqual(restoredChecks.map(check => check.checked), [false, false, false]);
assert.equal(restored.window.localStorage.getItem("techpomoshnik-guide-progress-5"), "[false,false,false]");
assert.equal(restored.panel.querySelector("[role=status]").textContent, "Отметки шагов сброшены. Выполнено шагов: 0 из 3.");
restored.dom.window.close();

const english = boot({ language: "en", saved: [false, true, false] });
assert.equal(english.panel.querySelector("strong").textContent, "Step checklist");
assert.equal(english.panel.querySelector("[role=status]").textContent, "1 of 3 steps complete.");
assert.equal(english.window.document.querySelector(".guide-step-checkbox").getAttribute("aria-label"), "Mark step 1 complete");
const externalChecks = [false, false, true];
english.window.localStorage.setItem("techpomoshnik-guide-progress-5", JSON.stringify(externalChecks));
english.window.dispatchEvent(new english.window.StorageEvent("storage", {
  key: "techpomoshnik-guide-progress-5", newValue: JSON.stringify(externalChecks)
}));
assert.deepEqual([...english.window.document.querySelectorAll(".guide-step-checkbox")].map(check => check.checked), externalChecks,
  "progress changes in another tab update the checklist");
english.dom.window.close();

const blocked = boot({ blocked: true });
const blockedChecks = [...blocked.window.document.querySelectorAll(".guide-step-checkbox")];
assert.doesNotThrow(() => blockedChecks[0].click(), "checklists stay usable if storage is blocked");
assert.match(blocked.panel.querySelector("[role=status]").textContent, /Не удалось сохранить прогресс/);
blocked.dom.window.close();

const sectionFormat = boot({ id: 31, sectionSteps: true });
assert.equal(sectionFormat.window.document.querySelectorAll(".guide-step-checkbox").length, 3,
  "numbered section-based troubleshooting steps also become checkable");
sectionFormat.dom.window.close();

const withoutSteps = boot({ includeSteps: false });
assert.equal(withoutSteps.panel, null, "pages without ordered steps do not show an empty checklist");
withoutSteps.dom.window.close();
console.log("Guide checklist tests pass bilingual progress, persistence, reset, cross-tab sync and blocked-storage handling.");
