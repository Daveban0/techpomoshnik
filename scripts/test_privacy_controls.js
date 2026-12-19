"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const root = path.join(__dirname, "..");
const code = readFileSync(path.join(root, "privacy-controls.js"), "utf8");

for (const locale of ["", "en/"]) {
  const { window } = new JSDOM(readFileSync(path.join(root, locale, "privacy.html"), "utf8"), {
    url: "https://example.test/techpomoshnik/" + locale + "privacy.html#local-data", runScripts: "outside-only"
  });
  const doc = window.document;
  const local = window.localStorage, session = window.sessionStorage;
  const controls = doc.querySelector("[data-privacy-controls]");
  const form = controls.querySelector("form");
  const button = form.querySelector("button");
  const status = controls.querySelector("[role=status]");
  const checked = [...form.querySelectorAll("input")];
  const value = "example data";
  const fill = (storage, keys) => keys.forEach(key => storage.setItem(key, value));
  const history = "techpomoshnik-recent-guides";
  const saved = ["techpomoshnik-saved-guides","techpomoshnik-apps-shortlist-v1"];
  const work = ["techpomoshnik-guide-notes-1", "techpomoshnik-guide-notes-50", "techpomoshnik-guide-progress-18","techpomoshnik-guide-notes-100","techpomoshnik-guide-progress-101"];
  const settings = ["techpomoshnik-theme","techpomoshnik-text-size"];
  const unrelated = ["sibling-site-key", "techpomoshnik-not-a-known-key", "techpomoshnik-guide-notes-500","techpomoshnik-guide-notes-003"];
  const diag = ["techpomoshnik-diagnostics-v1-ru", "techpomoshnik-diagnostics-v1-en"];
  const caseKey="techpomoshnik-cases-v1", draftKey="techpomoshnik-case-draft-v1";
  fill(local,[history,...saved,...work,...settings,caseKey,...unrelated]);
  fill(session,[...diag,draftKey,"unrelated-session"]);
  window.eval(code);
  assert.equal(controls.hidden,false);
  assert.equal(button.disabled,true,"Nothing is preselected");
  form.dispatchEvent(new window.Event("submit",{bubbles:true,cancelable:true}));
  assert.equal(local.getItem(history),value,"An empty submit does nothing");
  checked[0].click();
  assert.equal(button.disabled,false);
  button.focus();
  button.click();
  assert.equal(local.getItem(history),null);
  for (const key of [...saved,...work,...settings,...unrelated]) assert.equal(local.getItem(key),value,key);
  for (const key of [...diag,draftKey]) assert.equal(session.getItem(key),value);
  assert.equal(local.getItem(caseKey),value);
  assert.equal(doc.activeElement,checked[0],"Success restores keyboard focus");
  assert.equal(button.disabled,true);
  assert.match(status.textContent,locale?/deleted/:/удалены/);
  form.querySelector("[data-erase=cases]").click();
  button.click();
  assert.equal(local.getItem(caseKey),null); assert.equal(session.getItem(draftKey),null);
  for (const key of [...saved,...work,...settings,...unrelated]) assert.equal(local.getItem(key),value,key);
  checked.slice(1).filter(check=>check.dataset.erase!=="cases").forEach(check=>check.click());
  button.click();
  for (const key of [...saved,...work,...settings]) assert.equal(local.getItem(key),null,key);
  for (const key of diag) assert.equal(session.getItem(key),null,key);
  for (const key of unrelated) assert.equal(local.getItem(key),value,key);
  assert.equal(session.getItem("unrelated-session"),value);
  checked[0].click();
  button.click();
  assert.match(status.textContent,locale?/no saved data/:/не было/);
  Object.defineProperty(window,"localStorage",{get(){throw new Error("blocked")}});
  checked[1].click();
  button.click();
  assert.match(status.textContent,locale?/Could not finish/:/Не удалось/);
  assert.equal(checked[1].checked,true,"Failed selections stay visible");
  window.close();
}
console.log("Bilingual privacy controls pass selected deletion, unrelated key preservation, empty selection, focus and storage errors.");
