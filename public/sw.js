/* Bump this version whenever the worker, offline page or listed icons change. */
const CACHE_PREFIX = "lexi-pwa-public-";
const CACHE_NAME = `${CACHE_PREFIX}v1`;
const OFFLINE_URL = "/offline.html";
const PUBLIC_ASSETS = [
  OFFLINE_URL,
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  // An update must remain waiting until the user chooses to activate it.
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(PUBLIC_ASSETS.map((path) => new Request(path, {
      cache: "reload", credentials: "omit",
    })));
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "ACTIVATE_UPDATE") event.waitUntil(self.skipWaiting());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  // Never intercept account/API requests or Next RSC/prefetch traffic, even if
  // a caller gives those requests document-like headers. No runtime caching.
  if (url.pathname === "/api" || url.pathname.startsWith("/api/") ||
      url.pathname.startsWith("/_next/") || url.searchParams.has("_rsc") ||
      request.headers.has("RSC") || request.headers.has("Next-Router-Prefetch") ||
      request.headers.has("Next-Router-State-Tree")) return;

  if (request.mode === "navigate" && request.destination === "document") {
    event.respondWith((async () => {
      try {
        // Never put HTML (including account or progress content) in Cache Storage.
        return await fetch(new Request(request, { cache: "no-store" }));
      } catch {
        // match() cannot recreate a retired cache while an old worker finishes
        // an in-flight request after the new worker has cleaned it up.
        return await caches.match(OFFLINE_URL, { cacheName: CACHE_NAME }) ?? new Response(
          "暂时无法连接。请保留已打开的学习页面，联网后重试。", {
            status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
      }
    })());
    return;
  }

  if (!url.search && PUBLIC_ASSETS.includes(url.pathname)) {
    event.respondWith((async () => {
      return await caches.match(url.pathname, { cacheName: CACHE_NAME }) ?? fetch(request);
    })());
  }
});
