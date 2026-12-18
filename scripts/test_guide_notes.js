#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");
const source = fs.readFileSync("related-guides.js", "utf8");

function boot({ language = "ru", id = 5, blocked = false, initialNote = null, native = false } = {}) {
  const dom = new JSDOM(`<!doctype html><html lang="${language}"><head><title>Guide test</title>${native?'<meta name="techpomoshnik-native-app" content="true">':""}</head><body><main><article><h1>Guide ${id}</h1><p class="lead">Intro text</p><h2>Steps</h2><ol><li>First step.</li><li>Second step.</li></ol></article></main></body></html>`, {
    url: `https://example.test/techpomoshnik/guide-${String(id).padStart(2, "0")}.html`,
    pretendToBeVisual: true
  });
  const { window } = dom;
  window.matchMedia = () => ({ matches: false });
  window.scrollTo = () => {};
  if (initialNote !== null) window.localStorage.setItem(`techpomoshnik-guide-notes-${id}`, initialNote);
  if (blocked) Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new Error("storage blocked"); } });
  vm.runInNewContext(source, {
    window, document: window.document, navigator: window.navigator, location: window.location,
    URL, URLSearchParams, DOMParser: window.DOMParser, fetch: async () => ({ ok: false })
  });
  return {
    dom, window,
    section: window.document.querySelector(".guide-notes"),
    field: window.document.querySelector("#guide-note-input")
  };
}

(async () => {
  const ru = boot();
  assert.ok(ru.section, "guide pages show a private notes section");
  const doc = ru.window.document;
  assert.equal(ru.section.parentElement,doc.querySelector("main article"));
  assert.ok(doc.querySelector("main article ol").compareDocumentPosition(ru.section) & ru.window.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.equal(doc.querySelector(".guide-quick-jumps a[href='#guide-notes']").textContent,"Мои заметки");
  doc.querySelector(".guide-quick-jumps a[href='#guide-notes']").click();
  await new Promise(resolve=>ru.window.setTimeout(resolve,80));
  assert.equal(doc.activeElement,ru.section,"Notes shortcut focuses the section without opening a mobile keyboard");
  assert.equal(ru.section.querySelector("h2").textContent, "Мои заметки к инструкции");
  assert.equal(ru.section.querySelector("label").textContent, "Личные заметки");
  assert.equal(ru.section.querySelector("label").htmlFor, ru.field.id, "notes field has a programmatic label");
  assert.equal(ru.field.getAttribute("aria-describedby"), "guide-note-hint guide-note-count");
  assert.equal(ru.field.maxLength, 1000);
  assert.match(ru.section.textContent, /Не указывай пароли/);
  assert.equal(ru.section.querySelector("[role=status]").textContent, "Заметка хранится только в этом браузере.");
  const copyButton = ru.section.querySelector(".guide-notes-copy");
  const clear = ru.section.querySelector(".guide-notes-clear");
  assert.equal(copyButton.textContent, "Скопировать заметку");
  assert.equal(copyButton.disabled, true);
  assert.equal(clear.disabled, true);
  ru.field.value = "Pixel 8; уже перезапустил устройство";
  ru.field.dispatchEvent(new ru.window.Event("input", { bubbles: true }));
  assert.equal(ru.window.localStorage.getItem("techpomoshnik-guide-notes-5"), ru.field.value, "notes save locally on input");
  assert.equal(ru.section.querySelector(".guide-notes-count").textContent, `${ru.field.value.length}/1000`);
  assert.equal(clear.disabled, false);
  await new Promise(resolve => ru.window.setTimeout(resolve, 700));
  assert.equal(ru.section.querySelector("[role=status]").textContent, "Заметка сохранена на этом устройстве.");
  let copiedText = "";
  Object.defineProperty(ru.window.navigator, "clipboard", {
    configurable: true, value: { writeText: async value => { copiedText = value; } }
  });
  ru.window.isSecureContext = true;
  copyButton.click();
  await new Promise(resolve => ru.window.setTimeout(resolve, 0));
  assert.equal(copiedText, ru.field.value, "the user can copy a note to share it manually");
  assert.equal(ru.section.querySelector("[role=status]").textContent, "Заметка скопирована в буфер обмена.");
  ru.dom.window.close();

  const restored = boot({ initialNote: "Saved diagnostic detail" });
  assert.equal(restored.field.value, "Saved diagnostic detail", "saved notes are restored for the same guide");
  restored.section.querySelector(".guide-notes-clear").click();
  assert.equal(restored.field.value, "");
  assert.equal(restored.window.localStorage.getItem("techpomoshnik-guide-notes-5"), null, "clear removes the note from storage");
  assert.equal(restored.section.querySelector("[role=status]").textContent, "Заметка удалена.");
  assert.equal(restored.window.document.activeElement, restored.field, "focus returns to the notes field after clearing");
  restored.dom.window.close();

  const otherGuide = boot({ id: 6 });
  assert.equal(otherGuide.field.value, "", "notes are isolated by guide id");
  otherGuide.dom.window.close();

  const english = boot({ language: "en", initialNote: "Router model: AX3000" });
  assert.equal(english.section.querySelector("h2").textContent, "My notes for this guide");
  assert.equal(english.section.querySelector("label").textContent, "Private notes");
  assert.equal(english.section.querySelector(".guide-notes-copy").textContent, "Copy note");
  assert.equal(english.field.value, "Router model: AX3000");
  assert.match(english.section.textContent, /Do not enter passwords/);
  const externalValue = "Changed in another tab";
  english.window.localStorage.setItem("techpomoshnik-guide-notes-5", externalValue);
  english.window.dispatchEvent(new english.window.StorageEvent("storage", {
    key: "techpomoshnik-guide-notes-5", newValue: externalValue
  }));
  assert.equal(english.field.value, externalValue, "cross-tab updates refresh the note");
  assert.equal(english.section.querySelector("[role=status]").textContent, "Note updated in another tab.");
  english.window.dispatchEvent(new english.window.StorageEvent("storage", {
    key: "unrelated-key", newValue: "ignored"
  }));
  assert.equal(english.field.value, externalValue, "unrelated storage changes are ignored");
  english.dom.window.close();

  const android = boot({ native:true });
  assert.equal(android.section.querySelector("[role=status]").textContent,"Заметка хранится в приложении на этом устройстве.");
  android.dom.window.close();

  const blocked = boot({ blocked: true });
  assert.equal(blocked.section.querySelector("[role=status]").textContent, "Не удалось сохранить заметку в этом браузере.");
  blocked.field.value = "unsaved";
  blocked.field.dispatchEvent(new blocked.window.Event("input", { bubbles: true }));
  await new Promise(resolve => blocked.window.setTimeout(resolve, 700));
  assert.equal(blocked.section.querySelector("[role=status]").textContent, "Не удалось сохранить заметку в этом браузере.",
    "the note editor remains usable and explains blocked storage");
  blocked.section.querySelector(".guide-notes-copy").click();
  assert.equal(blocked.window.document.activeElement, blocked.field, "copy failure selects the note for manual copying");
  assert.equal(blocked.section.querySelector("[role=status]").textContent,
    "Не удалось скопировать автоматически. Выдели и скопируй заметку вручную.");
  blocked.dom.window.close();

  console.log("Guide notes tests pass localization, per-guide persistence, copy, clear, cross-tab sync and blocked-storage handling.");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
