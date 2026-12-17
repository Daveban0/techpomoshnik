"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.join(__dirname, "..");
const code = fs.readFileSync(path.join(root, "site-theme.js"), "utf8").split("})();")[0] + "})();";
let handler;
let destination;
const ctx = { URL, URLSearchParams, window: { location: {
  href: "https://example.test/tech/en/guide-03.html",
  assign(href) { destination = new URL(href); }
} }, document: { addEventListener(type, cb) { if(type === "submit") handler = cb; } } };
vm.runInNewContext(code, ctx);
const search = ctx.window.localGuideSearch;
const old = new URL("https://example.test/tech/en/index.html?q=Wi-Fi&topic=Android#topics");
assert.equal(search.read(old), "Wi-Fi");
const next = search.write(old, "поиск a+b&c?");
assert.equal(next.search, "?topic=Android");
assert.equal(search.read(next), "поиск a+b&c?");
assert.equal(search.isSearch(next), true);
assert.equal(search.write(next, "").hash, "");
const nonSearchHash = new URL("https://example.test/tech/index.html#saved-guides");
assert.equal(search.write(nonSearchHash, "").hash, "#saved-guides");

let prevented = false;
handler({
  target: { matches: () => true, querySelector: () => ({ value: "  quiet tone  " }),
    getAttribute: () => "index.html" },
  preventDefault() { prevented = true; }
});
assert.ok(prevented);
assert.equal(destination.pathname, "/tech/en/index.html");
assert.equal(destination.search, "");
assert.equal(search.read(destination), "quiet tone");
assert.ok(destination.hash.startsWith("#q="));
console.log("Search privacy tests passed: legacy links, browser-only queries, preserved filters and safe navigation.");
