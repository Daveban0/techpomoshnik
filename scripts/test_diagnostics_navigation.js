#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");

const source = fs.readFileSync("diagnostics-navigation.js", "utf8");
const key = "techpomoshnikDiagnosticsNavigation";
const waitForPop = window => new Promise(resolve => window.addEventListener("popstate", resolve, { once: true }));

(async () => {
  const dom = new JSDOM('<!doctype html><nav class="diagnostic-jumps"><a href="#input-test">Test</a><a href="#guided-check">Guided</a></nav><section id="guided-check"></section><section id="input-test"></section>', { url: "https://example.test/diagnostics.html#input-test", runScripts: "outside-only" });
  const { window } = dom;
  window.eval(source);
  const visited = [];
  const navigation = window.TechPomoshnikDiagnosticsNavigation.create("device", screen => visited.push(screen));
  const jump = id => window.document.querySelector('a[href="#' + id + '"]').click();
  const length = window.history.length;
  jump("guided-check");
  assert.equal(window.history.length, length, "jumping must not create an empty wizard entry");
  assert.equal(window.location.hash, "#guided-check");
  assert.equal(window.document.activeElement.id, "guided-check", "the jump moves keyboard focus");
  navigation.forward("issues");
  navigation.forward("detail");
  assert.equal(window.location.hash, "#guided-check", "following wizard steps keeps the current anchor");
  jump("input-test");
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
