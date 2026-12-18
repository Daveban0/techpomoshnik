"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");
const theme = fs.readFileSync("site-theme.js", "utf8");
const shell = fs.readFileSync("android-app/app-shell.js", "utf8");
for (const language of ["ru", "en"]) {
  const path = language === "en" ? "en/index.html" : "index.html";
  const dom = new JSDOM(fs.readFileSync(path, "utf8"), {
    url: "https://appassets.androidplatform.net/assets/site/" + path,
    runScripts: "outside-only",
  });
  const { window } = dom;
  const { document, Element } = window;
  delete Element.prototype.replaceChildren;
  assert.equal(Element.prototype.replaceChildren, undefined);
  window.matchMedia = () => ({ matches: false, addListener() {} });
  window.eval(theme);
  const target = document.createElement("div");
  const moving = document.createElement("span");
  const fragment = document.createDocumentFragment();
  fragment.append(document.createElement("em"));
  target.append(moving, "old");
  target.replaceChildren("new", moving, fragment);
  assert.equal(target.innerHTML, "new<span></span><em></em>");
  const fallback = Element.prototype.replaceChildren;
  window.eval(shell);
  window.dispatchEvent(new window.Event("DOMContentLoaded"));
  document.dispatchEvent(new window.Event("DOMContentLoaded"));
  assert.ok(document.body.classList.contains("app-home-compact"), "an older WebView completes compact home initialization");
  assert.equal(document.querySelectorAll(".app-hub-details").length, 3);
  assert.ok(document.querySelector(".case-entry-point>a"));
  assert.equal(Element.prototype.replaceChildren, fallback);
  dom.window.close();
}
console.log("Older WebView fallback keeps both app home pages, their sections and journal action usable.");
