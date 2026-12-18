"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const root = path.join(__dirname, "..");
const code = fs.readFileSync(path.join(root, "privacy-backup.js"), "utf8");
const noteKey = id => `techpomoshnik-guide-notes-${id}`;
const savedKey = "techpomoshnik-saved-guides";
const favorite = id => ({ id, ruTitle: "Тест", enTitle: "Test", savedAt: 123 });
const setup = file => {
  const dom = new JSDOM(fs.readFileSync(path.join(root, file), "utf8"), {
    url: `https://test.invalid/${file}`, runScripts: "outside-only"
  });
  const w = dom.window;
  const get = name => w.document.querySelector(`[data-backup-${name}]`);
  const edit = text => { get("input").value = text; get("input").dispatchEvent(new w.Event("input")); };
  w.eval(code);
  assert.equal(w.document.querySelector("[data-guide-backup]").hidden, false);
  return { w, get, edit, storage: w.localStorage };
};
for (const file of ["privacy.html", "en/privacy.html"]) {
  const a = setup(file), b = setup(file);
  a.storage.setItem(noteKey(1), "<img src=x onerror=alert(1)>\nстрока");
  a.storage.setItem(noteKey(2), "Portable note");
  a.storage.setItem(savedKey, JSON.stringify([favorite(1), favorite(2)]));
  a.storage.setItem("other", "private unbacked data");
  a.get("create").click();
  assert.equal(a.w.document.activeElement, a.get("output"));
  const text = a.get("output").value;
  const obj = JSON.parse(text);
  assert.equal(text.includes("private unbacked data"), false);
  assert.equal(obj.notes.length, 2);
  assert.equal(obj.savedGuides.length, 2);
  b.storage.setItem(noteKey(2), "Keep this local edit");
  b.storage.setItem(savedKey, JSON.stringify([{...favorite(2), savedAt: 777}, favorite(3)]));
  b.storage.setItem("other", "untouched");
  for (const bad of ["{", "x".repeat(400001), JSON.stringify({...obj, notes:[{id:51,text:"bad"}]}),
    JSON.stringify({...obj, notes:[obj.notes[0],obj.notes[0]]}), JSON.stringify({...obj, settings:{}})]) {
    b.edit(bad);
    b.get("check").click();
    assert.equal(b.get("restore").disabled, true);
    assert.ok(b.get("status").textContent);
  }
  b.edit(text); b.get("check").click();
  assert.equal(b.storage.getItem(noteKey(1)), null);
  assert.equal(b.get("restore").disabled, false);
  b.storage.setItem(savedKey, JSON.stringify([{...favorite(2), savedAt:777}, favorite(3), favorite(4)]));
  b.get("restore").click();
  assert.equal(b.storage.getItem(noteKey(1)), null, "changed local data requires a new confirmation");
  b.edit("{}");
  assert.equal(b.get("restore").disabled, true);
  b.edit(text); b.get("check").click(); b.get("restore").click();
  assert.equal(b.storage.getItem(noteKey(1)), obj.notes[0].text);
  assert.equal(b.storage.getItem(noteKey(2)), "Keep this local edit");
  assert.equal(b.storage.getItem("other"), "untouched");
  assert.deepEqual(JSON.parse(b.storage.getItem(savedKey)), [{...favorite(2), savedAt:777}, favorite(3), favorite(4), favorite(1)]);
  assert.equal(b.w.document.querySelector("img[src=x]"), null);
  b.get("check").click(); assert.equal(b.get("restore").disabled, true, "second import is a no-op");
  a.w.close(); b.w.close();
}
console.log("Bilingual backup round trip, rejection, preview, confirm, conflict handling and whitelist passed.");
