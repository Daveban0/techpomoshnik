"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const root = path.join(__dirname, "..");
const code = fs.readFileSync(path.join(root, "privacy-backup.js"), "utf8");
const noteKey = "techpomoshnik-guide-notes-1";

for (const prefix of ["", "en/"]) {
  const page = fs.readFileSync(path.join(root, prefix, "privacy.html"), "utf8")
    .replace("</head>", '<meta name="techpomoshnik-native-app" content="true"></head>');
  const setup = native => {
    const {window:w} = new JSDOM(page, {url:"https://appassets.androidplatform.net/assets/site/" + prefix + "privacy.html", runScripts:"outside-only"});
    const requests = [];
    if (native) w.TechPomoshnikBackup = {postMessage: value => requests.push(value)};
    const get = name => w.document.querySelector("[data-backup-" + name + "]");
    const reply = (id,result,text) => w.TechPomoshnikBackup.onmessage({data:JSON.stringify({id,result,text})});
    w.eval(code);
    return {w, get, requests, reply};
  };
  const old = setup(false);
  assert.equal(old.get("native-actions").hidden, true);
  assert.ok(old.get("create")); // copy/paste retains support on older WebViews
  old.w.close();
  const app = setup(true);
  assert.equal(app.get("native-actions").hidden, false);
  assert.equal(app.get("file-controls").hidden, true);
  const a = app.get, storage = app.w.localStorage;
  storage.setItem(noteKey, "Локальный исходный текст");
  a("native-save").click();
  assert.equal(a("native-open").disabled, true, "one picker request at a time");
  a("native-open").click();
  assert.equal(app.requests.length, 1);
  assert.match(app.requests[0], /^save:1:/);
  assert.equal(JSON.parse(app.requests[0].slice(7)).notes[0].text, storage.getItem(noteKey));
  app.reply("99","saved");
  assert.equal(a("native-open").disabled, true, "unknown request identifier ignored");
  app.reply("1","saved");
  assert.equal(a("native-open").disabled, false);
  assert.match(a("status").textContent, /(?:saved|сохранён)/);
  a("native-open").click();
  assert.equal(app.requests[1], "open:2:");
  const text = JSON.stringify({format:"techpomoshnik-guide-backup",version:2,notes:[
    { id:1, text:"Do not overwrite" }, { id:2, text:"<img src=x onerror=alert(1)> ✨" }
  ],savedGuides:[],checklists:[]});
  app.reply("2","opened",text);
  assert.equal(a("input").value, text);
  assert.equal(storage.getItem("techpomoshnik-guide-notes-2"), null, "selection only prepares a preview");
  a("restore").click();
  assert.equal(storage.getItem("techpomoshnik-guide-notes-2"), "<img src=x onerror=alert(1)> ✨");
  assert.equal(storage.getItem(noteKey), "Локальный исходный текст");
  assert.equal(app.w.document.querySelector("img[src=x]"), null);
  a("native-open").click();
  app.reply("3","cancel");
  assert.equal(a("native-open").disabled, false);
  assert.equal(a("input").value, text);
  a("native-open").click();
  a("input").value="User changed this";
  a("input").dispatchEvent(new app.w.Event("input"));
  app.reply("4","opened",text);
  assert.equal(a("input").value, "User changed this", "delayed file result cannot overwrite a manual edit");
  a("native-open").click();
  app.reply("5","opened","x".repeat(400001));
  assert.equal(a("restore").disabled, true);
  assert.equal(a("input").value, "User changed this");
  app.w.close();
}
console.log("Native file bridge passed request, cancellation, preview/confirm, conflict and legacy checks in both languages.");
