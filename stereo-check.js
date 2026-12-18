(() => {
  "use strict";
  const panel = document.querySelector("[data-stereo-check]");
  if (!panel) return;

  const buttons = [...panel.querySelectorAll("[data-pan]")];
  const status = panel.querySelector("[role=status]");
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  let context;
  let current;
  panel.hidden = false;

  if (typeof AudioContext?.prototype.createStereoPanner !== "function") {
    buttons.forEach(button => { button.disabled = true; });
    status.textContent = panel.dataset.unsupported;
    return;
  }

  function finish(run, message) {
    if (run.tone) {
      run.tone.onended = null;
      run.tone.disconnect();
    }
    run.gain?.disconnect();
    run.pan?.disconnect();
    if (current !== run) return;
    current = undefined;
    buttons.forEach(button => button.removeAttribute("aria-disabled"));
    status.textContent = message;
  }

  async function play(button) {
    if (current) return;
    const run = {};
    current = run;
    buttons.forEach(control => control.setAttribute("aria-disabled", "true"));
    status.textContent = "";
    try {
      if (!context) context = new AudioContext();
      await context.resume();
      if (current !== run) return;
      if (context.state !== "running" || document.hidden) {
        finish(run, panel.dataset.failed);
        return;
      }

      run.tone = context.createOscillator();
      run.gain = context.createGain();
      run.pan = context.createStereoPanner();
      const start = context.currentTime;
      run.tone.frequency.value = 440;
      run.pan.pan.value = Number(button.dataset.pan);
      run.gain.gain.setValueAtTime(0, start);
      run.gain.gain.linearRampToValueAtTime(0.035, start + 0.08);
      run.gain.gain.setValueAtTime(0.035, start + 0.52);
      run.gain.gain.linearRampToValueAtTime(0, start + 0.66);
      run.tone.connect(run.gain);
      run.gain.connect(run.pan);
      run.pan.connect(context.destination);
      run.tone.onended = () => finish(run, panel.dataset.finished);
      run.tone.start(start);
      run.tone.stop(start + 0.66);
      status.textContent = button.dataset.playing;
    } catch {
      finish(run, panel.dataset.failed);
    }
  }

  buttons.forEach(button => button.addEventListener("click", () => { void play(button); }));
  window.addEventListener("pagehide", () => {
    if (current) {
      const run = current;
      if (run.tone) {
        try { run.tone.stop(); } catch { /* Already stopped. */ }
      }
      finish(run, "");
    }
    if (context) {
      void context.close().catch(() => {});
      context = undefined;
    }
  });
})();
