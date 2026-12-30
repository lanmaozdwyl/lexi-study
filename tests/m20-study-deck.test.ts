import assert from "node:assert/strict";
import { cet4, gre, ielts } from "./fixtures/deck-counts.mjs";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseBookMembership } from "../lib/book-coverage.ts";
import { applyBookUpdate } from "../lib/book-management.ts";
import { bookMastery } from "../lib/book-mastery.ts";
import { practiceCatalog } from "../lib/focus-practice.ts";
import { analyzeMemoryHealth } from "../lib/memory-health.ts";
import { filterMistakes } from "../lib/mistake-filter.ts";
import { startMistakeRound } from "../lib/mistake-practice.ts";
import { buildOfficialBookWords } from "../lib/question-builder.ts";
import { clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import {
  DEFAULT_STUDY_DECK_SETTINGS as settings, filterAndOrderDeckWords, readStudyDeckSettings,
  restoreAllExcludedWords, saveStudyDeckSettings, selectDeckIds, summarizeBookWithDeck,
} from "../lib/study-deck.ts";
import {
  applyAnswer, createProgress, dateKey, getBookStats, getProgressStats, getStudyQueue, type WordProgress,
} from "../lib/study-engine.ts";
import { reviewPlan, studyAction, studyHistory } from "../lib/study-insights.ts";
import { applyPlan, defaultPlan, freshWordCount, newWordAllowance, totalDueCount } from "../lib/study-planner.ts";
import { currentStudyReport, reportHistory } from "../lib/study-reports.ts";
import { addImportedBook } from "../lib/sync-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const now = new Date(2026, 11, 19, 12);
const iso = (minutes: number) => new Date(now.getTime() + minutes * 60_000).toISOString();
const membership = parseBookMembership(JSON.parse(readFileSync(new URL("../public/catalog/membership.json", import.meta.url), "utf8")));
const deck = { settings, membership };
const exclude = (...excludedWordIds: string[]) => ({ settings: { ...settings, excludedWordIds }, membership });
const record = (minutes: number, mistaken = false): WordProgress => ({
  attempts: 1, correct: Number(!mistaken), stage: 1, dueAt: iso(minutes), lastAnsweredAt: iso(-60), mistaken,
});

function load(id: string) {
  const raw = readFileSync(new URL("../public/catalog/books/" + id + ".json", import.meta.url), "utf8");
  const words = buildOfficialBookWords(JSON.parse(raw));
  registerLoadedOfficialBook(id, words);
  return words;
}

test.afterEach(clearLoadedOfficialCache);

for (const [book, effective] of [["official-cet4", cet4], ["official-ielts", ielts], ["official-gre", gre]] as const) {
  test(book + " finishes at 100% with no extra words when every retained ID has been learned", () => {
    const words = load(book);
    const ordered = filterAndOrderDeckWords(words, book, settings, membership);
    const p = { ...createProgress(), activeWordbook: book };
    for (const word of ordered.words) p.words[word.id] = record(60);
    const stats = getBookStats(p, book, membership, settings);
    assert.equal(stats.wordCount, words.length);
    assert.equal(stats.effective, effective);
    assert.equal(stats.learned, effective);
    assert.equal(stats.percent, 100);
    assert.equal(stats.skippedEasy, words.length - effective);
    assert.equal(freshWordCount(p, deck), 0);
    assert.equal(getStudyQueue(p, "extra", now, deck).length, 0);
    assert.equal(studyAction(p, now, deck).href, "/wordbooks");
    const mastery = bookMastery(p, now, membership, settings)[0];
    assert.equal(mastery.total, effective);
    assert.equal(mastery.percent, 100);
    assert.equal(mastery.unseenIds.length, 0);
    // Legacy calls without a deck continue to count the original syllabus.
    assert.equal(getStudyQueue(p, "extra", now).length, 5);
    assert.ok(getBookStats(p, book, membership).percent < 100);
    delete p.words[ordered.words[0].id];
    assert.equal(getBookStats(p, book, membership, settings).percent, 99);
    const removed = exclude(ordered.words[1].id);
    const revised = getBookStats(p, book, membership, removed.settings);
    assert.equal(revised.learned, effective - 2);
    assert.equal(revised.effective, effective - 1);
    assert.equal(revised.manuallyExcluded, 1);
    assert.equal(revised.effective, summarizeBookWithDeck(book, words.length, removed.settings, membership).effective);
  });
}

test("the next-round preview uses the real mixed and extra order, including daily caps", () => {
  load("official-cet4");
  load("official-ielts");
  const p = { ...createProgress(), dailyGoal: 1 };
  const pending = studyAction(p, now, { settings, membershipPending: true });
  assert.equal(pending.pending, true);
  assert.equal(pending.nextQueue.length, 0);
  assert.equal(studyAction(p, now, { settings }).nextQueue.length, 1);
  const first = studyAction(p, now, deck);
  assert.equal(first.nextQueue[0].word, "movement");
  assert.deepEqual(first.nextQueue, getStudyQueue(p, "learn", now, deck));
  const answered = applyAnswer(p, first.nextQueue[0].id, true, now);
  answered.activeWordbook = "official-ielts";
  const extra = studyAction(answered, now, deck);
  assert.equal(extra.href, "/study?mode=extra");
  assert.equal(extra.nextQueue[0].word, "raid");
  assert.deepEqual(extra.nextQueue, getStudyQueue(answered, "extra", now, deck));
  assert.equal(extra.queue.length, 0);
  const capped = applyPlan(answered, { ...defaultPlan, newLimit: 2 }, iso(0));
  const removed = exclude(extra.nextQueue[0].id);
  assert.deepEqual(studyAction(capped, now, removed).nextQueue, [extra.nextQueue[1]]);
  assert.equal(currentStudyReport(capped, now, removed).suggestion.href, "/study?mode=extra");
});

test("automatic pruning keeps learned reviews, while manual exclusions pause all scheduled and mistake modes", () => {
  const book = "official-ielts";
  const words = load(book);
  const [easy, future] = words;
  const [advanced] = filterAndOrderDeckWords(words, book, settings, membership).words;
  const p = applyPlan({ ...createProgress(), activeWordbook: book }, {
    ...defaultPlan, newLimit: 0, reviewLimit: 1, strategy: "priority",
  }, iso(0));
  p.words = { [easy.id]: record(-5, true), [advanced.id]: record(-30, true), [future.id]: record(90) };
  p.activity[dateKey(now)] = Object.keys(p.words);
  const snapshot = structuredClone(p);
  const removed = exclude(advanced.id, future.id);
  assert.equal(getBookStats(p, book, membership, removed.settings).learned, 0);
  for (const mode of ["learn", "review", "review-all", "mistakes"] as const) {
    assert.deepEqual(getStudyQueue(p, mode, now, removed).map(w => w.id), [easy.id]);
  }
  assert.equal(totalDueCount(p, now, removed), 1);
  assert.equal(getProgressStats(p, now, removed).dueToday, 1);
  assert.deepEqual(getProgressStats(p, now, removed).mistakeIds, [easy.id]);
  assert.deepEqual(bookMastery(p, now, membership, removed.settings)[0].dueIds, [easy.id]);
  assert.equal(analyzeMemoryHealth(p, now, removed).overdueCount, 1);
  assert.equal(currentStudyReport(p, now, removed).mistakes, 1);
  assert.equal(reviewPlan(p, now, removed).next, null);
  assert.equal(reviewPlan(p, now, deck).next, iso(90));
  assert.deepEqual(practiceCatalog(p, "", removed).scopes.mistaken.map(w => w.id), [easy.id]);
  const filters = { bookId: book, rating: "", deck: removed };
  const { matches } = filterMistakes(p, filters);
  assert.deepEqual(matches.map(m => m.word.id), [easy.id]);
  const all = exclude(...Object.keys(p.words));
  assert.equal(startMistakeRound(p, { ...filters, deck: all }, matches, "text"), null);
  assert.equal(totalDueCount(p, now, all), 0);
  assert.equal(studyAction(p, now, all).href, "/stats");
  assert.equal(getProgressStats(p, now, all).dailyDone, 3);
  assert.equal(studyHistory(p, 7, now).attempts, 3);
  assert.equal(reportHistory(p, now).entries.length, 3);
  assert.deepEqual(p, snapshot);
  clearLoadedOfficialCache();
  assert.equal(totalDueCount(p, now, removed), 1);
  assert.equal(totalDueCount(p, now, all), 0);
});

test("custom books support per-book removal, completion, cross-book review, archiving and resumption", () => {
  const csv = readFileSync(new URL("../public/templates/wordbook-template.csv", import.meta.url), "utf8");
  const book = makeImportedBook("自建回归", "模板", previewWordbook(csv).words, iso(-30));
  const p = addImportedBook(createProgress(), book);
  p.activeWordbook = book.id;
  assert.ok(studyAction(p, now, { settings, membershipPending: true }).nextQueue.length);
  const [first, second, ...others] = book.wordIds;
  const removed = exclude(first, ...others);
  p.words[first] = record(-10, true);
  p.words[second] = record(30);
  p.activity[dateKey(now)] = [first, second];
  const stats = getBookStats(p, book.id, membership, removed.settings);
  assert.equal(stats.effective, 1);
  assert.equal(stats.learned, 1);
  assert.equal(stats.percent, 100);
  assert.equal(stats.effectiveFloor, null);
  assert.equal(totalDueCount(p, now, removed), 0);
  assert.equal(freshWordCount(p, removed), 0);
  assert.equal(newWordAllowance(applyPlan(p, { ...defaultPlan, newLimit: 2 }, iso(0)), dateKey(now)), 0);
  const other = load("official-cet4")[0];
  p.words[other.id] = record(-20);
  const action = studyAction(p, now, removed);
  assert.equal(action.href, "/study?mode=review-all");
  assert.deepEqual(action.nextQueue, [other]);
  const archived = applyBookUpdate(p, { bookId: book.id, archived: true }, iso(0));
  assert.equal(totalDueCount(archived, now, deck), 1);
  assert.equal(getProgressStats(archived, now, deck).mistakeIds.length, 0);
  assert.equal(studyHistory(archived, 7, now).distinct, 2);
  const restored = applyBookUpdate(archived, { bookId: book.id, archived: false }, iso(1));
  assert.equal(totalDueCount(restored, now, deck), 2);
  assert.equal(totalDueCount(restored, now, removed), 1);
});

test("removing the last advanced word does not refill a deck with automatically skipped words", () => {
  const book = "official-ielts";
  const words = load(book);
  const [advanced] = filterAndOrderDeckWords(words, book, settings, membership).words;
  const ids = [words[0].id, advanced.id];
  const removed = exclude(advanced.id);
  const result = selectDeckIds(ids, book, removed.settings, membership);
  assert.equal(result.summary.effective, 0);
  assert.equal(result.summary.manuallyExcluded, 1);
  assert.equal(result.summary.skippedEasy, 1);
  assert.deepEqual(filterAndOrderDeckWords([words[0], advanced], book, removed.settings, membership).words, []);
  assert.deepEqual(selectDeckIds([words[0].id], book, settings, membership).kept, [words[0].id]);
});

test("restoring one book leaves unrelated IDs excluded, including an empty book scope", t => {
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
  const ids = ["dict-movement", "dict-wave", "custom-other-book"];
  saveStudyDeckSettings({ excludedWordIds: ids });
  assert.deepEqual(restoreAllExcludedWords([]).excludedWordIds, ids);
  restoreAllExcludedWords(["dict-movement", "dict-wave"]);
  assert.deepEqual(readStudyDeckSettings().excludedWordIds, ["custom-other-book"]);
  assert.deepEqual(restoreAllExcludedWords().excludedWordIds, []);
});
