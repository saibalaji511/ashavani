/* ───────────────────────────────────────────────────────────────
   AshaVani – Service Worker  (offline-first cache strategy)
   ─────────────────────────────────────────────────────────────── */

var CACHE = "ashavani-v1";
var ASSETS = [
  "/",
  "/index.html",
  "/style.css",
  "/parser.js",
  "/storage.js",
  "/app.js",
  "/icon.svg",
  "/manifest.json"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(
        names.filter(function (n) { return n !== CACHE; })
             .map(function (n) { return caches.delete(n); })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener("fetch", function (e) {
  e.respondWith(
    caches.match(e.request).then(function (cached) {
      if (cached) return cached;
      return fetch(e.request).then(function (response) {
        /* cache same-origin GET responses */
        if (e.request.method === "GET" && response.status === 200) {
          var clone = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put(e.request, clone); });
        }
        return response;
      }).catch(function () {
        /* offline fallback for navigation */
        if (e.request.mode === "navigate") return caches.match("/index.html");
        return new Response("", { status: 503 });
      });
    })
  );
});
