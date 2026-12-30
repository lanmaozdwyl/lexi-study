import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");

function worker(options: { offline?: boolean; missingFallback?: boolean; failedInstall?: boolean; icon?: "failed" | "stalled" } = {}) {
  const origin = "https://pwa.example";
  const handlers: Record<string, (event: Record<string, unknown>) => void> = {};
  const requests: Request[] = [];
  const deleted: string[] = [];
  const matched: string[] = [];
  const precached: Request[] = [];
  let claimed = 0;
  let skipped = 0;
  let cancelled = 0;
  const cache = {
    addAll: async (items: Request[]) => {
      if (options.failedInstall) throw new Error("Download failed");
      if (items.some(item => item.url.endsWith("/apple-touch-icon.png"))) {
        if (options.icon === "failed") throw new Error("Missing icon");
        if (options.icon === "stalled") {
          items[0].signal.addEventListener("abort", () => { cancelled++; });
          return new Promise<void>(() => {});
        }
      }
      precached.push(...items);
    },
    match: async (key: string) => {
      matched.push(key);
      return options.missingFallback ? undefined : new Response("offline fallback");
    },
  };
  // Resolve relative install Requests just as a browser worker does.
  class WorkerRequest extends Request {
    constructor(input: string | Request, init?: RequestInit) {
      super(typeof input === "string" ? new URL(input, origin) : input, init);
    }
  }
  vm.runInNewContext(source, {
    URL, Request: WorkerRequest, Response, AbortController, clearTimeout,
    setTimeout: options.icon === "stalled" ? (callback: () => void) => setTimeout(callback, 5) : setTimeout,
    self: {
      location: { origin },
      addEventListener: (name: string, callback: typeof handlers[string]) => { handlers[name] = callback; },
      clients: { claim: async () => { claimed++; } },
      skipWaiting: async () => { skipped++; },
    },
    caches: {
      open: async (name: string) => { assert.equal(name, "lexi-pwa-public-v8"); return cache; },
      match: async (key: string, options: { cacheName: string }) => {
        assert.equal(options.cacheName, key.startsWith("/study-v1/pack/") ? "lexi-study-tools-v1" : "lexi-pwa-public-v8");
        return cache.match(key);
      },
      keys: async () => ["lexi-pwa-public-v3", "lexi-pwa-public-v4", "lexi-pwa-public-v5", "lexi-pwa-public-v6", "lexi-pwa-public-v7", "lexi-pwa-public-v8", "lexi-study-tools-v1", "other-app-cache"],
      delete: async (name: string) => { deleted.push(name); return true; },
    },
    fetch: async (request: Request) => {
      requests.push(request);
      if (options.offline) throw new TypeError("Failed to fetch");
      return new Response("network");
    },
  });
  async function dispatch(name: string, fields = {}) {
    const promises: Promise<unknown>[] = [];
    let response: Promise<Response> | undefined;
    handlers[name]({ ...fields, waitUntil: (promise: Promise<unknown>) => promises.push(promise), respondWith: (promise: Promise<Response>) => { response = promise; } });
    await Promise.all(promises);
    return response;
  }
  const request = (path: string, fields = {}) => ({ url: origin + path, method: "GET", headers: new Headers(), mode: "cors", destination: "", ...fields });
  return { dispatch, request, requests, deleted, matched, precached, counts: () => ({ claimed, skipped, cancelled }) };
}

test("worker precaches exactly public offline assets without credentials and never auto-activates updates", async () => {
  const sw = worker();
  await sw.dispatch("install");
  assert.deepEqual(sw.precached.map((r) => new URL(r.url).pathname), ["/offline.html", "/offline-study.js", "/offline-store.js", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png", "/icons/apple-touch-icon.png"]);
  assert.ok(sw.precached.every((r) => r.credentials === "omit" && r.cache === "reload"));
  assert.equal(sw.counts().skipped, 0);
  await sw.dispatch("message", { data: { type: "UNKNOWN" } });
  assert.equal(sw.counts().skipped, 0);
  await sw.dispatch("message", { data: { type: "ACTIVATE_UPDATE" } });
  assert.equal(sw.counts().skipped, 1);
  await sw.dispatch("activate");
  assert.deepEqual(sw.deleted, ["lexi-pwa-public-v3", "lexi-pwa-public-v4", "lexi-pwa-public-v5", "lexi-pwa-public-v6", "lexi-pwa-public-v7"]);
  assert.equal(sw.counts().claimed, 1);
  await assert.rejects(worker({ failedInstall: true }).dispatch("install"), /Download failed/);
});

test("a missing or unresponsive icon never blocks offline study", {timeout:2000}, async () => {
  for (const icon of ["failed", "stalled"] as const) {
    const sw = worker({icon});
    await sw.dispatch("install");
    const paths = sw.precached.map(req => new URL(req.url).pathname);
    assert.deepEqual(paths.slice(0,3), ["/offline.html","/offline-study.js","/offline-store.js"]);
    assert.equal(paths.length,6);
    assert.ok(!paths.includes("/icons/apple-touch-icon.png"));
    assert.equal(sw.counts().cancelled,icon === "stalled" ? 1 : 0);
  }
});

test("API, mutations, account fetches, RSC, prefetches, cross-origin and arbitrary assets bypass interception", async () => {
  const sw = worker({ offline: true });
  const requests = [
    sw.request("/api/account"), sw.request("/api/progress", { mode: "navigate", destination: "document" }),
    sw.request("/api"), sw.request("/account"), sw.request("/account", { method: "POST" }),
    sw.request("/app?_rsc=1"), sw.request("/app", { headers: new Headers({ RSC: "1" }) }),
    sw.request("/app", { headers: new Headers({ "Next-Router-Prefetch": "1" }) }),
    sw.request("/app", { headers: new Headers({ "Next-Router-State-Tree": "test" }) }),
    sw.request("/offline-study.js", { headers: new Headers({ "Next-Router-Segment-Prefetch": "/" }) }),
    sw.request("/offline-store.js", { headers: new Headers({ "Sec-Purpose": "prefetch" }) }),
    sw.request("/_next/static/test.js"), sw.request("/file.svg"), sw.request("/icons/icon-192.png?user=1"),
    sw.request("/app", { url: "https://other.example/app", mode: "navigate", destination: "document" }),
  ];
  for (const request of requests) assert.equal(await sw.dispatch("fetch", { request }), undefined, request.url);
  assert.equal(sw.requests.length, 0);
  assert.equal(sw.matched.length, 0);
});

test("document navigation uses live no-store network and only returns generic offline HTML on network failure", async () => {
  const online = worker();
  const request = new Request("https://pwa.example/account");
  Object.defineProperties(request, { mode: { value: "navigate" }, destination: { value: "document" } });
  assert.equal(await (await online.dispatch("fetch", { request }))?.text(), "network");
  assert.equal(online.requests[0].cache, "no-store");
  assert.deepEqual(online.matched, []);
  const offline = worker({ offline: true });
  assert.equal(await (await offline.dispatch("fetch", { request }))?.text(), "offline fallback");
  assert.deepEqual(offline.matched, ["/offline.html"]);
  const empty = worker({ offline: true, missingFallback: true });
  const fallback = await empty.dispatch("fetch", { request });
  assert.equal(fallback?.status, 503);
  assert.match(await fallback!.text(), /保留已打开/);
});

test("only allowlisted static paths can be served from the current public cache", async () => {
  const sw = worker({ offline: true });
  const response = await sw.dispatch("fetch", { request: sw.request("/icons/icon-192.png") });
  assert.equal(await response?.text(), "offline fallback");
  assert.deepEqual(sw.matched, ["/icons/icon-192.png"]);
});

test("preparation checks the controlling v8 shell and reports a missing shell", async () => {
  for (const missingFallback of [false, true]) {
    const sw = worker({ missingFallback });
    const replies: boolean[] = [];
    await sw.dispatch("message", {
      data: { type: "CHECK_OFFLINE_STUDY" },
      ports: [{ postMessage: (ready: boolean) => replies.push(ready) }],
    });
    assert.deepEqual(sw.matched, ["/offline.html", "/offline-study.js", "/offline-store.js"]);
    assert.deepEqual(replies, [!missingFallback]);
  }
});

test("only a content-addressed, same-origin offline tool script can use the opt-in cache", async () => {
  const sw = worker({ offline: true });
  const root = "/study-v1/pack/";
  const id = "a".repeat(64);
  const path = root + id + ".js";
  for (const request of [
    sw.request(path), sw.request(root + "index.json", { destination: "script" }),
    sw.request(root + id + ".json", { destination: "script" }),
    sw.request(root + "old.js", { destination: "script" }),
    sw.request(path + "?rev=2", { destination: "script" }),
    sw.request(path, { destination: "script", headers: new Headers({ RSC: "1" }) }),
  ]) assert.equal(await sw.dispatch("fetch", { request }), undefined);
  const request = sw.request(path, { destination: "script" });
  assert.equal(await (await sw.dispatch("fetch", { request }))?.text(), "offline fallback");
  assert.deepEqual(sw.matched, [path]);
  assert.deepEqual(sw.requests, []);
});
