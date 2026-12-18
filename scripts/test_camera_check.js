"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const root = path.join(__dirname, "..");
const code = readFileSync(path.join(root, "camera-check.js"), "utf8");
const step = () => new Promise(resolve => setImmediate(resolve));

async function test(locale) {
  const { window } = new JSDOM(readFileSync(path.join(root, locale, "diagnostics.html"), "utf8"), {
    url: "https://example.test/techpomoshnik/" + locale + "diagnostics.html", runScripts: "outside-only", pretendToBeVisual: true
  });
  const doc = window.document;
  const get = label => doc.querySelector("[data-camera-" + label + "]");
  const video = get("video");
  let requests = 0, latest, resolveRequest, rejectRequest, stopCount = 0, finishTimer, playError;
  Object.defineProperty(window, "isSecureContext", { value: true });
  Object.defineProperty(window.navigator, "mediaDevices", {
    value: {
      getSupportedConstraints: () => ({ facingMode: true }),
      getUserMedia(details) {
        requests++;
        assert.equal(details.audio, false, "Never requests microphone access");
        latest = details;
        return new Promise((resolve, reject) => {resolveRequest = resolve; rejectRequest = reject;});
      }
    }
  });
  const fixture = () => {
    const track = new window.EventTarget();
    track.stop = () => { stopCount++; };
    const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
    return {stream, track};
  };
  Object.defineProperties(video, {
    videoWidth: {value: 640}, videoHeight: {value: 480},
    play: {value: () => playError ? Promise.reject(new Error("playback")) : Promise.resolve()}
  });
  window.setTimeout = (callback, ms) => { assert.equal(ms,30000); finishTimer = callback; return 123; };
  window.clearTimeout = () => { finishTimer = null; };

  window.eval(code);
  assert.equal(get("controls").hidden, false);
  assert.equal(requests, 0, "Opening page does not request the camera");

  get("start").focus();
  get("start").click();
  assert.equal(doc.activeElement, get("stop"));
  const stale = fixture();
  get("stop").click();
  resolveRequest(stale.stream);
  await step();
  assert.equal(stopCount, 1, "Late permission result is released");
  assert.equal(video.srcObject, null);
  assert.equal(doc.activeElement, get("start"));

  get("start").click();
  assert.equal(latest.video, true, "The browser can choose a default camera");
  rejectRequest({name:"NotAllowedError"});
  await step();
  assert.match(get("status").textContent,locale?/not allowed/:/не разрешён/);

  get("lens").value = "environment";
  get("start").click();
  assert.equal(latest.video.facingMode.exact,"environment");
  rejectRequest({name:"OverconstrainedError"});
  await step();
  assert.match(get("status").textContent,locale?/not found/:/не найдена/);

  get("lens").value = "user";
  get("start").click();
  const live = fixture();
  resolveRequest(live.stream);
  await step();
  assert.equal(video.srcObject, live.stream);
  assert.equal(get("preview").hidden, false);
  assert.equal(get("size").textContent, "640 × 480");
  assert.equal(get("timer").hidden, false);
  assert.match(get("timer").textContent, /^30 /);
  finishTimer();
  assert.equal(stopCount, 2, "Time limit releases stream");
  assert.equal(get("timer").hidden, true);
  assert.equal(get("preview").hidden, true);
  assert.equal(video.srcObject, null);
  assert.equal(get("size").textContent, "");

  get("start").click();
  playError = true;
  resolveRequest(fixture().stream);
  await step();
  assert.equal(stopCount, 3, "Playback failures release the stream");
  assert.match(get("status").textContent,locale?/did not open/:/Не удалось/);

  get("start").click();
  playError = false;
  const ending = fixture();
  resolveRequest(ending.stream);
  await step();
  ending.track.dispatchEvent(new window.Event("ended"));
  assert.equal(stopCount, 4);
  assert.match(get("status").textContent,locale?/Video input stopped/:/Изображение пропало/);

  get("start").click();
  resolveRequest(fixture().stream);
  await step();
  doc.dispatchEvent(new window.CustomEvent("techpomoshnik:media-start", {detail:"microphone"}));
  assert.equal(stopCount, 5, "Starting the microphone stops the camera");
  get("start").click();
  resolveRequest(fixture().stream);
  await step();
  Object.defineProperty(doc, "hidden", {value:true});
  doc.dispatchEvent(new window.Event("visibilitychange"));
  assert.equal(stopCount, 6, "Switching tabs releases the camera");
  assert.equal(window.localStorage.length,0);
  assert.equal(window.sessionStorage.length,0);
  window.close();
}

Promise.all(["", "en"].map(test)).then(() => console.log("Camera checks pass in both languages: opt-in, no audio, errors, late permission, timer and cleanup.")).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
