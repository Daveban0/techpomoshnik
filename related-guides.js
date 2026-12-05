(() => {
  "use strict";
  const match = window.location.pathname.match(/guide-(\d{2})\.html$/i);
  if (!match) return;
  // Ensure every guide page uses the site's browser-tab icon.
  if (!document.querySelector('link[rel~="icon"]')) {
    const favicon = document.createElement("link");
    favicon.rel = "icon";
    favicon.href = "/techpomoshnik/favicon.ico";
    favicon.type = "image/x-icon";
    document.head.append(favicon);
  }
  const currentId = Number(match[1]);
  const article = document.querySelector("main article");
  if (!article) return;
  const isEnglish = document.documentElement.lang.toLowerCase().startsWith("en");
  const readingCopy = article.cloneNode(true);
  readingCopy.querySelectorAll(".guide-feedback, .guide-share, .related-guides, .guide-reading-time").forEach(node => node.remove());
  const wordCount = (readingCopy.textContent.match(/[\\p{L}\\p{N}]+(?:[’'-][\\p{L}\\p{N}]+)*/gu) || []).length;
  const wordsPerMinute = isEnglish ? 200 : 180;
  const minutes = Math.max(1, Math.ceil(wordCount / wordsPerMinute));
  const readingTime = document.createElement("p");
  readingTime.className = "guide-reading-time";
  readingTime.textContent = isEnglish
    ? minutes + (minutes === 1 ? " min read" : " min read")
    : "Время чтения: около " + minutes + " мин.";
  const intro = article.querySelector(".intro, .lead");
  if (intro) intro.insertAdjacentElement("afterend", readingTime);
  else article.querySelector("h1")?.insertAdjacentElement("afterend", readingTime);
  const progressTrack = document.createElement("div");
  progressTrack.className = "reading-progress";
  progressTrack.setAttribute("role", "progressbar");
  progressTrack.setAttribute("aria-label", isEnglish ? "Reading progress" : "Прогресс чтения");
  progressTrack.setAttribute("aria-valuemin", "0");
  progressTrack.setAttribute("aria-valuemax", "100");
  progressTrack.setAttribute("aria-valuenow", "0");
  const progressFill = document.createElement("span");
  progressFill.className = "reading-progress-fill";
  progressTrack.append(progressFill);
  document.body.prepend(progressTrack);
  let progressFrame = 0;
  const updateReadingProgress = () => {
    progressFrame = 0;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const percent = scrollable > 0
      ? Math.min(100, Math.max(0, Math.round((window.scrollY / scrollable) * 100)))
      : 100;
    progressFill.style.width = percent + "%";
    progressTrack.setAttribute("aria-valuenow", String(percent));
  };
  const scheduleProgressUpdate = () => {
    if (!progressFrame) {
      progressFrame = window.requestAnimationFrame(updateReadingProgress);
    }
  };
  window.addEventListener("scroll", scheduleProgressUpdate, { passive: true });
  window.addEventListener("resize", scheduleProgressUpdate);
  window.addEventListener("load", scheduleProgressUpdate, { once: true });
  updateReadingProgress();
  const backToTop = document.createElement("button");
  backToTop.type = "button";
  backToTop.className = "back-to-top";
  backToTop.textContent = isEnglish ? "↑ Top" : "↑ Наверх";
  backToTop.setAttribute("aria-label", isEnglish ? "Back to top" : "Вернуться к началу страницы");
  backToTop.setAttribute("aria-hidden", "true");
  backToTop.tabIndex = -1;
  backToTop.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
  const updateBackToTop = () => {
    const visible = window.scrollY > 500;
    backToTop.classList.toggle("is-visible", visible);
    backToTop.setAttribute("aria-hidden", String(!visible));
    backToTop.tabIndex = visible ? 0 : -1;
  };
  window.addEventListener("scroll", updateBackToTop, { passive: true });
  updateBackToTop();
  document.body.append(backToTop);
  const feedback = document.createElement("section");
  feedback.className = "guide-feedback";
  feedback.setAttribute("aria-labelledby", "guide-feedback-title");
  const feedbackTitle = document.createElement("h2");
  feedbackTitle.id = "guide-feedback-title";
  feedbackTitle.textContent = isEnglish ? "Was this guide helpful?" : "Эта инструкция помогла?";
  const feedbackText = document.createElement("p");
  feedbackText.textContent = isEnglish
    ? "Choose an answer to open the feedback form. Your response is sent only if you submit that form."
    : "Выберите ответ — откроется форма обратной связи. Ответ отправится только после её отправки.";
  const feedbackChoices = document.createElement("div");
  feedbackChoices.className = "guide-feedback-choices";
  const guideTitle = article.querySelector("h1")?.textContent.trim() || document.title;
  [["helpful", isEnglish ? "Yes, it helped" : "Да, помогла"],
   ["not-helpful", isEnglish ? "Not really" : "Нет, не помогла"]].forEach(([rating, label]) => {
    const link = document.createElement("a");
    link.className = "guide-feedback-choice";
    link.href = "contact.html?" + new URLSearchParams({ rating, guide: guideTitle }).toString();
    link.textContent = label;
    feedbackChoices.append(link);
  });
  feedback.append(feedbackTitle, feedbackText, feedbackChoices);
  const share = document.createElement("section");
  share.className = "guide-share";
  share.setAttribute("aria-labelledby", "guide-share-title");
  const shareTitle = document.createElement("h2");
  shareTitle.id = "guide-share-title";
  shareTitle.textContent = isEnglish ? "Share this guide" : "Поделиться инструкцией";
  const shareText = document.createElement("p");
  shareText.textContent = isEnglish
    ? "Send this page to someone who may find it useful."
    : "Отправь ссылку тому, кому эта инструкция может пригодиться.";
  const shareActions = document.createElement("div");
  shareActions.className = "guide-share-actions";
  const shareButton = document.createElement("button");
  shareButton.type = "button";
  shareButton.className = "guide-share-button";
  shareButton.textContent = isEnglish ? "Share" : "Поделиться";
  const copyButton = document.createElement("button");
  copyButton.type = "button";
  copyButton.className = "guide-share-button secondary";
  copyButton.textContent = isEnglish ? "Copy link" : "Скопировать ссылку";
  const printButton = document.createElement("button");
  printButton.type = "button";
  printButton.className = "guide-share-button secondary";
  printButton.textContent = isEnglish ? "Print guide" : "Распечатать инструкцию";
  printButton.addEventListener("click", () => window.print());
  const shareStatus = document.createElement("p");
  shareStatus.className = "guide-share-status";
  shareStatus.setAttribute("role", "status");
  shareStatus.setAttribute("aria-live", "polite");
  const pageUrl = window.location.href.split("#")[0];
  const copyPageLink = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(pageUrl);
      } else {
        const field = document.createElement("textarea");
        field.value = pageUrl;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.append(field);
        field.select();
        const copied = document.execCommand("copy");
        field.remove();
        if (!copied) throw new Error("Copy command unavailable");
      }
      shareStatus.textContent = isEnglish ? "Link copied." : "Ссылка скопирована.";
    } catch (_) {
      shareStatus.textContent = isEnglish
        ? "Could not copy automatically. Copy the page address from your browser."
        : "Не удалось скопировать автоматически. Скопируй адрес страницы из браузера.";
    }
  };
  shareButton.addEventListener("click", async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: guideTitle, text: guideTitle, url: pageUrl });
        shareStatus.textContent = isEnglish ? "Share panel opened." : "Открыто меню отправки.";
      } catch (error) {
        if (error?.name !== "AbortError") await copyPageLink();
      }
    } else {
      await copyPageLink();
    }
  });
  copyButton.addEventListener("click", copyPageLink);
  shareActions.append(shareButton, copyButton, printButton);
  share.append(shareTitle, shareText, shareActions, shareStatus);
  article.append(share);
  article.append(feedback);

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