(() => {
  "use strict";
  function summarize(samples) {
    const sorted = samples.filter(interval => Number.isFinite(interval) && interval > 0).sort((a,b)=>a-b);
    if (sorted.length < 3) return null;
    const middle = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 ? sorted[middle] : (sorted[middle-1] + sorted[middle]) / 2;
    const mean = sorted.reduce((total,value)=>total+value,0) / sorted.length;
    const threshold = Math.max(2 * median, median + 8);
    return {
      count:sorted.length,
      fps:1000 / mean,
      median,
      longest:sorted[sorted.length - 1],
      threshold,
      slow:sorted.filter(value=>value > threshold).length
    };
  }
  window.TechPomoshnikFrameCheck = { summarize };
  const host = document.querySelector("[data-frame-check]");
  if (!host || typeof window.requestAnimationFrame !== "function" || typeof window.cancelAnimationFrame !== "function") return;
  const en = document.documentElement.lang === "en";
  const copy = en ? {
    running:"Measuring browser frames. Keep this tab visible.",
    done:"Measurement complete. Results appear below.",
    stopped:"Measurement stopped.",
    hidden:"Measurement stopped when the page stopped being visible.",
    unavailable:"Not enough browser frames were recorded. Keep the tab visible and try again.",
    slow:value=>`Intervals greater than ${value} ms`
  } : {
    running:"Считаем кадры браузера. Не переключай вкладку.",
    done:"Замер завершён. Результаты показаны ниже.",
    stopped:"Замер остановлен.",
    hidden:"Замер остановлен: страница стала невидимой.",
    unavailable:"Не набралось достаточно кадров. Оставь вкладку открытой и попробуй снова.",
    slow:value=>`Интервалы больше ${value} мс`
  };
  const start = host.querySelector("[data-frame-start]");
  const stop = host.querySelector("[data-frame-stop]");
  const motion = host.querySelector("[data-frame-motion]");
  const lane = host.querySelector("[data-frame-lane]");
  const track = host.querySelector("[data-frame-track]");
  const status = host.querySelector("[data-frame-status]");
  const metrics = host.querySelector("[data-frame-metrics]");
  const oldNotice = host.querySelector("[data-frame-unavailable]");
  const journal = host.querySelector("[data-frame-journal]");
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const format = (v, max=0)=>new Intl.NumberFormat(en?"en":"ru",{maximumFractionDigits:max}).format(v);
  const duration = 3000, warmup = 180;
  let active = false, callback = 0, timer = 0, first = null, previous = null, samples = [];
  let lastResult = null;
  journal?.addEventListener("click",()=>{
    if(!lastResult)return;
    const fps=format(lastResult.fps,1), median=format(lastResult.median,1), slow=format(lastResult.slow);
    const text=en?`Browser sample: about ${fps} frames/s; typical interval ${median} ms; long intervals ${slow}. This does not measure the display refresh rate.`
      :`Замер в браузере: около ${fps} кадров/с, типичный интервал ${median} мс, длинных интервалов ${slow}. Это не измерение частоты экрана.`;
    window.TechPomoshnikCaseDraft?.open(en?"Browser frame timing":"Плавность в браузере","other","doing",text);
  });
  function trackVisibility() {
    track.hidden = !motion.checked || Boolean(reduce?.matches);
    if (track.hidden) lane.style.transform = "";
  }
  function stopTest(reason) {
    if (!active) return;
    active = false;
    window.cancelAnimationFrame(callback);
    window.clearTimeout(timer);
    const refocus = document.activeElement === stop;
    start.disabled = false;
    stop.hidden = true;
    if (refocus && reason !== "hidden") start.focus({preventScroll:true});
    lane.style.transform = "";
    const result = reason === "done" ? summarize(samples) : null;
    lastResult=result;
    metrics.hidden = !result;
    if(journal)journal.hidden=!result||!window.TechPomoshnikCaseDraft;
    if (!result) { status.textContent = copy[reason==="done"?"unavailable":reason]; return; }
    host.querySelector("[data-frame-fps]").textContent = format(result.fps,1);
    host.querySelector("[data-frame-median]").textContent = format(result.median,1);
    host.querySelector("[data-frame-longest]").textContent = format(result.longest,1);
    host.querySelector("[data-frame-slow]").textContent = format(result.slow);
    host.querySelector("[data-frame-threshold]").textContent = copy.slow(format(result.threshold,1));
    status.textContent = copy.done;
  }
  function onFrame(timestamp) {
    if (!active) return;
    if (document.hidden) return stopTest("hidden");
    if (first === null) first = timestamp;
    const elapsed = timestamp - first;
    if (elapsed >= warmup) {
      if (previous !== null && timestamp > previous) samples.push(timestamp - previous);
      previous = timestamp;
    }
    if (!track.hidden) {
      const travel = Math.max(0, Math.min(1, elapsed / (duration + warmup)));
      lane.style.transform = `translateX(${(travel*100).toFixed(2)}%)`;
    }
    if (elapsed >= duration + warmup) stopTest("done");
    else callback = window.requestAnimationFrame(onFrame);
  }
  start.addEventListener("click", () => {
    if (active || document.hidden) return;
    const moveFocus = document.activeElement === start;
    active = true;
    first = previous = null;
    samples = [];
    start.disabled = true;
    stop.hidden = false;
    metrics.hidden = true;
    lastResult=null;
    if(journal)journal.hidden=true;
    status.textContent = copy.running;
    if (moveFocus) stop.focus({preventScroll:true});
    callback = window.requestAnimationFrame(onFrame);
    timer = window.setTimeout(()=>stopTest("unavailable"),5400);
  });
  stop.addEventListener("click", () => stopTest("stopped"));
  document.addEventListener("visibilitychange", () => { if (document.hidden) stopTest("hidden"); });
  window.addEventListener("pagehide", () => stopTest("hidden"));
  function updateMotion() {
    motion.disabled = Boolean(reduce?.matches);
    if (motion.disabled) motion.checked = false;
    trackVisibility();
  }
  motion.addEventListener("change", trackVisibility);
  reduce?.addEventListener?.("change", updateMotion);
  updateMotion();
  oldNotice.hidden = true;
  host.querySelector("[data-frame-controls]").hidden = false;
})();
