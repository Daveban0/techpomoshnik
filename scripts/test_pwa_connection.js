#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("pwa.js", "utf8");

function runLanguage(lang, expectedOffline, expectedOnline) {
  const listeners = {};
  const timers = new Map();
  let nextTimer = 1;
  const button = {
    hidden: false,
    textContent: "",
    addEventListener() {},
    setAttribute() {}
  };
  const status = { hidden: true, textContent: "" };
  let banner = null;
  let insertion = null;
  const header = {
    insertAdjacentElement(position, element) {
      insertion = position;
      banner = element;
    }
  };
  const document = {
    documentElement: { lang },
    body: { prepend(element) { banner = element; } },
    getElementById(id) { return id === "installSite" ? button : id === "installStatus" ? status : null; },
    querySelector(selector) {
      if (selector === 'meta[name="techpomoshnik-native-app"][content="true"]') return null;
      if (selector === 'link[rel="manifest"]') return { href: "https://example.test/techpomoshnik/site.webmanifest" };
      if (selector === "header") return header;
      return null;
    },
    createElement() {
      return {
        className: "",
        hidden: false,
        textContent: "",
        dataset: {},
        attributes: {},
        setAttribute(name, value) { this.attributes[name] = value; }
      };
    }
  };
  const window = {
    matchMedia() { return { matches: false }; },
    addEventListener(name, callback) { listeners[name] = callback; },
    setTimeout(callback, delay) {
      const id = nextTimer++;
      timers.set(id, { callback, delay });
      return id;
    },
    clearTimeout(id) { timers.delete(id); }
  };
  const navigator = {
    onLine: false,
    userAgent: "Test browser",
    serviceWorker: { register() { return Promise.resolve(); } }
  };
  window.navigator = navigator;
  vm.runInNewContext(source, { window, document, navigator, location: { protocol: "https:" }, URL });

  assert.ok(banner, "initial offline state creates a connection notice");
  assert.equal(insertion, "afterend", "notice sits immediately below the page header");
  assert.equal(banner.hidden, false);
  assert.equal(banner.textContent, expectedOffline);
  assert.equal(banner.attributes.role, "status");
  assert.equal(banner.attributes["aria-live"], "polite");
  assert.equal(banner.dataset.state, "offline");

  navigator.onLine = true;
  listeners.online();
  assert.equal(banner.hidden, false, "restoration message remains visible long enough to be announced");
  assert.equal(banner.textContent, expectedOnline);
  assert.equal(banner.dataset.state, "online");
  const timer = [...timers.values()][0];
  assert.equal(timer.delay, 5000, "restored-connection message is announced briefly");
  timer.callback();
  assert.equal(banner.hidden, true, "restoration notice then clears without user action");

  listeners.offline();
  assert.equal(banner.hidden, false, "later connection loss is also announced");
  assert.equal(banner.textContent, expectedOffline);
}

runLanguage("ru", "Нет подключения к интернету. Ранее открытые страницы могут быть доступны офлайн.", "Подключение к интернету восстановлено.");
runLanguage("en", "You are offline. Pages you have opened before may still be available offline.", "Internet connection restored.");
console.log("PWA connection notices pass offline, online, timeout, accessibility, and bilingual checks.");

(async()=>{
  const assert=require("node:assert/strict");
  const {JSDOM}=require("jsdom");
  const {window:w}=new JSDOM('<!doctype html><html lang="en"><head><link rel="manifest" href="../site-en.webmanifest"></head><body></body></html>',{
    url:"https://example.test/techpomoshnik/en/battery-tools.html?private=do-not-transfer#tab", runScripts:"outside-only"
  });
  try{
    w.matchMedia=()=>({matches:false});
    const sent=[];
    const service=new w.EventTarget();
    service.controller={postMessage(message){sent.push({type:message.type,file:message.file});}};
    service.register=async()=>({active:service.controller});
    Object.defineProperty(w.navigator,"serviceWorker",{value:service,configurable:true});
    w.eval(source);
    w.dispatchEvent(new w.Event("load"));
    service.dispatchEvent(new w.Event("controllerchange"));
    service.dispatchEvent(new w.Event("controllerchange"));
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(sent,[{type:"WARM_VISITED_PAGE",file:"en/battery-tools.html"}],"first visit gives the local worker only the public path, once");
  }finally{w.close();}
  console.log("First-visit offline warming does not share private queries or send duplicate messages.");
})().catch(e=>{console.error(e);process.exitCode=1;});
