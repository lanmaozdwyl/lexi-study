import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { bookProgressDisplay, parseBookMembership } from "../lib/book-coverage.ts";
import { buildOfficialBookWords } from "../lib/question-builder.ts";
import { catalogBooks, clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import { DEFAULT_STUDY_DECK_SETTINGS as settings, filterAndOrderDeckWords } from "../lib/study-deck.ts";
import { applyAnswer, createProgress, dateKey, getBookStats, type StudyProgress } from "../lib/study-engine.ts";
import { bookStudyLinks, studyAction } from "../lib/study-insights.ts";
import { defaultPlan } from "../lib/study-planner.ts";
import { addImportedBook } from "../lib/sync-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const read = (file: string) => readFileSync(new URL("../public/" + file, import.meta.url), "utf8");
const membership = parseBookMembership(JSON.parse(read("catalog/membership.json")));
const now = new Date(2026, 11, 19, 10, 30);
const day = dateKey(now);
const deck = { settings, membership };

function start(p: StudyProgress, id: string, options = deck) {
  const book = catalogBooks(p).find(book => book.id === id)!;
  const stats = getBookStats(p, id, membership, options.settings);
  return bookStudyLinks(p, now, options)(book, stats);
}

test("a partially learned book always has a visible mark and never claims completion", () => {
  assert.deepEqual(bookProgressDisplay(0, 3151), { label: "0%", width: "0%" });
  assert.deepEqual(bookProgressDisplay(0, 0), { label: "0%", width: "0%" });
  for (const [learned, total] of [[15, 3151], [7, 3309], [1, 6356], [9, 1000]]) {
    const result = bookProgressDisplay(learned, total);
    assert.equal(result.label, "<1%");
    assert.notEqual(result.width, "0%");
  }
  assert.equal(bookProgressDisplay(1, 100).label, "1%");
  assert.equal(bookProgressDisplay(5405, 5406).label, "99%");
  assert.equal(bookProgressDisplay(5406, 5406).label, "100%");
});

test("cold shelves and loaded plans agree on all eight books including pruned and paused due words", () => {
  for (const id of membership.byBook.keys()) {
    clearLoadedOfficialCache();
    const words = buildOfficialBookWords(JSON.parse(read("catalog/books/" + id + ".json")));
    const retained = filterAndOrderDeckWords(words, id, settings, membership).words;
    const first = retained[0].id;
    const dueId = words.find(word => !retained.includes(word))?.id ?? first;
    const base = createProgress();
    base.dailyGoal = 1;
    const met = applyAnswer(base, first, true, now);
    const due = applyAnswer(base, dueId, false, new Date(now.getTime() - 10 * 60_000));
    const capped = { ...met, studyPlan: { ...defaultPlan, newLimit: 1, updatedAt: now.toISOString() } };
    const partial = { ...met, studyPlan: { ...defaultPlan, newLimit: 3, updatedAt: now.toISOString() } };
    const paused = { membership, settings: { ...settings, excludedWordIds: [dueId] } };
    const cases = [
      { p: base, options: deck, expected: "/study" },
      { p: met, options: deck, expected: "/study?mode=extra" },
      { p: partial, options: deck, expected: "/study?mode=extra" },
      { p: capped, options: deck, expected: "/stats" },
      { p: due, options: deck, expected: "/study" },
      { p: due, options: paused, expected: "/study?mode=extra" },
    ];
    const before = cases.map(({p, options}) => {
      const home = studyAction({ ...p, activeWordbook: id }, now, options);
      assert.equal(home.pending, true);
      assert.equal(home.nextQueue.length, 0);
      const shelf = start(p, id, options);
      assert.deepEqual(shelf, { href: home.href, label: home.label });
      return shelf;
    });
    registerLoadedOfficialBook(id, words);
    cases.forEach(({p, options, expected}, i) => {
      const plan = studyAction({ ...p, activeWordbook: id }, now, options);
      assert.equal(before[i].href, expected, id + " case " + i);
      assert.deepEqual(before[i], { href: plan.href, label: plan.label });
      assert.deepEqual(start(p, id, options), before[i]);
    });
    assert.equal(before[2].label, "再学 2 个新词");
    assert.equal(met.activity[day].length, 1);
  }
  clearLoadedOfficialCache();
});

test("a completed custom book offers a cross-book review or a new book, never an empty extra round", () => {
  const book = makeImportedBook("加练测试", "模板", previewWordbook(read("templates/wordbook-template.csv")).words, now.toISOString());
  const p = addImportedBook(createProgress(), book);
  p.dailyGoal = 1;
  let current = applyAnswer(p, book.wordIds[0], true, now);
  assert.equal(start(current, book.id).href, "/study?mode=extra");
  for (const id of book.wordIds.slice(1)) current = applyAnswer(current, id, true, now);
  assert.equal(start(current, book.id).href, "/wordbooks");
  current = applyAnswer(current, "dict-wave", false, new Date(now.getTime() - 20 * 60_000));
  assert.equal(start(current, book.id).href, "/study?mode=review-all");
});
