#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");
const source = fs.readFileSync("related-guides.js", "utf8");

function boot(language = "ru", supported = true, localVoice = true) {
  const dom = new JSDOM(`<!doctype html><html lang="${language}"><head><title>Test guide</title></head><body><main><article><div class="kicker">Android</div><h1>Test troubleshooting guide</h1><p class="intro">A useful introduction with steps.</p><ol><li>Open the settings menu.</li><li>Check the connection.</li></ol><button class="guide-favorite" data-guide-favorite>Do not read this control</button><a class="back" href="index.html">Back to guides</a></article></main></body></html>`, {
    url: "https://example.test/techpomoshnik/guide-01.html",
    pretendToBeVisual: true
  });
  const { window } = dom;
  const spoken = [];
  const synthesis = {
    speaking: false,
    paused: false,
    cancelCount: 0,
    getVoices() {
      const lang = language === "en" ? "en-US" : "ru-RU";
      return [
        { lang, localService: false, default: true },
        { lang: language === "en" ? "ru-RU" : "de-DE", localService: true, default: true },
        ...(localVoice ? [{ lang, localService: true, default: false }] : [])
      ];
    },
    speak(utterance) { this.utterance = utterance; this.speaking = true; utterance.onstart?.(); spoken.push(utterance); },
    pause() { this.paused = true; },
    resume() { this.paused = false; },
    cancel() { this.cancelCount++; this.speaking = false; this.paused = false; }
  };
  window.matchMedia = () => ({ matches: false });
  window.scrollTo = () => {};
  window.print = () => {};
  if (supported) {
    window.speechSynthesis = synthesis;
    window.SpeechSynthesisUtterance = class {
      constructor(text) { this.text = text; this.lang = ""; }
    };
  }
  const fetch = async () => ({ ok: false });
  vm.runInNewContext(source, {
    window, document: window.document, navigator: window.navigator, location: window.location,
    URL, URLSearchParams, DOMParser: window.DOMParser, fetch
  });
  return { dom, window, synthesis, spoken };
}

const ru = boot("ru");
const ruSection = ru.window.document.querySelector(".guide-audio");
assert.ok(ruSection, "supported devices should expose the read-aloud feature");
assert.equal(ruSection.querySelector("h2").textContent, "Прослушать инструкцию");
const ruButtons = ruSection.querySelectorAll("button");
const ruToggle = ruButtons[0], ruStop = ruButtons[1];
assert.equal(ruToggle.textContent, "▶ Читать вслух");
assert.equal(ruToggle.getAttribute("aria-label"), "▶ Читать вслух");
assert.equal(ruStop.textContent, "Остановить");
assert.equal(ruStop.getAttribute("aria-label"), "Остановить");
assert.equal(ruStop.disabled, true);
ruToggle.click();
assert.equal(ru.spoken.length, 1);
assert.equal(ru.spoken[0].voice.localService, true, "Remote default voices are not used");
assert.equal(ru.spoken[0].lang, "ru-RU", "Russian pages request a Russian speech voice");
assert.match(ru.spoken[0].text, /Test troubleshooting guide/);
assert.match(ru.spoken[0].text, /Open the settings menu/);
assert.doesNotMatch(ru.spoken[0].text, /Do not read this control|Back to guides|Читать вслух|Отметки шагов|Выполнено шагов/,
  "speech excludes navigation and interactive controls");
assert.equal(ruToggle.textContent, "Пауза");
assert.equal(ruStop.disabled, false);
assert.equal(ruSection.querySelector("[role=status]").textContent, "Инструкция читается вслух.");
ruToggle.click();
assert.equal(ru.synthesis.paused, true);
assert.equal(ruToggle.textContent, "Продолжить");
ruToggle.click();
assert.equal(ru.synthesis.paused, false);
assert.equal(ruToggle.textContent, "Пауза");
ruStop.click();
assert.equal(ruToggle.textContent, "▶ Читать вслух");
assert.equal(ruStop.disabled, true);
assert.equal(ruSection.querySelector("[role=status]").textContent, "Чтение остановлено.");
ruToggle.click();
ru.spoken[1].onend();
assert.equal(ruSection.querySelector("[role=status]").textContent, "Чтение инструкции завершено.");
assert.equal(ruStop.disabled, true);
ruToggle.click();
ru.spoken[2].onerror({ error: "voice-unavailable" });
assert.match(ruSection.querySelector("[role=status]").textContent, /Не удалось начать чтение/);
ru.window.dispatchEvent(new ru.window.Event("pagehide"));
assert.ok(ru.synthesis.cancelCount >= 4, "speech is cancelled when stopped or leaving the page");
ru.dom.window.close();

const en = boot("en");
const enSection = en.window.document.querySelector(".guide-audio");
assert.ok(enSection);
assert.equal(enSection.querySelector("h2").textContent, "Listen to this guide");
enSection.querySelector("button").click();
assert.equal(en.spoken[0].lang, "en-US", "English pages request an English speech voice");
assert.equal(enSection.querySelector("[role=status]").getAttribute("aria-live"), "polite");
en.dom.window.close();

const remote = boot("en", true, false);
remote.window.document.querySelector(".guide-audio button").click();
assert.equal(remote.spoken.length, 0, "Cloud and wrong-language voices are not a fallback");
assert.match(remote.window.document.querySelector(".guide-audio [role=status]").textContent, /No local voice/);
remote.dom.window.close();

const unsupported = boot("en", false);
assert.equal(unsupported.window.document.querySelector(".guide-audio"), null,
  "unsupported browsers do not show non-functional speech controls");
unsupported.dom.window.close();
console.log("Guide read-aloud tests pass bilingual speech, pause/resume/stop, errors, text filtering and unsupported-browser handling.");
