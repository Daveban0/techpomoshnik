#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const window = {};
vm.runInNewContext(fs.readFileSync("smart-search.js", "utf8"), { window, Set });
const rank = window.rankGuideSearch;

const russianGuides = [
  { id: "wifi", cat: "Android", title: "Не работает Wi-Fi", desc: "Проверь телефон, сеть и роутер." },
  { id: "slow", cat: "Android", title: "Телефон работает медленно", desc: "Проверь скорость, свободную память и фоновые приложения." },
  { id: "sound", cat: "Windows", title: "Пропал звук на компьютере", desc: "Проверь аудио, громкость и устройство вывода." },
  { id: "battery", cat: "Android", title: "Батарея быстро разряжается", desc: "Проверь питание и расход энергии." },
  { id: "notifications", cat: "Android", title: "Не приходят уведомления", desc: "Проверь разрешения и настройки уведомлений." }
];
const englishGuides = [
  { id: "wifi", cat: "Android", title: "Wi-Fi will not connect", desc: "Check the wireless network and router." },
  { id: "slow", cat: "Android", title: "Phone is running slowly", desc: "Check performance, free storage and background apps." },
  { id: "sound", cat: "Windows", title: "No sound on a computer", desc: "Check audio, volume and output settings." },
  { id: "battery", cat: "Android", title: "Battery drains quickly", desc: "Check battery and power settings." },
  { id: "bluetooth", cat: "Android", title: "Bluetooth headphones will not pair", desc: "Check the Bluetooth connection." },
  { id: "notifications", cat: "Android", title: "Notifications are not showing", desc: "Check notification permissions." }
];

for (const [query, expected] of [
  ["вайфай", "wifi"], ["вай фай не подключается", "wifi"], ["телефон тупит", "slow"],
  ["нет звука", "sound"], ["аккумулятор садится", "battery"], ["уведомления не приходят", "notifications"]
]) {
  assert.equal(rank(russianGuides, query, "", "ru")[0]?.id, expected, `Russian query: ${query}`);
}
for (const [query, expected] of [
  ["wifi", "wifi"], ["phone is slow", "slow"], ["no audio", "sound"],
  ["battery dies", "battery"], ["wont connect headphones", "bluetooth"], ["notifictions", "notifications"]
]) {
  assert.equal(rank(englishGuides, query, "", "en")[0]?.id, expected, `English query: ${query}`);
}
assert.deepEqual(Array.from(rank(russianGuides, "", "Windows", "ru"), item => item.id), ["sound"], "category filtering works with an empty query");
assert.equal(rank(englishGuides, "qzxvblorp", "", "en").length, 0, "unrelated searches stay empty instead of showing misleading matches");
assert.equal(rank(russianGuides, "qzxvblorp", "", "ru").length, 0, "an unrecognizable mixed-language query should not return arbitrary guides");
const diagnosticRu = [
  { id: "charging", cat: "Батарея и питание", title: "Телефон не заряжается или заряжается медленно", desc: "Проверь зарядку, кабель, адаптер и порт." },
  { id: "monitor", cat: "Экран и подключение", title: "Внешний монитор не показывает изображение", desc: "Проверь экран и подключение." }
];
const diagnosticEn = [
  { id: "charging", cat: "Battery and power", title: "An Android phone will not charge or charges slowly", desc: "Check the charger, cable, adapter and port." },
  { id: "monitor", cat: "Display and connection", title: "An external monitor shows no picture", desc: "Check the screen and connection." }
];
assert.equal(rank(diagnosticRu, "зарядка", "", "ru")[0]?.id, "charging", "charging aliases find the new phone charging flow");
assert.equal(rank(diagnosticRu, "второй экран", "", "ru")[0]?.id, "monitor", "display aliases find the external monitor flow");
assert.equal(rank(diagnosticEn, "wont charge", "", "en")[0]?.id, "charging", "English charging aliases find the new phone charging flow");
assert.equal(rank(diagnosticEn, "second screen", "", "en")[0]?.id, "monitor", "English display aliases find the external monitor flow");
const homepageMatch = fs.readFileSync("en/index.html", "utf8").match(/const items=(\[[\s\S]*?\]);\s*window\.guideResumeTitles/);
assert.ok(homepageMatch, "English homepage guide catalogue exists");
const homepageGuides = JSON.parse(homepageMatch[1]);
const exactTitleResults = rank(homepageGuides, "Restore a file from the Windows Recycle Bin", "All", "en");
assert.equal(exactTitleResults.length, 1, "an exact guide title returns only that guide, not loosely related Windows results");
assert.equal(exactTitleResults[0].url, "guide-39.html");
assert.deepEqual(Array.from(rank(homepageGuides, "wifi", "All", "en"), item => item.url), ["guide-03.html", "guide-56.html", "guide-77.html", "guide-86.html"], "a single-word Wi-Fi alias returns only direct matches, including the newer laptop guide");
assert.deepEqual(Array.from(rank(homepageGuides, "wifi", "Windows", "en"), item => item.url), ["guide-56.html"], "Windows can find its more specific Wi-Fi guide");
console.log("Smart guide search tests passed: bilingual synonyms, typos, exact-match precision, relevance, categories and no-results behavior.");
const recover = window.guideSearchRecovery;
assert.equal(recover(russianGuides, "ytn pderf", "Все", "ru")?.query, "нет звука");
assert.equal(recover(englishGuides, "тщ ыщгтв", "All", "en")?.query, "no sound");
assert.equal(recover(russianGuides, "вайфай", "Windows", "ru")?.kind, "all");
assert.equal(recover(russianGuides, "ytn pderf", "Android", "ru")?.kind, "layout-all");
assert.equal(recover(englishGuides, "qzxvblorp", "All", "en"), null);
assert.equal(recover(russianGuides, "xx", "Все", "ru"), null);
assert.equal(recover([], "ntcn rfvths", "Все", "ru")?.query, "тест камеры");
assert.equal(recover([], "ntcn rfvths", "Все", "ru", true)?.query, "тест камеры", "The native camera test is discoverable across layouts");
console.log("Search recovery tests passed: both keyboard layouts, category recovery and unrelated queries.");

const ruCatalogSource = fs.readFileSync("index.html", "utf8").match(/const articles=\[[\s\S]*?\n\];/);
assert.ok(ruCatalogSource, "Russian homepage guide catalogue exists");
const ruCatalog = vm.runInNewContext(ruCatalogSource[0] + "\narticles");
ruCatalog.forEach((item, index) => { item.url = "guide-" + String(index + 1).padStart(2, "0") + ".html"; });
for (const [locale, catalog, queries] of [
  ["ru", ruCatalog, [
    ["микрофно", "13"], ["вай фай не ловит", "03"], ["на телефоне не приходят пуши", "01"],
    ["не работает веб камера", "12"], ["в звонке меня не слышно", "13"], ["мой пароль слили", "47"],
    ["окно обновления зависло", "07"], ["комп долго включается", "05"], ["не могу подключить наушники", "20"],
    ["флешка raw","54"], ["браузер не видит микрофон","55"], ["на ноутбуке нет wifi","56"]
  ]],
  ["en", homepageGuides, [
    ["camrea", "12"], ["wifi won’t connect", "03"], ["can’t open a website", "36"], ["my C drive is full", "34"],
    ["nobody can hear me on calls", "13"], ["my password was leaked", "47"], ["Windows won’t install updates", "07"],
    ["usb drive not showing","54"], ["microphone blocked in browser","55"], ["wifi works on my phone","56"]
  ]]
]) {
  for (const [query, expected] of queries) {
    assert.equal(rank(catalog, query, "", locale)[0]?.url, "guide-" + expected + ".html", query);
  }
}
assert.equal(rank(homepageGuides, "filter bubble", "All", "en").length, 0,
  "An LTE alias cannot match part of an unrelated word");
console.log("Real homepage queries rank the intended guides for typos, natural wording, and contractions.");

const contextualQueries = {
 ru: [
  ["windows не работает звук", "06"], ["на ноуте не работает вай фай", "56"],
  ["наушники виндовс подключились но звука нет", "57"], ["не хватает места на пк", "34"],
  ["Android подключился к вай фай но нет интернета", "77"], ["на ноуте звук в наушниках хуже во время звонка", "78"],
  ["часы Wear OS теряют связь с телефоном", "79"], ["экран телефона не слушается", "58"], ["на часах пропали уведомления", "08"],
  ["андроид в звонке не слышно собеседника","80"],["ноутбук подключен но не заряжается","81"],["часы не реагируют на касания","82"],
  ["не грузится плеймаркет", "61"], ["по кабелю телефон только заряжается", "51"]
 ],
 en: [
  ["windows no audio output", "06"], ["laptop wifi vanished", "56"],
  ["windows sees my bluetooth headphones but no sound", "57"], ["windows low disk space", "34"],
  ["Android phone connected to Wi-Fi but no internet", "77"], ["muffled headphones when using mic on windows", "78"],
  ["Wear OS watch keeps disconnecting from my phone", "79"], ["phone touchscreen is unresponsive", "58"], ["my watch stopped getting notifications", "08"],
  ["Android phone calls I cant hear the other person","80"],["laptop plugged in but not charging","81"],["wear os watch touchscreen unresponsive","82"],
  ["play store spinning forever", "61"], ["phone connects to PC only to charge", "51"]
 ]
};
for (const [locale, catalog, other] of [["ru",ruCatalog,"Безопасность"],["en",homepageGuides,"Safety"]]) {
 for (const [query, id] of contextualQueries[locale]) {
  const expected="guide-"+id+".html";
  assert.equal(rank(catalog,query,"",locale)[0]?.url,expected,query);
  assert.ok(!rank(catalog,query,other,locale).some(item=>item.url===expected),"Still respect a selected category");
 }
}
assert.equal(rank(homepageGuides,"watch notifications text is too small","All","en")[0]?.url,"guide-73.html");
assert.equal(rank(ruCatalog,"на часах трудно читать уведомления","Все","ru")[0]?.url,"guide-73.html");
console.log("Natural wording tests prioritize the right device and symptom in both languages.");

for(const [locale, catalog, queries] of [
  ["ru",ruCatalog,[
    ["Cannot configure port COM3","83"],["esp32 не прошивается","83"],["arduino не видит com порт","83"],
    ["This chip is ESP32, not ESP32-S2. Wrong chip argument?","84"],["не тот чип ESP32","84"],
    ["на андроиде не работает автоповорот","85"],["экран телефона не поворачивается","85"],
    ["часы wear os не подключаются к Wi-Fi","86"],["на часах пропадает вайфай без телефона","86"],
    ["вайфай на ноутбуке пропал","56"],["флешку просит отформатировать","54"],["часы не реагируют на касания","82"]
  ]],
  ["en",homepageGuides,[
    ["Arduino cannot configure port COM3","83"],["esptool: PermissionError with COM3","83"],
    ["no upload port provided","83"],["Wrong chip argument ESP32-S2","84"],["ESP32 wrong chip","84"],
    ["Android phone screen won’t rotate","85"],["android auto rotate not working","85"],
    ["Wear OS watch won’t connect to Wi-Fi","86"],["watch wifi drops when away from phone","86"],
    ["laptop can’t find wifi","56"],["USB flash drive RAW","54"],["Wear OS watch touchscreen unresponsive","82"]
  ]]
]){
  for(const [query,id] of queries){
    assert.equal(rank(catalog,query,"",locale)[0]?.url,"guide-"+id+".html",query);
  }
  for(const query of locale==="ru"?["зарядка телефона","отключить подсветку клавиатуры"]:["reset windows password","connect bluetooth headphones"]){
    assert.ok(!/^guide-8[3456]\.html$/.test(rank(catalog,query,"",locale)[0]?.url||""),query);
  }
}
console.log("COM-port vs chip mismatch, auto-rotate and watch Wi-Fi intents, on both languages, with unrelated nearby queries.");

for (const [locale,catalog,tests] of [
 ["ru",ruCatalog,[["телефон завис на логотипе","87"],["андроид постоянно перезагружается","87"],["windows 11 не загружается","88"],["автоматическое восстановление","88"],["виндовс просит ключ битлокер","89"]]],
 ["en",homepageGuides,[["android stuck on its boot logo","87"],["phone keeps restarting","87"],["windows 11 wont boot","88"],["automatic repair","88"],["windows bitlocker recovery key","89"]]]
]) {
  for(const [query,id] of tests) assert.equal(rank(catalog,query,"",locale)[0]?.url,"guide-"+id+".html",query);
}
console.log("Search distinguishes a restarting Android phone, Windows Startup Repair and BitLocker recovery.");

for(const [locale,cat,queries] of [
 ["ru",ruCatalog,["апк не устанавливается конфликт пакета","на мониторе windows 60 гц вместо 144 гц"]],
 ["en",homepageGuides,["apk wont install package conflict","windows monitor stuck at 60 hz"]]
]){
 assert.equal(rank(cat,queries[0],"",locale)[0]?.url,"guide-90.html");
 assert.equal(rank(cat,queries[1],"",locale)[0]?.url,"guide-91.html");
}
console.log("Search distinguishes APK package conflicts from Windows monitor refresh-rate problems.");

for (const [locale,cat,queries] of [
 ["ru",ruCatalog,['влага в usb порту телефон не заряжается', 'windows сам просыпается из сна ночью']],
 ["en",homepageGuides,['android liquid or debris in usb port', 'windows wakes up by itself at night']]
]) {
 for (const [i,query] of queries.entries()) assert.equal(rank(cat,query,"",locale)[0]?.url,`guide-${92+i}.html`);
}
console.log("Search prioritizes USB-C moisture and unsolicited Windows wakes.");

for (const [locale,cat,queries] of [
 ["ru",ruCatalog,['на андроид не отправляются смс', 'как проверить износ батареи ноутбука windows', 'rcs зависла отправка']],
 ["en",homepageGuides,['android wont send sms', 'windows laptop battery health', 'RCS message stuck pending']]
]) {
 for (const [i,query] of queries.entries()) assert.equal(rank(cat,query,"",locale)[0]?.url,`guide-${[94,95,94][i]}.html`);
}
assert.equal(rank(homepageGuides,"batteryreport","All","en")[0]?.url,"guide-95.html");
assert.notEqual(rank(ruCatalog,"не приходит смс код подтверждения","Все","ru")[0]?.url,"guide-94.html");
assert.notEqual(rank(homepageGuides,"android battery health","All","en")[0]?.url,"guide-95.html");
console.log("Search identifies SMS/RCS delivery and Windows capacity checks without hijacking verification codes or Android battery searches.");

for (const [locale,cat,queries] of [
 ["ru",ruCatalog,["раздача интернета android подключено но нет интернета", "черный экран windows после входа курсор", "часы wear os не работает диктовка", "приложение андроид не видит фото"]],
 ["en",homepageGuides,["android hotspot connected no internet", "windows black screen with cursor after login", "wear os watch microphone not working", "android app cant see photos"]]
]) {
 for (const [i,query] of queries.entries()) assert.equal(rank(cat,query,"",locale)[0]?.url,`guide-${96+i}.html`,query);
}

const scopedGuideCases = [
  ["ru", ruCatalog, [
    ["ноут быстро садится", ["95"]], ["ноутбук быстро разряжается", ["95"]],
    ["села батарейка на часах", ["42", "26"]], ["айфон быстро садится", []],
    ["телефон быстро садится", ["02", "67"]], ["быстро разряжается самсунг", ["02", "67"]],
    ["винда не видит вайфай", ["56"]], ["андройд не видит вайфай", ["03"]],
    ["телефон не видит вайфай", ["03"]], ["андроид подключен к вайфаю но нет интернета", ["77"]],
    ["wear os не подключается к вайфаю", ["86"]], ["микрофон на ноуте не работает", ["64"]],
    ["!!!", []], ["😅", []], ["—", []]
  ]],
  ["en", homepageGuides, [
    ["laptop battery drains fast", ["95"]], ["watch battery drains fast", ["42", "26"]],
    ["my iphone battery dies fast", []], ["phone battery drains fast", ["02", "67"]],
    ["windows cannot see wifi", ["56"]], ["wifi disconnects after sleep on windows", ["56"]],
    ["wifi disconnects on samsung", ["03"]], ["android connected to Wi-Fi but no internet", ["77"]],
    ["my wear os watch wont connect to wi-fi", ["86"]], ["windows mic is not working", ["64"]],
    ["!!!", []], ["😅", []], ["—", []]
  ]]
];
for (const [locale, catalog, queries] of scopedGuideCases) {
  for (const [query, expected] of queries) {
    assert.deepEqual(Array.from(rank(catalog, query, "", locale), item=>item.url),
      expected.map(id=>"guide-"+id+".html"), query);
  }
  assert.equal(rank(catalog, " \t ", "", locale).length, catalog.length);
  assert.equal(rank(catalog, "9".repeat(240), "", locale).length, 0);
  assert.equal(rank(catalog, locale==="en"?"laptop battery drains fast":"ноут быстро садится", "Android", locale).length, 0);
}
console.log("Bilingual device/symptom routing, explicit filters, unsupported platform and malformed query cases passed.");
