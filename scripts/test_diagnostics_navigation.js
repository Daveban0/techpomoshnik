#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");

const source = fs.readFileSync("diagnostics-navigation.js", "utf8");
const key = "techpomoshnikDiagnosticsNavigation";
const waitForPop = window => new Promise(resolve => window.addEventListener("popstate", resolve, { once: true }));

(async () => {
  const dom = new JSDOM("<!doctype html>", { url: "https://example.test/diagnostics.html", runScripts: "outside-only" });
  const { window } = dom;
  window.eval(source);
  const visited = [];
  const navigation = window.TechPomoshnikDiagnosticsNavigation.create("device", screen => visited.push(screen));
  navigation.forward("issues");
  navigation.forward("detail");
  assert.deepEqual(Array.from(window.history.state[key].stack), ["device", "issues", "detail"]);

  let popped = waitForPop(window);
  navigation.back("issues");
  await popped;
  assert.equal(visited.at(-1), "issues", "the explicit Back action and browser Back restore the previous wizard step");
  assert.deepEqual(Array.from(window.history.state[key].stack), ["device", "issues"]);

  window.history.forward();
  await waitForPop(window);
  assert.equal(visited.at(-1), "detail", "browser Forward restores the next wizard screen");

  popped = waitForPop(window);
  navigation.reset();
  await popped;
  assert.equal(visited.at(-1), "device", "restart returns to the root of the diagnostic history");
  assert.deepEqual(Array.from(window.history.state[key].stack), ["device"]);

  navigation.forward("issues");
  const direct = window.TechPomoshnikDiagnosticsNavigation.create("detail", screen => visited.push(`direct:${screen}`));
  direct.back("issues");
  assert.equal(visited.at(-1), "direct:issues", "a restored deep link can go back without leaving the diagnostics page");
  assert.deepEqual(Array.from(window.history.state[key].stack), ["issues"]);

  dom.window.close();
  console.log("Diagnostic navigation tests passed: browser and Android back-stack steps, forward navigation, restart reset, and restored deep links.");
})().catch(error => { console.error(error); process.exitCode = 1; });
