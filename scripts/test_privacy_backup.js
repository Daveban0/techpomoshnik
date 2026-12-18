"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const root = path.join(__dirname, "..");
const code = fs.readFileSync(path.join(root, "privacy-backup.js"), "utf8");
const noteKey = id => `techpomoshnik-guide-notes-${id}`;
const checkKey = id => `techpomoshnik-guide-progress-${id}`;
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
  a.storage.setItem(checkKey(1), "[true,false]");
  a.storage.setItem(checkKey(2), "[false,true]");
  a.storage.setItem(checkKey(51), "[true]");
  a.get("create").click();
  assert.deepEqual(JSON.parse(a.get("output").value).checklists, []);
  a.get("include-checklists").checked = true;
  a.get("create").click();
  assert.equal(a.w.document.activeElement, a.get("output"));
  const text = a.get("output").value;
  const obj = JSON.parse(text);
  assert.equal(text.includes("private unbacked data"), false);
  assert.equal(obj.version, 2);
  assert.deepEqual(obj.checklists, [{id:1,checks:[true,false]}, {id:2,checks:[false,true]}]);
  b.storage.setItem(checkKey(2), "[true,true]");
  const old = setup(file);
  const {checklists, ...legacy} = obj;
  old.edit(JSON.stringify({...legacy, version: 1}));
  old.get("check").click();
  old.get("restore").click();
  assert.equal(old.storage.getItem(noteKey(1)), obj.notes[0].text);
  assert.equal(old.storage.getItem(checkKey(1)), null);
  old.w.close();
  assert.equal(obj.notes.length, 2);
  assert.equal(obj.savedGuides.length, 2);
  b.storage.setItem(noteKey(2), "Keep this local edit");
  b.storage.setItem(savedKey, JSON.stringify([{...favorite(2), savedAt: 777}, favorite(3)]));
  b.storage.setItem("other", "untouched");
  for (const bad of ["{", "x".repeat(400001), JSON.stringify({...obj, notes:[{id:51,text:"bad"}]}),
    ...[[{id:1,checks:[1]}],[{id:1,checks:[]}],[{id:1,checks:Array(51).fill(false)}],
      [{id:51,checks:[true]}],[obj.checklists[0],obj.checklists[0]]].map(checklists => JSON.stringify({...obj, checklists})),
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
  b.edit(text); b.get("check").click();
  assert.match(b.get("preview").textContent, /(?:checklists|списков отметок) — 1/);
  b.storage.setItem(checkKey(1), "[false,false]");
  b.get("restore").click();
  assert.equal(b.storage.getItem(noteKey(1)), null, "concurrent checklist changes require a new confirmation");
  b.storage.removeItem(checkKey(1));
  b.get("check").click(); b.get("restore").click();
  assert.equal(b.storage.getItem(checkKey(1)), "[true,false]");
  assert.equal(b.storage.getItem(checkKey(2)), "[true,true]");
  assert.equal(b.storage.getItem(noteKey(1)), obj.notes[0].text);
  assert.equal(b.storage.getItem(noteKey(2)), "Keep this local edit");
  assert.equal(b.storage.getItem("other"), "untouched");
  assert.deepEqual(JSON.parse(b.storage.getItem(savedKey)), [{...favorite(2), savedAt:777}, favorite(3), favorite(4), favorite(1)]);
  assert.equal(b.w.document.querySelector("img[src=x]"), null);
  b.get("check").click(); assert.equal(b.get("restore").disabled, true, "second import is a no-op");
  a.w.close(); b.w.close();
}
console.log("Bilingual backup round trip, rejection, preview, confirm, conflict handling and whitelist passed.");
