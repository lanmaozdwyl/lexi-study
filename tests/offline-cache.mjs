import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// Compare a fresh profile's opt-in cache with the exact public release index.
// Check bytes inside the browser; never serialize the full dictionary over CDP.
export async function checkPublicCache(page, privateText = []) {
  const root = "/study-v1/pack/";
  const index = JSON.parse(await readFile(new URL("../public" + root + "index.json", import.meta.url), "utf8"));
  const result = await page.evaluate(async ({ root, privateText }) => {
    const shell = [], assets = [];
    let manifest;
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const key of await cache.keys()) {
        const url = new URL(key.url);
        if (url.origin !== location.origin || url.search) throw Error("Unexpected cache key");
        const path = url.pathname;
        const bytes = await (await cache.match(key)).arrayBuffer();
        const text = path.endsWith(".png") ? "" : new TextDecoder().decode(bytes);
        if (privateText.some(value => text.includes(value))) throw Error("Found private data in public cache");
        if (name === "lexi-pwa-public-v8") shell.push(path);
        else if (name === "lexi-study-tools-v1") {
          if (path === root + "index.json") manifest = JSON.parse(text);
          else {
            const digest = await crypto.subtle.digest("SHA-256", bytes);
            const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
            if (!path.startsWith(root + hash + ".")) throw Error("Corrupt local asset");
            assets.push(path);
          }
        } else throw Error("Unexpected cache");
      }
    }
    return { shell, assets, manifest };
  }, { root, privateText });
  assert.deepEqual(result.shell.sort(), ["/offline.html", "/offline-study.js", "/offline-store.js",
    "/icons/apple-touch-icon.png", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png"].sort());
  assert.deepEqual(result.manifest, index);
  assert.deepEqual(result.assets.sort(), [root + index.module + ".js",
    ...new Set(Object.values(index.files).map(hash => root + hash + ".json"))].sort());
}
