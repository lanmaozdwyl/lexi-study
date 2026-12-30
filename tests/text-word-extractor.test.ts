import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import type { DictionaryShardLoader, EnShard, ZhRow } from "../lib/dictionary-search.ts";
import { entryShardOf } from "../lib/official-catalog.ts";
import type { DictEntry } from "../lib/question-builder.ts";
import {
  buildSmartImportWords,
  ENGLISH_STOP_WORDS,
  extractWordsFromText,
  tokenizeEnglishInput,
  type ExtractedCandidate,
} from "../lib/text-word-extractor.ts";
import {
  hasTarget,
  makeImportedBook,
  MAX_IMPORT_BYTES,
  MAX_WORDS,
  validateImportedBook,
} from "../lib/wordbook-import.ts";

const dictRoot = join(process.cwd(), "public", "dict");

async function readJsonWithRetry<T>(filePath: string): Promise<T | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await readFile(filePath, "utf8");
      return JSON.parse(raw) as T;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === "ENOENT" && attempt === 0) {
        await delay(500);
        continue;
      }
      return null;
    }
  }
  return null;
}

const enShardCache = new Map<string, Promise<EnShard | null>>();
const zhBucketCache = new Map<string, Promise<ZhRow[] | null>>();
const entryShardCache = new Map<string, Promise<Record<string, DictEntry> | null>>();

const fsShardLoader: DictionaryShardLoader = {
  loadEnShard(letter: string) {
    const key = letter.toLowerCase();
    const existing = enShardCache.get(key);
    if (existing) return existing;
    const p = readJsonWithRetry<EnShard>(join(dictRoot, "en", `${key}.json`));
    enShardCache.set(key, p);
    return p;
  },
  loadZhBucket(bucket: string) {
    const existing = zhBucketCache.get(bucket);
    if (existing) return existing;
    const p = readJsonWithRetry<ZhRow[]>(join(dictRoot, "zh", `${bucket}.json`));
    zhBucketCache.set(bucket, p);
    return p;
  },
};

async function fsEntryLoader(id: string): Promise<DictEntry | null> {
  const shardKey = entryShardOf(id);
  let shardPromise = entryShardCache.get(shardKey);
  if (!shardPromise) {
    shardPromise = readJsonWithRetry<Record<string, DictEntry>>(join(dictRoot, "entries", `${shardKey}.json`));
    entryShardCache.set(shardKey, shardPromise);
  }
  const shard = await shardPromise;
  return shard?.[id] ?? null;
}

test("ENGLISH_STOP_WORDS contains core function words and excludes content vocabulary", () => {
  assert.ok(ENGLISH_STOP_WORDS.size >= 150);
  for (const stop of ["the", "and", "of", "would", "without", "because"]) {
    assert.ok(ENGLISH_STOP_WORDS.has(stop), `expected stop word ${stop}`);
  }
  for (const content of ["allocate", "study", "environment", "resilient", "sustainable"]) {
    assert.ok(!ENGLISH_STOP_WORDS.has(content), `unexpected stop word ${content}`);
  }
});

test("extractWordsFromText resolves inflections, skips stop words, deduplicates, and preserves sentences", async () => {
  const prose = [
    "The research team is allocating funding for resilient infrastructure.",
    "Previously, they studied urban environments before they decided to allocate more time to study the local environment.",
  ].join(" ");

  const result = await extractWordsFromText(prose, fsShardLoader, fsEntryLoader);

  assert.equal(result.isWordList, false);
  assert.ok(result.skippedStopCount >= 6, `expected stop words to be skipped, got ${result.skippedStopCount}`);

  const words = result.candidates.map((c) => c.word);
  assert.ok(words.includes("allocate"), "allocating should resolve to allocate");
  assert.ok(words.includes("study"), "studied should resolve to study");
  assert.ok(words.includes("environment"), "environments should resolve to environment");
  assert.ok(words.includes("resilient"));
  assert.ok(words.includes("infrastructure"));

  // Deduplication by canonical ID (allocating + allocate, studied + study, environments + environment)
  assert.equal(new Set(result.candidates.map((c) => c.id)).size, result.candidates.length);
  assert.equal(words.filter((w) => w === "allocate").length, 1);
  assert.equal(words.filter((w) => w === "study").length, 1);
  assert.equal(words.filter((w) => w === "environment").length, 1);

  const allocateCand = result.candidates.find((c) => c.word === "allocate");
  assert.ok(allocateCand);
  assert.ok(allocateCand.meaning.length > 0);
  assert.ok(allocateCand.sourceSentence && allocateCand.sourceSentence.length >= 15);
  assert.ok(hasTarget(allocateCand.sourceSentence, "allocate"));

  const studyCand = result.candidates.find((c) => c.word === "study");
  assert.ok(studyCand?.dictExample);
  assert.ok(hasTarget(studyCand.dictExample, "study"));
});

test("tokenizeEnglishInput and extractWordsFromText detect plain word lists accurately", async () => {
  const lineList = ["allocate", "resilient", "sustainable", "infrastructure", "the"].join("\n");
  const tokLine = tokenizeEnglishInput(lineList);
  assert.equal(tokLine.isWordList, true);
  assert.deepEqual(tokLine.sentencesByToken, {});

  // By default in word-list mode, stop words are not filtered unless explicitly requested
  const resDefault = await extractWordsFromText(lineList, fsShardLoader, fsEntryLoader);
  assert.equal(resDefault.isWordList, true);
  assert.equal(resDefault.skippedStopCount, 0);
  assert.ok(resDefault.candidates.some((c) => c.word === "the"));

  const resFiltered = await extractWordsFromText(lineList, fsShardLoader, fsEntryLoader, {
    skipStopWords: true,
  });
  assert.equal(resFiltered.skippedStopCount, 1);
  assert.ok(!resFiltered.candidates.some((c) => c.word === "the"));

  // Comma-separated without spaces
  const compactList = "allocate,resilient,sustainable,collaborate";
  const tokCompact = tokenizeEnglishInput(compactList);
  assert.equal(tokCompact.isWordList, true);
  assert.deepEqual(tokCompact.tokens, ["allocate", "resilient", "sustainable", "collaborate"]);
});

test("extractWordsFromText filters learned IDs without double-counting duplicates", async () => {
  const text = "Teams are allocating funds. We must allocate carefully and study resilient models after they studied them.";
  const learned = new Set(["dict-allocate", "dict-study"]);

  const result = await extractWordsFromText(text, fsShardLoader, fsEntryLoader, {
    skipLearnedIds: learned,
  });

  assert.equal(result.skippedLearnedCount, 2);
  assert.ok(!result.candidates.some((c) => c.id === "dict-allocate"));
  assert.ok(!result.candidates.some((c) => c.id === "dict-study"));
  assert.ok(result.candidates.some((c) => c.word === "resilient"));
});

test("buildSmartImportWords produces valid imported books for 1, 4, and 100 synthetic words within MAX_IMPORT_BYTES", async () => {
  const extracted = await extractWordsFromText(
    "allocate\nresilient\nsustainable\ninfrastructure\ncollaborate\ninnovate",
    fsShardLoader,
    fsEntryLoader,
  );
  assert.ok(extracted.candidates.length >= 4);

  // 1-word book (uses fallback distractors)
  const oneWord = buildSmartImportWords(extracted.candidates.slice(0, 1));
  assert.equal(oneWord.length, 1);
  const oneBook = validateImportedBook(
    makeImportedBook("单词测试一", "单元测试", oneWord, new Date().toISOString()),
  );
  assert.equal(oneBook.words.length, 1);
  assert.ok(hasTarget(oneBook.words[0].context, oneBook.words[0].word));
  assert.equal(new Set(oneBook.words[0].choices.map((c) => c.trim())).size, 4);
  assert.equal(oneBook.words[0].choices[oneBook.words[0].answerIndex], oneBook.words[0].meaning);

  // 4-word book (uses cross-candidate distractors)
  const fourWords = buildSmartImportWords(extracted.candidates.slice(0, 4), {
    useSourceSentences: true,
    unit: "外刊高频",
  });
  assert.equal(fourWords.length, 4);
  const fourBook = validateImportedBook(
    makeImportedBook("四词测试", "单元测试", fourWords, new Date().toISOString()),
  );
  assert.equal(fourBook.words.length, 4);
  for (const w of fourBook.words) {
    assert.ok(hasTarget(w.context, w.word), `missing target ${w.word} in ${w.context}`);
    assert.equal(new Set(w.choices.map((c) => c.trim())).size, 4);
    assert.equal(w.choices[w.answerIndex], w.meaning);
    assert.equal(w.unit, "外刊高频");
  }

  // Inflected prose sourceSentence fallback ensures hasTarget still passes
  const inflectedOnly = await extractWordsFromText(
    "Teams are allocating scarce resources while studying resilient systems.",
    fsShardLoader,
    fsEntryLoader,
  );
  const inflectedWords = buildSmartImportWords(inflectedOnly.candidates, { useSourceSentences: true });
  const inflectedBook = validateImportedBook(
    makeImportedBook("词形还原测试", "单元测试", inflectedWords, new Date().toISOString()),
  );
  for (const w of inflectedBook.words) {
    assert.ok(hasTarget(w.context, w.word), `context for ${w.word} must contain target word: ${w.context}`);
  }

  // Synthetic 100-word book with dense fields stays well below MAX_IMPORT_BYTES
  const syntheticCandidates: ExtractedCandidate[] = Array.from({ length: MAX_WORDS + 15 }, (_, i) => {
    const suffix = String.fromCharCode(97 + Math.floor(i / 26)) + String.fromCharCode(97 + (i % 26));
    const word = `lexiword${suffix}`;
    return {
      id: `dict-${word}`,
      word,
      phonetic: `/'test-${i}/`,
      pos: "n.",
      meaning: `n. 测试词条释义编号${i}，用于验证百词导入与大小限制控制`,
      enDef: `a synthetic definition number ${i} used to verify byte bounds and formatting`,
      sourceSentence: `Researchers carefully examine ${word} during every large-scale vocabulary test ${i}.`,
      dictExample: `Another example featuring ${word} cleanly.`,
      tags: ["cet6"],
    };
  });

  const hundredWords = buildSmartImportWords(syntheticCandidates);
  assert.equal(hundredWords.length, MAX_WORDS);
  const hundredBook = validateImportedBook(
    makeImportedBook("百词压力测试", "合成词表测试", hundredWords, new Date().toISOString()),
  );
  assert.equal(hundredBook.words.length, MAX_WORDS);
  const serializedBytes = new TextEncoder().encode(JSON.stringify(hundredBook)).length;
  assert.ok(
    serializedBytes <= MAX_IMPORT_BYTES,
    `expected <= ${MAX_IMPORT_BYTES} bytes, got ${serializedBytes}`,
  );
  for (const w of hundredBook.words) {
    assert.ok(hasTarget(w.context, w.word));
    assert.equal(new Set(w.choices.map((c) => c.trim())).size, 4);
    assert.equal(w.choices[w.answerIndex], w.meaning);
  }
});
