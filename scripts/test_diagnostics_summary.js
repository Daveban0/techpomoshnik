#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const window = {};
vm.runInNewContext(fs.readFileSync("diagnostics-summary.js", "utf8"), { window, Set });
const issue = {
  name: "An Android phone will not charge",
  steps: [{ title: "Check the power source" }, { title: "Inspect the cable" }],
  next: ["Try a known-good compatible charger.", "Contact official service if charging still fails."]
};
const labels = {
  title: "Troubleshooting summary",
  checks: "First checks",
  checked: "Checked",
  notChecked: "Not checked",
  followUp: "Next steps"
};
const summary = window.TechPomoshnikDiagnosticSummary.format(issue, new Set([0]), labels);
assert.match(summary, /Troubleshooting summary: An Android phone will not charge/);
assert.match(summary, /- Checked: Check the power source/);
assert.match(summary, /- Not checked: Inspect the cable/);
assert.match(summary, /Next steps\n- Try a known-good compatible charger\./);
assert.doesNotMatch(summary, /IMEI|serial number|email|password/i, "summary must not add personal or device identifiers");
assert.match(window.TechPomoshnikDiagnosticSummary.format(issue, [1], labels), /- Checked: Inspect the cable/);
(async () => {
  let copiedText = "";
  const clipboard = { async writeText(text) { copiedText = text; } };
  assert.equal(await window.TechPomoshnikDiagnosticSummary.copyToClipboard(summary, clipboard, true), true);
  assert.equal(copiedText, summary, "secure clipboard receives the generated summary");
  assert.equal(await window.TechPomoshnikDiagnosticSummary.copyToClipboard(summary, clipboard, false), false, "insecure contexts use the manual-copy fallback");
  assert.equal(await window.TechPomoshnikDiagnosticSummary.copyToClipboard(summary, { async writeText() { throw new Error("denied"); } }, true), false, "clipboard denial uses the manual-copy fallback");
  console.log("Diagnostic support summary tests passed: formatting, clipboard success, denial fallback and privacy-safe output.");
})().catch(error => { console.error(error); process.exitCode = 1; });
