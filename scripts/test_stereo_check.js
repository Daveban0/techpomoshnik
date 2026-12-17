"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const root = path.join(__dirname, "..");
const code = readFileSync(path.join(root, "stereo-check.js"), "utf8");

function setup(file, { unsupported = false, fail = false, pending = false } = {}) {
  const dom = new JSDOM(readFileSync(path.join(root, file), "utf8"), {
    pretendToBeVisual: true, runScripts: "outside-only"
  });
  const w = dom.window;
  const graph = [];
  let contexts = 0;
  let resolveResume;

  function node(type) {
    return {
      type,
      connect(next) { this.next = next; },
      disconnect() { this.disconnected = true; }
    };
  }

  class AudioContext {
    constructor() { contexts++; this.currentTime = 3; this.destination = node("destination"); }
    resume() {
      if (fail) return Promise.reject(Error("audio blocked"));
      this.state = "running";
      return pending ? new Promise(resolve => { resolveResume = resolve; }) : Promise.resolve();
    }
    close() { this.state = "closed"; return Promise.resolve(); }
    createOscillator() {
      const tone = {...node("tone"), frequency: {},
        start(at) { this.startsAt = at; }, stop(at) { this.stopsAt = at; }};
      graph.push(tone);
      return tone;
    }
    createGain() {
      const values = [];
      return {...node("gain"), values, gain: {
        setValueAtTime(value, at) { values.push([value, at]); },
        linearRampToValueAtTime(value, at) { values.push([value, at]); }
      }};
    }
    createStereoPanner() { return {...node("pan"), pan: {}}; }
  }
  if (!unsupported) w.AudioContext = AudioContext;
  w.eval(code);
  const panel = w.document.querySelector("[data-stereo-check]");
  return { w, panel, controls: [...panel.querySelectorAll("button")], graph,
    status: panel.querySelector("[role=status]"), contextCount: () => contexts,
    resolveResume: () => resolveResume() };
}

const tick = () => new Promise(resolve => setImmediate(resolve));
(async () => {
  for (const file of ["guide-06.html", "en/guide-06.html"]) {
    const {w, panel, controls, graph, status, contextCount} = setup(file);
    assert.equal(panel.hidden, false);
    assert.equal(contextCount(), 0, "Audio must not start before activating a button");

    for (const [index, control] of controls.entries()) {
      control.focus();
      control.click();
      controls[(index + 1) % controls.length].click();
      await tick();
      assert.equal(w.document.activeElement, control, "Playback must not move keyboard focus");
      assert.equal(graph.length, index + 1, "Tone clicks must not overlap");
      const tone = graph[index];
      assert.equal(tone.next.next.pan.value, index - 1);
      assert.equal(tone.next.next.next.type, "destination");
      assert.equal(tone.next.values[0][0], 0);
      assert.equal(tone.next.values.at(-1)[0], 0);
      assert.equal(Math.max(...tone.next.values.map(([value]) => value)), 0.035);
      assert.ok(tone.stopsAt - tone.startsAt < 1);
      assert.equal(status.textContent, control.dataset.playing);
      tone.onended();
      assert.equal(controls.some(button => button.hasAttribute("aria-disabled")), false);
      assert.equal(status.textContent, panel.dataset.finished);
      assert.ok(tone.disconnected && tone.next.disconnected && tone.next.next.disconnected);
    }
    assert.equal(contextCount(), 1);
    w.close();
  }

  const unavailable = setup("guide-06.html", { unsupported: true });
  assert.equal(unavailable.controls.every(button => button.disabled), true);
  assert.equal(unavailable.status.textContent, unavailable.panel.dataset.unsupported);
  unavailable.w.close();

  const failed = setup("en/guide-06.html", { fail: true });
  failed.controls[1].click();
  await tick();
  assert.equal(failed.status.textContent, failed.panel.dataset.failed);
  assert.equal(failed.controls.some(button => button.hasAttribute("aria-disabled")), false);
  failed.w.close();

  const navigated = setup("guide-06.html", { pending: true });
  navigated.controls[0].click();
  navigated.w.dispatchEvent(new navigated.w.Event("pagehide"));
  navigated.resolveResume();
  await tick();
  assert.equal(navigated.graph.length, 0, "A pending audio start must not play after navigation");
  navigated.w.close();
  console.log("Stereo check passes: all channels in both languages, focus, quiet playback, failure and cancellation.");
})().catch(error => { console.error(error); process.exitCode = 1; });
