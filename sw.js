// Ledgerly service worker — network-first shell so updates appear immediately, cache fallback for offline.
// Bump CACHE_VERSION whenever you deploy new versions of index.html, styles.css, app.js or config.js.
const CACHE_VERSION = "ledgerly-v17";
const SHELL = ["./index.html", "./styles.css", "./styles.css?v=17", "./app.js", "./app.js?v=17", "./config.js",
  "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE_VERSION)
      .then(c => Promise.all(SHELL.map(u => c.add(new Request(u, {cache: "reload"})).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  // Never touch Google Apps Script (your live data).
  if (url.hostname.endsWith("google.com") || url.hostname.endsWith("googleusercontent.com")) return;

  if (url.origin === location.origin) {
    // Network-first: always try to show the newest files; fall back to cache when offline.
    e.respondWith((async () => {
      const cache = await caches.open(CACHE_VERSION);
      const key = req.mode === "navigate" ? "./index.html" : req;
      try {
        const res = await fetch(req, {cache: "no-cache"});
        if (res && res.ok) cache.put(key, res.clone()).catch(() => null);
        return res;
      } catch {
        const hit = await cache.match(key, {ignoreSearch: true});
        if (hit) return hit;
        if (req.mode === "navigate") return (await cache.match("./index.html", {ignoreSearch: true})) || Response.error();
        return Response.error();
      }
    })());
    return;
  }
  // Fonts and Chart.js from CDNs: cache first, refresh in the background.
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(res => {
      if (res.ok || res.type === "opaque") { const copy = res.clone(); caches.open(CACHE_VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
