"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const root = path.join(__dirname, "..");
const code = fs.readFileSync(path.join(root, "related-guides.js"), "utf8");
const init = (file, html, hash="") => {
  const dom = new JSDOM(html ?? fs.readFileSync(path.join(root, file), "utf8"), {
    pretendToBeVisual:true, url:`https://test.invalid/${file}${hash}`, runScripts:"outside-only"
  });
  const w = dom.window;
  w.matchMedia = () => ({ matches:false, addEventListener() {} });
  w.HTMLElement.prototype.scrollIntoView = function () { w.testScrolled = this.id; };
  w.eval(code);
  return w;
};
(async () => {
  for (const [prefix,label] of [["","На этой странице"],["en/","On this page"]]) {
    const w=init(prefix+"guide-12.html",undefined,"#guide-section-2");
    const doc=w.document;
    const nav=doc.querySelector(".guide-contents");
    assert.equal(nav.getAttribute("aria-label"),label);
    const links=[...nav.querySelectorAll("a")];
    assert.ok(links.length >= 6);
    assert.ok(links.every(link=> {
      const target=doc.getElementById(decodeURIComponent(link.hash.slice(1)));
      return target?.matches("main article h2") && target.textContent.trim()===link.textContent &&
        !target.closest("[hidden]") && target.tabIndex === -1;
    }));
    assert.equal(nav.querySelectorAll('[aria-current="location"]').length,1);
    assert.equal(nav.querySelector('[aria-current="location"]').hash,"#guide-section-2");
    await new Promise(resolve=>w.requestAnimationFrame(resolve));
    assert.equal(w.testScrolled,"guide-section-2");
    const anchor=links.at(-1);
    assert.equal(anchor.hash,"#guide-details-title");
    anchor.click();
    await new Promise(resolve=>w.addEventListener("hashchange",resolve,{once:true}));
    assert.equal(w.location.hash,anchor.hash);
    assert.equal(anchor.getAttribute("aria-current"),"location");
    assert.ok(doc.querySelector(".guide-step-progress"));
    assert.ok(doc.getElementById("camera-guide-title"));
    w.close();
  }
  const short=init("guide-01.html","<main><article><h1>Title</h1><h2>Start</h2><p>Brief text</p><h2>End</h2></article></main>");
  assert.equal(short.document.querySelector(".guide-contents"),null);
  short.close();
  const collision=init("guide-01.html","<div id='guide-section-1'></div><main><article><h1>Title</h1><h2>One</h2><h2>Two</h2><h2>Three</h2></article></main>");
  assert.equal(collision.document.querySelector(".guide-contents a").hash,"#guide-section-1-2");
  collision.close();
  console.log("Guide contents passed: bilingual real guides, links, direct fragments, aria-current, authored areas, short guides and ID collisions.");
})().catch(error=>{console.error(error);process.exitCode=1;});
