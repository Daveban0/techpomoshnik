/* A local motion layer. Content, focus and navigation never wait for an animation. */
(() => {
  "use strict";
  const doc = document;
  const setting = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const canAnimate = () => !setting?.matches && !doc.hidden && typeof Element.prototype.animate === "function";
  const ease = "cubic-bezier(.21,.82,.23,1)";
  const animations = new Map();
  function play(element, keyframes, options) {
    if (!element || !canAnimate()) return;
    animations.get(element)?.cancel();
    const animation = element.animate(keyframes, { easing: ease, ...options });
    animations.set(element, animation);
    const clear = () => { if (animations.get(element) === animation) animations.delete(element); };
    animation.addEventListener("finish", clear, { once: true });
    animation.addEventListener("cancel", clear, { once: true });
  }
  setting?.addEventListener?.("change", event => {
    if (event.matches) for (const animation of animations.values()) animation.cancel();
  });
  function reveal(items, direction = 1, duration = 440) {
    [...items].slice(0, 7).forEach((item, i) => play(item, [
      { opacity: i === 0 ? .62 : .38, transform: `translate3d(0,${direction * (i === 0 ? 13 : 21)}px,0) scale(.985)` },
      { opacity: 1, transform: "translate3d(0,0,0) scale(1)" }
    ], { id: "tp-sequence", duration, delay: i * 38, fill: "backwards" }));
  }

  function homeMotion() {
    const hubs = doc.querySelector("#start-hubs");
    const wrap = doc.querySelector("body > header > .wrap");
    if (!hubs || !wrap) return;
    const meter = doc.createElement("div");
    meter.className = "motion-scope";
    meter.setAttribute("aria-hidden", "true");
    const english = doc.documentElement.lang === "en";
    const base = english ? ["SIGNAL TRACE", "Find", "Check", "Fix"] : ["КАРТА СИГНАЛА", "Найти", "Проверить", "Решить"];
    meter.innerHTML = `
      <div class="motion-scope-top"><span><i></i>${base[0]}</span><span>01 / 03</span></div>
      <div class="motion-scope-graph">
        <svg viewBox="0 0 320 82" fill="none" aria-hidden="true" focusable="false" preserveAspectRatio="none">
          <path class="motion-scope-grid" d="M0 15h320M0 41h320M0 66h320M24 0v82M92 0v82M160 0v82M228 0v82M296 0v82"/>
          <path class="motion-scope-line" pathLength="1" d="M4 54h20L37 43l15 11h18l13-26 16 26h23l16-48 19 68 18-43 13 23h13l15-18 13 18h19l15-13 14 13h39" />
          <circle class="motion-scope-node" cx="83" cy="28" r="4"/>
          <circle class="motion-scope-node" cx="138" cy="6" r="4"/>
          <circle class="motion-scope-node" cx="263" cy="41" r="4"/>
        </svg>
      </div>
      <div class="motion-scope-stages">
        <span><b>01</b> ${base[1]}</span><span><b>02</b> ${base[2]}</span><span><b>03</b> ${base[3]}</span>
      </div>`;
    wrap.classList.add("motion-home-wrap");
    wrap.insertBefore(meter, wrap.querySelector(".quick-guides, .site-install-box"));
    const hash = location.hash;
    if (!hash && canAnimate()) {
      doc.documentElement.classList.add("motion-home-entrance");
      reveal(wrap.querySelectorAll("h1, .lead, h1 + p, #searchForm"), 1, 520);
    }

    const cards = hubs.querySelectorAll(".start-card");
    if ("IntersectionObserver" in window && canAnimate()) {
      const watcher = new IntersectionObserver(entries => {
        if (!entries.some(x => x.isIntersecting)) return;
        watcher.disconnect();
        reveal(cards, 1, 500);
      }, { threshold: .14 });
      watcher.observe(hubs);
    }

    // Trace accents follow the visitor's chosen section. There is no looping motion.
    hubs.addEventListener("focusin", react);
    hubs.addEventListener("pointerover", event => {
      if (event.pointerType === "mouse") react(event);
    });
    let last = -1;
    function react(event) {
      const card = event.target.closest(".start-card");
      const index = [...cards].indexOf(card);
      if (index < 0 || index === last) return;
      last = index;
      meter.dataset.stage = String(index + 1);
      const status = meter.querySelector(".motion-scope-top span:last-child");
      status.textContent = `0${index + 1} / 03`;
      play(meter.querySelectorAll(".motion-scope-node")[index], [
        { transform: "scale(.85)", opacity: .75 }, { transform: "scale(1.75)", opacity: 1 },
        { transform: "scale(1)", opacity: 1 }
      ], { id: "tp-signal-focus", duration: 490 });
    }
  }

  function diagnosisMotion() {
    const ids = ["device-screen", "issues-screen", "detail-screen", "done-screen"];
    const panels = ids.map(id => doc.getElementById(id));
    if (panels.some(panel => !panel)) return;
    let previous = panels.findIndex(panel => !panel.hidden);
    const watcher = new MutationObserver(() => {
      const next = panels.findIndex(panel => !panel.hidden);
      if (next < 0 || previous === next) return;
      const movingForward = next > previous;
      if (previous >= 0) animations.get(panels[previous])?.cancel();
      previous = next;
      const incoming = panels[next];
      play(incoming, [
        { opacity: .36, transform: `translate3d(${movingForward ? 28 : -28}px,0,0) scale(.986)` },
        { opacity: 1, transform: "translate3d(0,0,0) scale(1)" }
      ], { id: movingForward ? "tp-stage-forward" : "tp-stage-back", duration: 390 });
      if (next === 2) reveal(incoming.querySelectorAll(".check-item"), 1, 440);
      if (next === 3) play(incoming.querySelector(".symbol"), [
        { transform: "scale(.58)", opacity: .45 },
        { transform: "scale(1.12)", opacity: 1, offset: .65 },
        { transform: "scale(1)", opacity: 1 }
      ], { id: "tp-complete", duration: 520 });
    });
    panels.forEach(panel => watcher.observe(panel, { attributes: true, attributeFilter: ["hidden"] }));
  }

  function resultMotion() {
    const grid = doc.querySelector("#grid, #deviceGrid");
    if (!grid) return;
    let timeout;
    let keys = signature();
    function signature() {
      return [...grid.children].map(child =>
        child.querySelector("h2,h3")?.textContent || child.textContent
      ).join("\u0000");
    }
    new MutationObserver(() => {
      if (!canAnimate()) { keys = signature(); return; }
      clearTimeout(timeout);
      timeout = window.setTimeout(() => {
        const next = signature();
        if (next === keys) return;
        keys = next;
        const viewport = window.innerHeight;
        const visible = [...grid.children].filter(child => {
          const rect = child.getBoundingClientRect();
          return rect.bottom > 0 && rect.top < viewport;
        });
        reveal(visible, 1, 360);
      }, 72);
    }).observe(grid, { childList: true });
  }

  homeMotion();
  diagnosisMotion();
  resultMotion();
})();
