import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import {
  damerauLevenshtein,
  lookupExactToken,
  searchDictionary,
  type DictionaryShardLoader,
  type EnShard,
  type ZhRow,
} from "../lib/dictionary-search.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const dictRoot = join(process.cwd(), "public", "dict");

const fsLoader: DictionaryShardLoader = {
  async loadEnShard(letter: string) {
    try {
      const raw = await readFile(join(dictRoot, "en", `${letter}.json`), "utf8");
      return JSON.parse(raw) as EnShard;
    } catch {
      return null;
    }
  },
  async loadZhBucket(bucket: string) {
    try {
      const raw = await readFile(join(dictRoot, "zh", `${bucket}.json`), "utf8");
      return JSON.parse(raw) as ZhRow[];
    } catch {
      return null;
    }
  },
};

test("searchDictionary supports exact, prefix, and inflected lemma lookup across shards", async () => {
  const exact = await searchDictionary("study", fsLoader);
  assert.ok(exact.length > 0);
  assert.equal(exact[0].word, "study");
  assert.equal(exact[0].matchType, "exact");

  const inflected = await searchDictionary("studied", fsLoader);
  const studyHit = inflected.find((h) => h.word === "study");
  assert.ok(studyHit, "studied should resolve to study");
  assert.match(studyHit.lemmaNote ?? "", /study/);

  const crossShard = await searchDictionary("went", fsLoader);
  assert.ok(crossShard.some((h) => h.word === "go"), "went should resolve cross-shard to go");

  const prefix = await searchDictionary("allocat", fsLoader);
  assert.ok(prefix.some((h) => h.word === "allocate"));
});

test("searchDictionary supports spell-tolerance Damerau-Levenshtein matching", async () => {
  assert.equal(damerauLevenshtein("accomodation", "accommodation", 2), 1);
  assert.equal(damerauLevenshtein("recieve", "receive", 2), 1);

  const fuzzy = await searchDictionary("accomodation", fsLoader);
  assert.ok(fuzzy.some((h) => h.word === "accommodation"), "typo accomodation should suggest accommodation");
});

test("searchDictionary supports Chinese reverse lookup", async () => {
  const apple = await searchDictionary("苹果", fsLoader);
  assert.ok(apple.some((h) => h.word === "apple"), "Chinese 苹果 should return apple");

  const abandon = await searchDictionary("放弃", fsLoader);
  assert.ok(abandon.some((h) => h.word === "abandon" || h.word === "give up"), "Chinese 放弃 should match abandon");
});

test("lookupExactToken resolves sentence tokens and inflections, and search merges custom words", async () => {
  const tokenHit = await lookupExactToken("Allocation", fsLoader);
  assert.ok(tokenHit);
  assert.equal(tokenHit.word, "allocation");

  const inflectedToken = await lookupExactToken("allocating", fsLoader);
  assert.ok(inflectedToken);
  assert.equal(inflectedToken.word, "allocate");

  const tpl = await readFile(join(process.cwd(), "public/templates/wordbook-template.csv"), "utf8");
  const customBook = makeImportedBook("测试词书", "模板", previewWordbook(tpl).words, new Date().toISOString());
  const merged = await searchDictionary(customBook.words[0].word, fsLoader, { customWords: customBook.words });
  assert.ok(merged.some((h) => h.word === customBook.words[0].word));
});
