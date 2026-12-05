(() => {
  "use strict";
  const match = window.location.pathname.match(/guide-(\d{2})\.html$/i);
  if (!match) return;
  const currentId = Number(match[1]);
  const article = document.querySelector("main article");
  if (!article) return;
  const isEnglish = document.documentElement.lang.toLowerCase().startsWith("en");
  const categoryNode = article.querySelector(".kicker, .category");
  const category = categoryNode?.textContent.trim().toLocaleLowerCase();
  const groups = {
    android: [1,2,3,4,11,12,13,14,15,16,17,21,22,23,24,25],
    windows: [5,6,7,18,19,20,33,34,35,36,37,38,39],
    watches: [8,9,26,27,28,40,41,42,43,44,45,46],
    safety: [10,29,30,31,32,47,48,49,50]
  };
  const categoryKey = category && /android/.test(category) ? "android"
    : category && /windows/.test(category) ? "windows"
    : category && /(watch|час)/.test(category) ? "watches"
    : category && /(safety|безопас)/.test(category) ? "safety" : "";
  const ids = groups[categoryKey];
  if (!ids) return;
  const section = document.createElement("section");
  section.className = "related-guides";
  section.setAttribute("aria-labelledby", "related-guides-title");
  const heading = document.createElement("h2");
  heading.id = "related-guides-title";
  heading.textContent = isEnglish ? "Related guides" : "Похожие инструкции";
  const grid = document.createElement("div");
  grid.className = "related-guides-grid";
  section.append(heading, grid);
  const candidates = ids.filter(id => id !== currentId)
    .sort((a,b) => Math.abs(a-currentId)-Math.abs(b-currentId)).slice(0,3);
  Promise.all(candidates.map(async id => {
    const file = "guide-" + String(id).padStart(2,"0") + ".html";
    try {
      const response = await fetch(new URL(file, window.location.href), { credentials: "same-origin" });
      if (!response.ok) return null;
      const doc = new DOMParser().parseFromString(await response.text(), "text/html");
      const title = doc.querySelector("article h1")?.textContent.trim();
      const description = doc.querySelector("article .intro, article .lead")?.textContent.trim();
      return title ? { file, title, description: description || "" } : null;
    } catch (_) { return null; }
  })).then(items => {
    const valid = items.filter(Boolean);
    if (!valid.length) return;
    valid.forEach(item => {
      const card = document.createElement("article");
      card.className = "related-guide-card";
      const link = document.createElement("a");
      link.href = item.file;
      link.textContent = item.title;
      card.append(link);
      if (item.description) {
        const description = document.createElement("p");
        description.textContent = item.description;
        card.append(description);
      }
      grid.append(card);
    });
    article.insertAdjacentElement("afterend", section);
  });
})();