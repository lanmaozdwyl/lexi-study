import assert from "node:assert/strict";
import test from "node:test";
import {
  ARTICLE_CLOZE_COUNT,
  articleClozeSummary,
  articleSentencePrompt,
  buildArticleCloze,
  evaluateClozeChoice,
  type ArticleClozeAnswer,
} from "../lib/article-cloze.ts";
import { splitArticleParagraphs, type ReaderAnalysis, type ReaderTokenStatus, type ReaderWordInfo } from "../lib/article-reader.ts";
import { dictationDeck } from "../lib/sentence-dictation.ts";

function makeAnalysis(
  text: string,
  meta: Record<string, { status: ReaderTokenStatus; shortZh?: string; wordId?: string; occurrences?: number }>,
): ReaderAnalysis {
  const { paragraphs, sentences } = splitArticleParagraphs(text);
  const wordsByLower: Record<string, ReaderWordInfo> = {};
  const orderedWords: ReaderWordInfo[] = [];

  for (const p of paragraphs) {
    for (const token of p.tokens) {
      if (token.kind !== "word") continue;
      const spec = meta[token.lower];
      if (!spec) continue;
      const existing = wordsByLower[token.lower];
      if (existing) {
        if (spec.occurrences === undefined) existing.occurrences++;
        continue;
      }
      const info: ReaderWordInfo = {
        lower: token.lower,
        displayWord: token.text,
        status: spec.status,
        occurrences: spec.occurrences ?? 1,
        sampleSentence: token.sentenceText,
        wordId: spec.wordId ?? `dict-${token.lower}`,
        hit: spec.shortZh
          ? {
              id: spec.wordId ?? `dict-${token.lower}`,
              word: token.lower,
              phonetic: "",
              shortZh: spec.shortZh,
              tags: [],
              tagMask: 0,
              rank: 1,
              matchType: "exact",
              score: 100,
            }
          : undefined,
      };
      wordsByLower[token.lower] = info;
      orderedWords.push(info);
    }
  }

  return {
    paragraphs,
    sentences,
    wordsByLower,
    orderedWords,
    stats: {
      totalWords: orderedWords.length,
      uniqueContentWords: orderedWords.length,
      learnedCount: 0,
      inBookCount: 0,
      mistakenCount: 0,
      favoriteCount: 0,
      newDictCount: 0,
      familiarityPercent: 0,
    },
  };
}

const RICH_PASSAGE = [
  "Corridors connect parks quietly across modern districts.",
  "Planners allocate surplus shade during harsh summers.",
  "Gardens absorb heavy rain safely after storms.",
  "Families exercise outdoors near peaceful riverside benches.",
  "Sensors monitor urban traffic throughout busy mornings.",
  "Storage systems release clean energy during evenings.",
  "Citizens rebuild durable habits through careful practice.",
  "Volunteers plant native shrubs along narrow streets.",
].join(" ");

test("buildArticleCloze prioritizes mistaken -> in-book -> favorite -> new-dict -> learned and spreads sentences", () => {
  const analysis = makeAnalysis(RICH_PASSAGE, {
    corridors: { status: "learned", shortZh: "n. 走廊" },
    connect: { status: "mistaken", shortZh: "v. 连接" },
    allocate: { status: "in-book", shortZh: "v. 分配" },
    absorb: { status: "favorite", shortZh: "v. 吸收" },
    exercise: { status: "new-dict", shortZh: "v. 锻炼" },
    monitor: { status: "learned", shortZh: "v. 监测" },
    release: { status: "new-dict", shortZh: "v. 释放" },
    rebuild: { status: "in-book", shortZh: "v. 重建" },
    shrubs: { status: "new-dict", shortZh: "n. 灌木" },
    parks: { status: "new-dict", shortZh: "n. 公园", occurrences: 3 },
  });

  const round = buildArticleCloze(analysis, { round: 1 });
  assert.equal(round.blanks.length, ARTICLE_CLOZE_COUNT);
  const picked = new Set(round.blanks.map((b) => b.lower));
  // Mistaken, both in-book, and favorite words must all be prioritized first.
  assert.ok(picked.has("connect"));
  assert.ok(picked.has("allocate"));
  assert.ok(picked.has("rebuild"));
  assert.ok(picked.has("absorb"));
  // Single-occurrence words beat repeated "parks".
  assert.ok(!picked.has("parks"));
  // Reading order preserved strictly.
  for (let i = 1; i < round.blanks.length; i++) {
    const prev = round.blanks[i - 1];
    const curr = round.blanks[i];
    assert.ok(
      prev.paragraphIndex < curr.paragraphIndex ||
        (prev.paragraphIndex === curr.paragraphIndex && prev.tokenIndex < curr.tokenIndex),
    );
    assert.equal(curr.index, i);
  }
  // Pass 1 keeps at most 1 blank per sentence when enough sentences exist.
  const sentences = round.blanks.map((b) => b.sentenceIndex);
  assert.equal(new Set(sentences).size, sentences.length);
});

test("buildArticleCloze keeps choices lowercase (no capitalization leak) and avoids trivial inflections", () => {
  const text = [
    "Resilient cities thrive together.",
    "City park paths remain calm.",
    "Cities parks protect local wildlife.",
    "Modern gardens cool warm streets.",
  ].join(" ");
  const analysis = makeAnalysis(text, {
    resilient: { status: "mistaken", shortZh: "a. 有弹性的" },
    park: { status: "in-book", shortZh: "n. 公园" },
    parks: { status: "new-dict", shortZh: "n. 公园（复数）" },
    gardens: { status: "favorite", shortZh: "n. 花园" },
    wildlife: { status: "new-dict", shortZh: "n. 野生动物" },
  });

  const round = buildArticleCloze(analysis, { round: 2 });
  const resilientBlank = round.blanks.find((b) => b.lower === "resilient");
  assert.ok(resilientBlank);
  assert.equal(resilientBlank.surface, "Resilient");
  assert.equal(resilientBlank.choices.length, 4);
  for (const choice of resilientBlank.choices) {
    assert.equal(choice.label, choice.label.toLowerCase());
  }
  const parkBlank = round.blanks.find((b) => b.lower === "park");
  assert.ok(parkBlank);
  assert.ok(!parkBlank.choices.some((c) => c.lower === "parks"));
});

test("buildArticleCloze returns empty for passages with fewer than 3 eligible content words and pads tiny passages", () => {
  const tooShort = makeAnalysis("Strong trees shade.", {
    strong: { status: "in-book", shortZh: "a. 强壮的" },
    trees: { status: "new-dict", shortZh: "n. 树木" },
  });
  assert.deepEqual(buildArticleCloze(tooShort).blanks, []);

  const tiny = makeAnalysis("Urban trees cool roads. Quiet parks thrive.", {
    urban: { status: "in-book", shortZh: "a. 城市的" },
    trees: { status: "new-dict", shortZh: "n. 树木" },
    quiet: { status: "favorite", shortZh: "a. 安静的" },
  });
  const round = buildArticleCloze(tiny);
  assert.equal(round.blanks.length, 3);
  for (const blank of round.blanks) {
    assert.equal(blank.choices.length, 4);
    assert.equal(new Set(blank.choices.map((c) => c.lower)).size, 4);
    assert.ok(blank.choices.some((c) => c.lower === blank.lower));
  }
});

test("excludeLowers serves fresh blanks, onlyLowers targets weak blanks, and summary counts are exact", () => {
  const analysis = makeAnalysis(RICH_PASSAGE, {
    corridors: { status: "new-dict", shortZh: "n. 走廊" },
    connect: { status: "new-dict", shortZh: "v. 连接" },
    allocate: { status: "new-dict", shortZh: "v. 分配" },
    absorb: { status: "new-dict", shortZh: "v. 吸收" },
    exercise: { status: "new-dict", shortZh: "v. 锻炼" },
    monitor: { status: "new-dict", shortZh: "v. 监测" },
    release: { status: "new-dict", shortZh: "v. 释放" },
    rebuild: { status: "new-dict", shortZh: "v. 重建" },
    shrubs: { status: "new-dict", shortZh: "n. 灌木" },
    citizens: { status: "new-dict", shortZh: "n. 市民" },
    sensors: { status: "new-dict", shortZh: "n. 传感器" },
    storage: { status: "new-dict", shortZh: "n. 储存" },
  });

  const first = buildArticleCloze(analysis, { round: 1 });
  const firstLowers = new Set(first.blanks.map((b) => b.lower));
  const second = buildArticleCloze(analysis, { round: 2, excludeLowers: firstLowers });
  assert.equal(second.blanks.length, ARTICLE_CLOZE_COUNT);
  const overlap = second.blanks.filter((b) => firstLowers.has(b.lower));
  assert.equal(overlap.length, 0);

  const answers: Record<string, ArticleClozeAnswer> = {};
  answers[first.blanks[0].id] = evaluateClozeChoice(first.blanks[0], first.blanks[0].lower, true); // assisted
  const wrongChoice = first.blanks[1].choices.find((c) => c.lower !== first.blanks[1].lower)!;
  answers[first.blanks[1].id] = evaluateClozeChoice(first.blanks[1], wrongChoice.lower, false); // missed
  for (let i = 2; i < first.blanks.length; i++) {
    answers[first.blanks[i].id] = evaluateClozeChoice(first.blanks[i], first.blanks[i].lower, false);
  }

  const summary = articleClozeSummary(first.blanks, answers);
  assert.equal(summary.total, 6);
  assert.equal(summary.answered, 6);
  assert.equal(summary.complete, true);
  assert.equal(summary.independent, 4);
  assert.equal(summary.assisted, 1);
  assert.equal(summary.missed, 1);
  assert.deepEqual(summary.retryLowers, [first.blanks[0].lower, first.blanks[1].lower]);

  const retry = buildArticleCloze(analysis, {
    round: 2,
    onlyLowers: new Set(summary.retryLowers),
  });
  assert.deepEqual(
    retry.blanks.map((b) => b.lower),
    summary.retryLowers,
  );
});

test("articleSentencePrompt integrates cleanly with dictationDeck token bounds", () => {
  const shortPrompt = articleSentencePrompt(
    "Tall trees provide cool shade for commuters.",
    "shade",
    "阴凉处",
  );
  assert.equal(dictationDeck([shortPrompt], 1).length, 1);

  const longPrompt = articleSentencePrompt(
    "During hot summer afternoons, dark streets absorb strong sunlight and keep neighborhoods uncomfortably warm long after sunset.",
    "absorb",
    "吸收",
  );
  assert.equal(dictationDeck([longPrompt], 1).length, 0);
});
