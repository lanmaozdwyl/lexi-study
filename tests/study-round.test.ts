import assert from "node:assert/strict";
import test from "node:test";
import type { WordItem } from "../lib/study-data.ts";
import { studyRoundReview } from "../lib/study-round-review.ts";
import { answerOutcome, recordCardAnswer, startStudyRound, studyRoundReducer as update } from "../lib/study-round.ts";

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

test("companion help cannot count as an independent answer or write another formal attempt", () => {
  let round = startStudyRound([a, b]);
  round = update(round, { type: "companion-hint", index: 0, wordId: a.id });
  assert.equal(answerOutcome(round.queue[0], 0), "hinted");
  const writes: unknown[] = [];
  const saved = recordCardAnswer(round.queue[0], 0, undefined, (...args) => {
    writes.push(args);
    return { dueAt: "2026-12-30T00:10:00Z" };
  });
  assert.deepEqual(writes, [[a.id, 1, "again"]]);
  round = update(round, { type: "answer", answer: saved, requeue: false });
  assert.equal(round.answers[0].outcome, "hinted");
  assert.equal(update(round, { type: "answer", answer: saved, requeue: false }), round);
  round = update(round, next);
  const late = update(round, { type: "companion-hint", index: 0, wordId: a.id });
  assert.equal(late, round, "a late hint cannot taint the next card");
  assert.equal(answerOutcome(late.queue[1], 0), "independent");
});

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

const right = { type: "answer", requeue: true, answer: { selected: 0, rating: "good" } } as const;
const toCloze = { ...right, consolidation: { maxStage: 3, nextWord: a, nextMode: "cloze" } } as const;
const toSpell = { ...right, consolidation: { maxStage: 3, nextWord: a, nextMode: "spell" } } as const;
const skip = { type: "skip-consolidation" } as const;
const hint = { type: "spell-hint" } as const;
const typo = { type: "spell-miss", answer: missed.answer } as const;

function play(words: WordItem[], ...actions: Parameters<typeof update>[1][]) {
  return actions.reduce(update, startStudyRound(words));
}

test("round review distinguishes an independent recovery, an unresolved retry and a self-rating", () => {
  const round = play([a, b, c], missed, next, missed, next, easy, next, toCloze, next, missed, next, toSpell, next, right, next);
  assert.equal(round.index, round.queue.length);
  assert.deepEqual(round.answers.map(entry => entry.outcome), ["missed", "missed", "independent"]);
  const review = studyRoundReview(round.answers);
  assert.deepEqual(review.rows.map(row => [row.key, row.words]), [
    ["missed", [b]], ["recovered", [a]], ["familiar", [c]],
  ]);
  assert.deepEqual(review.focus, [b]);
  assert.equal(round.retriedPassed, 1);
  assert.equal(round.consolidatedPassed, 2);
  assert.deepEqual(round.consolidatedWords, [a.id]);
});

test("skips and self-ratings never count as independent retry or consolidation passes", () => {
  const retry = play([a], missed, next, easy, next);
  assert.equal(retry.retriedPassed, 0);
  assert.deepEqual(studyRoundReview(retry.answers).focus, [a]);
  for (const end of [easy, skip]) {
    const skipped = play([a], toCloze, next, end);
    assert.equal(skipped.consolidatedPassed, 0);
    assert.deepEqual(skipped.consolidatedWords, []);
    assert.equal(studyRoundReview(skipped.answers).rows[0].key, "first");
  }
  const partial = play([a], toCloze, next, toSpell, next, skip);
  assert.equal(studyRoundReview(partial.answers).rows[0].key, "second");
  assert.deepEqual(partial.consolidatedWords, []);
  const flash = play([a, b], { ...right, selfRated: true }, next,
    { ...right, selfRated: true, answer: { selected: 0, rating: "hard" } });
  const review = studyRoundReview(flash.answers);
  assert.deepEqual(review.rows.map(row => row.key), ["uncertain", "familiar"]);
  assert.deepEqual(review.focus, [b]);
});

test("self-ratings never create a correct streak or erase a genuine earlier best", () => {
  const quick = play([a, b], easy, next, easy);
  assert.equal(quick.combo, 0);
  assert.equal(quick.bestCombo, 0);
  for (const rating of ["good", "hard"] as const) {
    const mixed = play([a, b, c, d], right, next, right, next,
      { ...right, selfRated: true, answer: { selected: 0, rating } }, next, right);
    assert.equal(mixed.combo, 1);
    assert.equal(mixed.bestCombo, 2);
  }
});

test("a later consolidation miss takes priority over a correct first answer until actually recovered", () => {
  const failed = play([a], toCloze, next, toSpell, next, missed, next);
  assert.deepEqual(studyRoundReview(failed.answers).focus, [a]);
  const repaired = update(failed, right);
  assert.equal(studyRoundReview(repaired.answers).rows[0].key, "recovered");
  assert.deepEqual(studyRoundReview(repaired.answers).focus, []);
  assert.deepEqual(studyRoundReview(failed.answers).focus, [a], "earlier snapshots remain immutable");
  assert.equal(repaired.answers.length, 1);
  assert.equal(repaired.answers[0].outcome, "independent");
  assert.deepEqual(repaired.consolidatedWords, [a.id]);
});

test("same-card corrections and hints keep a follow-up until an unassisted answer", () => {
  const corrected = play([a], typo, right);
  const prompted = play([b], hint, right);
  const review = studyRoundReview([...prompted.answers, ...corrected.answers]);
  assert.deepEqual(review.rows.map(row => row.key), ["corrected", "hinted"]);
  assert.deepEqual(review.focus, [a, b]);
  const assisted = play([a], missed, next, hint, right);
  assert.equal(studyRoundReview(assisted.answers).rows[0].key, "hinted");
  assert.equal(assisted.retriedPassed, 0);
  const recovered = play([a], missed, next, right);
  assert.equal(studyRoundReview(recovered.answers).rows[0].key, "retried");
  const laterIndependent = play([a, b, c], hint, right, next, right, next, right, next, right);
  const laterReview = studyRoundReview(laterIndependent.answers);
  assert.equal(laterReview.rows[0].key, "unassisted", "a correct hinted first attempt was never wrong");
  assert.deepEqual(laterReview.focus, []);
  assert.deepEqual(studyRoundReview([]), { rows: [], focus: [] });
});

test("a skipped consolidation retry retains the miss and a later spelling pass keeps a cloze recovery", () => {
  const skipped = play([a], toCloze, next, missed, next, easy, next);
  assert.deepEqual(studyRoundReview(skipped.answers).focus, [a]);
  assert.equal(skipped.consolidatedPassed, 0);
  const partial = play([a], toCloze, next, toSpell, next, easy, next);
  assert.equal(studyRoundReview(partial.answers).rows[0].key, "second");
  assert.equal(partial.consolidatedPassed, 1);
  const recovered = play([a], toCloze, next, missed, next, toSpell, next, right, next);
  assert.equal(studyRoundReview(recovered.answers).rows[0].key, "recovered");
  assert.equal(recovered.consolidatedPassed, 2);
  assert.equal(recovered.answers.length, 1);
});
