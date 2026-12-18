/* Local touchscreen, mouse and touchpad checks. No storage or network calls. */
(() => {
  "use strict";
  const test = document.querySelector("[data-input-test]");
  if (!test || !window.PointerEvent) return;
  const grid = test.querySelector("[data-input-grid]");
  const zones = [...grid.querySelectorAll("[data-input-zone]")];
  const target = test.querySelector("[data-input-target]");
  const output = test.querySelector("[data-input-marked]");
  const counts = new Map([...test.querySelectorAll("[data-input-count]")]
    .map(node => [node.dataset.inputCount, {node, total: 0}]));
  const marked = new Set();
  const starts = new Map();
  const journal = test.querySelector("[data-input-journal]");
  const en = document.documentElement.lang === "en";
  let peak = 0;
  let mousePressed = false;
  const clickPad = test.querySelector("[data-input-click-pad]");
  const clickLast = test.querySelector("[data-input-click-last]");
  const clickCounts = new Map([...test.querySelectorAll("[data-input-click-count]")]
    .map(node => [node.dataset.inputClickCount,{node,total:0}]));
  const clicks = en ? {first:"first press",second:"second press in a row",later:"third or later press"}
    : {first:"первое нажатие",second:"второе нажатие подряд",later:"третье или следующее нажатие"};
  clickPad?.addEventListener("pointerdown",event => {
    mousePressed=event.pointerType==="mouse"&&event.button===0;
  });
  clickPad?.addEventListener("pointercancel",()=>{mousePressed=false;});
  clickPad?.addEventListener("click",event=>{
    const realMouse=event.pointerType === "mouse" || (!event.pointerType && mousePressed);
    mousePressed=false;
    if(!realMouse||event.detail<1||!Number.isInteger(event.detail))return;
    const label=event.detail===1?"first":event.detail===2?"second":"later";
    const metric=clickCounts.get(label);
    if(!metric)return;
    metric.node.textContent=String(++metric.total);
    clickLast.textContent=clicks[label];
    refreshJournal();
  });
  const hasResult = () => marked.size > 0 || peak > 0 || [...counts.values(),...clickCounts.values()].some(count => count.total > 0);
  const refreshJournal = () => { if(journal) journal.hidden = !hasResult() || !window.TechPomoshnikCaseDraft; };
  journal?.addEventListener("click", () => {
    if(!hasResult())return;
    const labels=en?{left:"left clicks",middle:"middle clicks",right:"right clicks",up:"wheel up",down:"wheel down"}
      :{left:"левые клики",middle:"средние клики",right:"правые клики",up:"прокрутка вверх",down:"прокрутка вниз"};
    const digits=[...counts].filter(([,value])=>value.total>0).map(([key,value])=>labels[key]+": "+value.total);
    const parts=en?[`Grid zones recognized: ${marked.size} of ${zones.length}.`,`Simultaneous touch contacts seen: ${peak}.`]
      :[`Распознано зон в сетке: ${marked.size} из ${zones.length}.`,`Одновременных касаний: ${peak}.`];
    if(digits.length)parts.push(digits.join("; ")+".");
    const sequence=[...clickCounts].filter(([,value])=>value.total>0).map(([key,value])=>clicks[key]+": "+value.total);
    if(sequence.length) parts.push(sequence.join("; ")+".");
    parts.push(en?"Only events received by this browser were counted.":"Учтены только события, полученные этим браузером.");
    window.TechPomoshnikCaseDraft?.open(en?"Touch and mouse check":"Проверка тачскрина и мыши","other","doing",parts.join("\n"));
  });

  function renderMarked() {
    output.textContent = marked.size + " / " + zones.length;
    refreshJournal();
  }

  function record(key) {
    const count = counts.get(key);
    if (count) count.node.textContent = String(++count.total);
    refreshJournal();
  }

  grid.addEventListener("pointerdown", event => {
    if (event.button !== 0 || !event.isPrimary) return;
    const zone = event.target.closest("[data-input-zone]");
    if (zone) starts.set(event.pointerId, zone);
  });
  document.addEventListener("pointercancel", event => starts.delete(event.pointerId));
  // Native page scrolling cancels a touch pointer instead of marking a zone.
  document.addEventListener("pointerup", event => {
    const zone = starts.get(event.pointerId);
    starts.delete(event.pointerId);
    if (!zone || event.button !== 0 || marked.has(zone)) return;
    // Touch implicitly captures the starting cell; ignore a release outside it.
    if (!zone.contains(document.elementFromPoint(event.clientX, event.clientY))) return;
    marked.add(zone);
    zone.classList.add("is-marked");
    zone.querySelector(".input-test-tick").hidden = false;
    renderMarked();
  });

  target.addEventListener("pointerdown", event => {
    if (event.pointerType !== "mouse") return;
    const key = ["left", "middle", "right"][event.button];
    if (!key) return;
    if (event.button === 1) event.preventDefault(); // No middle-click autoscroll here.
    record(key);
  });
  target.addEventListener("mousedown", event => {
    if (event.button === 1) event.preventDefault();
  });
  target.addEventListener("contextmenu", event => event.preventDefault());
  target.addEventListener("wheel", event => {
    // Don't count horizontal gestures or browser zoom. Don't trap scrolling.
    if (event.ctrlKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    record(event.deltaY < 0 ? "up" : "down");
  }, {passive: true});

  const pad = test.querySelector("[data-input-touch]");
  const currentTouches = test.querySelector("[data-input-touch-now]");
  const peakTouches = test.querySelector("[data-input-touch-peak]");
  const contacts = new Set();

  function renderTouches() {
    currentTouches.textContent = String(contacts.size);
    peakTouches.textContent = String(peak);
    pad.classList.toggle("has-contact", contacts.size > 0);
    refreshJournal();
  }
  function releaseTouch(event) {
    if (contacts.delete(event.pointerId)) renderTouches();
  }
  function clearTouches() {
    const active = [...contacts];
    contacts.clear();
    active.forEach(id => {
      if (pad.hasPointerCapture?.(id)) pad.releasePointerCapture(id);
    });
    renderTouches();
  }
  if (pad && currentTouches && peakTouches) {
    pad.addEventListener("pointerdown", event => {
      if (event.pointerType !== "touch" || contacts.has(event.pointerId)) return;
      contacts.add(event.pointerId);
      // Keep tracking a touch that slides outside its starting area.
      try { pad.setPointerCapture?.(event.pointerId); } catch { /* Contact already ended. */ }
      peak = Math.max(peak, contacts.size);
      renderTouches();
    });
    pad.addEventListener("lostpointercapture", releaseTouch);
    document.addEventListener("pointerup", releaseTouch);
    document.addEventListener("pointercancel", releaseTouch);
    document.addEventListener("visibilitychange", () => { if (document.hidden) clearTouches(); });
    window.addEventListener("blur", clearTouches);
    window.addEventListener("pagehide", clearTouches);
  }

  test.querySelector("[data-input-reset]").addEventListener("click", () => {
    mousePressed=false;
    if(clickLast)clickLast.textContent="—";
    clickCounts.forEach(count => { count.total=0;count.node.textContent="0"; });
    peak = 0;
    if (pad && currentTouches && peakTouches) clearTouches();
    marked.clear();
    starts.clear();
    renderMarked();
    zones.forEach(zone => {
      zone.classList.remove("is-marked");
      zone.querySelector(".input-test-tick").hidden = true;
    });
    counts.forEach(count => { count.total = 0; count.node.textContent = "0"; });
    refreshJournal();
  });
  test.querySelector("[data-input-unavailable]").hidden = true;
  test.querySelector("[data-input-controls]").hidden = false;
})();
