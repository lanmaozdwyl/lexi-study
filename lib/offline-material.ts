// This cache contains only public, immutable study materials. A single small
// index is the commit point, separate from both SW shells and account storage.
export const toolsCache = "lexi-study-tools-v1";
export const packRoot = "/study-v1/pack/";
export const packIndex = packRoot + "index.json";
export type Pack = { version: 1; module: string; files: Record<string, string> };

export function materialGroups(): string[][] {
  const groups: string[][] = [["/study-v1/readings.json"]];
  for (let prefix = 0; prefix < 16; prefix++) {
    const files = [];
    for (let suffix = 0; suffix < 16; suffix++) {
      const shard = prefix.toString(16) + suffix.toString(16);
      files.push("/dict/entries/" + shard + ".json", "/study-v1/notes/" + shard + ".json");
    }
    groups.push(files);
  }
  const letters = Array.from("abcdefghijklmnopqrstuvwxyz", key => "/dict/en/" + key + ".json");
  const buckets = Array.from({ length: 64 }, (_, i) => "/dict/zh/" + String(i).padStart(2, "0") + ".json");
  for (let i = 0; i < letters.length; i += 4) groups.push(letters.slice(i, i + 4));
  for (let i = 0; i < buckets.length; i += 8) groups.push(buckets.slice(i, i + 8));
  return groups;
}

export function packFiles(index: Pack): string[] {
  const hash = /^[0-9a-f]{64}$/;
  const groups = materialGroups();
  if (index?.version !== 1 || !hash.test(index.module) || !index.files ||
      Object.keys(index.files).length !== groups.flat().length || !groups.every(group =>
        group.every(path => hash.test(index.files[path]) && index.files[path] === index.files[group[0]]))) {
    throw new Error("离线资料目录不完整，请联网重新准备。");
  }
  return [index.module + ".js", ...new Set(Object.values(index.files).map(id => id + ".json"))];
}

async function download(path: string) {
  const response = await fetch(path, {
    credentials: "omit", mode: "same-origin", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error("离线资料下载未完成，请检查网络后重试。");
  return response;
}

async function verified(response: Response, file: string) {
  const bytes = await response.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
  return hash === file.slice(0, 64) ? bytes : null;
}

export async function prepareMaterials(progress: (done: number, total: number) => void) {
  const index: Pack = await (await download(packIndex)).json();
  const files = packFiles(index);
  const cache = await caches.open(toolsCache);
  let cursor = 0;
  let done = 0;
  progress(done, files.length);
  async function worker() {
    while (cursor < files.length) {
      const file = files[cursor++];
      const path = packRoot + file;
      const saved = await cache.match(path);
      if (!saved || !await verified(saved, file)) {
        const data = await verified(await download(path), file);
        if (!data) throw new Error("离线资料校验失败，请重新准备。");
        const mime = file.endsWith(".js") ? "text/javascript" : "application/json";
        await cache.put(path, new Response(data, { headers: { "Content-Type": mime + "; charset=utf-8" } }));
      }
      progress(++done, files.length);
    }
  }
  // Let active requests finish before the UI enables a retry. Valid partial
  // downloads can be reused. Never replace the previous index on failure.
  const results = await Promise.allSettled([worker(), worker(), worker()]);
  for (const result of results) if (result.status === "rejected") throw result.reason;
  await cache.put(packIndex, Response.json(index));
}
