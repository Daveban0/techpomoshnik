"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const root = path.join(__dirname, "..");
const code = fs.readFileSync(path.join(root, "privacy-backup.js"), "utf8");
const step = () => new Promise(resolve => setImmediate(resolve));

async function test(locale) {
  const {window:w} = new JSDOM(fs.readFileSync(path.join(root, locale, "privacy.html"), "utf8"), {
    url: "https://example.test/techpomoshnik/" + locale + "privacy.html", runScripts:"outside-only"
  });
  const doc = w.document;
  const get = name => doc.querySelector("[data-backup-" + name + "]");
  let data, selected, asked, reads = 0;
  Object.defineProperty(get("file"), "files", {get: () => selected ? [selected] : []});
  w.File.prototype.text = () => Promise.resolve("");
  w.URL.createObjectURL = blob => {data = blob;return "blob:https://example.test/backup";};
  w.URL.revokeObjectURL = () => {};
  w.setTimeout = fn => { fn();return 1; };
  w.HTMLAnchorElement.prototype.click = function () { asked=this.download; };
  w.eval(code);
  w.localStorage.setItem("techpomoshnik-guide-notes-3","Export test only");
  get("download").click();
  assert.equal(asked,"techpomoshnik-backup.json");
  assert.equal(data.type,"application/json;charset=utf-8");
  selected = {size:400000*4+1,text:async()=>{reads++;return "";}};
  get("file").dispatchEvent(new w.Event("change"));
  assert.equal(reads,0,"Oversized files are rejected before reading");
  const content = "\uFEFF" + JSON.stringify({
    format:"techpomoshnik-guide-backup",version:2,notes:[{id:3,text:"Cannot overwrite"},{id:4,text:"New item"}],savedGuides:[],checklists:[{id:5,checks:[true,false]}]
  });
  selected = {size:content.length,text:async()=>{reads++;return content;}};
  get("file").dispatchEvent(new w.Event("change"));
  await step();
  assert.equal(reads,1);
  assert.equal(w.localStorage.getItem("techpomoshnik-guide-progress-5"),null);
  assert.equal(get("restore").disabled,false);
  get("restore").click();
  assert.equal(w.localStorage.getItem("techpomoshnik-guide-notes-3"),"Export test only");
  assert.equal(w.localStorage.getItem("techpomoshnik-guide-notes-4"),"New item");
  assert.equal(w.localStorage.getItem("techpomoshnik-guide-progress-5"),"[true,false]");
  w.close();
}

Promise.all(["","en/"].map(test)).then(()=>console.log("JSON backups pass named download, size check before local read, BOM handling and manual merge.")).catch(error=>{
  console.error(error);process.exitCode=1;
});
