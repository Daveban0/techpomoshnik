/* Offline shell for TechПомощник / Tech Helper on GitHub Pages. */
"use strict";
const CACHE_PREFIX = "techpomoshnik-shell-";
const CACHE_NAME = `${CACHE_PREFIX}v3`;
const SCOPE_URL = new URL(self.registration.scope);
const CORE_FILES = [
  "index.html", "en/index.html", "offline.html", "en/offline.html",
  "site.css", "site-theme.js", "site-favorites.js", "smart-search.js",
  "related-guides.js", "diagnostics-progress.js", "diagnostics-summary.js", "pwa.js", "site.webmanifest", "site-en.webmanifest",
  "icons/app-192.png", "icons/app-512.png", "icons/app-maskable-512.png"
];
const absolute = file => new URL(file, SCOPE_URL).href;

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
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

function cacheKey(url) {
  const clean = new URL(url);
  clean.search = "";
  clean.hash = "";
  return clean.href;
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== SCOPE_URL.origin || !url.pathname.startsWith(SCOPE_URL.pathname)) return;
  const key = cacheKey(url.href);

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response.ok && response.type === "basic") await cache.put(key, response.clone());
        return response;
      } catch (_) {
        const saved = await cache.match(key);
        if (saved) return saved;
        const english = /\/en(?:\/|$)/.test(url.pathname);
        const fallback = await cache.match(absolute(english ? "en/offline.html" : "offline.html"));
        if (fallback) return fallback;
        return new Response("Offline — reconnect to open this page.", {
          status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const saved = await cache.match(key);
    if (saved) return saved;
    try {
      const response = await fetch(request);
      if (response.ok && response.type === "basic") await cache.put(key, response.clone());
      return response;
    } catch (error) {
      if (saved) return saved;
      throw error;
    }
  })());
});
