const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");

const script = fs.readFileSync("site-favorites.js", "utf8");
const guide = new JSDOM(`<!doctype html><html lang="en"><body>
  <button data-guide-favorite data-guide-id="3" data-ru-title="Не подключается Wi-Fi" data-en-title="Android will not connect to Wi-Fi" aria-pressed="false"></button>
</body></html>`, { url: "https://example.test/guide-03.html", runScripts: "outside-only" });
guide.window.eval(script);
const recent = JSON.parse(guide.window.localStorage.getItem("techpomoshnik-recent-guides"));
assert.equal(recent.length, 1, "opening a guide should add it to local recent history");
assert.equal(recent[0].id, 3);
assert.equal(recent[0].enTitle, "Android will not connect to Wi-Fi");
const favorite = guide.window.document.querySelector("[data-guide-favorite]");
const checkFavoriteName = pressed => {
  assert.equal(favorite.getAttribute("aria-pressed"), String(pressed));
  assert.ok(favorite.getAttribute("aria-label").startsWith(favorite.textContent),
    "the spoken name starts with the visible label");
};
checkFavoriteName(false);
favorite.click();
checkFavoriteName(true);
favorite.click();
checkFavoriteName(false);


const home = new JSDOM(`<!doctype html><html lang="en"><body>
  <section data-recent-section>
    <button type="button" data-recent-clear>Clear history</button>
    <p data-recent-empty>Guides you open will appear here.</p>
    <div data-recent-list></div>
    <p data-recent-status role="status"></p>
  </section>
</body></html>`, { url: "https://example.test/index.html", runScripts: "outside-only" });
home.window.localStorage.setItem("techpomoshnik-recent-guides", JSON.stringify(recent));
home.window.eval(script);
assert.equal(home.window.document.querySelector("[data-recent-list] a").textContent, "Android will not connect to Wi-Fi");
assert.equal(home.window.document.querySelector("[data-recent-list] a").getAttribute("href"), "guide-03.html");
assert.equal(home.window.document.querySelector("[data-recent-empty]").hidden, true);
home.window.document.querySelector("[data-recent-clear]").click();
assert.deepEqual(JSON.parse(home.window.localStorage.getItem("techpomoshnik-recent-guides")), []);
assert.equal(home.window.document.querySelector("[data-recent-empty]").hidden, false);
assert.equal(home.window.document.querySelector("[data-recent-status]").textContent, "Recently opened guides were cleared.");

const optout=new JSDOM(guide.serialize(),{url:"https://example.test/guide-03.html",runScripts:"outside-only"});
const privateStorage=optout.window.localStorage;
privateStorage.setItem("techpomoshnik-recent-disabled-v1","1");
optout.window.eval(script);
assert.equal(privateStorage.getItem("techpomoshnik-recent-guides"),null,"Opt-out must stop recording visits");
optout.window.document.querySelector("[data-guide-favorite]").click();
assert.equal(JSON.parse(privateStorage.getItem("techpomoshnik-saved-guides"))[0].id,3,"Opt-out does not disable saving");
optout.window.close();
guide.window.close();
home.window.close();
console.log("Recent guide history: tracking, localized homepage link, and clear action passed.");
