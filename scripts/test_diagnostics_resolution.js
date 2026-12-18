"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");

function boot(prefix, suffix, saved) {
  const { window } = new JSDOM(fs.readFileSync(prefix + "diagnostics.html", "utf8"), {
    url: "https://example.test/techpomoshnik/" + prefix + "diagnostics.html" + suffix,
    runScripts: "outside-only", pretendToBeVisual: true
  });
  const doc = window.document;
  window.matchMedia = () => ({ matches: true, addEventListener() {} });
  const key = "techpomoshnik-diagnostics-v1-" + doc.documentElement.lang;
  if (saved) window.sessionStorage.setItem(key, saved);
  for (const asset of ["site-theme.js","diagnostics-progress.js","diagnostics-navigation.js","diagnostics-summary.js","smart-search.js"]) {
    window.eval(fs.readFileSync(asset, "utf8"));
  }
  window.eval([...doc.scripts].find(s => s.textContent.includes("const data=")).textContent);
  return { window, doc, key };
}
(async () => {
  for (const prefix of ["", "en/"]) {
    const { window, doc, key } = boot(prefix, "?device=Android&issue=phone-startup");
    const step = doc.querySelector("#diag-step-1");
    assert.ok(step);
    assert.ok(doc.getElementById("detail-title").textContent.match(prefix ? /turn on/ : /не включается/));
    step.click();
    doc.getElementById("solved").click();
    const select = doc.getElementById("done-step");
    assert.equal(doc.activeElement.id, "done-title");
    assert.deepEqual([...select.options].map(x => x.value), ["", "1"]);
    select.value = "1";
    select.dispatchEvent(new window.Event("change", { bubbles:true }));
    const saved = window.sessionStorage.getItem(key);
    assert.equal(JSON.parse(saved).resolvedStep, 1);
    doc.getElementById("done-copy").click();
    await new Promise(resolve => setImmediate(resolve));
    const text = doc.getElementById("done-text");
    assert.ok(text.value.includes(select.selectedOptions[0].textContent));
    assert.match(text.value, prefix ? /Problem solved\nWhat helped:/ : /Проблема решена\nЧто помогло:/);
    assert.equal(doc.activeElement, text);
    assert.equal(window.localStorage.length, 0);
    assert.equal(window.location.search, "", "selection never enters the URL");
    window.close();

    const reloaded = boot(prefix, "", saved);
    assert.equal(reloaded.doc.getElementById("done-screen").hidden, false);
    assert.equal(reloaded.doc.getElementById("done-step").value, "1");
    reloaded.doc.getElementById("done-back").click();
    assert.equal(reloaded.doc.getElementById("detail-screen").hidden, false);
    reloaded.doc.getElementById("diag-step-1").click();
    reloaded.doc.getElementById("solved").click();
    assert.equal(reloaded.doc.getElementById("done-resolution").hidden, true);
    assert.equal(JSON.parse(reloaded.window.sessionStorage.getItem(key)).resolvedStep, null);
    reloaded.window.close();
  }
  console.log("Resolved diagnostics: checked steps, optional outcome, same-tab reload, undo and private copy fallback pass in both languages.");
})().catch(err => { console.error(err); process.exitCode = 1; });
