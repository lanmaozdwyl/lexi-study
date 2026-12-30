import assert from "node:assert/strict";
import test from "node:test";
import { applyAnswer, createProgress, normalizeProgress, type StudyProgress } from "../lib/study-engine.ts";
import { applySpelling, spellingTotals, type SpellingOutcome } from "../lib/spelling-progress.ts";
import { mergeProgress } from "../lib/sync-engine.ts";

const at = (second: number) => new Date(Date.UTC(2026, 1, 15, 12, 0, second)).toISOString();
function add(p: StudyProgress, outcome: SpellingOutcome, time: number, retry = false, wordId = "dict-allocate") {
  return applySpelling(p, { wordId, outcome, retry }, at(time));
}

test("old and disabled snapshots do not record any spelling input", () => {
  const old = createProgress();
  assert.deepEqual(normalizeProgress(old), old);
  assert.equal(add(old, "correct", 1), old);
  const disabled = applySpelling(old, { enabled: false }, at(3));
  assert.equal(add(disabled, "wrong", 4), disabled);
  assert.equal(spellingTotals(disabled.spelling).accuracy, null);
  assert.deepEqual(normalizeProgress({ ...old, spelling: { enabled: "yes" } }), old);
});

test("correction and answer reveal finish the same question without inflating accuracy", () => {
  const base = applyAnswer(createProgress(), "dict-allocate", false, new Date(at(0)));
  let p = applySpelling(base, { enabled: true }, at(1));
  p = add(p, "wrong", 2);
  assert.equal(spellingTotals(p.spelling).first.wrong, 1);
  p = add(p, "corrected", 3);
  p = add(p, "correct", 4, false, "dict-resilient");
  p = add(p, "shown", 5);
  p = add(p, "wrong", 6);
  p = add(p, "shownAfterWrong", 7);
  p = add(p, "wrong", 8, true);
  p = add(p, "corrected", 9, true);
  p = add(p, "correct", 10, true);
  const totals = spellingTotals(p.spelling);
  assert.equal(totals.attempts, 3);
  assert.equal(totals.accuracy, 33);
  assert.equal(totals.first.corrected, 1);
  assert.equal(totals.revealed, 2);
  assert.equal(totals.retries, 2);
  assert.equal(totals.retry.correct, 1);
  assert.equal(totals.retry.corrected, 1);
  assert.deepEqual(normalizeProgress(JSON.parse(JSON.stringify(p))), p);
  const { spelling, ...unchanged } = p;
  assert.equal(spelling?.words["dict-allocate"].lastRetry, true);
  assert.deepEqual(unchanged, base);
});

test("late results preserve latest outcome and an older switch cannot undo opt-out", () => {
  const p = applySpelling(createProgress(), { enabled: true }, at(1));
  const updated = applySpelling(add(p, "correct", 8), { enabled: false }, at(9));
  const late = add(updated, "wrong", 2);
  assert.equal(late.spelling?.words["dict-allocate"].lastOutcome, "correct");
  assert.equal(spellingTotals(late.spelling).accuracy, 50);
  assert.equal(applySpelling(late, { enabled: true }, at(3)), late);
  assert.equal(add(late, "correct", 10), late);
});

test("guest import is idempotent, retains account choice and drops unknown words and raw fields", () => {
  const guest = add(applySpelling(createProgress(), { enabled: true }, at(1)), "shown", 2);
  const injected = JSON.parse(JSON.stringify(guest));
  injected.spelling.words["dict-allocate"].input = "never-persist";
  injected.spelling.words["dict-allocate"].first.raw = "never-persist";
  injected.spelling.words.unknown = injected.spelling.words["dict-allocate"];
  const safe = normalizeProgress(injected);
  assert.deepEqual(safe, guest);
  assert.equal(spellingTotals(safe.spelling).accuracy, null);
  const account = applySpelling(createProgress(), { enabled: false }, at(4));
  const merged = mergeProgress(account, safe);
  assert.equal(merged.spelling?.enabled, false);
  assert.equal(spellingTotals(merged.spelling).revealed, 1);
  assert.deepEqual(mergeProgress(merged, guest), merged);
});
