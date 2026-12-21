"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { chromium, firefox, webkit } = require("playwright");

const root = path.resolve(__dirname, "..");
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png" };
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, "http://localhost").pathname;
  if (pathname === "/frame-host.html") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(
      '<!doctype html><html><head><meta charset="utf-8"><title>Frame host</title></head><body><iframe title="Embedded site" src="/index.html"></iframe></body></html>'
    );
    return;
  }
  let relative;
  try { relative = decodeURIComponent(pathname).replace(/^\/+/, "") || "index.html"; }
  catch { res.writeHead(400).end(); return; }
  const file = path.resolve(root, relative);
  if (!file.startsWith(root + path.sep)) { res.writeHead(404).end(); return; }
  fs.readFile(file, (err, bytes) => {
    if (err) { res.writeHead(404).end(); return; }
    res.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream" }).end(bytes);
  });
});

(async () => {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    for (const engine of [chromium, firefox, webkit]) {
      const browser = await engine.launch({ headless: true });
      try {
        const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
        const errors = [];
        page.on("pageerror", error => errors.push(error.message));
        page.on("console", message => {
          if (message.type() === "error" && /content security policy|violates.*directive/i.test(message.text())) errors.push(message.text());
        });
        for (const route of ["/index.html", "/en/index.html", "/guide-100.html", "/en/guide-100.html", "/board-help.html", "/en/board-help.html"]) {
          const response = await page.goto(origin + route, { waitUntil: "load" });
          assert.equal(response.status(), 200, `${engine.name()} ${route}`);
          assert.equal(await page.locator('meta[http-equiv="Content-Security-Policy"]').count(), 1, `${engine.name()} CSP ${route}`);
          assert.equal(await page.locator('script[src$="frame-guard.js"]').count(), 1, `${engine.name()} frame guard ${route}`);
          assert.equal(await page.evaluate(() => document.documentElement.hidden), false, `${engine.name()} top-level page remains visible ${route}`);
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${engine.name()} horizontal overflow ${route}`);
          assert.deepEqual(errors, [], `${engine.name()} runtime/CSP ${route}`);
        }
        for (const [route, query, input] of [["/index.html", "wifi", "#search"], ["/en/index.html", "wifi", "#q"]]) {
          await page.goto(origin + route, { waitUntil: "load" });
          await page.locator(input).fill(query);
          assert.equal(await page.locator(input).inputValue(), query, `${engine.name()} interactive search ${route}`);
          assert.deepEqual(errors, [], `${engine.name()} search runtime ${route}`);
        }
        await page.goto(origin + "/board-help.html", { waitUntil: "load" });
        await page.locator('[data-board-example="Wrong chip argument"]').click();
        await page.locator("#board-chip").waitFor({ state: "visible" });
        assert.equal(await page.locator('[data-board-choose="chip"]').getAttribute("aria-current"), "true", `${engine.name()} board helper stage`);
        assert.deepEqual(errors, [], `${engine.name()} board-helper runtime`);

        await page.goto(origin + "/frame-host.html", { waitUntil: "load" });
        const framed = page.frameLocator("iframe[title='Embedded site']");
        await framed.locator("body").waitFor({ state: "attached" });
        await page.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.documentElement?.hidden === true);
        assert.equal(await page.locator("iframe").count(), 1, `${engine.name()} iframe remains non-navigating`);
        assert.deepEqual(errors, [], `${engine.name()} frame-guard runtime`);
        console.log(`${engine.name()}: bilingual pages, mobile width, search, board helper and frame guard passed.`);
      } finally {
        await browser.close();
      }
    }
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
