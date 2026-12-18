import assert from "node:assert/strict";
import test from "node:test";
import {
  analyzeArticleText,
  CURATED_ARTICLES,
  shouldHighlightStatus,
  splitArticleParagraphs,
  type ReaderHighlightFilter,
  type ReaderTokenStatus,
} from "../lib/article-reader.ts";
import type { DictionaryShardLoader, EnShard } from "../lib/dictionary-search.ts";
import type { WordItem } from "../lib/study-data.ts";
import { createProgress, type StudyProgress } from "../lib/study-engine.ts";

function makeWordItem(id: string, word: string, meaning = "测试释义"): WordItem {
  return {
    id,
    word,
    phonetic: "/test/",
    partOfSpeech: "n.",
    meaning,
    context: `Example using ${word} clearly.`,
    prompt: `What does ${word} mean?`,
    choices: [meaning, "干扰一", "干扰二", "干扰三"],
    answerIndex: 0,
    explanation: meaning,
    unit: "Unit 1",
  };
}

function createMockLoader(shards: Record<string, EnShard>): {
  loader: DictionaryShardLoader;
  calls: string[];
} {
  const calls: string[] = [];
  return {
    calls,
    loader: {
      async loadEnShard(letter: string) {
        const key = letter.toLowerCase();
        calls.push(key);
        return shards[key] ?? null;
      },
      async loadZhBucket() {
        return null;
      },
    },
  };
}

test("CURATED_ARTICLES provides 6 distinct level-aligned articles with >= 100 words each", () => {
  assert.equal(CURATED_ARTICLES.length, 6);

  const expected = [
    ["city-parks", "中考", "生态与城市", "Green Corridors in Modern Cities"],
    ["digital-habits", "高考", "专注与习惯", "Reclaiming Deep Attention"],
    ["renewable-grid", "四级", "能源转型", "Balancing a Renewable Power Grid"],
    ["sleep-memory", "六级", "认知科学", "How Sleep Consolidates Memory"],
    ["urban-transit", "考研", "公共政策", "Designing Resilient Urban Transit"],
    ["scientific-method", "雅思", "学术研究", "Why Replication Matters in Science"],
  ] as const;

  assert.equal(new Set(CURATED_ARTICLES.map((a) => a.id)).size, 6);
  assert.equal(new Set(CURATED_ARTICLES.map((a) => a.level)).size, 6);

  for (let i = 0; i < CURATED_ARTICLES.length; i++) {
    const article = CURATED_ARTICLES[i];
    const [id, level, topic, title] = expected[i];
    assert.equal(article.id, id);
    assert.equal(article.level, level);
    assert.equal(article.topic, topic);
    assert.equal(article.title, title);
    assert.ok(article.summary.trim().length > 10);

    const { paragraphs } = splitArticleParagraphs(article.body);
    assert.ok(paragraphs.length >= 2, `expected >= 2 paragraphs for ${article.id}`);
    const wordTokens = paragraphs.flatMap((p) => p.tokens).filter((t) => t.kind === "word");
    assert.ok(wordTokens.length >= 100, `expected >= 100 words for ${article.id}, got ${wordTokens.length}`);

    const reconstructed = paragraphs
      .map((p) => p.tokens.map((t) => t.text).join(""))
      .join("\n\n");
    assert.equal(reconstructed, article.body.trim());
  }

  const renewable = CURATED_ARTICLES.find((a) => a.id === "renewable-grid");
  assert.ok(renewable);
  const renewableTokens = new Set(
    splitArticleParagraphs(renewable.body)
      .paragraphs.flatMap((p) => p.tokens)
      .filter((t) => t.kind === "word")
      .map((t) => t.lower),
  );
  for (const requiredWord of [
    "allocate",
    "resilient",
    "sustainable",
    "infrastructure",
    "grid",
    "flexible",
  ]) {
    assert.ok(renewableTokens.has(requiredWord), `renewable-grid should contain ${requiredWord}`);
  }
});

test("splitArticleParagraphs reconstructs paragraphs verbatim and assigns exact sentence indices", () => {
  const empty = splitArticleParagraphs("   \r\n\r\n  ");
  assert.deepEqual(empty, { paragraphs: [], sentences: [] });

  // Double-newline mode preserves internal single newlines and all punctuation/whitespace verbatim
  const multiPara = [
    '"Don’t rush!" she warned (quietly).\r\nWell-known  experts   agree...',
    "Second paragraph? Yes! Wait... really?!",
  ].join("\r\n\r\n");

  const result = splitArticleParagraphs(multiPara);
  assert.equal(result.paragraphs.length, 2);
  assert.equal(result.paragraphs[0].index, 0);
  assert.equal(result.paragraphs[1].index, 1);

  const expectedParas = [
    '"Don’t rush!" she warned (quietly).\nWell-known  experts   agree...',
    "Second paragraph? Yes! Wait... really?!",
  ];
  for (let i = 0; i < expectedParas.length; i++) {
    const joined = result.paragraphs[i].tokens.map((t) => t.text).join("");
    assert.equal(joined, expectedParas[i]);
  }

  const wordTokens = result.paragraphs.flatMap((p) =>
    p.tokens.filter((t): t is Extract<typeof t, { kind: "word" }> => t.kind === "word"),
  );
  assert.deepEqual(
    wordTokens.map((t) => [t.text, t.lower, t.sentenceIndex]),
    [
      ["Don’t", "don't", 0],
      ["rush", "rush", 0],
      ["she", "she", 1],
      ["warned", "warned", 1],
      ["quietly", "quietly", 1],
      ["Well-known", "well-known", 2],
      ["experts", "experts", 2],
      ["agree", "agree", 2],
      ["Second", "second", 3],
      ["paragraph", "paragraph", 3],
      ["Yes", "yes", 4],
      ["Wait", "wait", 5],
      ["really", "really", 6],
    ],
  );

  for (const tok of wordTokens) {
    assert.equal(tok.sentenceText, result.sentences[tok.sentenceIndex]);
  }

  // Single-newline fallback splits non-empty lines into paragraphs
  const singleNewline = "Line one starts here.\r\nLine two continues here.";
  const singleRes = splitArticleParagraphs(singleNewline);
  assert.equal(singleRes.paragraphs.length, 2);
  assert.equal(singleRes.paragraphs[0].tokens.map((t) => t.text).join(""), "Line one starts here.");
  assert.equal(singleRes.paragraphs[1].tokens.map((t) => t.text).join(""), "Line two continues here.");
  assert.deepEqual(singleRes.sentences, ["Line one starts here.", "Line two continues here."]);
});

test("analyzeArticleText classifies all 7 statuses, computes stats, memoizes shards, and sorts orderedWords", async () => {
  const { loader, calls } = createMockLoader({
    a: {
      w: [["allocate", "dict-allocate", "/ˈæləkeɪt/", "v. 分配", 4, 3200]],
      x: [["allocating", "allocate", "dict-allocate", "现在分词"]],
    },
    c: {
      w: [["constructor", "dict-constructor", "/kənˈstrʌktər/", "n. 构造器", 16, 9000]],
      x: [],
    },
    f: {
      w: [["fragile", "dict-fragile", "/ˈfrædʒaɪl/", "adj. 脆弱的", 8, 4100]],
      x: [],
    },
    m: {
      w: [["matrix", "dict-matrix", "/ˈmeɪtrɪks/", "n. 矩阵", 16, 5200]],
      x: [],
    },
    r: {
      w: [["resilient", "dict-resilient", "/rɪˈzɪliənt/", "adj. 有弹性的", 128, 6000]],
      x: [],
    },
    s: {
      w: [["sustainable", "dict-sustainable", "/səˈsteɪnəbl/", "adj. 可持续的", 12, 3500]],
      x: [],
    },
    t: {
      w: [["the", "dict-the", "/ðə/", "art. 这", 0, 1]],
      x: [],
    },
  });

  const nowIso = "2026-12-01T00:00:00.000Z";
  const progress: StudyProgress = {
    ...createProgress(),
    words: {
      // Mistaken overrides favorite, learned, and in-book
      "dict-fragile": {
        attempts: 2,
        correct: 0,
        stage: 0,
        dueAt: nowIso,
        lastAnsweredAt: nowIso,
        mistaken: true,
      },
      // Favorite + learned + in-book => favorite wins over learned and in-book
      "dict-resilient": {
        attempts: 3,
        correct: 3,
        stage: 2,
        dueAt: nowIso,
        lastAnsweredAt: nowIso,
        mistaken: false,
      },
      // Learned + in-book => learned wins over in-book
      "dict-sustainable": {
        attempts: 2,
        correct: 2,
        stage: 1,
        dueAt: nowIso,
        lastAnsweredAt: nowIso,
        mistaken: false,
      },
    },
    wordCollection: {
      "dict-fragile": { favorite: { value: true, at: nowIso } },
      "dict-resilient": { favorite: { value: true, at: nowIso } },
    },
  };

  const activeBookWords: WordItem[] = [
    makeWordItem("dict-fragile", "fragile"),
    makeWordItem("dict-resilient", "resilient"),
    makeWordItem("dict-sustainable", "sustainable"),
    makeWordItem("dict-matrix", "matrix"),
    makeWordItem("custom-beacon", "beaconword", "自建词条"),
  ];

  // Order of appearance in text:
  // the (stop), zxqplain (plain), sustainable (learned), resilient (favorite),
  // matrix (in-book), fragile (mistaken), beaconword (in-book custom),
  // allocating (new-dict via lemma), constructor (new-dict & Object.prototype safe), ai (stop < 3 chars)
  const text = [
    "The zxqplain sustainable resilient matrix fragile.",
    "Resilient beaconword allocating constructor ai fragile!",
  ].join("\n\n");

  const analysis = await analyzeArticleText(text, {
    progress,
    activeBookWords,
    loader,
  });

  // Memoized shard loader loads each letter at most once
  assert.equal(new Set(calls).size, calls.length);

  assert.equal(analysis.wordsByLower["fragile"].status, "mistaken");
  assert.equal(analysis.wordsByLower["fragile"].occurrences, 2);
  assert.equal(
    analysis.wordsByLower["fragile"].sampleSentence,
    "The zxqplain sustainable resilient matrix fragile.",
  );

  assert.equal(analysis.wordsByLower["resilient"].status, "favorite");
  assert.equal(analysis.wordsByLower["resilient"].occurrences, 2);
  assert.equal(
    analysis.wordsByLower["resilient"].sampleSentence,
    "The zxqplain sustainable resilient matrix fragile.",
  );

  assert.equal(analysis.wordsByLower["sustainable"].status, "learned");
  assert.equal(analysis.wordsByLower["matrix"].status, "in-book");
  assert.equal(analysis.wordsByLower["beaconword"].status, "in-book");
  assert.equal(analysis.wordsByLower["beaconword"].wordId, "custom-beacon");

  assert.equal(analysis.wordsByLower["allocating"].status, "new-dict");
  assert.equal(analysis.wordsByLower["allocating"].displayWord, "allocate");
  assert.equal(analysis.wordsByLower["allocating"].hit?.matchType, "lemma");

  assert.equal(analysis.wordsByLower["constructor"].status, "new-dict");
  assert.equal(analysis.wordsByLower["constructor"].wordId, "dict-constructor");

  assert.equal(analysis.wordsByLower["the"].status, "stop");
  assert.equal(analysis.wordsByLower["ai"].status, "stop");
  assert.equal(analysis.wordsByLower["zxqplain"].status, "plain");

  // Counts:
  // totalWords: 6 in P1 + 6 in P2 = 12
  // mistaken: 1 (fragile)
  // favorite: 1 (resilient)
  // learned: 1 (sustainable)
  // in-book: 2 (matrix, beaconword)
  // new-dict: 2 (allocating, constructor)
  // uniqueContentWords: 1 + 1 + 1 + 2 + 2 = 7
  // familiarityPercent: round((1 + 1) / 7 * 100) = round(28.57) = 29
  assert.deepEqual(analysis.stats, {
    totalWords: 12,
    uniqueContentWords: 7,
    learnedCount: 1,
    inBookCount: 2,
    mistakenCount: 1,
    favoriteCount: 1,
    newDictCount: 2,
    familiarityPercent: 29,
  });

  // orderedWords priority: mistaken -> in-book -> favorite -> new-dict -> learned
  // (appearance order preserved within same status; stop & plain excluded)
  assert.deepEqual(
    analysis.orderedWords.map((w) => [w.lower, w.status]),
    [
      ["fragile", "mistaken"],
      ["matrix", "in-book"],
      ["beaconword", "in-book"],
      ["resilient", "favorite"],
      ["allocating", "new-dict"],
      ["constructor", "new-dict"],
      ["sustainable", "learned"],
    ],
  );
});

test("analyzeArticleText falls back gracefully when only stop or plain words exist", async () => {
  const { loader } = createMockLoader({});
  const analysis = await analyzeArticleText("The zxqone and zxqtwo.", {
    progress: createProgress(),
    activeBookWords: [],
    loader,
  });

  assert.equal(analysis.stats.totalWords, 4);
  assert.equal(analysis.stats.uniqueContentWords, 0);
  assert.equal(analysis.stats.familiarityPercent, 100);
  assert.deepEqual(
    analysis.orderedWords.map((w) => [w.lower, w.status]),
    [
      ["zxqone", "plain"],
      ["zxqtwo", "plain"],
      ["the", "stop"],
      ["and", "stop"],
    ],
  );
});

test("shouldHighlightStatus matches all highlight filter modes across all 7 statuses", () => {
  const matrix: Record<ReaderHighlightFilter, Record<ReaderTokenStatus, boolean>> = {
    all: {
      mistaken: true,
      favorite: true,
      "in-book": true,
      "new-dict": true,
      learned: false,
      stop: false,
      plain: false,
    },
    focus: {
      mistaken: true,
      favorite: true,
      "in-book": false,
      "new-dict": true,
      learned: false,
      stop: false,
      plain: false,
    },
    book: {
      mistaken: true,
      favorite: false,
      "in-book": true,
      "new-dict": false,
      learned: false,
      stop: false,
      plain: false,
    },
    clean: {
      mistaken: false,
      favorite: false,
      "in-book": false,
      "new-dict": false,
      learned: false,
      stop: false,
      plain: false,
    },
  };

  for (const [filter, expected] of Object.entries(matrix) as Array<
    [ReaderHighlightFilter, Record<ReaderTokenStatus, boolean>]
  >) {
    for (const [status, shouldHighlight] of Object.entries(expected) as Array<
      [ReaderTokenStatus, boolean]
    >) {
      assert.equal(
        shouldHighlightStatus(status, filter),
        shouldHighlight,
        `expected shouldHighlightStatus(${status}, ${filter}) === ${shouldHighlight}`,
      );
    }
  }
});
