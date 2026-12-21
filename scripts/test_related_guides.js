"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const root = path.join(__dirname, "..");
const code = fs.readFileSync(path.join(root, "related-guides.js"), "utf8");

for (const prefix of ["", "en/"]) {
  const language = prefix ? "en" : "ru";
  const home = new JSDOM(fs.readFileSync(path.join(root, prefix, "index.html"), "utf8"));
  const catalog = new Map([...home.window.document.querySelectorAll("#grid .card")].map(card =>
    [card.querySelector("a[href]").getAttribute("href"), [card.querySelector("h3").textContent, card.querySelector("p").textContent]]));
  const available = fs.readdirSync(path.join(root, prefix)).filter(name => /^guide-(?:\d{2}|[1-9]\d{2})\.html$/.test(name)).sort();
  assert.deepEqual([...catalog.keys()].sort(), available, "every authored guide appears exactly once in the catalog");
  home.window.close();

  for (const [id, expectedFirst] of [["01","15"],["08","40"],["31","39"],["47","29"],["50","47"],["51","22"],["52","18"],["53","42"],["54","37"],["55","15"],["56","20"]]) {
    const file = `guide-${id}.html`;
    const html = fs.readFileSync(path.join(root, prefix, file), "utf8");
    const {window:w} = new JSDOM(html, {url:`https://test.invalid/techpomoshnik/${prefix}${file}?x=1#guide-checklist`,
      runScripts:"outside-only", pretendToBeVisual:true});
    const traffic = [];
    w.fetch = (...args) => { traffic.push(args); throw Error("offline"); };
    w.matchMedia = () => ({matches:false,addEventListener(){}});
    w.eval(code);
    const section = w.document.querySelector(".related-guides");
    assert.ok(section);
    assert.equal(section.querySelector("h2").textContent, language === "en" ? "Related guides" : "Похожие инструкции");
    const links = [...section.querySelectorAll(".related-guide-card a")];
    assert.equal(links.length,3);
    assert.equal(new Set(links.map(a=>a.href)).size,3);
    assert.equal(links[0].getAttribute("href"),`guide-${expectedFirst}.html`);
    for (const link of links) {
      const slug = link.getAttribute("href");
      assert.notEqual(slug,file);
      assert.equal(link.href,`https://test.invalid/techpomoshnik/${prefix}${slug}`);
      assert.deepEqual([link.textContent,link.nextElementSibling.textContent],catalog.get(slug));
    }
    assert.ok(w.document.querySelector(".guide-step-progress"));
    assert.deepEqual(traffic,[]);
    w.close();
  }
}
console.log("Related guides render local bilingual catalog previews without fetch, with topic-based links and existing checklist preserved.");
