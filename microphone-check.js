(function () {
  "use strict";
  const panel = document.querySelector("[data-mic-check]");
  if (!panel) return;
  const get = name => panel.querySelector("[data-mic-" + name + "]");
  const controls = get("controls"), start = get("start"), stop = get("stop");
  const fallback = get("unavailable"), status = get("status"), timer = get("timer");
  const bars = [...panel.querySelectorAll("[data-mic-segment]")];
  const native = !!document.querySelector('meta[name="techpomoshnik-native-app"]');
  const media = navigator.mediaDevices;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!window.isSecureContext || !media?.getUserMedia || !Audio) return;
  fallback.hidden = true;
  controls.hidden = false;
  const isEnglish = document.documentElement.lang === "en";
  const copy = isEnglish ? {
    ask: "Waiting for microphone permission…",
    ready: "Listening for up to 20 seconds. Say a few words.",
    live: "Signal detected. Try speaking more quietly to see how the meter responds.",
    yes: "Signal detected. The browser received sound, but this does not test its quality.",
    no: "No clear signal. Check that the selected microphone is not muted, then try again.",
    stopped: "Test cancelled. The microphone is off.",
    denied: "Microphone access was not allowed. Check this site’s permission in your browser and try again.",
    missing: "No microphone found. Connect a microphone or headset, then try again.",
    busy: "The microphone is unavailable. Close other apps using it and try again.",
    failed: "The microphone test could not start. Check your sound input settings and try again."
  } : {
    ask: "Ждём разрешение на доступ к микрофону…",
    ready: "Проверка идёт до 20 секунд. Скажи несколько слов.",
    live: "Сигнал есть. Попробуй говорить тише и смотри, как реагирует шкала.",
    yes: "Сигнал есть. Браузер получил звук, но тест не оценивает его качество.",
    no: "Чёткого сигнала нет. Проверь, выбран ли нужный микрофон и не выключен ли он.",
    stopped: "Проверка отменена. Микрофон выключен.",
    denied: "Нет доступа к микрофону. Проверь разрешение для сайта в браузере и попробуй снова.",
    missing: "Микрофон не найден. Подключи микрофон или гарнитуру и попробуй снова.",
    busy: "Микрофон недоступен. Закрой другие приложения, которые его используют, и попробуй снова.",
    failed: "Не удалось запустить проверку. Проверь настройки звукового входа и попробуй снова."
  };
  if (native) {
    copy.denied = isEnglish
      ? "Microphone access was not allowed. Check Android settings → Apps → Tech Helper → Permissions."
      : "Нет доступа к микрофону. Проверь «Настройки Android → Приложения → Техпомощник → Разрешения».";
    copy.yes = isEnglish
      ? "Signal detected. The app received sound, but this does not test its quality."
      : "Сигнал есть. Приложение получило звук, но тест не оценивает его качество.";
  }
  let active;
  const announce = key => { status.textContent = copy[key]; };
  const display = level => bars.forEach((bar, i) => bar.classList.toggle("lit", i < level));
  const release = stream => stream?.getTracks().forEach(track => track.stop());
  function finish(run, reason = "result", restoreFocus = false) {
    if (active !== run) return;
    active = undefined;
    window.clearInterval(run.interval);
    window.clearTimeout(run.limit);
    run.source?.disconnect();
    release(run.stream);
    if (run.audio && run.audio.state !== "closed") run.audio.close().catch(() => {});
    display(0);
    timer.hidden = true;
    const focusStop = document.activeElement === stop;
    start.hidden = false;
    stop.hidden = true;
    if (focusStop && restoreFocus) start.focus();
    announce(reason === "result" ? (run.heard ? "yes" : "no") : reason);
  }

  start.addEventListener("click", async event => {
    if (active || (native && !event.isTrusted)) return;
    document.dispatchEvent(new CustomEvent("techpomoshnik:media-start", { detail: "microphone" }));
    const run = { heard: false, frames: 0 };
    active = run;
    const focusStart = document.activeElement === start;
    start.hidden = true;
    stop.hidden = false;
    if (focusStart) stop.focus();
    announce("ask");
    try {
      // No audio output or recorder: the analyser only produces a transient level.
      run.audio = new Audio();
      // Call resume in the click so browsers that require a gesture allow it.
      const audioReady = run.audio.resume().then(() => true, () => false);
      const stream = await media.getUserMedia({ audio: true, video: false });
      if (active !== run) { release(stream); return; }
      run.stream = stream;
      if (document.hidden) { finish(run, "stopped"); return; }
      const track = stream.getAudioTracks()[0];
      if (!track || track.readyState === "ended") { finish(run, "missing", true); return; }
      track.addEventListener("ended", () => finish(run, "busy", true), { once: true });
      // Cap the capture time as soon as the browser returns a stream.
      const captureEnds = performance.now() + 20000;
      run.limit = window.setTimeout(() => finish(run, run.interval ? "result" : "failed", true), 20000);
      if (!await audioReady) { finish(run, "failed", true); return; }
      if (active !== run) return;
      const analyser = run.audio.createAnalyser();
      analyser.fftSize = 1024;
      run.source = run.audio.createMediaStreamSource(stream);
      run.source.connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      announce("ready");
      const updateTimer = () => {
        const seconds = Math.max(0, Math.ceil((captureEnds - performance.now()) / 1000));
        const label = seconds + (isEnglish ? " s" : " с");
        if (timer.textContent !== label) timer.textContent = label;
      };
      updateTimer();
      timer.hidden = false;
      run.interval = window.setInterval(() => {
        analyser.getFloatTimeDomainData(samples);
        let sum = 0;
        for (const sample of samples) sum += sample * sample;
        const rms = Math.sqrt(sum / samples.length);
        const db = 20 * Math.log10(Math.max(rms, 1e-6));
        display(Math.max(0, Math.min(bars.length, Math.ceil((db + 60) / 5))));
        run.frames = db > -48 && !track.muted ? run.frames + 1 : 0;
        updateTimer();
        if (run.frames >= 2 && !run.heard) { run.heard = true; announce("live"); }
      }, 65);
    } catch (error) {
      const reasons = { NotAllowedError: "denied", NotFoundError: "missing", NotReadableError: "busy" };
      finish(run, reasons[error?.name] || "failed", true);
    }
  });
  stop.addEventListener("click", () => {
    if (active) finish(active, active.interval ? "result" : "stopped", true);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && active) finish(active, "stopped");
  });
  const deactivate = () => { if (active) finish(active, "stopped"); };
  document.addEventListener("techpomoshnik:media-start", event => { if (event.detail === "camera") deactivate(); });
  document.addEventListener("techpomoshnik:media-background", deactivate);
  window.addEventListener("pagehide", deactivate);
  window.addEventListener("hashchange", deactivate);
})();
