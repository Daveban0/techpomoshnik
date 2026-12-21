#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { JSDOM, VirtualConsole } = require("jsdom");
const axe = require("axe-core");

const ROOT = path.resolve(__dirname, "..");
const ANDROID_SITE = path.join(ROOT, "android-app/app/src/main/assets/site");
const EXCLUDED = new Set(["404.html", "offline.html", "google2b81bcbe55b36764.html"]);
const MIME = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".manifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml"
};
const RULES = {
  runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] },
  // JSDOM has no browser layout engine, so visual contrast is covered by the Python
  // contrast checks and a real browser audit rather than axe's incomplete CSS model.
  rules: { "color-contrast": { enabled: false } }
};

function listPages(directory) {
  return [
    ...fs.readdirSync(directory).filter(name => name.endsWith(".html")).map(name => path.join(directory, name)),
    ...fs.readdirSync(path.join(directory, "en")).filter(name => name.endsWith(".html")).map(name => path.join(directory, "en", name))
  ].filter(file => !EXCLUDED.has(path.basename(file)));
}

function startStaticServer() {
  const server = http.createServer((request, response) => {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    } catch {
      response.writeHead(400).end("Bad request");
      return;
    }
    pathname = pathname.replace(/^\/techpomoshnik\//, "").replace(/^\/+/, "");
    const file = path.resolve(ROOT, pathname || "index.html");
    if (!file.startsWith(ROOT + path.sep)) {
      response.writeHead(403).end("Forbidden");
      return;
    }
    fs.readFile(file, (error, content) => {
      if (error) {
        response.writeHead(404).end("Not found");
        return;
      }
      response.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
      response.end(content);
    });
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

function pageUrl(server, file) {
  const relative = path.relative(ROOT, file).split(path.sep).map(encodeURIComponent).join("/");
  return `http://127.0.0.1:${server.address().port}/${relative}`;
}

async function loadPage(url) {
  const virtualConsole = new VirtualConsole();
  const errors = [];
  virtualConsole.on("jsdomError", error => errors.push(error.message));
  virtualConsole.on("error", (...parts) => errors.push(parts.join(" ")));
  const dom = await JSDOM.fromURL(url, {
    resources: "usable",
    runScripts: "dangerously",
    pretendToBeVisual: true,
    virtualConsole,
    beforeParse(window) {
      window.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {}, removeListener() {} });
      window.speechSynthesis = { speaking: false, paused: false, speak() {}, cancel() {}, pause() {}, resume() {} };
      window.SpeechSynthesisUtterance = function (text) { this.text = text; };
      window.scrollTo = () => {};
      window.scrollBy = () => {};
    }
  });
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("page load timed out")), 15000);
    dom.window.addEventListener("load", () => {
      clearTimeout(timeout);
      resolve();
    }, { once: true });
  });
  return { dom, errors };
}

async function runAxe(window) {
  window.eval(axe.source);
  return window.axe.run(window.document, RULES);
}

async function main() {
  if (!fs.existsSync(ANDROID_SITE)) throw new Error("Android pages missing; run python3 android-app/sync_site.py first");
  const server = await startStaticServer();
  const targets = [
    { name: "website", pages: listPages(ROOT) },
    { name: "Android bundle", pages: listPages(ANDROID_SITE) }
  ];
  const jobs = targets.flatMap(target => target.pages.map(file => ({ ...target, file })));
  const violations = [];
  const runtimeErrors = [];
  let next = 0;

  async function worker() {
    while (next < jobs.length) {
      const job = jobs[next++];
      let dom;
      try {
        const loaded = await loadPage(pageUrl(server, job.file));
        dom = loaded.dom;
        if (loaded.errors.length) runtimeErrors.push(`${job.name}/${path.relative(job.name === "website" ? ROOT : ANDROID_SITE, job.file)}: ${loaded.errors.join("; ")}`);
        if (/^guide-(?:[0-9]{2}|[1-9][0-9]{2})[.]html$/i.test(path.basename(job.file))) {
          const audio = dom.window.document.querySelector(".guide-audio");
          assert.ok(audio, `${job.name} guide should expose read-aloud controls when speech is supported`);
          assert.ok(audio.querySelector("button[aria-label]"), "read-aloud actions need accessible names");
          const checklist = dom.window.document.querySelector(".guide-step-progress");
          assert.ok(checklist, `${job.name} guide should expose a step checklist`);
          assert.ok(checklist.querySelector("progress[aria-label]"), "checklist progress needs an accessible name");
          assert.ok(checklist.querySelector("[role=status][aria-live]") && checklist.querySelector(".guide-step-reset"),
            "checklist progress and reset control must be available to assistive technology");
          assert.ok(dom.window.document.querySelector(".guide-step-checkbox[aria-label]"), "each guide step needs a named checkbox");
        }
        const result = await runAxe(dom.window);
        for (const violation of result.violations) {
          const nodes = violation.nodes.map(node => node.target.join(" ")).join(", ");
          violations.push(`${job.name}/${path.relative(job.name === "website" ? ROOT : ANDROID_SITE, job.file)}: ${violation.id} (${nodes})`);
        }

        if (job.name === "Android bundle" && ["index.html", "en/index.html", "apps.html", "en/apps.html"].includes(path.relative(ANDROID_SITE, job.file))) {
          const document = dom.window.document;
          const searchButton = document.querySelector(".app-search-open");
          const searchPanel = document.querySelector(".app-search-panel");
          const searchInput = searchPanel.querySelector("input");
          const searchClose = searchPanel.querySelector("button");
          searchButton.click();
          assert.equal(searchButton.getAttribute("aria-expanded"), "true");
          assert.equal(document.activeElement, searchInput, "search dialog should move focus to its input");
          searchInput.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true }));
          assert.equal(document.activeElement, searchClose, "search dialog should contain reverse Tab");
          const searchResult = await runAxe(dom.window);
          for (const violation of searchResult.violations) violations.push(`Android search dialog/${path.relative(ANDROID_SITE, job.file)}: ${violation.id}`);
          searchClose.click();
          assert.equal(searchButton.getAttribute("aria-expanded"), "false");
          assert.equal(document.activeElement, searchButton, "closing search should return focus to its opener");

          const moreButton = document.querySelector('.app-tab[aria-controls="app-more-panel"]');
          const morePanel = document.getElementById("app-more-panel");
          moreButton.click();
          assert.equal(moreButton.getAttribute("aria-expanded"), "true");
          assert.equal(morePanel.getAttribute("aria-modal"), "true");
          const readingSize = morePanel.querySelector(".app-reading-size");
          assert.ok(readingSize, "Android More menu should expose reading-size controls");
          assert.equal(readingSize.getAttribute("aria-label"), job.file.includes(`${path.sep}en${path.sep}`) || job.file.endsWith(`${path.sep}en/index.html`) ? "Reading text size" : "Размер текста для чтения");
          const increaseText = readingSize.querySelector("button:last-child");
          increaseText.click();
          assert.equal(readingSize.querySelector(".app-reading-size-value").textContent, "110%");
          assert.equal(document.documentElement.style.fontSize, "100%");
          assert.equal(document.querySelector("main").style.zoom, "1.1");
          assert.equal(dom.window.localStorage.getItem("techpomoshnik-text-size"), "110");
          readingSize.querySelector("button:first-of-type").click();
          assert.equal(document.querySelector("main").style.zoom, "1", "Android text-size choice should be reversible");
          const firstMoreItem = morePanel.querySelector("a[href],button:not([disabled]),select:not([disabled])");
          const lastMoreItem = [...morePanel.querySelectorAll("a[href],button:not([disabled]),select:not([disabled])")].at(-1);
          assert.equal(document.activeElement, firstMoreItem, "More dialog should move focus into the menu");
          lastMoreItem.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }));
          assert.equal(document.activeElement, firstMoreItem, "More dialog should contain forward Tab");
          const moreResult = await runAxe(dom.window);
          for (const violation of moreResult.violations) violations.push(`Android More dialog/${path.relative(ANDROID_SITE, job.file)}: ${violation.id}`);
          morePanel.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
          assert.equal(moreButton.getAttribute("aria-expanded"), "false");
          assert.equal(document.activeElement, moreButton, "closing More should return focus to its opener");
        }
      } catch (error) {
        runtimeErrors.push(`${job.name}/${path.relative(job.name === "website" ? ROOT : ANDROID_SITE, job.file)}: ${error.message}`);
      } finally {
        dom?.window.close();
      }
    }
  }

  try {
    await Promise.all(Array.from({ length: 4 }, worker));
  } finally {
    await new Promise(resolve => server.close(resolve));
  }

  console.log(`Browser accessibility audit: ${targets[0].pages.length} website pages and ${targets[1].pages.length} Android pages.`);
  console.log(`axe violations: ${violations.length}; page/runtime errors: ${runtimeErrors.length}.`);
  if (violations.length) console.error(violations.join("\n"));
  if (runtimeErrors.length) console.error(runtimeErrors.join("\n"));
  if (violations.length || runtimeErrors.length) process.exitCode = 1;
  else console.log("PASS: WCAG 2.0/2.1 A/AA structural rules and axe best practices on both builds, including open Android dialogs.");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
