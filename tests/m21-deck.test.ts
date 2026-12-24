import assert from "node:assert/strict";
import { retained } from "./fixtures/deck-counts.mjs";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseBookMembership } from "../lib/book-coverage.ts";
import { OFFICIAL_BOOKS, lowerTierMaskFor } from "../lib/official-catalog.ts";
import { buildOfficialBookWords } from "../lib/question-builder.ts";
import { clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import {
  DEFAULT_STUDY_DECK_SETTINGS as settings, excludeEasyWord, filterAndOrderDeckWords,
  restoreExcludedWord, selectDeckIds,
} from "../lib/study-deck.ts";
import { applyAnswer, createProgress, getBookStats, getStudyQueue } from "../lib/study-engine.ts";
import { freshWordCount, totalDueCount } from "../lib/study-planner.ts";

const read = (name: string) => JSON.parse(readFileSync(new URL("../public/catalog/" + name + ".json", import.meta.url), "utf8"));
const membership = parseBookMembership(read("membership"));
const deck = { settings, membership };
const load = (book: string) => buildOfficialBookWords(read("books/" + book));
const ids = (cards: readonly { id: string }[]) => cards.map(card => card.id);

test("八册的自动精简、原书顺序、前一千二百题、分级乱序与书架计数一致", () => {
  // Six books enter the second band within the first 1200 cards.
  const firstBandSizes = new Map([
    ["official-gk", 230], ["official-zk", 448], ["official-ky", 852],
    ["official-cet6", 946], ["official-ielts", 1156], ["official-cet4", 1184],
  ]);
  for (const { id, defaultSkipFloor } of OFFICIAL_BOOKS) {
    const cards = load(id);
    const originalIds = ids(cards);
    const { kept, summary } = selectDeckIds(membership.byBook.get(id)!, id, settings, membership);
    const onShelf = new Set(kept);
    const ordered = filterAndOrderDeckWords(cards, id, settings, membership);
    const { words, bandByWordId: bands } = ordered;
    assert.equal(summary.effectiveFloor, defaultSkipFloor, id);
    assert.equal(summary.effective, words.length, id);
    assert.equal(summary.effective, retained[id], id);
    assert.equal(summary.skippedEasy, ordered.filteredByFloorCount, id);
    assert.deepEqual(new Set(ids(words)), onShelf, id);
    const sequential = filterAndOrderDeckWords(cards, id, { ...settings, orderMode: "sequential" }, membership);
    assert.deepEqual(ids(sequential.words), originalIds.filter(wordId => onShelf.has(wordId)), id);
    assert.deepEqual(ids(filterAndOrderDeckWords(cards, id, settings, membership).words), ids(words), id);
    const reseeded = filterAndOrderDeckWords(cards, id, { ...settings, shuffleSeed: 42 }, membership);
    assert.deepEqual(new Set(ids(reseeded.words)), onShelf, id);
    assert.notDeepEqual(ids(reseeded.words.slice(0, 1200)), ids(words.slice(0, 1200)), id);
    assert.deepEqual(ids(cards), originalIds, id);

    const floor = lowerTierMaskFor(defaultSkipFloor);
    const exceptions = words.filter(word => (membership.words.get(word.id)!.mask & floor) !== 0);
    assert.equal(exceptions.length > 0, Boolean(floor), id);
    assert.ok(exceptions.every(word => bands.get(word.id) === 2), id);
    const firstBand = firstBandSizes.get(id) ?? 1200;
    assert.ok(words.length >= 1200 && words.slice(0, firstBand).every(word => bands.get(word.id) === 1), id);
    if (firstBand < 1200) assert.equal(bands.get(words[firstBand].id), 2, id);
    for (let i = 1; i < words.length; i++) {
      const before = words[i - 1], current = words[i];
      const label = id + " " + before.id + " / " + current.id;
      assert.ok(bands.get(before.id)! <= bands.get(current.id)!, label);
      assert.notEqual(before.context, current.context, label);
      if (before.word.length >= 3) {
        assert.notEqual(before.word.slice(0, 3).toLowerCase(), current.word.slice(0, 3).toLowerCase(), label);
      }
    }
  }
});

test("进阶义项只豁免自动阈值，整册只有基础词时回退仍保留手动排除", () => {
  const book = "official-cet6";
  const exempt = "dict-movement", basic = "dict-effort", advanced = "dict-whisky";
  const mixed = [basic, exempt, advanced];
  const explicit = { ...settings, skipFloor: "official-gk" as const };
  assert.deepEqual(selectDeckIds(mixed, book, settings, membership).kept, [exempt, advanced]);
  assert.deepEqual(selectDeckIds(mixed, book, explicit, membership).kept, [advanced]);
  assert.deepEqual(selectDeckIds(mixed, book, settings).kept, mixed);
  const below = [basic, exempt];
  const fallback = selectDeckIds(below, book, settings, membership);
  assert.deepEqual(fallback.kept, below);
  assert.equal(fallback.summary.effectiveFloor, null);
  const paused = { ...settings, excludedWordIds: [exempt, advanced] };
  assert.deepEqual(selectDeckIds(below, book, paused, membership).kept, [basic]);
  const empty = selectDeckIds(mixed, book, paused, membership);
  assert.equal(empty.summary.skippedEasy, 1);
  assert.equal(empty.summary.manuallyExcluded, 2);
  assert.deepEqual(empty.kept, []);
});

test("仅剩同一前缀的词时保留所有题卡，不为错开相似词而跨层", () => {
  const cards = load("official-gre").filter(card => /^con/i.test(card.word));
  const ordered = filterAndOrderDeckWords(cards, "official-gre", { ...settings, skipFloor: "none" }, membership);
  assert.ok(ordered.bandCounts.every(count => count > 0));
  assert.equal(ordered.words.length, cards.length);
  assert.deepEqual(new Set(ids(ordered.words)), new Set(ids(cards)));
  const bands = ordered.words.map(card => ordered.bandByWordId.get(card.id));
  assert.deepEqual(bands, [...bands].sort());
});

test("四级与六级共享已学义项，换书不重学，到期只复习一次，手动移出后可恢复", t => {
  const lower = "official-cet4", upper = "official-cet6", wordId = "dict-movement";
  t.after(clearLoadedOfficialCache);
  for (const id of [lower, upper]) registerLoadedOfficialBook(id, load(id));
  const now = new Date(2026, 11, 19, 12);
  const start = { ...createProgress(), activeWordbook: lower };
  const first = getStudyQueue(start, "learn", now, deck);
  assert.equal(first[0].id, wordId);
  const studied = applyAnswer(start, wordId, true, now);
  const next = { ...studied, activeWordbook: upper };
  const snapshot = structuredClone(next);
  const stats = getBookStats(next, upper, membership, settings);
  assert.equal(stats.learned, 1);
  assert.equal(freshWordCount(next, deck), stats.effective - 1);
  assert.deepEqual(getStudyQueue(next, "review", now, deck), []);
  assert.deepEqual(ids(getStudyQueue({ ...next, activeWordbook: lower }, "extra", now, deck)), ids(first.slice(1, 6)));

  const due = new Date(next.words[wordId].dueAt);
  const explicit = { membership, settings: { ...settings, skipFloor: "official-gk" as const } };
  assert.equal(getBookStats(next, upper, membership, explicit.settings).learned, 0);
  for (const options of [deck, explicit]) {
    assert.deepEqual(ids(getStudyQueue(next, "review", due, options)), [wordId]);
    assert.deepEqual(ids(getStudyQueue(next, "review-all", due, options)), [wordId]);
    assert.equal(ids(getStudyQueue(next, "learn", due, options)).filter(id => id === wordId).length, 1);
  }

  const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
  let raw: string | null = null;
  const mock = Object.assign(new EventTarget(), {
    localStorage: { getItem: () => raw, setItem: (_key: string, value: string) => { raw = value; } },
  });
  Object.defineProperty(globalThis, "window", { value: mock, configurable: true });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "window", previous);
    else Reflect.deleteProperty(globalThis, "window");
  });
  const paused = { membership, settings: excludeEasyWord(wordId) };
  assert.equal(totalDueCount(next, due, paused), 0);
  assert.deepEqual(getStudyQueue(next, "review-all", due, paused), []);
  const restored = { membership, settings: restoreExcludedWord(wordId) };
  assert.deepEqual(ids(getStudyQueue(next, "review-all", due, restored)), [wordId]);
  assert.deepEqual(next, snapshot);
});
