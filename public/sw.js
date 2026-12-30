/* Bump this version whenever the worker or any public shell asset change. */
const CACHE_PREFIX = "lexi-pwa-public-";
const CACHE_NAME = `${CACHE_PREFIX}v8`;
const OFFLINE_URL = "/offline.html";
const STUDY_SHELL = [OFFLINE_URL, "/offline-study.js", "/offline-store.js"];
const ICONS = [
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];
const PUBLIC_ASSETS = [...STUDY_SHELL, ...ICONS];

function publicRequest(path, signal) {
  return new Request(path, { cache: "reload", credentials: "omit", redirect: "error", signal });
}

// A stalled icon must not prevent a complete study shell from working offline.
// Keep the shell atomic and let each icon succeed or fail independently.
async function prepareAssets(cache) {
  const shell = cache.addAll(STUDY_SHELL.map(path => publicRequest(path)));
  const controller = new AbortController();
  let timer;
  try {
    const icons = Promise.allSettled(ICONS.map(path => cache.addAll([publicRequest(path, controller.signal)])));
    const deadline = new Promise(resolve => { timer = setTimeout(resolve, 2500); });
    await Promise.all([shell, Promise.race([icons, deadline])]);
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

self.addEventListener("install", (event) => {
  // An update must remain waiting until the user chooses to activate it.
  event.waitUntil(caches.open(CACHE_NAME).then(prepareAssets));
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
  // An older controller may still own this tab while an update waits.
  if (event.data?.type === "CHECK_OFFLINE_STUDY" && event.ports[0]) {
    event.waitUntil(Promise.all(STUDY_SHELL.map((url) => caches.match(url, { cacheName: CACHE_NAME })))
      .then((items) => event.ports[0].postMessage(items.every(Boolean)))
      .catch(() => event.ports[0].postMessage(false)));
  }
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
      request.headers.has("Next-Router-State-Tree") || request.headers.has("Next-Router-Segment-Prefetch") ||
      request.headers.get("Purpose")?.includes("prefetch") || request.headers.get("Sec-Purpose")?.includes("prefetch")) return;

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

  // Only a content-addressed script explicitly prepared by the learner.
  // All JSON is read directly by the offline reader, never cached on fetch.
  if (!url.search && request.destination === "script" && /^\/study-v1\/pack\/[a-f0-9]{64}\.js$/.test(url.pathname)) {
    event.respondWith(caches.match(url.pathname, { cacheName: "lexi-study-tools-v1" })
      .then(hit => hit ?? fetch(request)));
    return;
  }

  if (!url.search && PUBLIC_ASSETS.includes(url.pathname)) {
    event.respondWith((async () => {
      return await caches.match(url.pathname, { cacheName: CACHE_NAME }) ?? fetch(request);
    })());
  }
});
