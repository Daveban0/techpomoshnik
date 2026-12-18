(() => {
  "use strict";
  const platforms = [
    { id:"Android", matches:/^(?:android|phones?|smartphones?|андроид[а-я]*|смартфон[а-я]*|телефон[а-я]*)$/u },
    { id:"Windows", matches:/^(?:windows|pcs?|laptops?|computers?|винд[а-я]*|ноутбук[а-я]*|компьютер[а-я]*|комп[а-я]*|пк)$/u },
    { id:"Smartwatches", matches:/^(?:smartwatches?|watches?|wear|часы|часах|часов)$/u }
  ];
  window.TechPomoshnikDiagnosticSearch = {
    connect({ form, list, status, data, devices, open }) {
      if (!form || !list || !status || typeof window.rankGuideSearch !== "function") return;
      const english = document.documentElement.lang === "en";
      const field = form.querySelector("input");
      const clear = form.querySelector("[data-clear-diagnostic-search]");
      const candidates = devices.flatMap(device => (data[device.id] || []).map(issue => ({
        title: issue.name, desc: issue.desc, cat: issue.category, device, issue
      })));
      function render() {
        const query = field.value.trim().slice(0,180);
        list.replaceChildren();
        clear.hidden = !query;
        if (!query) { list.hidden = true; status.textContent = ""; return; }
        const tokens = query.toLowerCase().replace(/([a-z])['’](?=[a-z])/g,"$1").replace(/ё/g,"е").match(/[\p{L}\p{N}]+/gu) || [];
        const requested = platforms.filter(platform => tokens.some(token => platform.matches.test(token)))
          .map(({id})=>!english && id==="Smartwatches"?"Умные часы":id);
        const pool = requested.length
          ? candidates.filter(({device})=>requested.includes(device.id))
          : candidates;
        const symptom = tokens.filter(token=>!platforms.some(({matches})=>matches.test(token))).join(" ");
        // Keep the original text for unscoped queries, including its punctuation and apostrophes.
        const ranked = window.rankGuideSearch(pool, requested.length ? symptom : query, "", english?"en":"ru");
        const visible = ranked.slice(0,6);
        for (const {title,device,issue} of visible) {
          const li = document.createElement("li"), button = document.createElement("button");
          const name = document.createElement("strong"), context = document.createElement("small");
          button.type = "button";
          button.dataset.scenario = issue.id;
          name.textContent = title;
          context.textContent = `${device.icon} ${device.name} · ${issue.category}`;
          button.append(name,context);
          button.addEventListener("click",()=>open(device.id,issue));
          li.append(button);
          list.append(li);
        }
        list.hidden = !visible.length;
        status.textContent = visible.length
          ? (ranked.length>visible.length
            ? (english ? "Showing the closest matches." : "Показаны самые близкие варианты.")
            : (english ? `Results: ${visible.length}.` : `Результатов: ${visible.length}.`))
          : (english ? "No scenario found. Try fewer words or choose a device below."
                     : "Сценарий не найден. Попробуй меньше слов или выбери устройство ниже.");
      }
      field.addEventListener("input", render);
      form.addEventListener("submit", event => {
        event.preventDefault();
        render();
        (list.querySelector("button") || field).focus();
      });
      clear.addEventListener("click", () => { field.value=""; field.focus(); render(); });
      form.hidden = false;
      render();
    }
  };
})();
