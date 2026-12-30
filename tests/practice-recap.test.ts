import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { applyBookUpdate } from "../lib/book-management.ts";
import {
  advanceQuestion, answerQuestion, practiceCatalog, prepareCards, recapCards, retrySelected, startRound, switchToText,
} from "../lib/focus-practice.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import { createProgress, type StudyProgress } from "../lib/study-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const at = "2026-12-14T00:00:00.000Z";
const fixed = () => 0.99;

function setup() {
  const cet4 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet4.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 8);
  registerLoadedOfficialBook("official-cet4", cet4);
  const target = cet4[0];
  const unusedOfficial = cet4[1];
  const book = makeImportedBook("自编", "测试", previewWordbook([
    "word,meaning,context,distractor1,distractor2,distractor3",
    `${target.word},划拨经费,We test ${target.word} funds.,甲,乙,丙`,
    "sail,航行,We sail home.,甲,乙,丙",
  ].join("\n")).words, at);
  const [other, sail] = book.wordIds;
  const progress: StudyProgress = { ...createProgress(), customBooks: [book] };
  const { visible } = practiceCatalog(progress, "");
  const ids = new Set([target.id, other, sail]);
  const cards = prepareCards(visible, visible.filter(word => ids.has(word.id)));
  const initial = startRound(cards, "text", 3, fixed);
  const completed = initial.questions.reduce((round, _, i) =>
    advanceQuestion(answerQuestion(round, i, [1, null, 0][i]), i), initial);
  return { target, unusedOfficial, book, other, sail, progress, visible, ids, initial, completed };
}

test("only selected IDs from a finished round qualify, even with identical spellings", (t) => {
  clearLoadedOfficialCache();
  const { target, unusedOfficial, ids, progress, initial, completed } = setup();
  t.after(() => clearLoadedOfficialCache());

  assert.deepEqual(completed.answers.map(a => a.outcome), ["wrong", "revealed", "right"]);
  for (const id of ids) {
    const selected = new Set([id, id, unusedOfficial.id, "missing"]);
    const next = retrySelected(completed, selected, progress, "", "listen", fixed);
    assert.ok(next);
    assert.deepEqual(next.questions.map(q => q.word.id), [id]);
    assert.equal(next.questions[0].mode, "listen");
    assert.ok(next.questions[0].options.filter(item => item.word === target.word).length <= 1);
  }
  assert.equal(retrySelected(initial, ids, progress, "", "mixed"), null);
  assert.equal(retrySelected(completed, new Set(), progress, "", "text"), null);
});

test("scope is the original book, even after rating changes or disappearance of the book", (t) => {
  clearLoadedOfficialCache();
  const { target, book, other, ids, progress, completed } = setup();
  t.after(() => clearLoadedOfficialCache());

  const current: StudyProgress = {
    ...progress,
    wordCollection: { [other]: { favorite: { value: false, at }, familiarity: { value: "known", at } } },
  };
  assert.deepEqual(recapCards(completed, ids, current, book.id).map(card => card.word.id), book.wordIds);
  assert.deepEqual(recapCards(completed, ids, current, "official-cet4").map(card => card.word.id), [target.id]);
  assert.equal(retrySelected(completed, ids, current, "missing", "text"), null);
  const archived = applyBookUpdate(current, { bookId: book.id, archived: true }, at);
  assert.equal(retrySelected(completed, ids, archived, book.id, "text"), null);
  for (const state of [archived, createProgress()]) {
    const [card] = recapCards(completed, ids, state, "");
    assert.equal(card.word.id, target.id);
    assert.ok(card.options.every(word => !book.wordIds.includes(word.id)));
  }
});

test("preview matches actual questions when one or all selected entries lose valid options", (t) => {
  clearLoadedOfficialCache();
  const { book, other, sail, progress, visible, completed } = setup();
  t.after(() => clearLoadedOfficialCache());

  const meaning = visible.map(word => word.meaning).join("、");
  const changed = { ...book, words: [book.words[0], { ...book.words[1], meaning }] };
  const current = { ...progress, customBooks: [changed] };
  const selected = new Set(book.wordIds);
  assert.deepEqual(recapCards(completed, selected, current, book.id).map(c => c.word.id), [other]);
  const next = retrySelected(completed, selected, current, book.id, "mixed", fixed);
  assert.deepEqual(next?.questions.map(q => [q.word.id, q.mode]), [[other, "text"]]);
  assert.equal(retrySelected(completed, new Set([sail]), current, book.id, "text"), null);
});

test("mixed retry shuffles afresh, resets grading, and supports text fallback and another retry", (t) => {
  clearLoadedOfficialCache();
  const { sail, ids, progress, completed } = setup();
  t.after(() => clearLoadedOfficialCache());

  const before = structuredClone({ completed, progress });
  const next = retrySelected(completed, ids, progress, "", "mixed", () => 0);
  assert.ok(next);
  assert.deepEqual([next.index, next.retry, next.answers], [0, 1, []]);
  assert.deepEqual(next.questions.map(q => q.mode), ["text", "listen", "text"]);
  assert.notDeepEqual(next.questions.map(q => q.word.id), completed.questions.map(q => q.word.id));
  assert.deepEqual(new Set(next.questions.map(q => q.word.id)), ids);
  for (const { options } of next.questions) {
    assert.equal(new Set(options.map(item => item.word)).size, options.length);
    assert.equal(new Set(options.map(item => item.meaning)).size, options.length);
  }
  const first = advanceQuestion(answerQuestion(next, 0, null), 0);
  const fallback = switchToText(first, fixed);
  assert.deepEqual(fallback.questions.map(q => q.mode), ["text", "text", "text"]);
  assert.deepEqual(fallback.answers, first.answers);
  const finished = [1, 2].reduce((r, i) => advanceQuestion(answerQuestion(r, i, 0), i), fallback);
  const again = retrySelected(finished, new Set([sail]), progress, "", "text", fixed);
  assert.ok(again);
  assert.deepEqual([again.index, again.retry, again.answers, again.questions.length], [0, 2, [], 1]);
  assert.deepEqual({ completed, progress }, before);
});
