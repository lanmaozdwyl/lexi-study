import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { ensureEntryNotes, material } from "../lib/material-client.ts";
import { entryShardOf } from "../lib/official-catalog.ts";
import { materialGroups, packFiles, packIndex, packRoot, prepareMaterials, toolsCache } from "../lib/offline-material.ts";

test("parallel note readers share one request and malformed packets never partly mutate a shard", async t => {
  const shard = entryShardOf("dict-test");
  const sense = { word: "test", cue: "test sentence", meaning: "测试" };
  let requests = 0;
  t.mock.method(globalThis, "fetch", async (url: string) => {
    assert.equal(url, "/study-v1/notes/" + shard + ".json");
    requests++;
    return Response.json({
      shard, readings: {}, variants: [], senses: [sense], originals: [], corrected: [],
      contrasts: requests === 1 ? [null] : [], prompts: [], replacements: [], translations: [],
    });
  });
  await assert.rejects(Promise.all([ensureEntryNotes(shard), ensureEntryNotes(shard)]), /学习资料加载失败/);
  assert.equal(requests, 1);
  assert.equal(material.byId.has("dict-test"), false);
  await Promise.all([ensureEntryNotes(shard), ensureEntryNotes(shard)]);
  await ensureEntryNotes(shard);
  assert.equal(requests, 2);
  assert.deepEqual(material.byId.get("dict-test"), [sense]);
});

test("offline preparation verifies public files before committing, repairs corruption and resumes safely", async t => {
  const files = new Map<string, string>();
  function asset(text: string, ext: string) {
    const hash = createHash("sha256").update(text).digest("hex");
    files.set(packRoot + hash + ext, text);
    return hash;
  }
  const groups = materialGroups();
  const index = { version: 1 as const, module: asset("export {}", ".js"), files: {} as Record<string, string> };
  for (const group of groups) {
    const hash = asset(JSON.stringify(group), ".json");
    for (const path of group) index.files[path] = hash;
  }
  assert.equal(Object.keys(index.files).length, 603);
  assert.equal(packFiles(index).length, 33);
  assert.throws(() => packFiles({ ...index, module: "../other.js" }), /不完整/);
  assert.throws(() => packFiles({ ...index, files: { ...index.files, "/api/account": index.module } }), /不完整/);
  const broken = packRoot + index.files["/dict/entries/01.json"] + ".json";
  let corrupt = true;
  const requests: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(init.credentials, "omit");
    assert.equal(init.redirect, "error");
    assert.equal(init.mode, "same-origin");
    if (url === packIndex) return Response.json(index);
    requests.push(url);
    assert.ok(files.has(url));
    return new Response(corrupt && url === broken ? "broken" : files.get(url));
  });
  const saved = new Map([[packIndex, new Response("previous")]]);
  const storage = {
    open: async (name: string) => {
      assert.equal(name, toolsCache);
      return {
        match: async (key: string) => saved.get(key)?.clone(),
        put: async (key: string, res: Response) => { saved.set(key, res); },
      };
    },
  };
  const original = Object.getOwnPropertyDescriptor(globalThis, "caches");
  Object.defineProperty(globalThis, "caches", { value: storage, configurable: true });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "caches", original);
    else Reflect.deleteProperty(globalThis, "caches");
  });
  const progress: number[] = [];
  const prepare = () => prepareMaterials(done => progress.push(done));
  await assert.rejects(prepare(), /校验失败/);
  assert.equal(await saved.get(packIndex)?.clone().text(), "previous");
  assert.ok(!saved.has(broken));
  corrupt = false;
  requests.length = 0;
  await prepare();
  assert.deepEqual(requests, [broken]);
  assert.equal(progress.at(-1), 33);
  assert.deepEqual(await saved.get(packIndex)?.clone().json(), index);
  saved.set(broken, new Response("partial"));
  requests.length = 0;
  await prepare();
  assert.deepEqual(requests, [broken]);
  assert.equal(await saved.get(broken)?.text(), files.get(broken));
});
