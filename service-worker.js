/* Offline shell for TechПомощник / Tech Helper on GitHub Pages. */
"use strict";
const GUIDE_TOTAL = 79; // synced with guide inventory
const CACHE_PREFIX = "techpomoshnik-shell-";
const CACHE_NAME = `${CACHE_PREFIX}v100`;
const OFFLINE_CACHE_NAME = `${CACHE_PREFIX}offline-v1`;
const OFFLINE_STARTER_CACHE = `${CACHE_PREFIX}starter-v1`;
const STARTER_FILES = ["guide-02.html", "guide-03.html", "guide-04.html", "guide-06.html", "guide-38.html", "guide-77.html", "guide-78.html", "guide-79.html"];
const PINNED_GUIDE_CACHE = `${CACHE_PREFIX}pinned-guides-v1`;
function isGuideFile(path) {
  const match = /^(?:en\/)?guide-(\d{2})\.html$/.exec(path);
  return Boolean(match && Number(match[1]) >= 1 && Number(match[1]) <= GUIDE_TOTAL);
}
const SCOPE_URL = new URL(self.registration.scope);
const CORE_FILES = [
  "index.html", "en/index.html", "prep.html", "en/prep.html", "prep.css", "prep.js", "windows-errors.html", "en/windows-errors.html", "windows-errors.css", "windows-errors.js", "battery-tools.html", "en/battery-tools.html", "battery-tools.css", "battery-tools.js", "tools.html", "en/tools.html", "tools-directory.css", "tools-directory.js", "cases.html", "en/cases.html", "file-tools.html", "en/file-tools.html", "offline.html", "en/offline.html", "offline-recovery.css", "offline-recovery.js", "site-status.js",
  "connection-help.html", "en/connection-help.html", "connection-help.css", "connection-help.js",
  "android-guides.html", "windows-guides.html", "smartwatch-guides.html",
  "en/android-guides.html", "en/windows-guides.html", "en/smartwatch-guides.html",
  "contact.html", "en/contact.html", "privacy.html", "en/privacy.html", "about.html", "en/about.html",
  "diagnostics.html", "en/diagnostics.html", "devices.html", "en/devices.html", "apps.html", "en/apps.html",
  "site.css", "site-theme.js", "cases.css", "file-tools.css", "file-tools.js", "case-store.js", "case-draft.js", "cases.js", "privacy-controls.js", "privacy-controls.css", "privacy-backup.js", "privacy-backup.css", "motion.js", "site-favorites.js", "smart-search.js", "app-search.js",
  "related-guides.js", "stereo-check.js", "keyboard-check.js", "screen-check.js", "frame-check.js", "input-check.js", "input-check.css", "microphone-check.js", "microphone-check.css", "camera-check.js", "camera-check.css", "network-check.js", "network-check.css", "diagnostics-progress.js", "diagnostics-search.js", "diagnostic-toolbox.js", "diagnostics-navigation.js", "diagnostics-summary.js", "port-chooser.js", "platform-search.js", "device-compare-link.js", "pwa.js", "site.webmanifest", "site-en.webmanifest",
  "icons/app-192.png", "icons/app-512.png", "icons/app-maskable-512.png"
];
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
  return null;
}


self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(CORE_FILES.map(async file => {
      try {
        const response = await fetch(absolute(file), { cache: "reload" });
        if (response.ok && response.type === "basic") await cache.put(absolute(file), response);
      } catch (_) { /* Keep installation resilient; visited pages cache on first use. */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME && name !== OFFLINE_CACHE_NAME && name !== OFFLINE_STARTER_CACHE && name !== PINNED_GUIDE_CACHE)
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

async function cacheOfflineLibrary(port, files, cacheName) {
  let failed = 0, done = 0;
  const controller = new AbortController();
  const marker = file => absolute((cacheName === OFFLINE_STARTER_CACHE ? ".starter-saved/" : ".offline-saved/") + file);
  if (port) port.onmessage = event => {
    if (event.data?.type === "CANCEL_OFFLINE_GUIDES") controller.abort();
  };
  try {
    const cache = await caches.open(cacheName);
    const shell = await caches.open(CACHE_NAME);
    for (let offset = 0; offset < files.length && !controller.signal.aborted; offset += 4) {
      const batch = files.slice(offset, offset + 4);
      await Promise.all(batch.map(async file => {
        const url = absolute(file);
        try {
          // A marker belongs to this shell version. A fresh deployment still
          // refreshes every page; retrying the same version skips completed pages.
          const alreadyCurrent = await shell.match(marker(file)) && await cache.match(cacheKey(url));
          if (controller.signal.aborted) return;
          if (!alreadyCurrent) {
            const response = await fetch(url, { cache: "reload", signal: controller.signal });
            if (!response.ok || response.type !== "basic") {
              failed++;
            } else if (!controller.signal.aborted) {
              await cache.put(cacheKey(url), response.clone());
              await shell.put(marker(file), new Response(""));
            }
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
      const cache = await caches.open(PINNED_GUIDE_CACHE);
      const files = (await cache.keys()).map(request => request.url)
        .filter(url => url.startsWith(SCOPE_URL.href))
        .map(url => url.slice(SCOPE_URL.href.length))
        .filter(path => isGuideFile(path));
      port.postMessage({ type: "guide-pin-list", files: [...new Set(files)].sort() });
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
    const cacheName = language === "starter-ru" || language === "starter-en" ? OFFLINE_STARTER_CACHE : OFFLINE_CACHE_NAME;
    if (!files) { port?.postMessage({ type: "offline-guides-error" }); return; }
    if (type === "CACHE_OFFLINE_GUIDES") return cacheOfflineLibrary(port, files, cacheName);
    try {
      const cache = await caches.open(cacheName);
      if (type === "GET_OFFLINE_GUIDES_STATUS") {
        const cached = await countOfflineLibrary(cache, files);
        port?.postMessage({ type: "offline-guides-status", cached, total: files.length });
        return;
      }
      const cached = await countOfflineLibrary(cache, files);
      await Promise.all(files.map(file => cache.delete(cacheKey(absolute(file)))));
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

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== SCOPE_URL.origin || !url.pathname.startsWith(SCOPE_URL.pathname)) return;
  // The connection test needs a fresh network request, never an offline response.
  if (url.pathname === new URL("network-signal.txt", SCOPE_URL).pathname) return;
  const key = cacheKey(url.href);

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      let gatewayError;
      try {
        const response = await fetch(request);
        if (response.ok && response.type === "basic") {
          // A full cache must not stop successful online navigation.
          await cache.put(key, response.clone()).catch(() => {});
        }
        if (![502, 503, 504].includes(response.status)) return response;
        gatewayError = response;
      } catch (_) { /* Continue with a previously saved copy. */ }
      const saved = await cache.match(key);
      if (saved) return saved;
      const guideFile = url.pathname.slice(SCOPE_URL.pathname.length);
      if (isGuideFile(guideFile)) {
        const pinnedCache = await caches.open(PINNED_GUIDE_CACHE);
        const pinned = await pinnedCache.match(key);
        if (pinned) return pinned;
      }
      const offlineLibrary = await caches.open(OFFLINE_CACHE_NAME);
      const libraryPage = await offlineLibrary.match(key);
      if (libraryPage) return libraryPage;
      if (isGuideFile(guideFile) && STARTER_FILES.includes(guideFile.replace(/^en\//,""))) {
        const starter = await (await caches.open(OFFLINE_STARTER_CACHE)).match(key);
        if (starter) return starter;
      }
      if (gatewayError) return gatewayError; // Do not turn an unsaved outage into a successful page.
      const english = /\/en(?:\/|$)/.test(url.pathname);
      const fallback = await cache.match(absolute(english ? "en/offline.html" : "offline.html"));
      if (fallback) return fallback;
      return new Response("Offline — reconnect to open this page.", {
        status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const saved = await cache.match(key);
    if (saved) return saved;
    try {
      const response = await fetch(request);
      if (response.ok && response.type === "basic") await cache.put(key, response.clone()).catch(() => {});
      return response;
    } catch (error) {
      if (saved) return saved;
      throw error;
    }
  })());
});
