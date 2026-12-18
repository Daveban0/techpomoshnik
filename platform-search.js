(() => {
  "use strict";
  const controls = document.querySelector("[data-platform-search]");
  if (!controls) return;
  const input = controls.querySelector("input");
  const clear = controls.querySelector("button");
  const status = controls.querySelector("[data-platform-status]");
  const empty = controls.querySelector("[data-platform-empty]");
  const en = document.documentElement.lang === "en";
  const normalize = value => String(value).normalize("NFKC").toLowerCase().replace(/ё/g,"е")
    .replace(/[\p{Pd}\s]+/gu," ").replace(/[^\p{L}\p{N} ]/gu," ").replace(/\s+/gu," ").trim();
  const spellings = [
    ["wifi","wi fi","вай фай","вайфай"],
    ["bluetooth","блютуз","блютус"],
    ["usb","юсб"],
    ["mic","microphone","микрофон"],
    ["headset","headphones","наушники","гарнитура"],
    ["ssd","ссд"],
    ["wear os","wearos","умные часы","смарт часы"]
  ];
  const canonicalize = value => {
    let candidate = " " + normalize(value) + " ";
    // Padding with spaces gives Unicode-safe term boundaries without regexp \b.
    for (const [main, ...variations] of spellings) {
      for (const variant of variations) candidate = candidate.replaceAll(" "+variant+" ", " "+main+" ");
    }
    return candidate.trim();
  };
  const groups = Array.from(document.querySelectorAll(".library-group")).map(section => ({
    section,
    entries: Array.from(section.querySelectorAll(":scope > ul > li")).map(element => ({
      element, index: canonicalize(Array.from(element.children, child => child.textContent).join(" "))
    }))
  }));
  function render() {
    const terms = [...new Set(canonicalize(input.value).split(" ").filter(Boolean))].slice(0,12);
    let shown = 0;
    groups.forEach(({section,entries}) => {
      let count = 0;
      entries.forEach(({element,index}) => {
        element.hidden = terms.some(term=>!index.includes(term));
        if (!element.hidden) count++;
      });
      section.hidden = count===0;
      shown += count;
    });
    status.textContent = en ? `Guides shown: ${shown}` : `Показано инструкций: ${shown}`;
    empty.hidden = shown !== 0;
    clear.hidden = input.value.length === 0;
  }
  input.addEventListener("input", render);
  const reset = () => { input.value = ""; render(); input.focus(); };
  clear.addEventListener("click", reset);
  input.addEventListener("keydown", event => {
    if (event.key === "Escape" && input.value) { event.preventDefault(); reset(); }
    else if (event.key === "Enter") {
      event.preventDefault();
      const firstLink = document.querySelector(".library-group:not([hidden]) li:not([hidden]) a");
      if (firstLink) firstLink.focus();
    }
  });
  controls.hidden = false;
  render();
})();
