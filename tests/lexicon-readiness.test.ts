import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { browserDictionaryLoader, lookupExactToken, type DictionaryShardLoader } from "../lib/dictionary-search.ts";
import { entryShardOf } from "../lib/official-catalog.ts";
import { loadDictEntries, loadDictEntry, loadOfficialBook, readDictEntry } from "../lib/official-books-client.ts";
import { clearLoadedOfficialCache, getLoadedOfficialWord, subscribeCatalog } from "../lib/study-catalog.ts";
import { extractWordsFromText, type ExtractionProgress } from "../lib/text-word-extractor.ts";
import type { DictEntry } from "../lib/question-builder.ts";
import { createProgress } from "../lib/study-engine.ts";
import { studyAction } from "../lib/study-insights.ts";
import { defaultPlan } from "../lib/study-planner.ts";

const entry = (w: string) => {
  const id = "dict-" + w;
  return JSON.parse(readFileSync("public/dict/entries/" + entryShardOf(id) + ".json","utf8"))[id] as DictEntry;
};

test("首屏等待词书时允许直接进入学习，同时尊重零新词计划", () => {
  clearLoadedOfficialCache();
  const p = createProgress();
  const now = new Date(2026, 11, 17);
  assert.equal(studyAction(p, now).href, "/study");
  p.studyPlan = { ...defaultPlan, newLimit: 0, updatedAt: now.toISOString() };
  assert.equal(studyAction(p, now).href, "/stats");
});

test("查词和词条详情复用在途请求，网络恢复后可重试且不覆盖词书中的单元与选项", async t => {
  const counts = new Map<string, number>();
  const word = "government";
  const id = "dict-" + word;
  const path = "/dict/entries/" + entryShardOf(id) + ".json";
  const bookPath = "/catalog/books/official-cet4.json";
  clearLoadedOfficialCache();
  t.after(clearLoadedOfficialCache);
  t.mock.method(globalThis, "fetch", async (url: string) => {
    const count = (counts.get(url) ?? 0) + 1;
    counts.set(url, count);
    if (count === 1 && ["/dict/en/g.json", "/dict/zh/01.json", path, bookPath].includes(url)) {
      return new Response("<html>暂时不可用</html>", { status: url === path ? 200 : 503 });
    }
    return new Response(readFileSync("public" + url, "utf8"));
  });

  const results = await Promise.allSettled([lookupExactToken(word, browserDictionaryLoader), lookupExactToken(word, browserDictionaryLoader)]);
  assert.ok(results.every(r => r.status === "rejected"));
  assert.equal(counts.get("/dict/en/g.json"), 1);
  assert.equal((await lookupExactToken(word, browserDictionaryLoader))?.id, id);
  await assert.rejects(browserDictionaryLoader.loadZhBucket("01"));
  assert.ok((await browserDictionaryLoader.loadZhBucket("01"))?.length);
  await assert.rejects(readDictEntry(id), /词典加载失败/);
  assert.equal((await readDictEntry(id))?.word, word);
  assert.equal(getLoadedOfficialWord(id), undefined);
  await assert.rejects(loadOfficialBook("official-cet4"), /词书加载失败/);
  const words = await loadOfficialBook("official-cet4");
  const original = words.find(w => w.id === id);
  assert.ok(original && original.unit.startsWith("List "));
  await loadDictEntry(id);
  assert.equal(getLoadedOfficialWord(id), original);
  assert.equal(counts.get(path), 2);
  clearLoadedOfficialCache();
  // A neighbour in the same shard is raw data until explicitly requested.
  const neighbour = Object.keys(JSON.parse(readFileSync("public" + path, "utf8"))).find(key => key !== id)!;
  assert.equal(getLoadedOfficialWord(neighbour), undefined);
  await loadDictEntry(neighbour);
  assert.ok(getLoadedOfficialWord(neighbour));
  assert.equal(counts.get(path), 2);
});

test("跨书记录只处理请求的词，部分分片失败时保留已取回的词，限制并发并合并通知", async t => {
  clearLoadedOfficialCache();
  t.after(clearLoadedOfficialCache);
  const source = JSON.parse(readFileSync("public/catalog/books/official-cet6.json", "utf8")) as { words: string[][] };
  const ids = source.words.slice(0,64).map(w => w[0]).filter(id => entryShardOf(id) !== entryShardOf("dict-government"));
  let active = 0, peak = 0, updates = 0;
  const missingPath = "/dict/entries/" + entryShardOf(ids[0]) + ".json";
  t.after(subscribeCatalog(() => { updates++; }));
  t.mock.method(globalThis, "fetch", async (url: string) => {
    active++;
    peak = Math.max(peak, active);
    await delay(2);
    active--;
    if (url === missingPath) return new Response("", { status: 503 });
    return new Response(readFileSync("public" + url, "utf8"));
  });
  const result = await loadDictEntries(ids);
  assert.ok(peak > 1 && peak <= 6);
  assert.equal(updates, 1);
  assert.equal(result.size, ids.filter(x => entryShardOf(x) !== entryShardOf(ids[0])).length);
  assert.ok(!getLoadedOfficialWord(ids[0]));
  for (const id of result.keys()) assert.ok(getLoadedOfficialWord(id));
});

test("多词抽取保留原文顺序，进度分为词形匹配和补全，空详情不会消耗候选额度", async () => {
  const words = ["sustainable", "allocate", "research", "international", "science", "modern"];
  let active = 0, peak = 0;
  const loader: DictionaryShardLoader = {
    async loadEnShard(letter) {
      active++;
      peak = Math.max(peak, active);
      await delay(letter === "s" ? 15 : 1);
      active--;
      return JSON.parse(readFileSync("public/dict/en/" + letter + ".json", "utf8"));
    },
    loadZhBucket: async () => null,
  };
  const stages: ExtractionProgress[] = [];
  const result = await extractWordsFromText(words.join("\n"), loader, async id =>
    id === "dict-allocate" ? null : entry(id.slice(5)), {
    maxCandidates: 3, onProgress: step => stages.push(step),
  });
  assert.ok(peak >= 3);
  assert.deepEqual(result.candidates.map(c => c.word), ["sustainable", "research", "international"]);
  assert.deepEqual(stages[0], {phase: "lookup", completed: 0, total: 6});
  assert.deepEqual(stages.at(-1), {phase: "entries", completed: 3, total: 3});
});

test("更换原文或取消识别时停止后续批次，旧请求不会提交新结果", async () => {
  const run = new AbortController();
  let started = 0;
  const steps: ExtractionProgress[] = [];
  const input = "alpha beta captain money next radio public science task update video word year";
  const loader: DictionaryShardLoader = {
    async loadEnShard() {
      started++;
      await delay(2);
      run.abort();
      return {w: [], x: []};
    },
    loadZhBucket: async () => null,
  };
  await assert.rejects(extractWordsFromText(input, loader, async () => null, {
    signal: run.signal, onProgress: step => steps.push(step), skipStopWords: false,
  }), { name: "AbortError" });
  assert.ok(started > 0 && started <= 8);
  assert.equal(steps.length, 1);
});
