"use strict";

const assert = require("node:assert/strict");
const { readFileSync, readdirSync } = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const root = path.join(__dirname, "..");
const read = file => readFileSync(path.join(root, file), "utf8");

function page(locale, { native = false, initial = "", reduce = false } = {}) {
  const { window } = new JSDOM(read(locale + "index.html"), {
    url: "https://example.test/techpomoshnik/" + locale + initial, runScripts: "outside-only"
  });
  const doc = window.document;
  window.matchMedia = query => ({ matches: reduce && query.includes("reduced-motion"), addEventListener() {} });
  const topics = doc.getElementById("topics");
  const scrolls = [];
  topics.scrollIntoView = ({ behavior }) => scrolls.push(behavior);
  if (native) {
    const meta = doc.createElement("meta");
    meta.name = "techpomoshnik-native-app";
    doc.head.append(meta);
  }
  window.eval(read("site-theme.js"));
  window.eval(read("smart-search.js"));
  const home = [...doc.scripts].find(script => script.textContent.includes("function render(){"));
  assert.ok(home);
  window.eval(home.textContent);
  const input = doc.querySelector("#searchForm input");
  return {
    window, doc, topics, scrolls,
    type(query) {
      input.value = query;
      input.dispatchEvent(new window.Event("input", { bubbles: true }));
    },
    submit() {
      doc.getElementById("searchForm").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
    },
    matches() {
      return [...doc.querySelectorAll("#toolSearchList a")].map(link => link.getAttribute("href"));
    }
  };
}

for (const locale of ["", "en/"]) {
  const en = !!locale;
  const { doc, window, topics, scrolls, type, submit, matches } = page(locale, { reduce:true });
  const panel = doc.getElementById("toolSearchResults");
  assert.equal(panel.hidden, true, "No tools on an empty query");
  for (const card of doc.querySelectorAll("#grid .card")) {
    assert.ok(card.querySelector("a").getAttribute("aria-label").endsWith(card.querySelector("h3").textContent));
    assert.equal(card.querySelector(".icon").getAttribute("aria-hidden"), "true");
  }
  const checks = [
    [en ? "test microphone" : "как проверить микрофон", "diagnostics.html#mic-test"],
    [en ? "dead pixels" : "битые пиксели", "diagnostics.html#screen-test"],
    [en ? "mouse test" : "проверка мыши", "diagnostics.html#input-test"],
    [en ? "touchscreen test" : "проверить тачскрин", "diagnostics.html#input-test"],
    [en ? "keyboard test" : "проверить клавиатуру", "guide-38.html#keyboard-test"],
    [en ? "speaker test" : "нет звука", "guide-06.html#sound-check"],
    [en ? "test webcam" : "проверка камеры", "diagnostics.html#camera-test"],
    [en ? "Wi-Fi connection" : "не работает вайфай", "diagnostics.html#network-test"],
    [en ? "browser FPS" : "проверка фпс", "diagnostics.html#frame-test"]
  ];
  for (const [query, href] of checks) {
    type(query);
    assert.deepEqual(matches(), [href], query);
    assert.equal(doc.querySelector("#guideAssistList a").getAttribute("href"), href, "A live link appears near the search field");
    assert.equal(panel.hidden, false);
    assert.equal(window.location.search, "", "Queries are still outside the HTTP request");
    assert.equal(new URLSearchParams(window.location.hash.slice(1)).get("q"), query);
  }
  for (const query of (en ? ["screen brightness", "display font size", "windows display scale", "screen contrast", "notification sound", "keyboard layout", "Bluetooth headphones"] : ["запись экрана", "шрифт на экране", "масштаб дисплея windows", "контраст монитора", "звук уведомлений", "раскладка клавиатуры", "подключение блютуз"])) {
    type(query);
    assert.deepEqual(matches(), [], query);
    assert.equal(panel.hidden, true);
  }
  type(en ? "second monitor is black" : "не показывает второй монитор");
  assert.ok(matches().includes("diagnostics.html?device=Windows&issue=external-display"));
  type(en ? "phone won’t charge" : "телефон не заряжается");
  assert.deepEqual(matches(), ["diagnostics.html?device=Android&issue=charging"]);
  type(en ? "laptop won’t charge" : "ноутбук не заряжается");
  assert.ok(!matches().includes("diagnostics.html?device=Android&issue=charging"));
  for (const [query, expected] of [
    [en ? "my Android phone won’t turn on" : "телефон не включается", "Android&issue=phone-startup"],
    [en ? "phone screen stays black" : "чёрный экран на телефоне", "Android&issue=phone-startup"],
    [en ? "my laptop won’t boot" : "ноутбук не загружается", "Windows&issue=pc-startup"],
    [en ? "PC has no power" : "нет питания у компьютера", "Windows&issue=pc-startup"]
  ]) {
    type(query);
    assert.ok(matches().includes("diagnostics.html?device=" + expected), query);
  }
  for (const query of (en ? ["turn on laptop flashlight","phone camera screen is black", "Windows update won't start"] : ["как включается телефон","не включается камера ноутбука", "не загружается обновление Windows"])) {
    type(query);
    assert.ok(!matches().some(link=>link.includes("startup")), query);
  }
  for (const [query, result] of [
    [en ? "Android connected to Wi-Fi but no internet" : "андроид подключен к вайфаю но нет интернета", "wifi-android"],
    [en ? "Windows connected to Wi-Fi but no internet" : "windows подключен к вайфай но нет интернета", "wifi-windows"],
    [en ? "Bluetooth muffled during calls" : "блютуз звук глухой в звонке", "bt-call"],
    [en ? "Wear OS watch disconnects" : "часы wear os теряют связь", "bt-watch-drops"],
    [en ? "Mobile data not working but signal bars" : "мобильный интернет не работает но есть сигнал", "mobile-data-off"]
  ]) {
    type(query);
    assert.equal(matches()[0],"connection-help.html#"+result,query);
  }
  type("zznotfoundzz");
  assert.equal(doc.getElementById("empty").style.display, "block");
  const [query, href] = checks.find(([,link])=>link.includes("mic-test"));
  type(query);
  const filter = [...doc.querySelectorAll(".filters button")].at(-1);
  filter.click();
  assert.equal(filter.getAttribute("aria-pressed"), "true");
  assert.deepEqual(matches(), [href], "Tool links stay available across guide filters");
  assert.equal(doc.getElementById("empty").style.display, "none", "A test-only query is not an empty result");
  submit();
  assert.ok(topics.contains(doc.activeElement), "Submit moves keyboard focus to results");
  assert.deepEqual(scrolls, ["instant"], "Reduced-motion mode does not scroll with animation");
  const input = doc.querySelector("#searchForm input");
  assert.equal(doc.querySelector("#guideQueryControls bdi").textContent, query);
  doc.querySelector("[data-edit-query]").click();
  assert.equal(doc.activeElement, input);
  assert.equal(input.selectionEnd, query.length);
  doc.querySelector("[data-clear-query]").click();
  assert.equal(doc.activeElement, input);
  assert.equal(input.value, "");
  assert.equal(doc.getElementById("guideQueryControls").hidden, true);
  assert.equal(panel.hidden, true);
  assert.equal(window.location.hash, "");
  const wrongDisplay = en ? "вуфв зшчуды" : ",bnst gbrctkb";
  type(wrongDisplay);
  const correction = doc.getElementById("guideAssistAction");
  assert.equal(correction.hidden, false, "Wrong layout is detected for a tool-only search");
  assert.ok(correction.textContent.includes(checks[1][0]), correction.textContent);
  submit();
  assert.equal(doc.activeElement, input, "Submitting an unmatched phrase keeps the suggestion nearby");
  correction.click();
  assert.equal(input.value, checks[1][0]);
  assert.deepEqual(matches(), [checks[1][1]]);
  assert.equal(filter.getAttribute("aria-pressed"), "true", "Tool recovery preserves the selected topic");
  window.close();

  const deep = page(locale, { initial: "#q=" + encodeURIComponent(query) });
  assert.deepEqual(deep.matches(), [href], "Direct search links work on first load");
  deep.submit();
  assert.deepEqual(deep.scrolls, ["smooth"]);
  deep.window.close();
  const native = page(locale, { native: true });
  native.type(query);
  assert.deepEqual(native.matches(), ["diagnostics.html#mic-test"], "The microphone check stays inside the app");
  native.type(en?"microphone":"микрофон");
  assert.deepEqual(native.matches(), ["diagnostics.html#mic-test"], "The app offers the same microphone tool as the website");
  native.type(en?"connected but no internet":"вайфай есть но нет интернета");
  assert.equal(native.matches()[0],"connection-help.html#wifi","A matching offline guide remains inside the APK");
  native.type(en?"mobile data":"мобильный интернет");
  assert.equal(native.matches()[0],"connection-help.html#mobile");
  native.type(checks[1][0]);
  assert.deepEqual(native.matches(), [checks[1][1]], "Other native-compatible browser tools remain available");
  native.window.close();
}
console.log("Bilingual homepage tool search, real result links, guide filters, history-safe URLs, reduced motion and Android fallback all pass.");

for(const locale of ["","en/"]){
 const {doc,window,type}=page(locale,{native:true});
 const grid=doc.getElementById("grid"),pager=doc.querySelector("[data-guide-pager]");
 const more=pager.querySelector("button"),status=pager.querySelector("[role=status]");
 const visible=()=>[...grid.querySelectorAll("a")].map(link=>link.getAttribute("href"));
 const inventory=readdirSync(path.join(root,locale)).filter(file=>/^guide-(?:\d{2}|[1-9]\d{2})\.html$/.test(file)).length;
 assert.equal(visible().length,12,"The first batch stays compact");
 assert.equal(pager.hidden,false);
 assert.match(status.textContent,new RegExp(`12.*${inventory}`));
 const first=visible();
 more.click();
 assert.deepEqual(visible().slice(0,12),first,"More does not replace existing cards");
 assert.equal(visible().length,24);
 assert.equal(doc.activeElement,grid.children[12].querySelector("a"),"Keyboard focus reaches the first newly shown guide");
 assert.equal(window.history.state.guideBatch,24,"Browser back can restore the amount already browsed");
 type(locale?"display scale":"масштаб дисплея windows");
 assert.ok(visible().includes("guide-72.html"));
 assert.equal(window.history.state.guideBatch,undefined,"Changing the search resets its batch");
 type("");
 assert.equal(visible().length,12);
 const queries=locale?["Android screen times out too soon","laptop screen turns off too quickly","watch will not wake with a gesture"]:["экран не тухнет на андроиде","ноутбук быстро уходит в сон","экран часов не просыпается от поднятия руки"];
 for(const [index,query] of queries.entries()){
  type(query);
  const target="guide-"+(74+index)+".html";
  assert.equal(visible()[0],target,query);
  assert.equal(doc.querySelector("#guideAssistList a").getAttribute("href"),target);
  assert.ok(!doc.querySelector('#toolSearchList a[href$="#screen-test"]'),"A timeout is not a request for the pixel test");
 }
 type("");
 let loops=0;
 while(!more.hidden&&loops++<10)more.click();
 assert.equal(visible().length,inventory);
 assert.equal(new Set(visible()).size,inventory,"Every guide remains reachable without duplicates");
 assert.match(status.textContent,new RegExp(`${inventory}.*${inventory}`));
 assert.equal(more.hidden,true);
 type("zznotfoundzz");
 assert.equal(pager.hidden,true,"The paginator stays hidden for an empty result");
 window.close();
}
console.log("Compact bilingual guide lists, keyboard focus, filtering and last-page state passed.");

for(const locale of ["","en/"]){
 const {matches,type,doc,window}=page(locale,{native:true});
 const en=!!locale;
 const expected=code=>"windows-errors.html#code-"+code;
 for(const [query,result] of [
  ["80070070", [expected("80070070")]],
  [en?"0xC1900101 — 0x20017":"0хC1900101 — 0х20017", [expected("c1900101")]],
  [en?"Update error 80070005 and 8024402C":"Ошибка обновления 80070005 и 8024402C", [expected("80070005"),expected("8024402c")]],
  [en?"Windows Update error 0xDEADBEEF":"Ошибка обновления Windows 0xDEADBEEF", ["windows-errors.html"]],
  [en?"Windows update error code":"Код ошибки обновления Windows", ["windows-errors.html"]],
  ["0xDEADBEEF", []],
  [en?"Windows application error 0xDEADBEEF":"Ошибка приложения в Windows 0xDEADBEEF", []],
  ["00x80070070A", []],
  [en?"Android update error 0x80070070":"Ошибка обновления Android 0х80070070", []],
  [en?"hash 0x80070070":"хеш 0х80070070", []]
 ]){
  type(query);
  assert.deepEqual(matches(),result,query);
  assert.ok(!window.location.search);
  if(result[0]?.includes("#code-")){
   assert.ok(doc.querySelector("#toolSearchList a").textContent.includes("0x"));
   assert.ok(/#code-[0-9a-f]{8}$/.test(result[0]));
  }
 }
 window.close();
}
console.log("Exact and composite Windows Update codes route locally without mislabelling unrelated codes.");

for (const locale of ["", "en/"]) {
  const en = !!locale;
  for (const native of [false, true]) {
    const { doc, window, type, submit, scrolls } = page(locale, { native });
    const input = doc.querySelector("#searchForm input");
    const assist = doc.getElementById("guideSearchAssist");
    const press = (node, key, props = {}) =>
      node.dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...props }));
    const filter = (topic) =>
      doc.querySelector(en ? `.filters [data-cat="${topic}"]` : `.filters [data-filter="${topic}"]`).click();

    filter("Windows");
    type("qxzznpz");
    assert.equal(doc.querySelectorAll("#grid .card").length, 0, "Examples are not shown as matching guides");
    assert.equal(assist.hidden, false);
    assert.match(doc.getElementById("guideAssistStatus").textContent, en ? /short symptom/ : /коротко описать симптом/);
    let buttons = [...assist.querySelectorAll("li button")];
    assert.equal(buttons.length, 3);
    assert.equal(buttons[0].textContent, en ? "no sound on Windows" : "нет звука");
    submit();
    assert.equal(scrolls.length, 0, "Submitting an unmatched phrase leaves the recovery options by the search field");
    buttons = [...assist.querySelectorAll("li button")];
    assert.equal(doc.activeElement, input);
    assert.equal(press(input, "ArrowDown", { isComposing:true }), true);
    assert.equal(doc.activeElement, input);
    press(input, "ArrowDown");
    assert.equal(doc.activeElement, buttons[0]);
    press(buttons[0], "ArrowDown");
    assert.equal(doc.activeElement, buttons[1]);
    press(buttons[1], "ArrowUp");
    assert.equal(doc.activeElement, buttons[0]);
    press(buttons[0], "ArrowUp");
    assert.equal(doc.activeElement, input);
    press(input, "ArrowUp");
    assert.equal(doc.activeElement, buttons[2]);
    press(buttons[2], "Escape");
    assert.equal(doc.activeElement, input);
    assert.equal(assist.hidden, true);
    type("qxzznpz2");
    const first = assist.querySelector("li button");
    assert.ok(first);
    first.click();
    assert.equal(doc.activeElement, input);
    assert.equal(input.value, en ? "no sound on Windows" : "нет звука");
    assert.equal(doc.querySelector(".filters .filter.active")?.textContent.trim(), "Windows");
    assert.ok(doc.querySelector("#grid .card a[href='guide-06.html']"));
    assert.doesNotMatch(window.location.search, /qxzznpz|no.sound|нет.звука/i, "The search remains local");
    press(input, "ArrowDown");
    assert.equal(doc.activeElement.tagName, "A");
    press(doc.activeElement, "Escape");
    assert.equal(assist.hidden, true);

    for (const topic of (en ? ["Android", "Smartwatches", "Safety", "All"] : ["Android", "Умные часы", "Безопасность", "Все"])) {
      filter(topic);
      type("qxzznpz");
      const sample = assist.querySelector("li button");
      assert.ok(sample, topic + " has at least one usable search example");
      sample.click();
      assert.ok(doc.querySelector("#grid .card"), topic + " example leads to a real guide");
    }
    type("");
    assert.equal(assist.hidden, true);
  }
}
console.log("Search recovery examples, keyboard shortcuts, focus, and category preservation pass in both languages and Android mode.");

for(const locale of ["","en/"]){
 const en=!!locale;
 for(const native of [false,true]){
  const {doc,type,window}=page(locale,{native});
  const route=()=>[...doc.querySelectorAll("#toolSearchList a")].map(e=>e.getAttribute("href"));
  type(en?"USB cable checks":"проверка USB кабеля");
  assert.ok(route().includes("connection-help.html#usb"),"USB triage is searchable");
  type(en?"phone only charges":"по кабелю телефон только заряжается");
  assert.equal(doc.querySelector("#grid .card a")?.getAttribute("href"),"guide-51.html");
  assert.ok(!route().includes("connection-help.html#usb"),"Do not replace an exact symptom with a general tool");
  type(en?"USB-C dock laptop monitor":"док-станция USB-C для ноутбука");
  assert.ok(route().includes("devices.html#usb-c-dock"),"The dock-specific capability checklist is searchable");
  type(en?"Android USB cable file transfer":"передача файлов USB с телефона");
  assert.ok(!route().includes("devices.html#usb-c-dock"),"A plain file transfer does not trigger the dock checklist");
  type(en?"windows laptop battery health calculator":"калькулятор ёмкости батареи ноутбука windows");
  assert.ok(route().includes("battery-tools.html#battery-capacity"),"The calculator has a direct search result");
  type(en?"Android phone battery calculator":"калькулятор расхода батареи android");
  assert.ok(!route().includes("battery-tools.html#battery-capacity"),"Do not confuse phone battery drain with a Windows report");
  type(en?"Arduino USB diagnostic":"диагностика USB Arduino");
  assert.ok(route().includes("board-help.html"));assert.ok(!route().includes("connection-help.html#usb"));
  window.close();
 }
}
console.log("USB tools search keeps cable checks, exact phone guides and board errors separate in both builds.");
