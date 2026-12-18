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
      { transform: `translate3d(0,${direction * (i === 0 ? 22 : 36)}px,0) scale(.956)` },
      { transform: "translate3d(0,0,0) scale(1)" }
    ], { id: "tp-sequence", duration, delay: i * 46, fill: "backwards" }));
  }

  function homeMotion() {
    const hubs = doc.querySelector("#start-hubs");
    const wrap = doc.querySelector("body > header > .wrap");
    if (!hubs || !wrap) return;
    const english = doc.documentElement.lang === "en";
    const words = english ? {
      title: "Example: from symptom to checks",button:"Replay",next:"Next stage",
      steps:"Example steps",examples:"Choose a diagnostic example",open:"Open this checklist",
      label:["Find","Check","Next"]
    } : {
      title:"Пример: от симптома к проверке",button:"Повторить",next:"Дальше",
      steps:"Шаги примера",examples:"Выбрать пример диагностики",open:"Открыть эту проверку",
      label:["Найти","Проверить","Дальше"]
    };
    const examples = [
      {
        name:english?"Wi-Fi":"Wi-Fi",device:"Android",issue:"network",
        text:english?["Wi-Fi not responding","Check the connection and try another site","Choose the next step based on what worked"]
          :["Wi-Fi не отвечает","Сравниваем подключение и другой сайт","Выбираем следующий шаг по результату"],
        path:"M12 78h28l14-25 16 25h23l15-46 17 46h24l20-62 24 79 21-48 18 31h30l16-17 13 17h42",
        points:[[54,53],[169,16],[278,61]]
      },{
        name:english?"Headphones":"Наушники",device:"Windows",issue:"pc-bluetooth-audio",
        text:english?["Headphones connect but stay silent","Select the Windows output and test playback","Compare a quiet recording and a call"]
          :["Наушники подключены, но молчат","Выбираем выход Windows и проверяем звук","Сравниваем тихую запись и звонок"],
        path:"M12 74h25l12-18 13 26 13-26 13 18h20l13-36 12 52 15-67 14 67 15-30 13 14h20l16-21 15 33 16-26h38",
        points:[[49,56],[147,23],[241,53]]
      },{
        name:english?"Watch GPS":"GPS часов",device:english?"Smartwatches":"Умные часы",issue:"watch-workout-map",
        text:english?["A workout has no route map","Check location access and wait for GPS","Compare the watch and phone after a short test"]
          :["У тренировки нет карты маршрута","Проверяем геопозицию и ждём GPS","После пробы сравниваем часы и телефон"],
        path:"M12 90h31l24-40h37l21 21 22-20h32l28-24h21l16 31h26l24-22h39",
        points:[[67,50],[207,27],[294,36]]
      }
    ];
    const meter = doc.createElement("section");
    meter.className = "motion-scope";
    meter.id = "diagnostic-example";
    meter.tabIndex = -1;
    meter.setAttribute("aria-label", words.title);
    const shortcut = wrap.querySelector("[data-open-home-example]");
    if (shortcut) shortcut.setAttribute("href", "#diagnostic-example");
    meter.setAttribute("aria-label", words.title);
    meter.innerHTML = `
      <div class="motion-scope-top">
        <span class="motion-scope-title"><i></i>${words.title}</span>
        <button type="button" class="motion-replay"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 10a8 8 0 1 1 2 7.5M4 5v5h5"/></svg><span>${words.button}</span></button>
      </div>
      <div class="motion-example-choices" role="group" aria-label="${words.examples}">${examples.map((example,index)=>`<button type="button" data-motion-example="${index}" aria-pressed="${index===0}">${example.name}</button>`).join("")}</div>
      <div class="motion-scope-graph" aria-hidden="true">
        <svg viewBox="0 0 350 112" fill="none" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="motion-trace-gradient" x1="0" x2="1" y1="0" y2="0">
              <stop stop-color="#ffb57d"/><stop offset=".48" stop-color="#52ddff"/><stop offset="1" stop-color="#93ffd6"/>
            </linearGradient>
          </defs>
          <path class="motion-scope-grid" d="M0 16h350M0 36h350M0 56h350M0 76h350M0 96h350M10 0v112M34 0v112M58 0v112M82 0v112M106 0v112M130 0v112M154 0v112M178 0v112M202 0v112M226 0v112M250 0v112M274 0v112M298 0v112M322 0v112M346 0v112"/>
          <path class="motion-scope-track" d="M12 78h28l14-25 16 25h23l15-46 17 46h24l20-62 24 79 21-48 18 31h30l16-17 13 17h42"/>
          <path class="motion-scope-line" pathLength="1" d="M12 78h28l14-25 16 25h23l15-46 17 46h24l20-62 24 79 21-48 18 31h30l16-17 13 17h42"/>
          <circle class="motion-scope-node" cx="54" cy="53" r="6"/>
          <circle class="motion-scope-node" cx="169" cy="16" r="6"/>
          <circle class="motion-scope-node" cx="278" cy="61" r="6"/>
          <g class="motion-scope-dial">
            <circle class="motion-scope-ping" cx="320" cy="46" r="20"/>
            <circle class="motion-scope-face" cx="320" cy="46" r="21"/>
            <path class="motion-scope-alert" d="M320 35v12m0 8v.1"/>
            <path class="motion-scope-scan-icon" d="M310 46h20m-10-10v20m-8-18 16 16m0-16-16 16"/>
            <path class="motion-scope-check" pathLength="1" d="m310 46 7 7 13-14"/>
          </g>
        </svg>
      </div>
      <div class="motion-scope-status"><strong></strong><span>01 / 03</span></div>
      <div class="motion-scope-stages" role="group" aria-label="${words.steps}">${words.label.map((label, index) => `<button type="button"><b>0${index + 1}</b> ${label}</button>`).join("")}</div>
      <a class="motion-example-open" href="diagnostics.html#guided-check">${words.open} <span aria-hidden="true">→</span></a>`;
    wrap.classList.add("motion-home-wrap");
    // On narrow screens real shortcuts appear before the optional illustration.
    wrap.append(meter);

    const button = meter.querySelector(".motion-replay");
    const status = meter.querySelector(".motion-scope-status strong");
    const count = meter.querySelector(".motion-scope-status span");
    const stages = [...meter.querySelectorAll(".motion-scope-stages button")];
    const dial = meter.querySelector(".motion-scope-dial");
    const exampleButtons=[...meter.querySelectorAll("[data-motion-example]")];
    const exampleLink=meter.querySelector(".motion-example-open");
    const trace=[...meter.querySelectorAll(".motion-scope-track, .motion-scope-line")];
    const points=[...meter.querySelectorAll(".motion-scope-node")];
    let selectedExample=0;
    let userControlled = false;
    let current = 0;
    let playing = false;
    let timers = [];
    function setStage(index, keyboard = false) {
      current = index;
      meter.dataset.stage = String(index + 1);
      status.setAttribute("aria-live", keyboard ? "polite" : "off");
      status.textContent = examples[selectedExample].text[index];
      count.textContent = `0${index + 1} / 03`;
      stages.forEach((stage, i) => {
        if (i === index) stage.setAttribute("aria-current", "step");
        else stage.removeAttribute("aria-current");
      });
    }
    function stopScene() {
      timers.forEach(id => window.clearTimeout(id));
      timers = [];
      playing = false;
      meter.classList.remove("motion-scene-playing");
    }
    function startScene(manual = false) {
      stopScene();
      if (!canAnimate()) {
        if (manual) setStage((current + 1) % 3, true);
        return;
      }
      setStage(0);
      // Flush the old animation class before replaying, including while it is still running.
      void meter.offsetWidth;
      meter.classList.add("motion-scene-playing");
      playing = true;
      timers = [
        window.setTimeout(() => setStage(1), 850),
        window.setTimeout(() => setStage(2, manual), 2080),
        window.setTimeout(stopScene, 3450)
      ];
    }
    function syncPreference() {
      button.querySelector("span").textContent = setting?.matches ? words.next : words.button;
      if (setting?.matches) stopScene();
    }
    function chooseExample(index, user=false) {
      const example=examples[index];
      if(!example)return;
      if(user){userControlled=true;stopScene();}
      selectedExample=index;
      const query=new URLSearchParams({device:example.device,issue:example.issue});
      exampleLink.href="diagnostics.html?"+query.toString()+"#guided-check";
      trace.forEach(path=>path.setAttribute("d",example.path));
      points.forEach((point,i)=>{
        point.setAttribute("cx",String(example.points[i][0]));
        point.setAttribute("cy",String(example.points[i][1]));
      });
      exampleButtons.forEach((choice,i)=>choice.setAttribute("aria-pressed",String(i===index)));
      setStage(0,user);
      if(user)play(meter.querySelector(".motion-scope-graph"),[
        {opacity:.38,transform:"translateY(8px) scale(.988)"},{opacity:1,transform:"translateY(0) scale(1)"}
      ],{id:"tp-example-change",duration:390});
    }
    exampleButtons.forEach((choice,index)=>choice.addEventListener("click",()=>chooseExample(index,true)));
    chooseExample(0);
    syncPreference();
    setting?.addEventListener?.("change", syncPreference);
    button.addEventListener("click", () => {
      userControlled = true;
      startScene(true);
    });
    stages.forEach((stage, index) => stage.addEventListener("click", () => {
      userControlled = true;
      stopScene();
      setStage(index, true);
      play(dial, [
        { opacity: .46, transform: "scale(.76) rotate(-17deg)" },
        { opacity: 1, transform: "scale(1.17) rotate(4deg)" },
        { opacity: 1, transform: "scale(1) rotate(0deg)" }
      ], { id: "tp-stage-preview", duration: 520 });
    }));
    doc.addEventListener("visibilitychange", () => {
      if (doc.hidden && playing) {
        stopScene();
        setStage(2);
      }
    });
    if (!location.hash && canAnimate()) {
      reveal(wrap.querySelectorAll("h1, .lead, h1 + p, #searchForm"), 1, 560);
      if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(entries => {
          if (!entries.some(entry => entry.isIntersecting)) return;
          observer.disconnect();
          if (!userControlled && !playing && current === 0) startScene();
        }, { threshold: .35 });
        observer.observe(meter);
      } else startScene();
    }

    const cards = [...hubs.querySelectorAll(".start-card")];
    if ("IntersectionObserver" in window && canAnimate()) {
      const watcher = new IntersectionObserver(entries => {
        if (!entries.some(x => x.isIntersecting)) return;
        watcher.disconnect();
        reveal(cards, 1, 570);
      }, { threshold: .14 });
      watcher.observe(hubs);
    }
    // A selected destination highlights the corresponding phase after the demonstration ends.
    hubs.addEventListener("focusin", react);
    hubs.addEventListener("pointerover", event => {
      if (event.pointerType === "mouse") react(event);
    });
    function react(event) {
      if (playing || userControlled) return;
      const index = cards.indexOf(event.target.closest(".start-card"));
      if (index < 0 || index === current) return;
      setStage(index);
      play(meter.querySelectorAll(".motion-scope-node")[index], [
        { transform: "scale(.84)", opacity: .7 }, { transform: "scale(2.15)", opacity: 1 },
        { transform: "scale(1)", opacity: 1 }
      ], { id: "tp-signal-focus", duration: 550 });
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
      if (previous >= 0) {
        animations.get(panels[previous])?.cancel();
        animations.get(panels[previous].querySelector("h2"))?.cancel();
      }
      previous = next;
      const incoming = panels[next];
      // Shift the heading, not its controls: Back and checklist stay tappable while the panel fades in.
      play(incoming, [{ transform: "translateY(6px)" }, { transform: "translateY(0)" }], { id: "tp-stage-panel", duration: 360 });
      play(incoming.querySelector("h2"), [
        { transform: `translate3d(${movingForward ? 52 : -52}px,0,0) scale(.973)`, clipPath: movingForward ? "inset(0 0 0 12% round 12px)" : "inset(0 12% 0 0 round 12px)" },
        { transform: "translate3d(0,0,0) scale(1)", clipPath: "inset(0 0 0 0 round 0)" }
      ], { id: movingForward ? "tp-stage-forward" : "tp-stage-back", duration: 490 });
      if (next === 2) reveal(incoming.querySelectorAll(".check-item"), movingForward ? 1 : -1, 530);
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
