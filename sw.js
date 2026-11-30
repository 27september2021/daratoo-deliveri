const APP = "delivery-app-v1";
const TILES = "delivery-tiles-v1";
const MAX_TILES = 600;
const LOCAL = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png"];
const CORS_LIBS = ["https://unpkg.com/leaflet@1.9.4/dist/leaflet.css", "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"];
const TAILWIND = "https://cdn.tailwindcss.com/";
const LIB_HOSTS = ["unpkg.com", "cdn.tailwindcss.com", "fonts.googleapis.com", "fonts.gstatic.com", "www.gstatic.com"];
const TILE_HOSTS = /(tile\.openstreetmap\.org|basemaps\.cartocdn\.com|server\.arcgisonline\.com)$/;

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(APP);
    await cache.addAll(LOCAL);
    await Promise.allSettled(CORS_LIBS.map((u) => cache.add(u)));
    await Promise.allSettled([fetch(TAILWIND, { mode: "no-cors" }).then((r) => cache.put(TAILWIND, r))]);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== APP && k !== TILES) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // فایلەکانی ئەپ: سەرەتا تۆڕ (بۆ نوێکردنەوە)، ئەگەر نەبوو کاش
  if (url.origin === location.origin) {
    e.respondWith((async () => {
      const cache = await caches.open(APP);
      try {
        const res = await fetch(req);
        if (res.ok) await cache.put(req, res.clone());
        return res;
      } catch (_) {
        return (await cache.match(req, { ignoreSearch: true })) || (await cache.match("index.html"));
      }
    })());
    return;
  }

  const isTile = TILE_HOSTS.test(url.hostname);
  if (!isTile && !LIB_HOSTS.includes(url.hostname)) return;

  // کتێبخانە و ئەو پارچە نەخشانەی پێشتر بینراون: سەرەتا کاش
  e.respondWith((async () => {
    const cache = await caches.open(isTile ? TILES : APP);
    const hit = await cache.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok || (!isTile && res.type === "opaque")) {
      await cache.put(req, res.clone());
      if (isTile) {
        const keys = await cache.keys();
        for (const k of keys.slice(0, Math.max(0, keys.length - MAX_TILES))) await cache.delete(k);
      }
    }
    return res;
  })());
});
