/* Offline shell for TechПомощник / Tech Helper on GitHub Pages. */
"use strict";
const GUIDE_TOTAL = 101; // synced with guide inventory
const CACHE_PREFIX = "techpomoshnik-shell-";
const CACHE_NAME = `${CACHE_PREFIX}v126`;
const OFFLINE_CACHE_NAME = `${CACHE_PREFIX}offline-v1`;
const OFFLINE_STARTER_CACHE = `${CACHE_PREFIX}starter-v1`;
const STARTER_FILES = ["guide-02.html", "guide-03.html", "guide-04.html", "guide-06.html", "guide-38.html", "guide-77.html", "guide-78.html", "guide-79.html"];
const DEVICE_PACKS = {
  android: [2,3,4,51,63,77,85,87],
  windows: [6,33,52,54,56,81,88,89],
  watches: [8,9,42,45,53,59,79,86]
};
const DEVICE_CACHE_PREFIX = CACHE_PREFIX + "device-v1-";
const devicePackKeys = Object.keys(DEVICE_PACKS).flatMap(device=>["ru","en"].map(locale=>device+"-"+locale));
const DEVICE_OFFLINE_CACHES = new Set(devicePackKeys.map(key=>DEVICE_CACHE_PREFIX+key));
function devicePack(key){
  if(typeof key!=="string"||!devicePackKeys.includes(key))return null;
  const [device,locale]=key.split("-");
  return DEVICE_PACKS[device].map(id=>(locale==="en"?"en/":"")+
    "guide-"+String(id).padStart(2,"0")+".html");
}
const PINNED_GUIDE_CACHE = `${CACHE_PREFIX}pinned-guides-v1`;
function isGuideFile(path) {
  const match = /^(?:en\/)?guide-(\d{2}|[1-9]\d{2})\.html$/.exec(path);
  return Boolean(match && Number(match[1]) >= 1 && Number(match[1]) <= GUIDE_TOTAL);
}
const SCOPE_URL = new URL(self.registration.scope);
const CORE_FILES = [
  "index.html", "en/index.html", "offline.html", "en/offline.html", "prep.css", "windows-errors.html",
  "en/windows-errors.html", "windows-errors.css", "windows-errors.js", "tools.html", "en/tools.html", "tools-directory.css",
  "tools-directory.js", "cases.html", "en/cases.html", "offline-recovery.css", "offline-recovery.js", "site-status.js",
  "connection-help.html", "en/connection-help.html", "connection-help.css", "connection-help.js", "contact.html", "en/contact.html",
  "privacy.html", "en/privacy.html", "about.html", "en/about.html", "diagnostics.html", "en/diagnostics.html",
  "site.css", "site-theme.js", "cases.css", "case-store.js", "case-draft.js", "cases.js",
  "privacy-controls.js", "privacy-controls.css", "privacy-backup.js", "privacy-backup.css", "motion.js", "site-favorites.js",
  "smart-search.js", "app-search.js", "related-guides.js", "stereo-check.js", "keyboard-check.js", "screen-check.js",
  "frame-check.js", "input-check.js", "input-check.css", "microphone-check.js", "microphone-check.css", "camera-check.js",
  "camera-check.css", "network-check.js", "network-check.css", "diagnostics-progress.js", "diagnostics-search.js", "diagnostic-toolbox.js",
  "diagnostics-navigation.js", "diagnostics-summary.js", "port-chooser.js", "device-compare-link.js", "pwa.js", "site.webmanifest",
  "site-en.webmanifest", "icons/app-192.png",
];
// Pages outside the initial shell become offline-ready when actually visited.
// The full downloadable library's assets remain in the core manifest.
const VISITED_PAGE_ASSETS = {
  "prep.html": ["prep.js"],
  "battery-tools.html": ["battery-tools.css", "battery-tools.js"],
  "file-tools.html": ["file-tools.css", "file-tools.js"],
  "board-help.html": ["board-help.css", "board-help.js"],
  "android-guides.html": ["platform-search.js"],
  "windows-guides.html": ["platform-search.js"],
  "smartwatch-guides.html": ["platform-search.js"],
  "apps.html": ["app-search.js"],
  "devices.html": ["device-compare-link.js", "port-chooser.js"],
};
// BEGIN OPTIONAL OFFLINE REVISIONS
const OPTIONAL_OFFLINE_REVISIONS = {
  "android-guides.html": [17910, "798ae037cccff1ce3f0b0bc575e27bfddd64f047eb7738445bf5ca93f3e7f38b"],
  "app-search.js": [5668, "f1bad7290f803ebf117e35531a9a429390351e8de1b999c501b6d8a07ad9a340"],
  "apps.html": [29863, "678591571dcf8eb37656b63ece4cb5c367610547ceef1afbc347cfe6fe82ca5b"],
  "battery-tools.css": [2080, "91d83fba3148a80d1c6d8e5cfbce0c5ee2598ef3a9bbde201f31127a8cfb8a4e"],
  "battery-tools.html": [8880, "8f21dec733da20658b49d377da0657e63d66413df3805bdf137bc3ccf61d3ff6"],
  "battery-tools.js": [9666, "3303fbd5076b6c94a62b11ca58a41c52633a5a6c0cd5be69552671f528f18f22"],
  "board-help.css": [2506, "f73a9013dc5d0f202b4b2bc488bcf8bc53dda6dc1a316bd699104cc0d0c4a374"],
  "board-help.html": [12565, "022df4cb1f28be1fd5489689cb3506f75a7b768b634dbc7fee102802139710ef"],
  "board-help.js": [4374, "f6a122bb8ab1a1e8ecbfd90e54cf9ece929677f5e563aa50423adb88fd24a769"],
  "device-compare-link.js": [820, "3a89adee9d423a4f7032ac1b4caca37987f1428d359ec3b88a5eb305d7f33882"],
  "devices.html": [42066, "4b274e551814905f86ddb8365054df0c4148a41c74c2d17cec1ca53c78b33613"],
  "en/android-guides.html": [12704, "8b75dac1ca072e1b5dfaab06ec5b7431166828e701a09e636381d60c04b27644"],
  "en/apps.html": [24917, "169d60d4d735d6cad07c3ad40bc92bc65d74dfcfa6fd3d7d7e210d9c63a03d31"],
  "en/battery-tools.html": [7487, "c7b094865e027cefefd4c552e28aed218d0eaf50cc10fdd09ee42faeba19dcfb"],
  "en/board-help.html": [9536, "f878abec832d443c05931311de58e08aa8896a8a1ce01803d96e1977aacf9d0d"],
  "en/devices.html": [31617, "bde717c0fb40928bc36d53743cc43d5ec30c14deec98c2358f6b96a68dc6775c"],
  "en/file-tools.html": [15025, "0f636aa918b2a54376cbb033e4782bb98a93cfc68886be23651790f354bef429"],
  "en/prep.html": [10556, "1e029a70929dac4e90d33b5a088ab5bf1830ca5e15be4cf47646a7642b03c797"],
  "en/smartwatch-guides.html": [9180, "c10568831d5b31662358d8c7f7bd1c1fa6417fdef8275ac1f9d4d721c436eeaa"],
  "en/windows-guides.html": [13233, "32f1e7d983c2c24cb9afc67472af36fdce5dd8a2251ad9cfb48c019ccff04972"],
  "file-tools.css": [8376, "324fa81a86073964b9f99878794a733144ccd38b74b800ff108b6eba2b61ed8a"],
  "file-tools.html": [18246, "eb86b2b1cd0604bcf455841c5b934ccbd2014529716d72667bba2e2feef18188"],
  "file-tools.js": [24813, "23ee9e7f83eca28c5679697c0616a156522a0769883f606950b561b369f7beb9"],
  "platform-search.js": [2789, "1e9386c8d0f4ee75c1238ddaf7535520ab077bc59691d9217e6c01292d951217"],
  "port-chooser.js": [1739, "8d70a5f8eaddc7df02b39980bcd49638b433c4e28e654bc8f733ad72cffe37c1"],
  "prep.html": [13416, "efea7dd0180648db811d3b073c0d59ff2c7d1778771fbc783f458e69d95432f5"],
  "prep.js": [4166, "8fc11e46d568dd6b6f1722a13a072b3ce93f1b4f05ff266284bb4609c5dab037"],
  "smartwatch-guides.html": [12698, "a844ed68449606b9eadf144d46e7130cb7eaf14f63c5fa35f71c8c36ed42741a"],
  "windows-guides.html": [18534, "e86af2dd2396acb8e8f65c486215e52b8f607ec3c00a476b6f2cc25fa752936a"]
};
// END OPTIONAL OFFLINE REVISIONS
const PRECACHE_CONCURRENCY = 6;
const TEMPORARY_STATUSES = new Set([408, 429, 500, 502, 503, 504]);
const OFFLINE_GUIDE_FILES = [
  ...Array.from({ length: GUIDE_TOTAL }, (_, index) => `guide-${String(index + 1).padStart(2, "0")}.html`),
  ...Array.from({ length: GUIDE_TOTAL }, (_, index) => `en/guide-${String(index + 1).padStart(2, "0")}.html`),
  "apps.html", "devices.html", "diagnostics.html", "about.html", "contact.html", "privacy.html",
  "en/apps.html", "en/devices.html", "en/diagnostics.html", "en/about.html", "en/contact.html", "en/privacy.html"
];
const absolute = file => new URL(file, SCOPE_URL).href;
function offlinePack(language) {
  if (language === undefined || language === "all") return OFFLINE_GUIDE_FILES;
  if (language === "starter-ru" || language === "starter-en") return STARTER_FILES.map(file => language === "starter-en" ? "en/" + file : file);
  if (language === "en" || language === "ru") return OFFLINE_GUIDE_FILES.filter(file => file.startsWith("en/") === (language === "en"));
  return devicePack(language);
}


// A host under strain or a slow link must not hold an entire installation
// hostage. Each request is bounded, and a transient status stops warming early.
async function fetchWithDeadline(request, options, deadline, localFallback) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), deadline);
  // Start the origin immediately. Once a slower connection has had the normal
  // short window, fall back only if a downloaded copy is actually readable.
  let finished = false;
  const warmTimer = localFallback && setTimeout(() => {
    void localFallback.then(response => {
      if (!finished && response) controller.abort();
    }).catch(() => {});
  }, 3200);
  try {
    return await fetch(request, {...options, signal:controller.signal});
  } finally {
    finished = true;
    clearTimeout(timer);
    if (warmTimer) clearTimeout(warmTimer);
  }
}
async function fillShell(cache, files, limit, refresh) {
  let next = 0, overloaded = false;
  await Promise.all(Array.from({length:Math.min(limit,files.length)},async()=>{
    while(next<files.length&&!overloaded){
      const file=files[next++], key=absolute(file);
      try {
        if (await cache.match(key)) continue;
        const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6500);
        try{
          const response=await fetch(key,{cache:refresh?"reload":"default",signal:controller.signal});
          if(response.status===429||response.status===503){overloaded=true;continue;}
          if(response.ok&&response.type==="basic")await cache.put(key,response);
        }finally{clearTimeout(timer);}
      } catch (_) { /* Retain successful files; a single failure cannot cancel installation. */ }
    }
  }));
  return !overloaded;
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const completed = await fillShell(cache,CORE_FILES,PRECACHE_CONCURRENCY,true);
    const essential = ["index.html", "en/index.html", "offline.html", "en/offline.html", "site.css", "site-theme.js", "pwa.js", "smart-search.js"];
    const present = await Promise.all(essential.map(file=>cache.match(absolute(file))));
    if(!completed||present.some(response=>!response)){
      throw new Error("Core offline update incomplete; retain the active version.");
    }
    await self.skipWaiting();
  })());
});

const warmingVisits = new Map();
function warmVisitedPage(file) {
  if (typeof file !== "string" || file.length > 40) return;
  const name=file.replace(/^en\//, "");
  const assetList=Object.prototype.hasOwnProperty.call(VISITED_PAGE_ASSETS,name)?VISITED_PAGE_ASSETS[name]:null;
  if((!assetList && !isGuideFile(file))|| (assetList && file!==name && file!=="en/"+name))return;
  if(warmingVisits.has(file))return warmingVisits.get(file);
  // At most one small warm-up per worker; subsequent real navigation also caches assets.
  if(warmingVisits.size)return;
  const task=(async()=>{
    const cache=await caches.open(CACHE_NAME);
    await fillShell(cache,[file,...(assetList||[])],2,false);
  })().catch(()=>{}).finally(()=>warmingVisits.delete(file));
  warmingVisits.set(file,task);
  return task;
}

async function carryForwardOptionalPages(names){
  if(!globalThis.crypto?.subtle)return;
  const current=Number(CACHE_NAME.slice(CACHE_PREFIX.length+1));
  const previous=names.map(name=>name.startsWith(CACHE_PREFIX+"v")?Number(name.slice(CACHE_PREFIX.length+1)):0)
    .filter(version=>Number.isInteger(version)&&version>0&&version<current).sort((a,b)=>b-a)[0];
  if(!previous)return;
  const prior=await caches.open(CACHE_PREFIX+"v"+previous),target=await caches.open(CACHE_NAME);
  const entries=Object.entries(OPTIONAL_OFFLINE_REVISIONS);
  // Carry forward only byte-identical public files. Never mix updated HTML or
  // scripts with an older version just because their URL is unchanged.
  for(let i=0;i<entries.length;i+=4){
    await Promise.all(entries.slice(i,i+4).map(async([file,[allowedSize,digest]])=>{
      try{
        const url=absolute(file);
        if(await target.match(url))return;
        const saved=await prior.match(url);
        if(!saved?.ok)return;
        const bytes=await saved.clone().arrayBuffer();
        if(bytes.byteLength!==allowedSize)return;
        const actual=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256",bytes)),n=>n.toString(16).padStart(2,"0")).join("");
        if(actual===digest)await target.put(url,saved);
      }catch(_){ /* A broken or evicted cache must never stop activation. */ }
    }));
  }
}

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await carryForwardOptionalPages(names).catch(()=>{});
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME && name !== OFFLINE_CACHE_NAME && name !== OFFLINE_STARTER_CACHE && name !== PINNED_GUIDE_CACHE && !DEVICE_OFFLINE_CACHES.has(name))
      .map(name => caches.delete(name)));
    // Refresh legal pages in an existing offline library as well as in the shell.
    if (names.includes(OFFLINE_CACHE_NAME)) {
      const library = await caches.open(OFFLINE_CACHE_NAME);
      const shell = await caches.open(CACHE_NAME);
      await Promise.all(["contact.html", "en/contact.html", "privacy.html", "en/privacy.html"].map(async path => {
        const url = absolute(path);
        if (!await library.match(url)) return;
        const current = await shell.match(url);
        if (current) await library.put(url, current);
        else await library.delete(url);
      }));
    }
    await self.clients.claim();
  })());
});

const busyOfflinePacks = new Set();
async function cacheOfflineLibrary(port, files, cacheName) {
  busyOfflinePacks.add(cacheName);
  let failed = 0, done = 0, overloaded = false;
  const controller = new AbortController();
  const marker = file => absolute(".saved/" + cacheName + "/" + file);
  if (port) port.onmessage = event => {
    if (event.data?.type === "CANCEL_OFFLINE_GUIDES") controller.abort();
  };
  try {
    const cache = await caches.open(cacheName);
    const shell = await caches.open(CACHE_NAME);
    for (let offset = 0; offset < files.length && !controller.signal.aborted && !overloaded; offset += 4) {
      const batch = files.slice(offset, offset + 4);
      await Promise.all(batch.map(async file => {
        const url = absolute(file);
        try {
          // A marker belongs to this shell version. A fresh deployment still
          // refreshes every page; retrying the same version skips completed pages.
          const alreadyCurrent = await shell.match(marker(file)) && await cache.match(cacheKey(url));
          if (controller.signal.aborted) return;
          if (!alreadyCurrent) {
            const transfer = new AbortController();
            const stopTransfer=()=>transfer.abort();
            controller.signal.addEventListener("abort",stopTransfer,{once:true});
            const timer=setTimeout(stopTransfer,12000);
            try {
              const response=await fetch(url,{cache:"reload",signal:transfer.signal});
              if (!response.ok || response.type !== "basic") {
                if(response.status===429||response.status===503)overloaded=true;
                failed++;
              } else if (!controller.signal.aborted) {
                await cache.put(cacheKey(url), response);
                await shell.put(marker(file), new Response(""));
              }
            }finally{clearTimeout(timer);controller.signal.removeEventListener("abort",stopTransfer);}
          }
        } catch (_) {
          if (!controller.signal.aborted) failed++;
        }
        if (!controller.signal.aborted) done++;
      }));
      if (!controller.signal.aborted) port?.postMessage({ type: "offline-guides-progress", done, total: files.length });
    }
    const cached = await countOfflineLibrary(cache, files);
    port?.postMessage({
      type: controller.signal.aborted ? "offline-guides-cancelled" : "offline-guides-complete",
      total: files.length, cached, failed
    });
  } catch (_) {
    port?.postMessage({ type: "offline-guides-error" });
  } finally {
    busyOfflinePacks.delete(cacheName);
    if (port) port.onmessage = null;
  }
}

async function countOfflineLibrary(cache, files) {
  const present = await Promise.all(files.map(file => cache.match(cacheKey(absolute(file)))));
  return present.filter(Boolean).length;
}

async function managePinnedGuide(type, file, port) {
  if (!port) return;
  if (type === "LIST_PINNED_GUIDES") {
    try {
      const paths = keys => keys.map(request=>request.url)
        .filter(url=>url.startsWith(SCOPE_URL.href))
        .map(url=>url.slice(SCOPE_URL.href.length))
        .filter(isGuideFile);
      const cache=await caches.open(PINNED_GUIDE_CACHE);
      const files=paths(await cache.keys());
      const approved=new Set([OFFLINE_CACHE_NAME,OFFLINE_STARTER_CACHE,...DEVICE_OFFLINE_CACHES]);
      const packed=(await Promise.all((await caches.keys()).filter(name=>approved.has(name))
        .map(async name=>paths(await (await caches.open(name)).keys())))).flat();
      port.postMessage({type:"guide-pin-list",files:[...new Set(files)].sort(),packed:[...new Set(packed)].sort()});
    } catch (_) { port.postMessage({ type: "guide-pin-error" }); }
    return;
  }
  if (typeof file !== "string" || !isGuideFile(file)) {
    port.postMessage({ type: "guide-pin-error" });
    return;
  }
  const key = absolute(file);
  let timeout;
  try {
    const cache = await caches.open(PINNED_GUIDE_CACHE);
    if (type === "SAVE_PINNED_GUIDE" && !await cache.match(key)) {
      const controller = new AbortController();
      timeout = setTimeout(() => controller.abort(), 15000);
      const response = await fetch(key, { cache: "reload", redirect: "error", signal: controller.signal });
      if (!response.ok || response.type !== "basic" ||
          !/^text\/html\b/i.test(response.headers.get("content-type") || "")) {
        throw new Error("A guide is not available at this address");
      }
      await cache.put(key, response);
    } else if (type === "REMOVE_PINNED_GUIDE") {
      await cache.delete(key);
    }
    port.postMessage({ type: "guide-pin-status", saved: Boolean(await cache.match(key)) });
  } catch (_) {
    port.postMessage({ type: "guide-pin-error" });
  } finally {
    if (timeout !== undefined) clearTimeout(timeout);
  }
}

self.addEventListener("message", event => {
  const type = event.data?.type;
  const port = event.ports && event.ports[0];
  if(type==="WARM_VISITED_PAGE"){
    const pending=warmVisitedPage(event.data?.file);
    if(pending)event.waitUntil(pending);
    return;
  }
  if(type==="GET_SITE_BUILD"){
    port?.postMessage({type:"site-build",shell:Number(CACHE_NAME.slice(CACHE_PREFIX.length+1)),guides:GUIDE_TOTAL});
    return;
  }
  if (["GET_PINNED_GUIDE", "SAVE_PINNED_GUIDE", "REMOVE_PINNED_GUIDE", "LIST_PINNED_GUIDES"].includes(type)) {
    event.waitUntil(managePinnedGuide(type, event.data?.file, port));
    return;
  }
  if (!["CACHE_OFFLINE_GUIDES", "GET_OFFLINE_GUIDES_STATUS", "CLEAR_OFFLINE_GUIDES"].includes(type)) return;
  event.waitUntil((async () => {
    const language = event.data?.language;
    const files = offlinePack(language);
    const cacheName = devicePackKeys.includes(language) ? DEVICE_CACHE_PREFIX+language :
      language === "starter-ru" || language === "starter-en" ? OFFLINE_STARTER_CACHE : OFFLINE_CACHE_NAME;
    if (!files) { port?.postMessage({ type: "offline-guides-error" }); return; }
    if (type !== "GET_OFFLINE_GUIDES_STATUS" && busyOfflinePacks.size > 0) {
      port?.postMessage({ type:"offline-guides-busy" });
      return;
    }
    if (type === "CACHE_OFFLINE_GUIDES") return cacheOfflineLibrary(port, files, cacheName);
    try {
      const deviceOnly=DEVICE_OFFLINE_CACHES.has(cacheName);
      if(deviceOnly&&!(await caches.keys()).includes(cacheName)){
        port?.postMessage(type==="GET_OFFLINE_GUIDES_STATUS"
          ?{type:"offline-guides-status",cached:0,total:files.length}
          :{type:"offline-guides-cleared",removed:0});
        return;
      }
      const cache = await caches.open(cacheName);
      if (type === "GET_OFFLINE_GUIDES_STATUS") {
        const cached = await countOfflineLibrary(cache, files);
        port?.postMessage({ type: "offline-guides-status", cached, total: files.length });
        return;
      }
      const cached = await countOfflineLibrary(cache, files);
      if(deviceOnly)await caches.delete(cacheName);
      else await Promise.all(files.map(file => cache.delete(cacheKey(absolute(file)))));
      port?.postMessage({ type: "offline-guides-cleared", removed: cached });
    } catch (_) {
      port?.postMessage({ type: "offline-guides-error" });
    }
  })());
});

function cacheKey(url) {
  const clean = new URL(url);
  // Installed versions launch at the language's directory URL, but the
  // precache stores index.html. Use the same key even on a first offline launch.
  if (clean.pathname === SCOPE_URL.pathname) return absolute("index.html");
  if (clean.pathname === new URL("en/", SCOPE_URL).pathname ||
      clean.pathname === new URL("en", SCOPE_URL).pathname) return absolute("en/index.html");
  clean.search = "";
  clean.hash = "";
  return clean.href;
}

async function downloadedPage(guideFile, key) {
  const isGuide = isGuideFile(guideFile);
  const files = isGuide ? [PINNED_GUIDE_CACHE, OFFLINE_CACHE_NAME] : [OFFLINE_CACHE_NAME];
  if (isGuide && STARTER_FILES.includes(guideFile.replace(/^en\//,""))) {
    files.push(OFFLINE_STARTER_CACHE);
  }
  if (isGuide) {
    const locale = guideFile.startsWith("en/") ? "en" : "ru";
    for (const device of Object.keys(DEVICE_PACKS)) {
      const name = device + "-" + locale;
      if (devicePack(name).includes(guideFile)) files.push(DEVICE_CACHE_PREFIX + name);
    }
  }
  // CacheStorage.match scoped to a name reads existing downloads without
  // creating empty stores for languages/packs the user never installed.
  const matches = await Promise.all(files.map(async cacheName => {
    try { return await caches.match(key, {cacheName}); }
    catch (_) { return null; }
  }));
  return matches.find(Boolean) || null;
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== SCOPE_URL.origin || !url.pathname.startsWith(SCOPE_URL.pathname)) return;
  // The connection test needs a fresh network request, never an offline response.
  if (url.pathname === new URL("network-signal.txt", SCOPE_URL).pathname) return;
  const key = cacheKey(url.href);

  // Register the cache-write lifetime synchronously. Returning headers no longer
  // waits for an entire response body to be downloaded and written to storage.
  const job=(async()=>{
    const cache=await caches.open(CACHE_NAME).catch(()=>null);
    let write;
    const remember=response=>{
      if(cache&&response.ok&&response.type==="basic"){
        write=cache.put(key,response.clone()).catch(()=>{});
      }
      return {response,write};
    };
    if (request.mode !== "navigate") {
      const saved=await cache?.match(key).catch(()=>null);
      return saved?{response:saved}:remember(await fetch(request));
    }
    const saved=await cache?.match(key).catch(()=>null);
    const guideFile=url.pathname.slice(SCOPE_URL.pathname.length);
    const localFallback = !saved ? downloadedPage(guideFile, key) : null;
    let networkError;
    try{
      const response=await fetchWithDeadline(request,{},saved?3200:8000,localFallback);
      if(!TEMPORARY_STATUSES.has(response.status))return remember(response);
      networkError=response;
    }catch (_) { /* Continue with a cached page after the origin times out. */ }
    if(saved)return {response:saved};
    const downloaded = await localFallback;
    if(downloaded)return {response:downloaded};
    if(networkError)return {response:networkError}; // Never answer an uncached HTTP failure with status 200.
    const english=guideFile==="en"||guideFile.startsWith("en/");
    const folder=absolute(english?"en/":"");
    const fallback=await cache?.match(new URL("offline.html",folder).href).catch(()=>null);
    if(fallback){
      // The browser keeps the requested URL for a navigation response. An
      // older deep link needs the language folder as its base for recovery
      // CSS, scripts and links without sending away the original retry target.
      if(new URL(".",url).href!==folder){
        try{
          const base=folder.replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");
          const html=(await fallback.clone().text()).replace(/<head>/i,`<head><base href="${base}">`);
          return {response:new Response(html,{status:fallback.status,headers:{
            "Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","X-Robots-Tag":"noindex"
          }})};
        }catch(_){ /* The original cached recovery fallback can still be read. */ }
      }
      return {response:fallback};
    }
    return {response:new Response("Offline — reconnect to open this page.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}})};
  })();
  event.waitUntil?.(job.then(result=>result.write,()=>{}));
  event.respondWith(job.then(result=>result.response));
});
