"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const puppeteer = require("puppeteer-core");
const chromium = require("@sparticuz/chromium");
const root = path.dirname(__dirname);
const native = path.join(root, "android-app/app/src/main/assets/site");
const mime = {".html":"text/html; charset=utf-8",".js":"application/javascript",".css":"text/css",".svg":"image/svg+xml",".png":"image/png"};
const server = http.createServer((request, response) => {
  const match = new URL(request.url, "http://localhost").pathname.match(/^\/(web|android)\/(.+)$/);
  if (!match) return response.writeHead(404).end();
  const base = match[1] === "web" ? root : native;
  const file = path.resolve(base, match[2]);
  if (!file.startsWith(base + path.sep)) return response.writeHead(404).end();
  try {
    const body = fs.readFileSync(file);
    response.writeHead(200, {"Content-Type": mime[path.extname(file)] || "application/octet-stream"}).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
(async () => {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  const browserPath = process.env.CHROME_BIN;
  let browser;
  try {
    browser = await puppeteer.launch({
      executablePath: browserPath || await chromium.executablePath(),
      args: browserPath ? ["--no-sandbox","--disable-dev-shm-usage"] : chromium.args.filter(x => x !== "--single-process"),
      headless: true,
    });
    let count = 0;
    for (const mode of ["web", "android"]) {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("console", message => {
        if (message.type() === "error" && /content security policy|violates.*directive/i.test(message.text())) errors.push(message.text());
      });
      await page.evaluateOnNewDocument(() => {
        window.addEventListener("securitypolicyviolation", event => console.error("Content Security Policy Violation:", event.effectiveDirective));
      });
      for (const locale of ["", "en/"]) {
        for (const name of ["index.html","diagnostics.html","guide-02.html","android-guides.html","apps.html","devices.html","privacy.html","file-tools.html","404.html"]) {
          if (locale && name === "404.html") continue; // Localized recovery is provided by the single root 404 document.
          const url = origin + "/" + mode + "/" + locale + name;
          assert.equal((await page.goto(url, {waitUntil:"load"}))?.status(), 200, url);
          const policy = await page.evaluate(() => {
            const meta = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
            const first = document.querySelector("script");
            return {
              content: meta?.content,
              beforeScripts: first ? Boolean(meta?.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING) : Boolean(meta)
            };
          });
          assert.equal(policy.beforeScripts, true, url);
          assert.match(policy.content, /script-src 'self'(?: 'sha256-[^']+')*; script-src-attr 'none'/, url);
          assert.match(policy.content, /frame-src 'none'; object-src 'none'; base-uri 'none'/, url);
          assert.deepEqual(errors, [], url);
          count++;
        }
      }
      await context.close();
    }
    console.log("CSP active before scripts; no policy or runtime errors across " + count + " bilingual web and Android asset pages.");
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
