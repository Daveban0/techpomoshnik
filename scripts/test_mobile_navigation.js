"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const root = path.join(__dirname, "..");
const code = fs.readFileSync(path.join(root, "site-theme.js"), "utf8");

async function scenario(file, native) {
  let html = fs.readFileSync(path.join(root, file), "utf8");
  if (native) html = html.replace("</head>", '<meta name="techpomoshnik-native-app" content="true"></head>');
  const { window } = new JSDOM(html, { url: "https://example.test/" + file, runScripts: "outside-only", pretendToBeVisual: true });
  const doc = window.document;
  const mq = new window.EventTarget();
  mq.matches = true;
  window.matchMedia = query => query.includes("992px") ? mq : new window.EventTarget();
  if (doc.readyState === "loading") await new Promise(resolve => doc.addEventListener("DOMContentLoaded", resolve, { once: true }));
  const nav = doc.querySelector(".site-nav-inner");
  const links = [...nav.querySelectorAll("a")];
  window.eval(code);
  const button = nav.querySelector(".mobile-nav-toggle");
  if (native) {
    assert.equal(button, null);
    assert.ok(links.every(link => link.parentElement === nav));
    window.close();
    return;
  }
  const panel = doc.getElementById(button.getAttribute("aria-controls"));
  assert.equal(panel.hidden, true);
  assert.equal(nav.querySelector(".site-nav-search").parentElement, nav);
  assert.deepEqual([...panel.querySelectorAll("a")], links);
  button.click();
  assert.equal(button.getAttribute("aria-expanded"), "true");
  assert.ok(panel.querySelector("#themeToggle"));
  assert.ok(panel.querySelector(".text-size-controls"));
  links[0].focus();
  links[0].dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(panel.hidden, true);
  assert.equal(doc.activeElement, button);
  mq.matches = false;
  mq.dispatchEvent(new window.Event("change"));
  assert.equal(nav.querySelector(".mobile-nav-toggle"), null);
  assert.deepEqual([...nav.querySelectorAll("a")], links);
  assert.ok(links.every(link => link.parentElement === nav));
  mq.matches = true;
  links[0].focus();
  mq.dispatchEvent(new window.Event("change"));
  assert.equal(panel.hidden, false);
  assert.equal(doc.activeElement, links[0]);
  window.close();
}
(async()=>{
  for (const file of ["guide-06.html", "en/guide-06.html"]) {
    await scenario(file, false);
    await scenario(file, true);
  }
  console.log("Bilingual mobile keyboard, responsive ordering, focus, and Android exclusion passed.");
})().catch(error=>{console.error(error);process.exitCode=1;});
