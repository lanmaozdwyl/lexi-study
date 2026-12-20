import assert from "node:assert/strict";
import { gre as greCount, ielts as ieltsCount, skippedIelts } from "./fixtures/deck-counts.mjs";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseBookMembership } from "../lib/book-coverage.ts";
import {
  OFFICIAL_BOOKS,
  OFFICIAL_TIER_ORDER,
  lowerTierMaskFor,
  lowestTierIndex,
} from "../lib/official-catalog.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import {
  clearLoadedOfficialCache,
  registerLoadedOfficialBook,
} from "../lib/study-catalog.ts";
import {
  DEFAULT_STUDY_DECK_SETTINGS,
  filterAndOrderDeckWords,
  normalizeStudyDeckSettings,
  resolveEffectiveSkipFloor,
  summarizeBookWithDeck,
} from "../lib/study-deck.ts";
import { applyAnswer, createProgress, getStudyQueue } from "../lib/study-engine.ts";
import { planQueue } from "../lib/study-planner.ts";

function loadMembership() {
  const raw = readFileSync(new URL("../public/catalog/membership.json", import.meta.url), "utf8");
  return parseBookMembership(JSON.parse(raw));
}

function loadBook(id: string) {
  const raw = readFileSync(new URL(`../public/catalog/books/${id}.json`, import.meta.url), "utf8");
  return buildOfficialBookWords(JSON.parse(raw) as OfficialBookPayload);
}

test("all 8 official books carry complete Lv.1-Lv.8 difficulty metadata and bitmask helpers", () => {
  assert.equal(OFFICIAL_TIER_ORDER.length, 8);
  const levels = OFFICIAL_BOOKS.map((book) => book.level).sort((a, b) => a - b);
  assert.deepEqual(levels, [1, 2, 3, 4, 5, 6, 7, 8]);
  for (const book of OFFICIAL_BOOKS) {
    assert.ok(book.cefr.length > 0);
    assert.ok(book.stars >= 1 && book.stars <= 5);
    assert.match(book.difficultyLabel, /^Lv\.[1-8] /);
    assert.ok(book.englishTitle.length > 0);
  }
  assert.equal(lowerTierMaskFor(null), 0);
  assert.equal(lowerTierMaskFor("official-zk"), 0b0001);
  assert.equal(lowerTierMaskFor("official-gk"), 0b0011);
  assert.equal(lowerTierMaskFor("official-cet4"), 0b0111);
  assert.equal(lowerTierMaskFor("official-cet6"), 0b1111);
  assert.equal(lowestTierIndex(0), -1);
  assert.equal(lowestTierIndex(0b0001), 0);
  assert.equal(lowestTierIndex(0b0110), 1);
  assert.equal(lowestTierIndex(0b10000000), 7);
});

test("auto easy-word pruning removes lower-tier elementary words on IELTS and GRE while protecting ZK", () => {
  const membership = loadMembership();
  const ielts = loadBook("official-ielts");
  const gre = loadBook("official-gre");
  const zk = loadBook("official-zk");

  const ieltsResult = filterAndOrderDeckWords(ielts, "official-ielts", DEFAULT_STUDY_DECK_SETTINGS, membership);
  assert.equal(ieltsResult.effectiveFloor, "official-gk");
  assert.equal(ieltsResult.words.length, ieltsCount);
  assert.equal(ieltsResult.filteredByFloorCount, skippedIelts);
  const ieltsWordSet = new Set(ieltsResult.words.map((w) => w.word));
  for (const basic of ["on", "say", "go", "all", "get", "one", "time"]) {
    assert.equal(ieltsWordSet.has(basic), false, `expected basic word "${basic}" stripped from IELTS`);
  }

  const greResult = filterAndOrderDeckWords(gre, "official-gre", DEFAULT_STUDY_DECK_SETTINGS, membership);
  assert.equal(greResult.effectiveFloor, "official-cet4");
  assert.equal(greResult.words.length, greCount);
  const greWordSet = new Set(greResult.words.map((w) => w.word));
  for (const basic of ["want", "school", "group", "issue", "meet", "low"]) {
    assert.equal(greWordSet.has(basic), false, `expected basic word "${basic}" stripped from GRE`);
  }

  const zkAuto = filterAndOrderDeckWords(zk, "official-zk", DEFAULT_STUDY_DECK_SETTINGS, membership);
  assert.equal(zkAuto.effectiveFloor, null);
  assert.equal(zkAuto.words.length, 1601);

  assert.equal(resolveEffectiveSkipFloor("official-zk", "official-cet4"), null);
  const zkForced = filterAndOrderDeckWords(
    zk,
    "official-zk",
    { ...DEFAULT_STUDY_DECK_SETTINGS, skipFloor: "official-cet4" },
    membership,
  );
  assert.equal(zkForced.effectiveFloor, null);
  assert.equal(zkForced.words.length, 1601);

  const summary = summarizeBookWithDeck("official-ielts", ielts.length, DEFAULT_STUDY_DECK_SETTINGS, membership);
  assert.equal(summary.total, 5040);
  assert.equal(summary.effective, ieltsCount);
  assert.equal(summary.skippedEasy, skippedIelts);
  assert.equal(summary.manuallyExcluded, 0);
});

test("tiered-shuffle orders Band 1 -> Band 2 -> Band 3 deterministically and responds to reshuffle seed", () => {
  const membership = loadMembership();
  const ielts = loadBook("official-ielts");

  const sequential = filterAndOrderDeckWords(
    ielts,
    "official-ielts",
    { ...DEFAULT_STUDY_DECK_SETTINGS, orderMode: "sequential" },
    membership,
  );
  const shuffledA = filterAndOrderDeckWords(ielts, "official-ielts", DEFAULT_STUDY_DECK_SETTINGS, membership);
  const shuffledB = filterAndOrderDeckWords(ielts, "official-ielts", DEFAULT_STUDY_DECK_SETTINGS, membership);
  const shuffledC = filterAndOrderDeckWords(
    ielts,
    "official-ielts",
    { ...DEFAULT_STUDY_DECK_SETTINGS, shuffleSeed: 99887766 },
    membership,
  );

  assert.notDeepEqual(
    shuffledA.words.slice(0, 10).map((w) => w.id),
    sequential.words.slice(0, 10).map((w) => w.id),
  );
  assert.deepEqual(
    shuffledA.words.slice(0, 20).map((w) => w.id),
    shuffledB.words.slice(0, 20).map((w) => w.id),
  );
  assert.notDeepEqual(
    shuffledA.words.slice(0, 10).map((w) => w.id),
    shuffledC.words.slice(0, 10).map((w) => w.id),
  );

  const bands = shuffledA.words.map((w) => shuffledA.bandByWordId.get(w.id)!);
  for (let i = 1; i < bands.length; i++) {
    assert.ok(bands[i] >= bands[i - 1], `band regression at ${i}: ${bands[i - 1]} -> ${bands[i]}`);
  }
  assert.equal(
    shuffledA.bandCounts[0] + shuffledA.bandCounts[1] + shuffledA.bandCounts[2],
    shuffledA.words.length,
  );
});

test("manual excludedWordIds removes words, normalizes safely, and leaves legacy planQueue untouched", (t) => {
  clearLoadedOfficialCache();
  const membership = loadMembership();
  const ielts = loadBook("official-ielts");
  registerLoadedOfficialBook("official-ielts", ielts);
  t.after(() => clearLoadedOfficialCache());

  const normalized = normalizeStudyDeckSettings({
    orderMode: "bogus",
    skipFloor: "invalid",
    shuffleSeed: -10,
    excludedWordIds: ["dict-abandon", "dict-abandon", " bad id ", 123, "dict-ability"],
  });
  assert.equal(normalized.orderMode, "tiered-shuffle");
  assert.equal(normalized.skipFloor, "auto");
  assert.equal(normalized.shuffleSeed, DEFAULT_STUDY_DECK_SETTINGS.shuffleSeed);
  assert.deepEqual(normalized.excludedWordIds, ["dict-abandon", "dict-ability"]);

  const now = new Date("2026-12-18T12:00:00Z");
  const earlier = new Date("2026-12-16T12:00:00Z");
  let progress = { ...createProgress(), activeWordbook: "official-ielts", dailyGoal: 8 };

  const legacyQueue = getStudyQueue(progress, "learn", now);
  assert.deepEqual(
    legacyQueue.map((w) => w.id),
    ielts.slice(0, 8).map((w) => w.id),
  );

  const deckQueue = getStudyQueue(progress, "learn", now, {
    settings: DEFAULT_STUDY_DECK_SETTINGS,
    membership,
  });
  assert.equal(deckQueue.length, 8);
  assert.notDeepEqual(
    deckQueue.map((w) => w.id),
    legacyQueue.map((w) => w.id),
  );

  const firstId = deckQueue[0].id;
  const afterExclude = getStudyQueue(progress, "learn", now, {
    settings: { ...DEFAULT_STUDY_DECK_SETTINGS, excludedWordIds: [firstId] },
    membership,
  });
  assert.equal(afterExclude.some((w) => w.id === firstId), false);

  // Learned due words are hidden by manual exclude in review, never by skipFloor
  const basicId = ielts[0].id;
  progress = applyAnswer(progress, basicId, true, earlier);
  const dueWithAutoFloor = planQueue(progress, "review", now, "2026-12-18", {
    settings: DEFAULT_STUDY_DECK_SETTINGS,
    membership,
  });
  assert.equal(dueWithAutoFloor.some((w) => w.id === basicId), true);
  const dueWithManualExclude = planQueue(progress, "review", now, "2026-12-18", {
    settings: { ...DEFAULT_STUDY_DECK_SETTINGS, excludedWordIds: [basicId] },
    membership,
  });
  assert.equal(dueWithManualExclude.some((w) => w.id === basicId), false);
});
