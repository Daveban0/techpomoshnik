#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");

const script = fs.readFileSync("site-favorites.js", "utf8");
const savedMarkup = language => `<!doctype html><html lang="${language}"><body>
  <section class="saved-guides" id="saved-guides">
    <div class="saved-guide-tools" data-saved-filter-wrap hidden>
      <label class="sr-only" for="savedGuideSort">Sort saved guides</label>
      <select id="savedGuideSort" data-saved-sort><option value="recent">Recently saved</option><option value="title">By title</option></select>
      <label class="sr-only" for="savedGuideFilter">Search saved guides</label>
      <div class="saved-guide-filter-controls">
        <input id="savedGuideFilter" type="search" data-saved-filter>
        <button type="button" data-saved-filter-clear hidden>Clear</button>
      </div>
    </div>
    <p data-saved-empty>Save a guide first.</p>
    <p data-saved-no-match role="status" aria-live="polite" hidden></p>
    <div data-saved-list></div>
  </section>
</body></html>`;
const items = [
  { id: 3, ruTitle: "Не работает Wi-Fi", enTitle: "Android will not connect to Wi-Fi", savedAt: 3 },
  { id: 38, ruTitle: "Клавиатура печатает не те символы", enTitle: "Your keyboard types the wrong characters", savedAt: 2 },
  { id: 31, ruTitle: "Безопасное резервное копирование", enTitle: "Back up important files safely", savedAt: 1 }
];

const home = new JSDOM(savedMarkup("en"), { url: "https://example.test/index.html", runScripts: "outside-only" });
home.window.localStorage.setItem("techpomoshnik-saved-guides", JSON.stringify(items));
home.window.eval(script);
const { document } = home.window;
const filter = document.querySelector("[data-saved-filter]");
const clear = document.querySelector("[data-saved-filter-clear]");
const list = document.querySelector("[data-saved-list]");
const filterWrap = document.querySelector("[data-saved-filter-wrap]");
const noMatch = document.querySelector("[data-saved-no-match]");
const sort = document.querySelector("[data-saved-sort]");
assert.equal(filter.getAttribute("aria-label"), "Filter saved guides");
assert.equal(sort.getAttribute("aria-label"), "Sort saved guides");
assert.equal(filter.placeholder, "Search saved guides…");
assert.equal(filterWrap.hidden, false, "the filter appears when there are saved guides");
assert.equal(list.querySelectorAll(".saved-guide-row").length, 3);
assert.equal(list.querySelector("a").textContent, "Android will not connect to Wi-Fi", "saved guides remain sorted newest first");
sort.value = "title";
sort.dispatchEvent(new home.window.Event("change", { bubbles: true }));
assert.deepEqual(Array.from(list.querySelectorAll("a"), link => link.textContent), [
  "Android will not connect to Wi-Fi", "Back up important files safely", "Your keyboard types the wrong characters"
], "saved guides can also be sorted by localized title");
sort.value = "recent";
sort.dispatchEvent(new home.window.Event("change", { bubbles: true }));

filter.value = "wifi";
filter.dispatchEvent(new home.window.Event("input", { bubbles: true }));
assert.deepEqual(Array.from(list.querySelectorAll("a"), link => link.textContent), ["Android will not connect to Wi-Fi"],
  "punctuation-independent search finds Wi-Fi when typed as wifi");

filter.value = "не работает";
filter.dispatchEvent(new home.window.Event("input", { bubbles: true }));
assert.deepEqual(Array.from(list.querySelectorAll("a"), link => link.textContent), ["Android will not connect to Wi-Fi"],
  "the filter searches both localized titles");
assert.equal(clear.hidden, false);
assert.equal(noMatch.hidden, true);

filter.value = "nothing matches this";
filter.dispatchEvent(new home.window.Event("input", { bubbles: true }));
assert.equal(list.querySelectorAll(".saved-guide-row").length, 0);
assert.equal(noMatch.hidden, false);
assert.equal(noMatch.textContent, "No saved guides match this search.");

clear.click();
assert.equal(filter.value, "");
assert.equal(list.querySelectorAll(".saved-guide-row").length, 3);
assert.equal(clear.hidden, true);
assert.equal(document.activeElement, filter, "clearing the search returns focus to its field");

filter.value = "keyboard";
filter.dispatchEvent(new home.window.Event("input", { bubbles: true }));
list.querySelector(".saved-guide-remove").click();
assert.equal(JSON.parse(home.window.localStorage.getItem("techpomoshnik-saved-guides")).length, 2,
  "removing a filtered guide updates saved storage");
assert.equal(noMatch.hidden, false, "a filtered empty state appears if the only match is removed");

const russian = new JSDOM(savedMarkup("ru"), { url: "https://example.test/index.html", runScripts: "outside-only" });
russian.window.localStorage.setItem("techpomoshnik-saved-guides", JSON.stringify(items));
russian.window.eval(script);
assert.equal(russian.window.document.querySelector("[data-saved-filter]").getAttribute("aria-label"), "Поиск по сохранённым инструкциям");
russian.window.document.querySelector("[data-saved-filter]").value = "Wi-Fi";
russian.window.document.querySelector("[data-saved-filter]").dispatchEvent(new russian.window.Event("input", { bubbles: true }));
assert.equal(russian.window.document.querySelector("[data-saved-list] a").textContent, "Не работает Wi-Fi",
  "Russian users can also search the English title stored with a favorite");
russian.window.document.querySelector("[data-saved-filter]").value = "";
russian.window.document.querySelector("[data-saved-filter]").dispatchEvent(new russian.window.Event("input", { bubbles: true }));
const russianSort = russian.window.document.querySelector("[data-saved-sort]");
russianSort.value = "title";
russianSort.dispatchEvent(new russian.window.Event("change", { bubbles: true }));
assert.deepEqual(Array.from(russian.window.document.querySelectorAll("[data-saved-list] a"), link => link.textContent), [
  "Безопасное резервное копирование", "Клавиатура печатает не те символы", "Не работает Wi-Fi"
], "alphabetical sorting follows the selected language");

const empty = new JSDOM(savedMarkup("en"), { url: "https://example.test/index.html", runScripts: "outside-only" });
empty.window.eval(script);
assert.equal(empty.window.document.querySelector("[data-saved-filter-wrap]").hidden, true);
assert.equal(empty.window.document.querySelector("[data-saved-empty]").hidden, false);

home.window.close();
russian.window.close();
empty.window.close();
console.log("Saved-guide search tests passed: localized title matching, empty states, clear/focus, sorted results and removal.");
