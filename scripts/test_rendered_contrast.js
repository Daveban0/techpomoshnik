#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const chromium = require("@sparticuz/chromium");
const puppeteer = require("puppeteer-core");

const root = path.resolve(__dirname, "..");
const bundled = path.join(root, "android-app/app/src/main/assets/site");
const mime = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".svg": "image/svg+xml" };
const pages = ["index.html", "diagnostics.html", "devices.html", "apps.html", "about.html", "tools.html", "cases.html", "file-tools.html", "privacy.html", "battery-tools.html", "connection-help.html", "board-help.html", "guide-06.html", "guide-16.html", "guide-33.html", "guide-74.html", "guide-75.html", "guide-76.html", "guide-77.html", "guide-78.html", "guide-79.html"];
const minimum = 4.5;

function serve() {
  const server = http.createServer((req, res) => {
    try {
      const relative = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
      const base = relative.startsWith("/apk/") ? bundled : root;
      const file = path.resolve(base, relative.replace(/^\/(apk|site)\//, ""));
      if (!/^\/(apk|site)\//.test(relative) || !file.startsWith(base + path.sep)) return res.writeHead(404).end();
      fs.readFile(file, (error, bytes) => {
        if (error) return res.writeHead(404).end();
        res.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream" }).end(bytes);
      });
    } catch {
      res.writeHead(400).end();
    }
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

// Check actual computed foreground, opaque background and touch target geometry.
// Axe does not evaluate every gradient or state. These highlighted controls have
// solid surfaces in the Android shell, so transparent/unknown pairs fail here.
async function assertAndroidHomePairs(page) {
  const pairs = await page.evaluate(() => {
    const luminance = color => color.slice(0, 3).map(value => {
      const c = value / 255;
      return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
    }).reduce((result, channel, index) => result + channel * [.2126, .7152, .0722][index], 0);
    const parse = color => color.match(/[\d.]+/g)?.map(Number) || [];
    return [...document.querySelectorAll(".hero-platforms>p,.hero-platforms a:not(.hero-web-offline),.case-entry-point>a")].map(el => {
      const foreground = parse(getComputedStyle(el).color);
      let background = [];
      for (let node = el; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        const rgb = parse(style.backgroundColor);
        if (style.backgroundImage !== "none" || rgb[3] > 0 && rgb[3] < 1) break;
        if (rgb.length === 3 || rgb[3] === 1) { background = rgb; break; }
      }
      const a = luminance(foreground), b = luminance(background);
      const ratio = foreground.length >= 3 && background.length >= 3 ? (Math.max(a,b)+.05)/(Math.min(a,b)+.05) : 0;
      return { label: el.textContent.trim(), ratio, height: el.getBoundingClientRect().height, link: el.tagName === "A" };
    });
  });
  assert.equal(pairs.length, 6, "Expected shortcut heading, four links and journal");
  for (const pair of pairs) {
    assert.ok(pair.ratio >= minimum, `${pair.label}: ${pair.ratio.toFixed(2)}:1 < ${minimum}:1`);
    if (pair.link) assert.ok(pair.height >= 44, `${pair.label}: target is ${pair.height}px tall`);
  }
}

async function auditVisible(page, label) {
  // CSS is exercised normally; bypass CSP only in this local test to attach axe.
  if (!(await page.evaluate(() => !!window.axe))) {
    await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  }
  const failures = await page.evaluate(async () => {
    const audit = await axe.run(document, { runOnly: ["color-contrast"] });
    return audit.violations.flatMap(v => v.nodes.map(n => `${n.target.join(" ")}: ${n.any[0]?.data?.contrastRatio || "?"}:1`));
  });
  assert.deepEqual(failures, [], label);
}

async function auditPage(page, url, name, platform, mobile) {
  const result = await page.goto(url + name, { waitUntil: "load" });
  assert.equal(result.status(), 200, name);
  await auditVisible(page, name);
  if (name === "battery-tools.html") {
    const form="[data-battery-capacity]";
    await page.waitForSelector(form,{visible:true});
    await page.$eval("#battery-capacity [data-capacity-example]",e=>e.click());
    await auditVisible(page,"battery capacity result");
    await page.$eval("[data-capacity-design]",e=>{e.value="0";});
    await page.$eval(form+" button[type=submit]",e=>e.click());
    assert.equal(await page.$eval("[data-capacity-design]",e=>e.getAttribute("aria-invalid")),"true");
    await auditVisible(page,"battery capacity validation error");
  }
  if (name === "file-tools.html") {
    const form="[data-file-capacity-form]";
    await page.waitForSelector(form,{visible:true});
    await page.$eval("[data-capacity-example]",e=>e.click());
    await auditVisible(page,"successful storage estimate");
    assert.equal(await page.$eval("[data-capacity-summary]",e=>e.dataset.result),"match");
    await page.$eval(form,(f)=>{
      f.querySelector("[data-capacity-file]").value="4";
      f.querySelector("[data-capacity-file-unit]").value="GiB";
      f.querySelector("[data-capacity-disk]").value="fat32";
      f.querySelector("button[type=submit]").click();
    });
    await auditVisible(page,"FAT32 blocked storage estimate");
    assert.equal(await page.$eval("[data-capacity-summary]",e=>e.dataset.result),"different");
    assert.ok(await page.$$eval(form+" button",es=>es.filter(e=>!e.hidden).every(e=>e.getBoundingClientRect().height>=44)));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Storage form fits the viewport");
  }
  if (name === "board-help.html") {
    const input="[data-board-line]", submit='[data-board-form] button[type="submit"]', current='[data-board-choose="chip"]';
    await page.waitForSelector(submit,{visible:true});
    await page.$eval(input,e=>{ e.value="Wrong chip argument"; });
    await page.focus(submit);
    await page.keyboard.press("Enter");
    await page.waitForSelector("#board-chip",{visible:true});
    assert.equal(await page.$eval("#board-chip h2",e=>document.activeElement===e),true);
    assert.equal(await page.$eval(current,e=>e.getAttribute("aria-current")),"true");
    assert.ok(await page.$$eval(submit+","+current,es=>es.every(e=>e.getBoundingClientRect().height>=44)));
    await auditVisible(page,"board upload result and active stage");
  }
  if (name === "connection-help.html") {
    assert.match(await page.$eval("body",el=>getComputedStyle(el).fontFamily),/system-ui/,"Tools use the same readable type as the guides");
    const group='[data-connection-group="wifi"]';
    const result='[data-connection-question="wifi"] [data-connection-result="wifi-android"]';
    const current='[data-connection-card="wifi-android"]';
    const touch = await page.$eval(group,el=>el.getBoundingClientRect().height);
    assert.ok(touch>=44, "First choice meets minimum touch target");
    await page.focus(group);
    await page.keyboard.press("Enter");
    await page.waitForSelector(result,{visible:true});
    await page.focus(result);
    await page.keyboard.press("Enter");
    await page.waitForSelector(current,{visible:true});
    assert.equal(await page.$eval(current+" h3",el=>document.activeElement===el),true,"Focus moves to the result");
    await auditVisible(page,"visible result from the connection helper");
    const width=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
    assert.ok(width[0]<=width[1], "The connection helper fits: "+width.join(" / "));
    await page.$eval("[data-connection-back]",el=>el.scrollIntoView({block:"center",behavior:"instant"}));
    const point=await page.$eval("[data-connection-back]",el=>{
      const r=el.getBoundingClientRect();
      const x=r.x+r.width/2,y=r.y+r.height/2;
      return {x,y,reachable:el.contains(document.elementFromPoint(x,y))};
    });
    assert.equal(point.reachable,true,"The Back target is not covered by the Android navigation bar");
    if (mobile) await page.touchscreen.tap(point.x,point.y);
    else await page.mouse.click(point.x,point.y);
    await page.waitForFunction(selector=>document.activeElement===document.querySelector(selector),{timeout:2000},result)
      .catch(async()=>{
        const state=await page.evaluate(selector=>({
          active:document.activeElement.outerHTML.slice(0,200),
          answerHidden:!!document.querySelector(selector).closest("[hidden]"),
          viewport:visualViewport?.height
        }),result);
        assert.fail("Back must restore focus to the selected answer: "+JSON.stringify(state));
      });
  }
  if (mobile && /^guide-(?:\d{2}|[1-9]\d{2})\.html$/.test(name)) {
    const view=await page.evaluate(()=>{
      const heading=document.querySelector("main article h1");
      const steps=document.querySelector("main article .guide-step-progress");
      const notes=document.getElementById("guide-notes");
      return { title:heading?.getBoundingClientRect().bottom,viewport:innerHeight,
        notesAfterSteps:!!(steps?.compareDocumentPosition(notes)&Node.DOCUMENT_POSITION_FOLLOWING),
        notesLink:!!document.querySelector(".guide-quick-jumps a[href='#guide-notes']"),
        lightVersionInDark:document.documentElement.dataset.theme==="dark" &&
          getComputedStyle(document.querySelector(".version-note")||heading).backgroundColor==="rgb(243, 247, 255)" };
    });
    assert.ok(view.title>0&&view.title<view.viewport,"Guide title should appear on the first screen");
    assert.ok(view.notesAfterSteps&&view.notesLink,"Private notes follow the instructions and remain directly reachable");
    assert.equal(view.lightVersionInDark,false,"Version notes do not flash a light surface in dark mode");
  }
  if (name === "diagnostics.html") {
    const details = "#screen-help";
    const summary = details+" summary";
    assert.equal(await page.$eval(details, e=>e.open), false);
    await page.focus(summary);
    await page.keyboard.press("Enter");
    assert.equal(await page.$eval(details, e=>e.open), true, "Keyboard opens alternative display checks");
    const sizes=await page.$$eval(details+" a",links=>links.map(a=>a.getBoundingClientRect().height));
    assert.equal(sizes.length,4);
    assert.ok(sizes.every(height=>height>=44), "Alternative checks retain touch targets");
    await auditVisible(page, "visible alternative display checks");
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), true, "Display alternatives fit the current viewport");
    await page.keyboard.press("Enter");
    assert.equal(await page.$eval(details, e=>e.open), false);
    await page.click("[data-screen-start]");
    assert.equal(await page.$eval("#screen-test dialog", e=>e.open),true);
    await page.keyboard.press("Escape");
    assert.equal(await page.$eval("#screen-test dialog", e=>e.open),false);
  }
  if (name === "index.html") {
    const more = "[data-guide-pager] button";
    const countCards = () => page.$$eval("#grid .card", cards=>cards.length);
    assert.equal(await countCards(), 12);
    const target = await page.$eval(more, el => {
      const r=el.getBoundingClientRect();
      return { w:r.width,h:r.height };
    });
    assert.ok(target.w>=44&&target.h>=44, "Show more needs a touch target of at least 44 px");
    await page.focus(more);
    await page.keyboard.press("Enter");
    assert.equal(await countCards(), 24);
    assert.equal(await page.evaluate(()=>document.activeElement===document.querySelectorAll("#grid .card")[12]?.querySelector("a")), true);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), true, "No horizontal page overflow");
  }
  if (mobile && name === "index.html") {
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), await page.evaluate(() => innerWidth));
    for (const selector of ["#grid .card > a","#new-guides li > a"]) {
      if (selector.startsWith("#new-guides")) await page.$eval("#new-guides", details=>{details.open=true;});
      const targets=await page.$$eval(selector, nodes=>nodes.map(e=>{const r=e.getBoundingClientRect();return Math.min(r.width,r.height);}));
      assert.ok(targets.length&&targets.every(n=>n>=44), selector+" should provide a 44px touch target");
      if (selector.startsWith("#new-guides")) await page.$eval("#new-guides", details=>{details.open=false;});
    }

    if (platform === "apk") {
      await assertAndroidHomePairs(page);
      await page.keyboard.press("Tab");
      await page.focus(".hero-platforms a");
      const focusRing = await page.$eval(".hero-platforms a", a => [getComputedStyle(a).outlineStyle, getComputedStyle(a).outlineWidth]);
      assert.equal(focusRing[0], "solid");
      assert.ok(parseFloat(focusRing[1]) >= 2);
    }
  }
}

async function checkReadingSettings(browser, origin) {
  for (const [platform, locale] of [["site", ""], ["apk", ""], ["apk", "en/"]]) {
    const context = await browser.createBrowserContext();
    try {
      const p = await context.newPage();
      await p.setBypassCSP(true);
      await p.setViewport({ width:393, height:850, isMobile:true, hasTouch:true });
      const media = theme => p.emulateMediaFeatures([{ name:"prefers-color-scheme",value:theme },{ name:"prefers-reduced-motion",value:"reduce" }]);
      await media("light");
      const home = `${origin}/${platform}/${locale}index.html`;
      await p.goto(home,{ waitUntil:"load" });
      if (platform === "apk") {
        await p.click(".app-search-open");
        await auditVisible(p, "open Android search");
        await p.keyboard.press("Escape");
        await p.click(".app-tab[href='#app-more']");
        assert.equal(await p.$eval("#app-theme-mode",e=>e.value),"system");
        await p.select("#app-theme-mode","dark");
      } else {
        await p.click(".mobile-nav-toggle");
        await p.click("#themeToggle");
      }
      assert.equal(await p.$eval("html", e=>e.dataset.theme),"dark");
      const stronger = platform === "apk" ? ".app-outline-choice" : "#readingOutlines";
      const largerText = platform === "apk" ? ".app-reading-size-step:last-child" : ".text-size-step:last-child";
      const resetText = platform === "apk" ? ".app-reading-size-value" : ".text-size-value";
      await p.click(largerText);
      assert.equal(await p.$eval(resetText,e=>e.textContent),"110%");
      await p.click(resetText);
      assert.equal(await p.$eval(resetText,e=>e.textContent),"100%");
      assert.equal(await p.evaluate(()=>localStorage.getItem("techpomoshnik-text-size")),null);
      assert.equal(await p.$eval("html",e=>e.dataset.theme),"dark");
      await p.click(stronger);
      assert.equal(await p.$eval("html",e=>e.dataset.strongerOutlines),"true");
      const claim = ".hero-platforms a:not(.hero-web-offline)";
      assert.match(await p.$eval(claim,e=>getComputedStyle(e).boxShadow),/inset/);
      await p.reload({ waitUntil:"load" });
      assert.equal(await p.$eval("html",e=>e.dataset.themePreference),"dark");
      assert.equal(await p.$eval("html",e=>e.dataset.strongerOutlines),"true");
      if (platform === "apk") {
        await p.click(".app-tab[href='#app-more']");
        await p.select("#app-theme-mode","system");
      } else {
        await p.click(".mobile-nav-toggle");
        await p.click("#themeSystem");
      }
      assert.equal(await p.$eval("html",e=>e.dataset.theme),"light");
      assert.equal(await p.evaluate(()=>localStorage.getItem("techpomoshnik-theme")),null);
      await media("dark");
      await p.waitForFunction(()=>document.documentElement.dataset.theme==="dark");
      await p.click(stronger);
      assert.equal(await p.$eval("html",e=>e.dataset.strongerOutlines),"false");
      assert.equal(await p.evaluate(()=>localStorage.getItem("techpomoshnik-stronger-outlines")),null);
      await p.goto(`${origin}/${platform}/${locale}diagnostics.html#guided-check`,{waitUntil:"load"});
      await p.click("#device-grid button");
      await p.waitForSelector("#diagnosticsSearchHelp",{visible:true});
      await auditVisible(p,"dark guided diagnosis after choosing a device");
    } finally { await context.close(); }
  }
}

async function checkForcedPalette(browser, origin) {
  for (const [platform, lang, scheme, width] of [
    ["site", "", "light", 393], ["site", "en/", "dark", 1024],
    ["apk", "", "dark", 320], ["apk", "en/", "light", 393]
  ]) {
    const context=await browser.createBrowserContext();
    try {
      const p=await context.newPage();p.setDefaultTimeout(6000);
      await p.setViewport({width,height:830,isMobile:width<500,hasTouch:width<500});
      const cdp=await p.createCDPSession();
      await cdp.send("Emulation.setEmulatedMedia",{features:[
        {name:"forced-colors",value:"active"},
        {name:"prefers-color-scheme",value:scheme},
        {name:"prefers-reduced-motion",value:"reduce"}
      ]});
      const go=async name=>{
        const response=await p.goto(`${origin}/${platform}/${lang}${name}`,{waitUntil:"load"});
        assert.ok(response.ok(),name);
        assert.ok(await p.evaluate(()=>matchMedia("(forced-colors: active)").matches));
      };
      // Derive concrete system colors from the actual palette used by this browser.
      const colors=()=>p.evaluate(()=>{
        const e=document.createElement("span");document.body.append(e);
        e.style.forcedColorAdjust="none";
        const pairs=["Canvas","CanvasText","LinkText","ButtonText","Highlight"].map(name=>{
          e.style.color=name;return [name,getComputedStyle(e).color];
        });e.remove();return Object.fromEntries(pairs);
      });
      const style=(selector,...props)=>p.$eval(selector,(e,props)=>{
        const s=getComputedStyle(e);return Object.fromEntries(props.map(x=>[x,s[x]]));
      },props);
      await go("index.html");
      const system=await colors();
      assert.notEqual(system.Canvas,system.CanvasText);
      await p.keyboard.press("Tab");
      const shortcut=".hero-platforms a:not(.hero-web-offline)";
      await p.focus(shortcut);
      const focus=await style(shortcut,"outlineColor","outlineWidth","outlineStyle","borderTopColor");
      assert.equal(focus.outlineColor,system.Highlight,"Shortcuts stay visibly focused when theme colors are replaced");
      assert.ok(parseFloat(focus.outlineWidth)>=2);assert.equal(focus.outlineStyle,"solid");
      assert.equal(focus.borderTopColor,system.LinkText);
      assert.equal((await style(".case-entry-point>a","borderTopWidth")).borderTopWidth,"1px");
      if(platform==="apk") {
        await p.waitForSelector('.app-tab[aria-current="page"]',{visible:true});
        assert.equal((await style('.app-tab[aria-current="page"] span',"textDecorationLine")).textDecorationLine,"underline");
        assert.equal((await style('.app-tab:not([aria-current]) span',"textDecorationLine")).textDecorationLine,"none");
      }

      await go("board-help.html");
      const selected='[data-board-choose="chip"]';
      const standby='[data-board-choose="port"]';
      await p.focus(selected);await p.keyboard.press("Enter");
      await p.waitForSelector("#board-chip",{visible:true});
      assert.equal(await p.$eval(selected,e=>e.getAttribute("aria-current")),"true");
      assert.equal((await style(selected,"textDecorationLine")).textDecorationLine,"underline");
      assert.equal((await style(standby,"textDecorationLine")).textDecorationLine,"none");
      assert.equal((await style("#board-chip h2","outlineColor")).outlineColor,system.Highlight);
      assert.equal(await p.$eval("#board-chip h2",e=>e===document.activeElement),true);

      await go("connection-help.html#usb");
      await p.waitForSelector("[data-connection-result=usb-drive]",{visible:true});
      await p.focus("[data-connection-result=usb-drive]");
      await p.keyboard.press("Enter");
      const route="[data-connection-card=usb-drive] .usb-route";
      await p.waitForSelector(route,{visible:true});
      assert.equal((await style(route+" .usb-track","stroke")).stroke,system.CanvasText);
      assert.equal((await style(route+" .usb-trace","stroke","animationName")).stroke,system.Highlight);
      assert.equal((await style(route+" .usb-trace","animationName")).animationName,"none");
      assert.equal(await p.$$eval(route+" .usb-labels span",xs=>xs.length),3);

      await go("diagnostics.html#screen-test");
      await p.focus("[data-screen-start]");await p.keyboard.press("Enter");
      const red='[data-screen-color="red"]';
      await p.waitForSelector(red,{visible:true});
      await p.focus(red);await p.keyboard.press("Enter");
      assert.equal(await p.$eval(red,e=>e.getAttribute("aria-pressed")),"true");
      assert.equal((await style(".screen-check-view","forcedColorAdjust")).forcedColorAdjust,"none");
      assert.equal((await style("[data-screen-panel]","forcedColorAdjust")).forcedColorAdjust,"auto");
      const sample=(await style(".screen-check-view","backgroundColor")).backgroundColor;
      const [r,g,b]=sample.match(/\d+/g).map(Number);
      assert.ok(r>200 && g<50 && b<50,`Display diagnosis keeps the actual red sample, got ${sample}`);
    } finally {await context.close();}
  }
  console.log("PASS: four forced-color views keep keyboard focus, selections and the literal display-test colors.");
}

async function main() {
  assert.ok(fs.existsSync(path.join(bundled, "index.html")), "Run python android-app/sync_site.py first");
  const server = await serve();
  const origin = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    const externalChrome = process.env.CHROME_BIN;
    browser = await puppeteer.launch({
      executablePath: externalChrome || await chromium.executablePath(),
      args: externalChrome
        ? ["--no-sandbox", "--disable-dev-shm-usage", "--disable-background-networking"]
        : [...chromium.args.filter(arg => arg !== "--single-process"), "--disable-dev-shm-usage"],
      dumpio: process.env.CHROME_DEBUG === "1",
      headless: true
    });
    await checkForcedPalette(browser, origin);
    if (process.env.TP_FORCED_ONLY === "1") return;
    const jobs = [];
    for (const platform of ["site", "apk"]) {
      for (const theme of ["light", "dark"]) {
        for (const locale of ["", "en/"]) jobs.push({ platform, theme, locale, width: theme === "light" ? 393 : 320 });
      }
    }
    jobs.push({ platform:"site", theme:"dark", locale:"", width:1280, names:["index.html"] });
    const failures = [];
    let count = 0;
    await Promise.all(Array.from({ length: 2 }, async () => {
      while (jobs.length) {
        const { platform, theme, locale, width, names = pages } = jobs.shift();
        const context = await browser.createBrowserContext();
        try {
          const p = await context.newPage();
          const mobile = width < 500;
          await p.setBypassCSP(true);
          await p.setViewport({ width, height: 850, isMobile: mobile, hasTouch: mobile });
          await p.emulateMediaFeatures([{ name:"prefers-color-scheme", value:theme }, { name:"prefers-reduced-motion", value:"reduce" }]);
          await p.setRequestInterception(true);
          p.on("request", req => {
            const u = req.url();
            void (u.startsWith(origin + "/") || u.startsWith("data:") || u.startsWith("blob:") ? req.continue() : req.abort()).catch(() => {});
          });
          const address = `${origin}/${platform}/${locale}`;
          for (const name of names) {
            try { await auditPage(p, address, name, platform, mobile); count++; }
            catch (error) { failures.push(`${platform}/${locale}${name} ${theme} ${width}: ${error.message}`); }
          }
        } finally { await context.close(); }
      }
    }));
    if (failures.length) throw Error(failures.join("\n"));
    await checkReadingSettings(browser, origin);
    console.log(`PASS: ${count} rendered page/theme checks. Android shortcuts and journal meet 4.5:1 with 44px touch targets.`);
    console.log("PASS: manual and system themes and stronger outlines persist and can be reversed in web and Android views.");
  } finally {
    try { await browser?.close(); }
    finally { await new Promise(resolve => server.close(resolve)); }
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
