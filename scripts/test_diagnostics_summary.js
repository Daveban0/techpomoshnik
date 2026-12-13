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

  const nativeCalls = [];
  assert.equal(await window.TechPomoshnikDiagnosticSummary.shareLink({ title: "Battery issue", text: "Open the checks", url: "https://daveban0.github.io/techpomoshnik/diagnostics.html?issue=battery" }, {
    nativeBridge: { shareDiagnostic(...args) { nativeCalls.push(args); } },
    navigator: { share() { throw new Error("native sharing should take precedence"); } }
  }), "shared", "Android uses its native diagnostic share sheet");
  assert.deepEqual(nativeCalls, [["Battery issue", "Open the checks", "https://daveban0.github.io/techpomoshnik/diagnostics.html?issue=battery"]]);

  let browserShare = null;
  assert.equal(await window.TechPomoshnikDiagnosticSummary.shareLink({ title: "Issue", text: "Open checks", url: "https://example.test/diagnostics.html" }, {
    navigator: { async share(data) { browserShare = data; } }
  }), "shared", "web browsers use the native browser share API");
  assert.equal(browserShare.title, "Issue");

  let clipboardText = "";
  assert.equal(await window.TechPomoshnikDiagnosticSummary.shareLink({ title: "Issue", text: "Open checks", url: "https://example.test/diagnostics.html", copyText: "Support summary\\nhttps://example.test/diagnostics.html" }, {
    navigator: { async share() { throw new Error("share unavailable"); } },
    clipboard: { async writeText(value) { clipboardText = value; } }, secureContext: true
  }), "copied", "clipboard is used when browser sharing is unavailable");
  assert.equal(clipboardText, "Support summary\\nhttps://example.test/diagnostics.html", "support summary fallback copies the summary and public link together");

  assert.equal(await window.TechPomoshnikDiagnosticSummary.shareLink({ title: "Issue", text: "Open checks", url: "https://example.test/diagnostics.html" }, {
    navigator: { async share() { const error = new Error("cancelled"); error.name = "AbortError"; throw error; } },
    clipboard: { async writeText() { throw new Error("must not copy after intentional cancel"); } }, secureContext: true
  }), "cancelled", "intentional dismissal is not treated as a failed share");
  assert.equal(await window.TechPomoshnikDiagnosticSummary.shareLink({ title: "Issue", text: "Open checks", url: "https://example.test/diagnostics.html" }, {}), "manual");
  console.log("Diagnostic support summary tests passed: privacy-safe formatting and Android, browser, clipboard and manual sharing paths.");
})().catch(error => { console.error(error); process.exitCode = 1; });
