"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const root = path.join(__dirname, "..");
const code = readFileSync(path.join(root, "microphone-check.js"), "utf8");
const step = () => new Promise(resolve => setImmediate(resolve));

async function test(locale) {
  const { window } = new JSDOM(readFileSync(path.join(root, locale, "diagnostics.html"), "utf8"), {
    url: "https://example.test/techpomoshnik/" + locale + "diagnostics.html", runScripts: "outside-only", pretendToBeVisual: true
  });
  const doc = window.document;
  const get = name => doc.querySelector("[data-mic-" + name + "]");
  const status = () => get("status").textContent;
  const buttons = ["start", "stop"];
  let requests = 0, requestsResolve, requestsReject, level = 0.1, draws, limit, stops = 0, contextsClosed = 0;
  Object.defineProperty(window, "isSecureContext", { value: true });
  Object.defineProperty(window.navigator, "mediaDevices", {
    value: { getUserMedia(options) {
      assert.equal(options.audio, true);
      assert.equal(options.video, false);
      requests++;
      return new Promise((resolve, reject) => { requestsResolve = resolve; requestsReject = reject; });
    }}
  });
  window.AudioContext = class {
    resume() { return Promise.resolve(); }
    close() { contextsClosed++; return Promise.resolve(); }
    createAnalyser() { return { getFloatTimeDomainData(samples) { samples.fill(level); } }; }
    createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
  };
  window.setInterval = fn => { draws = fn; return 42; };
  window.clearInterval = () => { draws = null; };
  window.setTimeout = (fn, ms) => { assert.equal(ms, 20000); limit = fn; return 43; };
  window.clearTimeout = () => { limit = null; };
  const makeStream = () => {
    const track = new window.EventTarget();
    track.stop = () => { stops++; };
    return { getTracks: () => [track], getAudioTracks: () => [track] };
  };
  const lit = () => doc.querySelectorAll("[data-mic-segment].lit").length;

  const meta = doc.createElement("meta");
  meta.name = "techpomoshnik-native-app";
  doc.head.append(meta);
  window.eval(code);
  assert.equal(get("controls").hidden, true, "Native shell provides the fallback");
  assert.equal(get("unavailable").hidden, false);
  meta.remove();
  window.eval(code);
  assert.equal(get("controls").hidden, false);
  assert.equal(get("unavailable").hidden, true);
  assert.equal(requests, 0, "Opening the page never requests permission");

  get("start").focus();
  get("start").click();
  assert.equal(doc.activeElement, get("stop"));
  get("stop").click();
  assert.equal(doc.activeElement, get("start"));
  requestsResolve(makeStream());
  await step();
  assert.equal(stops, 1, "A late stream after cancellation is released");
  assert.equal(contextsClosed, 1);

  get("start").click();
  requestsReject({ name: "NotAllowedError" });
  await step();
  assert.match(status(), locale ? /not allowed/ : /Нет доступа/);
  assert.equal(get("start").hidden, false);
  get("start").click();
  requestsReject({ name: "NotFoundError" });
  await step();
  assert.match(status(), locale ? /No microphone/ : /не найден/);

  get("start").click();
  requestsResolve(makeStream());
  await step();
  draws(); draws();
  assert.ok(lit() >= 5, "A live signal illuminates the meter");
  get("stop").click();
  assert.match(status(), locale ? /Signal detected/ : /Сигнал есть/);
  assert.equal(stops, 2);
  assert.equal(lit(), 0);

  get("start").click();
  requestsResolve(makeStream());
  await step();
  level = 0;
  draws(); draws();
  limit();
  assert.equal(stops, 3, "The timer stops capture even if the user does nothing");
  assert.match(status(), locale ? /No clear signal/ : /сигнала нет/);

  get("start").click();
  requestsResolve(makeStream());
  await step();
  Object.defineProperty(doc, "hidden", { value: true });
  doc.dispatchEvent(new window.Event("visibilitychange"));
  assert.equal(stops, 4, "Switching tabs releases the microphone");
  assert.equal(draws, null);
  assert.equal(limit, null);
  assert.deepEqual(buttons.map(name => get(name).hidden), [false, true]);
  assert.equal(window.localStorage.length, 0);
  assert.equal(window.sessionStorage.length, 0);
  window.close();
}

Promise.all(["", "en"].map(test)).then(() => console.log("Bilingual microphone permission, live meter, results, timeout and cleanup pass.")).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
