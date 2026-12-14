import assert from "node:assert/strict";
import test from "node:test";
import { applyBookUpdate } from "../lib/book-management.ts";
import { applySpelling, spellingTotals, type SpellingOutcome } from "../lib/spelling-progress.ts";
import { reviewRound, spellingReview } from "../lib/spelling-review.ts";
import { applyAnswer, createProgress, type StudyProgress } from "../lib/study-engine.ts";
import { addImportedBook } from "../lib/sync-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const at = (second: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, second)).toISOString();
function record(p: StudyProgress, wordId: string, outcome: SpellingOutcome, second: number, retry = false) {
  return applySpelling(p, { wordId, outcome, retry }, at(second));
}

function sample() {
  let p = applySpelling(applyAnswer(createProgress(), "allocate", false, new Date(at(0))), { enabled: true }, at(0));
  p = record(p, "allocate", "wrong", 1);
  p = record(p, "resilient", "wrong", 2);
  p = record(p, "resilient", "corrected", 3);
  p = record(p, "glimpse", "shown", 4);
  p = record(p, "deliberate", "wrong", 5);
  p = record(p, "deliberate", "shownAfterWrong", 6);
  p = record(p, "vivid", "correct", 7);
  return record(p, "retain", "wrong", 8, true);
}

test("four mutually exclusive groups use only the latest result, including retries", () => {
  const p = sample();
  const before = structuredClone(p);
  const result = spellingReview(p);
  assert.deepEqual(result.groups, {
    wrong: ["retain", "allocate"], corrected: ["resilient"], shown: ["glimpse"], shownAfterWrong: ["deliberate"],
  });
  assert.deepEqual([result.recorded, result.independent], [6, 1]);
  assert.deepEqual(result.missed, ["retain", "deliberate", "glimpse", "resilient", "allocate"]);
  assert.equal(result.history[0][1].lastRetry, true);
  assert.deepEqual(result.retryResults, { wrong: 1, corrected: 0, shown: 0, shownAfterWrong: 0 });
  const totals = spellingTotals(p.spelling);
  assert.deepEqual([totals.attempts, totals.accuracy, totals.revealed, totals.retries], [4, 25, 2, 1]);
  assert.deepEqual(p, before);
});

test("book membership narrows the denominator, never the original one-click queue", () => {
  const p = sample();
  const cet4 = spellingReview(p, "cet4");
  assert.deepEqual(cet4.groups.wrong, ["retain", "allocate"]);
  assert.deepEqual(cet4.groups.shown, ["glimpse"]);
  assert.equal(cet4.recorded, 3);
  const graduate = spellingReview(p, "graduate");
  assert.equal(graduate.recorded, 2);
  assert.equal(graduate.retryResults.wrong, 0);
  assert.deepEqual(graduate.groups.wrong, ["allocate"]);
  assert.deepEqual(graduate.groups.shown, []);
  assert.deepEqual(graduate.missed, cet4.missed);
  const missing = spellingReview(p, "no-such-book");
  assert.equal(missing.missingBook, true);
  assert.equal(missing.recorded, 0);
  assert.deepEqual(missing.groups.wrong, []);
});

test("retry can move a word, and independent success supersedes an older arriving result", () => {
  let p = record(sample(), "retain", "corrected", 9, true);
  assert.deepEqual(spellingReview(p).groups.corrected, ["retain", "resilient"]);
  p = record(p, "allocate", "correct", 11, true);
  p = record(p, "allocate", "wrong", 10);
  p = record(p, "glimpse", "wrong", 12, true);
  p = record(p, "glimpse", "shownAfterWrong", 13, true);
  const { groups, independent, missed } = spellingReview(p);
  assert.deepEqual(groups.wrong, []);
  assert.deepEqual(groups.shown, []);
  assert.deepEqual(groups.shownAfterWrong, ["glimpse", "deliberate"]);
  assert.equal(independent, 2);
  assert.ok(!missed.includes("allocate"));
});

test("empty, all correct and disabled histories keep distinct meanings", () => {
  const empty = spellingReview(createProgress());
  assert.deepEqual([empty.recorded, empty.independent, empty.missed.length], [0, 0, 0]);
  const one = record(applySpelling(createProgress(), { enabled: true }, at(0)), "allocate", "correct", 1);
  const good = spellingReview(one);
  assert.deepEqual([good.recorded, good.independent, good.missed.length], [1, 1, 0]);
  const off = applySpelling(sample(), { enabled: false }, at(9));
  assert.deepEqual(spellingReview(record(off, "retain", "correct", 10, true)), spellingReview(sample()));
});

test("equal timestamps have deterministic order and a requested round never pads or mutates it", () => {
  const p = record(sample(), "assess", "wrong", 8);
  const { wrong } = spellingReview(p).groups;
  assert.deepEqual(reviewRound(wrong, 1), ["assess"]);
  assert.deepEqual(reviewRound(wrong, 100), ["assess", "retain", "allocate"]);
  assert.deepEqual(reviewRound([], 10), []);
  for (const count of [0, -1, 1.5, NaN, Infinity, 101]) assert.deepEqual(reviewRound(wrong, count), []);
  assert.equal(wrong.length, 3);
});

function book(place: string) {
  const preview = previewWordbook([
    "word,meaning,context,distractor1,distractor2,distractor3",
    "allocate,划拨,We allocate funds for " + place + ".,归还,增加,通知",
  ].join("\n"));
  assert.deepEqual(preview.issues, []);
  return makeImportedBook(place, "自编", preview.words, at(0));
}

test("same spelling in different versions stays separate, including rename, archive and restore", () => {
  const a = book("research");
  const b = book("education");
  let p = addImportedBook(addImportedBook(sample(), a), b);
  p = record(p, a.wordIds[0], "wrong", 9);
  p = record(p, b.wordIds[0], "shown", 10);
  p = applyBookUpdate(p, { bookId: a.id, name: "科研" }, at(11));
  assert.deepEqual(spellingReview(p).groups.wrong, [a.wordIds[0], "retain", "allocate"]);
  assert.deepEqual(spellingReview(p, b.id).groups.shown, [b.wordIds[0]]);
  assert.equal(spellingReview(p).books.find(item => item.id === a.id)?.name, "科研");
  const archived = applyBookUpdate(p, { bookId: a.id, archived: true }, at(12));
  const result = spellingReview(archived);
  assert.deepEqual([result.history.length, result.recorded, result.missed.length], [8, 7, 6]);
  assert.equal(result.visible.has(a.wordIds[0]), false);
  assert.equal(spellingReview(archived, a.id).missingBook, true);
  assert.equal(spellingReview(archived, a.id).recorded, 0);
  assert.deepEqual(archived.spelling, p.spelling);
  assert.deepEqual(spellingReview(applyBookUpdate(archived, { bookId: a.id, archived: false }, at(13))).groups,
    spellingReview(p).groups);
});

test("all-archived words remain history only and unknown IDs cannot enter a round", () => {
  const a = book("research");
  let p = applySpelling(addImportedBook(createProgress(), a), { enabled: true }, at(0));
  p = record(p, a.wordIds[0], "wrong", 1);
  p = applyBookUpdate(p, { bookId: a.id, archived: true }, at(2));
  assert.equal(spellingReview(p).history.length, 1);
  const result = spellingReview(record(p, "missing", "wrong", 3));
  assert.equal(result.recorded, 0);
  assert.deepEqual(result.missed, []);
  assert.deepEqual(result.groups.wrong, []);
});
