import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { applyBookUpdate } from "../lib/book-management.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { applySpelling, spellingTotals, type SpellingOutcome } from "../lib/spelling-progress.ts";
import { reviewRound, spellingReview } from "../lib/spelling-review.ts";
import { clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import { applyAnswer, createProgress, type StudyProgress } from "../lib/study-engine.ts";
import { addImportedBook } from "../lib/sync-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const at = (second: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, second)).toISOString();
function record(p: StudyProgress, wordId: string, outcome: SpellingOutcome, second: number, retry = false) {
  return applySpelling(p, { wordId, outcome, retry }, at(second));
}

function setupCatalog() {
  const allCet4 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet4.json", import.meta.url), "utf8")) as OfficialBookPayload);
  const allKy = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-ky.json", import.meta.url), "utf8")) as OfficialBookPayload);
  const kyIds = new Set(allKy.map((w) => w.id));
  const cet4Ids = new Set(allCet4.map((w) => w.id));
  const shared = allCet4.filter((w) => kyIds.has(w.id));
  const cet4Only = allCet4.filter((w) => !kyIds.has(w.id));
  const kyOnly = allKy.filter((w) => !cet4Ids.has(w.id));
  const [sharedA, sharedD] = shared;
  const [cet4B, cet4C, extraCet4] = cet4Only;
  const [kyOnlyE, kyOnlyF] = kyOnly;
  registerLoadedOfficialBook("official-cet4", [...shared.slice(0, 8), ...cet4Only.slice(0, 8)]);
  registerLoadedOfficialBook("official-ky", [...shared.slice(0, 8), ...kyOnly.slice(0, 8)]);
  return { sharedA, cet4B, cet4C, sharedD, kyOnlyE, kyOnlyF, extraCet4 };
}

function sample(words: ReturnType<typeof setupCatalog>) {
  let p = applySpelling(applyAnswer(createProgress(), words.sharedA.id, false, new Date(at(0))), { enabled: true }, at(0));
  p = record(p, words.sharedA.id, "wrong", 1);       // sharedA: in cet4 & ky -> wrong
  p = record(p, words.kyOnlyE.id, "wrong", 2);
  p = record(p, words.kyOnlyE.id, "corrected", 3);   // kyOnlyE: ky-only -> corrected
  p = record(p, words.cet4B.id, "shown", 4);         // cet4B: cet4-only -> shown
  p = record(p, words.kyOnlyF.id, "wrong", 5);
  p = record(p, words.kyOnlyF.id, "shownAfterWrong", 6); // kyOnlyF: ky-only -> shownAfterWrong
  p = record(p, words.cet4C.id, "correct", 7);       // cet4C: cet4-only -> correct
  return record(p, words.sharedD.id, "wrong", 8, true); // sharedD: in cet4 & ky -> wrong (retry)
}

test("four mutually exclusive groups use only the latest result, including retries", (t) => {
  clearLoadedOfficialCache();
  const w = setupCatalog();
  t.after(() => clearLoadedOfficialCache());

  const p = sample(w);
  const before = structuredClone(p);
  const result = spellingReview(p);
  assert.deepEqual(result.groups, {
    wrong: [w.sharedD.id, w.sharedA.id],
    corrected: [w.kyOnlyE.id],
    shown: [w.cet4B.id],
    shownAfterWrong: [w.kyOnlyF.id],
  });
  assert.deepEqual([result.recorded, result.independent], [6, 1]);
  assert.deepEqual(result.missed, [w.sharedD.id, w.kyOnlyF.id, w.cet4B.id, w.kyOnlyE.id, w.sharedA.id]);
  assert.equal(result.history[0][1].lastRetry, true);
  assert.deepEqual(result.retryResults, { wrong: 1, corrected: 0, shown: 0, shownAfterWrong: 0 });
  const totals = spellingTotals(p.spelling);
  assert.deepEqual([totals.attempts, totals.accuracy, totals.revealed, totals.retries], [4, 25, 2, 1]);
  assert.deepEqual(p, before);
});

test("book membership narrows the denominator, never the original one-click queue", (t) => {
  clearLoadedOfficialCache();
  const w = setupCatalog();
  t.after(() => clearLoadedOfficialCache());

  const p = sample(w);
  const cet4 = spellingReview(p, "official-cet4");
  assert.deepEqual(cet4.groups.wrong, [w.sharedD.id, w.sharedA.id]);
  assert.deepEqual(cet4.groups.shown, [w.cet4B.id]);
  assert.equal(cet4.recorded, 4);
  const ky = spellingReview(p, "official-ky");
  assert.equal(ky.recorded, 4);
  assert.deepEqual(ky.groups.wrong, [w.sharedD.id, w.sharedA.id]);
  assert.deepEqual(ky.groups.shown, []);
  assert.deepEqual(ky.missed, cet4.missed);
  const missing = spellingReview(p, "no-such-book");
  assert.equal(missing.missingBook, true);
  assert.equal(missing.recorded, 0);
  assert.deepEqual(missing.groups.wrong, []);
});

test("retry can move a word, and independent success supersedes an older arriving result", (t) => {
  clearLoadedOfficialCache();
  const w = setupCatalog();
  t.after(() => clearLoadedOfficialCache());

  let p = record(sample(w), w.sharedD.id, "corrected", 9, true);
  assert.deepEqual(spellingReview(p).groups.corrected, [w.sharedD.id, w.kyOnlyE.id]);
  p = record(p, w.sharedA.id, "correct", 11, true);
  p = record(p, w.sharedA.id, "wrong", 10);
  p = record(p, w.cet4B.id, "wrong", 12, true);
  p = record(p, w.cet4B.id, "shownAfterWrong", 13, true);
  const { groups, independent, missed } = spellingReview(p);
  assert.deepEqual(groups.wrong, []);
  assert.deepEqual(groups.shown, []);
  assert.deepEqual(groups.shownAfterWrong, [w.cet4B.id, w.kyOnlyF.id]);
  assert.equal(independent, 2);
  assert.ok(!missed.includes(w.sharedA.id));
});

test("empty, all correct and disabled histories keep distinct meanings", (t) => {
  clearLoadedOfficialCache();
  const w = setupCatalog();
  t.after(() => clearLoadedOfficialCache());

  const empty = spellingReview(createProgress());
  assert.deepEqual([empty.recorded, empty.independent, empty.missed.length], [0, 0, 0]);
  const one = record(applySpelling(createProgress(), { enabled: true }, at(0)), w.sharedA.id, "correct", 1);
  const good = spellingReview(one);
  assert.deepEqual([good.recorded, good.independent, good.missed.length], [1, 1, 0]);
  const off = applySpelling(sample(w), { enabled: false }, at(9));
  assert.deepEqual(spellingReview(record(off, w.sharedD.id, "correct", 10, true)), spellingReview(sample(w)));
});

test("equal timestamps have deterministic order and a requested round never pads or mutates it", (t) => {
  clearLoadedOfficialCache();
  const w = setupCatalog();
  t.after(() => clearLoadedOfficialCache());

  const p = record(sample(w), w.extraCet4.id, "wrong", 8);
  const { wrong } = spellingReview(p).groups;
  assert.deepEqual(reviewRound(wrong, 1), [w.extraCet4.id]);
  assert.deepEqual(reviewRound(wrong, 100), [w.extraCet4.id, w.sharedD.id, w.sharedA.id]);
  assert.deepEqual(reviewRound([], 10), []);
  for (const count of [0, -1, 1.5, NaN, Infinity, 101]) assert.deepEqual(reviewRound(wrong, count), []);
  assert.equal(wrong.length, 3);
});

function book(place: string, word = "allocate") {
  const preview = previewWordbook([
    "word,meaning,context,distractor1,distractor2,distractor3",
    `${word},划拨,We test ${word} funds for ${place}.,归还,增加,通知`,
  ].join("\n"));
  assert.deepEqual(preview.issues, []);
  return makeImportedBook(place, "自编", preview.words, at(0));
}

test("same spelling in different versions stays separate, including rename, archive and restore", (t) => {
  clearLoadedOfficialCache();
  const w = setupCatalog();
  t.after(() => clearLoadedOfficialCache());

  const a = book("research", w.sharedA.word);
  const b = book("education", w.sharedA.word);
  let p = addImportedBook(addImportedBook(sample(w), a), b);
  p = record(p, a.wordIds[0], "wrong", 9);
  p = record(p, b.wordIds[0], "shown", 10);
  p = applyBookUpdate(p, { bookId: a.id, name: "科研" }, at(11));
  assert.deepEqual(spellingReview(p).groups.wrong, [a.wordIds[0], w.sharedD.id, w.sharedA.id]);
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
