(() => {
  "use strict";
  const panel = document.querySelector("[data-camera-check]");
  if (!panel) return;
  const get = name => panel.querySelector("[data-camera-" + name + "]");
  const media = navigator.mediaDevices;
  if (!window.isSecureContext || !media?.getUserMedia || document.querySelector('meta[name="techpomoshnik-native-app"]')) return;

  const start = get("start"), stop = get("stop"), choice = get("choice");
  const controls = get("controls"), preview = get("preview"), video = get("video");
  const status = get("status"), size = get("size"), lens = get("lens");
  const texts = document.documentElement.lang === "en" ? {
    waiting: "Waiting for camera permission…",
    connecting: "Opening the preview…",
    ready: "Video preview is on. The test lasts up to 30 seconds.",
    stopped: "Preview stopped. The camera is off.",
    timeout: "The test is over. The camera is off.",
    denied: "Camera access was not allowed. Check this site’s camera permission in your browser.",
    missing: "This camera was not found. Try the default camera or connect a webcam.",
    busy: "The camera is unavailable. Close other apps using it and try again.",
    lost: "Video input stopped. Reconnect your camera and try again.",
    failed: "The preview did not open. Try the default camera or check your device settings."
  } : {
    waiting: "Ждём разрешение на доступ к камере…",
    connecting: "Открываем предпросмотр…",
    ready: "Предпросмотр включён. Тест длится до 30 секунд.",
    stopped: "Предпросмотр остановлен. Камера выключена.",
    timeout: "Проверка завершена. Камера выключена.",
    denied: "Доступ к камере не разрешён. Проверь разрешение для сайта в браузере.",
    missing: "Камера не найдена. Выбери «По умолчанию» или подключи веб-камеру.",
    busy: "Камера недоступна. Закрой другие приложения, которые её используют, и попробуй снова.",
    lost: "Изображение пропало. Подключи камеру заново и повтори проверку.",
    failed: "Не удалось открыть предпросмотр. Попробуй камеру по умолчанию или проверь настройки устройства."
  };
  let active;
  const release = stream => stream?.getTracks().forEach(track => track.stop());
  const announce = key => { status.textContent = texts[key]; };
  const showSize = () => {
    if (!active?.playing || !video.videoWidth || !video.videoHeight) return;
    size.textContent = video.videoWidth + " × " + video.videoHeight;
  };
  function finish(run, reason, restoreFocus = false) {
    if (run !== active) return;
    active = undefined;
    window.clearTimeout(run.limit);
    release(run.stream);
    video.srcObject = null; // No paused frame is left on the page.
    size.textContent = "";
    preview.hidden = true;
    const wasFocused = document.activeElement === stop;
    start.hidden = false;
    stop.hidden = true;
    lens.disabled = false;
    if (wasFocused && restoreFocus) start.focus();
    announce(reason);
  }

  get("unavailable").hidden = true;
  controls.hidden = false;
  choice.hidden = !media.getSupportedConstraints?.().facingMode;
  video.addEventListener("resize", showSize);

  start.addEventListener("click", async () => {
    if (active) return;
    const run = {};
    active = run;
    const camera = choice.hidden ? "" : lens.value;
    const focused = document.activeElement === start;
    start.hidden = true;
    stop.hidden = false;
    lens.disabled = true;
    if (focused) stop.focus();
    announce("waiting");
    try {
      const stream = await media.getUserMedia({ audio: false, video: camera ? { facingMode: { exact: camera } } : true });
      if (run !== active) { release(stream); return; }
      run.stream = stream;
      if (document.hidden) { finish(run, "stopped"); return; }
      const track = stream.getVideoTracks()[0];
      if (!track || track.readyState === "ended") { finish(run, "missing", true); return; }
      track.addEventListener("ended", () => finish(run, "lost", true), { once: true });
      // Cap the active stream even if starting playback stalls.
      run.limit = window.setTimeout(() => finish(run, run.playing ? "timeout" : "failed", true), 30000);
      announce("connecting");
      preview.hidden = false;
      video.srcObject = stream;
      await video.play();
      if (run !== active) return;
      run.playing = true;
      showSize();
      announce("ready");
    } catch (error) {
      const reason = {NotAllowedError:"denied", NotReadableError:"busy", NotFoundError:"missing", OverconstrainedError:"missing"};
      finish(run, reason[error?.name] || "failed", true);
    }
  });
  stop.addEventListener("click", () => { if (active) finish(active, "stopped", true); });
  document.addEventListener("visibilitychange", () => { if (document.hidden && active) finish(active, "stopped"); });
  window.addEventListener("pagehide", () => { if (active) finish(active, "stopped"); });
})();
