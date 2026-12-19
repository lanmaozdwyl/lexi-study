import assert from "node:assert/strict";
import test from "node:test";
import type { WordItem } from "../lib/study-data.ts";
import { startStudyRound, studyRoundReducer as update } from "../lib/study-round.ts";

function word(id: string): WordItem {
  return {
    id, word: id, phonetic: "", partOfSpeech: "n.", meaning: id, context: id, prompt: "", unit: "",
    choices: [id, "b", "c", "d"], answerIndex: 0, explanation: "",
  };
}
const a = word("movement"), b = word("wave"), c = word("sailor"), d = word("figure");
const easy = { type: "answer", requeue: true, answer: {
  selected: 0, rating: "easy", dueAt: "2026-12-20T00:00:00Z", stability: 30,
} } as const;
const missed = { type: "answer", requeue: true, answer: { selected: 1, rating: "again" } } as const;
const next = { type: "next" } as const;
const exclude = { type: "exclude" } as const;
const undo = { type: "undo" } as const;

test("excluding the final word ends the round without exposing an already scored card", () => {
  const second = update(update(startStudyRound([a, b]), easy), next);
  const end = update(second, exclude);
  assert.equal(end.index, end.queue.length);
  assert.equal(end.queue[end.index], undefined);
  assert.equal(update(end, easy), end);
  const restored = update(end, undo);
  assert.equal(restored.queue[restored.index].word, b);
  assert.equal(restored.answer, null);
});

test("excluding the only card still allows an undo and exactly one answer", () => {
  const empty = update(startStudyRound([a]), exclude);
  assert.equal(empty.queue.length, 0);
  const restored = update(empty, undo);
  assert.deepEqual(restored, startStudyRound([a]));
  assert.equal(update(restored, undo), restored);
  const graded = update(restored, easy);
  assert.equal(update(graded, missed), graded);
  assert.equal(update(graded, exclude), graded);
});

test("undo after grading the next card clears its rating and due date and preserves the pending suffix", () => {
  const graded = update(update(startStudyRound([c, d, a]), exclude), easy);
  const restored = update(graded, undo);
  assert.equal(restored.answer, null);
  assert.equal(restored.queue[restored.index].word, c);
  assert.deepEqual(restored.queue.map(item => item.word), [d, c, a]);
  const remaining = update(update(restored, easy), next);
  assert.equal(remaining.queue[remaining.index].word, a);
});

test("undo several cards later keeps the current unanswered card and any scheduled retry", () => {
  let round = update(startStudyRound([a, b, c, d]), exclude);
  round = update(update(round, missed), next);
  round = update(update(round, easy), next);
  const restored = update(round, undo);
  assert.equal(restored.index, 2);
  assert.deepEqual(restored.queue.slice(2), [{ word: a }, { word: d }, { word: b, isRetry: true }]);
});

test("undo at the results screen appends a fresh card and preserves retry status", () => {
  const excluded = update(startStudyRound([a, b]), exclude);
  const end = update(update(excluded, easy), next);
  const restored = update(end, undo);
  assert.equal(restored.index, 1);
  assert.deepEqual(restored.queue, [{ word: b }, { word: a }]);
  const retry = update(update(restored, missed), next);
  const retryRestored = update(update(retry, exclude), undo);
  assert.deepEqual(retryRestored, retry);
  assert.equal(retryRestored.queue[retryRestored.index].isRetry, true);
  assert.equal(update(retryRestored, missed).queue.length, retryRestored.queue.length);
});
