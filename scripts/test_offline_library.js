#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("service-worker.js", "utf8");

async function exerciseWorker(failingPath = "") {
  const listeners = {};
  const stored = new Map();
  const requested = [];
  const messages = [];
  const self = {
    registration: { scope: "https://example.test/techpomoshnik/" },
    addEventListener(name, callback) { listeners[name] = callback; },
    skipWaiting() {},
    clients: { claim() {} }
  };
  const caches = {
    async open(name) {
      return {
        async put(key, response) { stored.set(`${name}:${key}`, response); },
        async match(key) { return stored.get(`${name}:${key}`); }
      };
    },
    async keys() { return []; },
    async delete() { return true; }
  };
  const fetch = async url => {
    requested.push(String(url));
    const failed = Boolean(failingPath) && String(url).endsWith(failingPath);
    return { ok: !failed, type: "basic", clone() { return this; } };
  };
  vm.runInNewContext(source, { self, caches, fetch, URL, Promise, Array });
  let task;
  listeners.message({
    data: { type: "CACHE_OFFLINE_GUIDES" },
    ports: [{ postMessage(message) { messages.push(message); } }],
    waitUntil(promise) { task = promise; }
  });
  await task;
  return { stored, requested, messages };
}

(async () => {
  const result = await exerciseWorker();
  const complete = result.messages.find(message => message.type === "offline-guides-complete");
  assert.equal(complete.total, 112, "the offline pack includes 100 guides and 12 reference/tool pages");
  assert.equal(complete.cached, 112);
  assert.equal(complete.failed, 0);
  assert.equal(result.requested.length, 112);
  assert.ok(result.requested.includes("https://example.test/techpomoshnik/guide-30.html"));
  assert.ok(result.requested.includes("https://example.test/techpomoshnik/guide-31.html"));
  assert.ok(result.requested.includes("https://example.test/techpomoshnik/en/guide-50.html"));
  assert.ok(result.requested.includes("https://example.test/techpomoshnik/en/devices.html"));
  assert.ok(result.messages.some(message => message.type === "offline-guides-progress" && message.done === 112));

  const partial = await exerciseWorker("en/guide-03.html");
  const partialDone = partial.messages.find(message => message.type === "offline-guides-complete");
  assert.equal(partialDone.cached, 111);
  assert.equal(partialDone.failed, 1, "a failed page is reported while the remaining library is still cached");
  console.log("Offline guide library tests passed: all 112 target pages, progress updates, and partial-download reporting.");
})().catch(error => { console.error(error); process.exitCode = 1; });
