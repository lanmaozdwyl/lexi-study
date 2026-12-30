import assert from "node:assert/strict";
import test from "node:test";
import type { WordItem } from "../lib/study-data.ts";
import { officialAnswerIndex } from "../lib/official-catalog.ts";
import { applyAnswer, createProgress, type ReviewRating } from "../lib/study-engine.ts";
import { recordCardAnswer, startStudyRound, studyRoundReducer as update } from "../lib/study-round.ts";
import { applyPending } from "../lib/sync-engine.ts";
import type { SyncOperation } from "../lib/sync-types.ts";

type Round = ReturnType<typeof startStudyRound>;
const next = { type: "next" } as const;
const hint = { type: "spell-hint" } as const;
const exclude = { type: "exclude" } as const;
const undo = { type: "undo" } as const;
const now = new Date("2026-12-19T10:00:00Z");

function word(name: string): WordItem {
  const id = "dict-" + name;
  return {
    id, word: name, phonetic: "", partOfSpeech: "n.", meaning: name, context: name, prompt: "", unit: "",
    choices: ["a", "b", "c", "d"], answerIndex: officialAnswerIndex(id), explanation: "",
  };
}
const a = word("movement"), b = word("wave"), c = word("adult"), d = word("sailor");

// Drive the same submission path against guest progress and the account replay engine.
function exercise(initial = createProgress()) {
  let guest = initial;
  const operations: SyncOperation[] = [];
  function record(wordId: string, choiceIndex: number, rating: ReviewRating) {
    operations.push({
      id: "op-" + operations.length, at: now.toISOString(), timezone: "UTC", type: "answer",
      wordId, choiceIndex, rating,
    });
    guest = applyAnswer(guest, wordId, choiceIndex === officialAnswerIndex(wordId), now, "2026-12-19", rating);
    return guest.words[wordId];
  }
  function submit(round: Round, result: "right" | "miss" | "reveal", rating?: ReviewRating) {
    const card = round.queue[round.index];
    const target = card.word.answerIndex;
    const selected = result === "right" ? target : (target + 1) % 4;
    const answer = recordCardAnswer(card, selected, result === "right" ? rating : "again", record);
    return result === "miss" && !card.firstMiss
      ? update(round, { type: "spell-miss", answer })
      : update(round, { type: "answer", answer, requeue: true });
  }
  function progress(count: number) {
    assert.equal(operations.length, count);
    const account = applyPending(initial, operations);
    assert.deepEqual(account.words, guest.words);
    assert.deepEqual(account.activity, guest.activity);
    return guest.words;
  }
  return { submit, progress };
}

test("ordinary first-letter cues allow independent answers; extra letters break the streak and require review", () => {
  const { submit, progress } = exercise();
  let round = startStudyRound([a, b, c, d]);
  for (const rating of ["hard", "good"] as const) round = update(submit(round, "right", rating), next);
  assert.equal(round.combo, 2);
  round = update(round, hint);
  assert.equal(progress(2)[c.id], undefined);
  round = submit(round, "right", "easy");
  assert.equal(round.answer?.selected, c.answerIndex);
  assert.equal(round.combo, 0);
  assert.equal(round.bestCombo, 2);
  assert.equal(round.queue.length, 4);
  const words = progress(3);
  assert.equal(words[a.id].rating, "hard");
  assert.equal(words[b.id].correct, 1);
  assert.equal(words[c.id].rating, "again");
  assert.equal(words[c.id].correct, 0);
  assert.equal(words[c.id].mistaken, true);
  assert.equal(Date.parse(words[c.id].dueAt) - now.getTime(), 600_000);
  round = submit(update(round, next), "right");
  assert.equal(round.combo, 1);
  assert.deepEqual(round.answers.map(item => item.outcome), ["independent", "independent", "hinted", "independent"]);
});

test("a first miss persists before navigation; correction keeps one attempt, original history and due time", () => {
  const prior = applyAnswer(createProgress(), b.id, true, new Date("2026-12-16T09:00:00Z"), "2026-12-16");
  const { submit, progress } = exercise(prior);
  const started = update(submit(startStudyRound([a, b]), "right"), next);
  const pending = submit(started, "miss");
  assert.equal(pending.answer, null);
  assert.equal(pending.combo, 0);
  assert.equal(pending.queue[1].hints, 2);
  assert.equal(update(pending, next), pending);
  assert.equal(update(pending, exclude), pending);
  assert.equal(update(pending, { type: "spell-miss", answer: pending.queue[1].firstMiss! }), pending);
  const saved = progress(2)[b.id];
  assert.deepEqual([saved.attempts, saved.correct, saved.mistaken, saved.rating], [2, 1, true, "again"]);
  assert.equal(Date.parse(saved.dueAt) - now.getTime(), 600_000);
  const corrected = submit(update(pending, hint), "right");
  assert.equal(corrected.answer?.selected, b.answerIndex);
  assert.equal(corrected.answer?.dueAt, saved.dueAt);
  assert.equal(corrected.queue.length, 2);
  assert.equal(corrected.combo, 0);
  assert.deepEqual(corrected.answers.map(item => item.outcome), ["independent", "corrected"]);
  assert.deepEqual(progress(2)[b.id], saved);
});

test("a second miss or an answer reveal queues one retry, whose result never rewrites the original attempt", () => {
  for (const end of ["miss", "reveal", "early-reveal"] as const) {
    for (const retry of ["right", "hinted", "corrected", "missed"] as const) {
      const { submit, progress } = exercise();
      let round = startStudyRound([a]);
      if (end !== "early-reveal") round = submit(round, "miss");
      round = submit(round, end === "miss" ? "miss" : "reveal");
      assert.equal(round.answers[0].outcome, "missed");
      assert.equal(round.queue.length, 2);
      const original = progress(1)[a.id];
      round = update(round, next);
      assert.equal(round.queue[1].isRetry, true);
      assert.equal(round.queue[1].firstMiss, undefined);
      assert.equal(round.queue[1].hints, undefined);
      if (retry === "hinted") round = update(round, hint);
      if (retry === "corrected" || retry === "missed") round = submit(round, "miss");
      round = submit(round, retry === "missed" ? "miss" : "right");
      assert.equal(round.retriedPassed, Number(retry === "right"));
      assert.equal(round.retriedAssisted, Number(retry === "hinted" || retry === "corrected"));
      assert.equal(round.combo, 0);
      assert.equal(round.answers.length, 1);
      assert.equal(round.queue.length, 2);
      assert.deepEqual(progress(1)[a.id], original);
    }
  }
});

test("undo restores a hinted card without clearing the next card's pending correction", () => {
  const { submit, progress } = exercise();
  let round = update(update(startStudyRound([a, b]), hint), exclude);
  round = update(submit(round, "miss"), undo);
  assert.equal(round.queue[0].hints, 2);
  assert.ok(round.queue[1].firstMiss);
  round = update(submit(round, "right"), next);
  assert.equal(update(round, exclude), round);
  round = submit(round, "right");
  assert.deepEqual(round.answers.map(answer => answer.outcome), ["hinted", "corrected"]);
  assert.equal(round.bestCombo, 0);
  const words = progress(2);
  assert.equal(words[a.id].attempts, 1);
  assert.equal(words[b.id].attempts, 1);
});

test("a pending miss breaks the streak once, even when an undo inserts a new independent answer", () => {
  for (const secondTry of ["right", "miss", "reveal"] as const) {
    const { submit, progress } = exercise();
    let round = update(startStudyRound([a, b, c]), exclude);
    round = submit(round, "miss");
    round = update(submit(update(round, undo), "right"), next);
    assert.equal(round.combo, 1);
    assert.ok(round.queue[round.index].firstMiss);
    round = submit(round, secondTry);
    assert.equal(round.combo, 1);
    round = submit(update(round, next), "right");
    assert.equal(round.bestCombo, 2);
    assert.equal(progress(3)[b.id].attempts, 1);
  }
});

test("extra letters and a corrected miss schedule one fresh retry at different distances without recording twice", () => {
  for (const assisted of ["hinted", "corrected"] as const) {
    const initial = [a, b, c, d, word("figure"), word("emerge")];
    const { submit, progress } = exercise();
    const start = startStudyRound(initial);
    const pending = assisted === "hinted" ? update(start, hint) : submit(start, "miss");
    let round = submit(pending, "right");
    const first = progress(1)[a.id];
    assert.equal(first.rating, "again");
    const retryAt = assisted === "hinted" ? 5 : 3;
    assert.deepEqual(round.queue[retryAt], { word: a, isRetry: true });
    assert.deepEqual(round.queue.filter(item => !item.isRetry).map(item => item.word), initial);
    for (let index = 1; index < retryAt; index++) round = submit(update(round, next), "right");
    const snapshot = structuredClone(progress(retryAt));
    assert.deepEqual(snapshot[a.id], first);
    round = submit(update(round, next), "right");
    assert.equal(round.retriedPassed, 1);
    assert.equal(round.answers[0].outcome, assisted);
    assert.equal(round.answers.length, retryAt);
    assert.equal(round.combo, retryAt - 1);
    assert.equal(round.queue.length, initial.length + 1);
    assert.deepEqual(progress(retryAt), snapshot);
  }
});

test("assisted retries need two intervening cards, respect opt-out, and cannot start a retry loop", () => {
  for (const words of [[a], [a, b], [a, b, c], [a, b, c, d]]) {
    for (const requeue of [false, true]) {
      const { submit, progress } = exercise();
      const start = update(startStudyRound(words), hint);
      const answered = submit(start, "right");
      const result = update(start, { type: "answer", requeue, answer: answered.answer! });
      const hasRetry = requeue && words.length >= 3;
      assert.equal(result.queue.length, words.length + Number(hasRetry));
      const saved = progress(1)[a.id];
      assert.equal(Date.parse(saved.dueAt) - now.getTime(), 600_000);
      if (!hasRetry) continue;
      assert.deepEqual(result.queue.at(-1), { word: a, isRetry: true });
      let round = update(result, next);
      while (!round.queue[round.index].isRetry) round = update(submit(round, "right"), next);
      round = submit(update(round, hint), "right");
      assert.equal(round.retriedAssisted, 1);
      assert.equal(round.queue.length, words.length + 1);
      assert.deepEqual(progress(words.length)[a.id], saved);
    }
  }
});

test("a single-letter target cannot spend an extra hint", () => {
  const { submit } = exercise();
  const round = submit(update(startStudyRound([word("a")]), hint), "right");
  assert.equal(round.answers[0].outcome, "independent");
  assert.equal(round.combo, 1);
});
