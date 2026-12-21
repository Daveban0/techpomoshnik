"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");
const html = fs.readFileSync(path.join(__dirname, "..", "404.html"), "utf8");
const init = pathname => {
  const dom = new JSDOM(html, {url: "https://test.invalid" + pathname});
  const document = dom.window.document;
  const destinations = [];
  const script = document.querySelector("script:not([src])").textContent;
  vm.runInNewContext(script, {document, location:{pathname,assign: url=>destinations.push(url)}, URLSearchParams});
  assert.equal(destinations.length,0,"Must not auto-redirect");
  return {dom,document,destinations,content:document.querySelector("#ru-content:not([hidden]),#en-content:not([hidden])")};
};
for (const [pathname,expected,language] of [
  ["/techpomoshnik/moved/guide_3.htm","/techpomoshnik/guide-03.html","ru"],
  ["/techpomoshnik/en/archive/guide_100.htm","/techpomoshnik/en/guide-100.html","en"],
  ["/techpomoshnik/en/guide-999.html",null,"en"],
  ["/techpomoshnik/en/archive/Guide50","/techpomoshnik/en/guide-50.html","en"],
  ["/techpomoshnik/en/guide-06/","/techpomoshnik/en/guide-06.html","en"],
  ["/techpomoshnik/en/guide-06.html",null,"en"],
  ["/techpomoshnik/guide-00.html",null,"ru"],
  ["/techpomoshnik/en/guide-00.html",null,"en"],
  ["/techpomoshnik/guide-006.html",null,"ru"],
  ["/techpomoshnik/xguide-06.html",null,"ru"],
  ["/techpomoshnik/x/guide-06.html.js",null,"ru"],
  ["/techpomoshnik/en/guide%2f-06.html",null,"en"],
  ["/techpomoshnikx/en/guide-06",null,"ru"]
]) {
  const t=init(pathname);
  assert.equal(t.document.documentElement.lang,language);
  const recovery=t.content.querySelector("[data-missing-recovery]");
  assert.equal(recovery.hidden,!expected);
  if(expected) assert.equal(recovery.querySelector("a").getAttribute("href"),expected);
  const form=t.content.querySelector("[data-missing-search]");
  assert.equal(form.hidden,false);
  const field=form.querySelector("input");
  field.value="   ";
  const submit=()=>form.dispatchEvent(new t.dom.window.Event("submit",{cancelable:true}));
  submit();
  assert.equal(t.destinations.length,0);
  field.value="Wi-Fi & звук/中文?";
  assert.equal(submit(),false,"No default form send");
  const dest=new URL(t.destinations[0],"https://test.invalid/");
  assert.equal(dest.pathname,language==="en"?"/techpomoshnik/en/":"/techpomoshnik/");
  assert.equal(dest.search,"");
  assert.equal(new URLSearchParams(dest.hash.slice(1)).get("q"),"Wi-Fi & звук/中文?");
  assert.ok(t.content.querySelector('a[href$="diagnostics.html"]'));
  t.dom.window.close();
}
const fallback=new JSDOM(html).window;
assert.ok(fallback.document.querySelector('noscript a[href="/techpomoshnik/en/diagnostics.html"]'));
assert.ok(fallback.document.querySelector('#ru-content a[href="/techpomoshnik/diagnostics.html"]'));
assert.ok(fallback.document.querySelector("#ru-content form").hidden);
fallback.close();
console.log("404 recovery: nested RU/EN known guides, strict rejection, no redirect, local-fragment search, no-JS links.");
