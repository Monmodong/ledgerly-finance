// Ledgerly service worker — app shell works offline; opens instantly from cache, refreshes in the background.
// Bump CACHE_VERSION whenever you deploy new versions of index.html, styles.css, app.js or config.js.
const CACHE_VERSION = "ledgerly-v3";
const SHELL = ["./index.html", "./styles.css", "./app.js", "./config.js",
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
    // Stale-while-revalidate: answer from cache immediately, refresh the cache in the background.
    e.respondWith((async () => {
      const cache = await caches.open(CACHE_VERSION);
      const key = req.mode === "navigate" ? "./index.html" : req;   // ignores ?action=… shortcut URLs
      const hit = await cache.match(key);
      const net = fetch(req, {cache: "no-cache"}).then(res => {
        if (res.ok) cache.put(key, res.clone());
        return res;
      }).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      return (await net) || Response.error();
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
