import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyBookUpdate } from "../lib/book-management.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import { addImportedBook } from "../lib/sync-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";
import { applyAnswer, createProgress, dateKey, getStudyQueue } from "../lib/study-engine.ts";
import { reviewPlan, studyAction, studyHistory } from "../lib/study-insights.ts";

const now = new Date(2026, 11, 31, 23, 55);
const minutes = (n: number) => new Date(now.getTime() + n * 60_000);

function loadOfficialSubset() {
  const cet4 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet4.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 6);
  const cet6 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet6.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 4);
  registerLoadedOfficialBook("official-cet4", cet4);
  registerLoadedOfficialBook("official-cet6", cet6);
  const cet6Only = cet6.find((w) => !cet4.some((c) => c.id === w.id)) ?? cet6[0];
  return { cet4, cet6, cet6Only };
}

test("empty history shows no accuracy and has 30 local days ending today", () => {
  const stats = studyHistory(createProgress(), 30, now);
  assert.equal(stats.accuracy, null);
  assert.equal(stats.series.length, 30);
  assert.equal(stats.series[0].key, "2026-12-02");
  assert.equal(stats.series.at(-1)?.key, dateKey(now));
  assert.equal(stats.activeDays, 0);
  assert.equal(reviewPlan(createProgress(), now).next, null);
});

test("repeat attempts count once per day and one unique word per period", (t) => {
  clearLoadedOfficialCache();
  const { cet4 } = loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

  const w0 = cet4[0].id;
  let p = applyAnswer(createProgress(), w0, false, minutes(-20));
  p = applyAnswer(p, w0, true, now);
  p = applyAnswer(p, w0, true, minutes(10));
  const stats = studyHistory(p, 7, minutes(10));
  assert.equal(stats.accuracy, 67);
  assert.equal(stats.correct, 2);
  assert.equal(stats.attempts, 3);
  assert.equal(stats.distinct, 1);
  assert.equal(stats.activeDays, 2);
  assert.deepEqual(stats.series.slice(-2).map(d => d.ids.length), [1, 1]);
});

test("review across books sorts by due time, ignores overlaps and does not switch the active book", (t) => {
  clearLoadedOfficialCache();
  const { cet4, cet6Only } = loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

  let p = applyAnswer(createProgress(), cet4[0].id, false, minutes(-10));
  p = applyAnswer(p, cet6Only.id, false, minutes(-20));
  p.activeWordbook = "official-cet4";
  assert.deepEqual(getStudyQueue(p, "review", now).map(w => w.id), [cet4[0].id]);
  const plan = reviewPlan(p, now);
  assert.deepEqual(plan.due.map(w => w.id), [cet6Only.id, cet4[0].id]);
  assert.equal(plan.days.flatMap(d => d.ids).length, 0);
  assert.equal(p.activeWordbook, "official-cet4");
});

test("review calendar distinguishes later today, tomorrow and dates outside the week", (t) => {
  clearLoadedOfficialCache();
  const { cet4 } = loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

  let p = applyAnswer(createProgress(), cet4[0].id, false, minutes(-7));
  p = applyAnswer(p, cet4[1].id, false, now);
  p = applyAnswer(p, cet4[2].id, true, now);
  p.words[cet4[2].id].dueAt = minutes(60 * 24 * 9).toISOString();
  const plan = reviewPlan(p, now);
  assert.equal(plan.days[1].key, "2027-01-01");
  assert.deepEqual(plan.days[0].ids, [cet4[0].id]);
  assert.deepEqual(plan.days[1].ids, [cet4[1].id]);
  assert.equal(plan.next, minutes(3).toISOString());
  assert.equal(plan.days.flatMap(d => d.ids).length, 2);
  assert.equal(reviewPlan(p, minutes(10)).next, p.words[cet4[2].id].dueAt);
});

test("archiving preserves the historical record and removes both pending and future reviews", () => {
  const csv = readFileSync(new URL("../public/templates/wordbook-template.csv", import.meta.url), "utf8");
  const book = makeImportedBook("回归", "模板", previewWordbook(csv).words, now.toISOString());
  let p = addImportedBook(createProgress(), book);
  p = applyAnswer(p, book.wordIds[0], false, minutes(-11));
  p = applyAnswer(p, book.wordIds[1], true, now);
  p = applyBookUpdate(p, { bookId: book.id, archived: true }, now.toISOString());
  assert.equal(reviewPlan(p, now).due.length, 0);
  assert.equal(reviewPlan(p, now).next, null);
  assert.equal(studyHistory(p, 7, now).distinct, 2);
});

test("extra rounds use up to five unlearned words without changing the daily goal", (t) => {
  clearLoadedOfficialCache();
  const { cet4, cet6 } = loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

  let p = createProgress();
  p.dailyGoal = 1;
  assert.equal(studyAction(p, now).href, "/study");
  p = applyAnswer(p, cet4[0].id, true, now);
  assert.equal(studyAction(p, now).href, "/study?mode=extra");
  assert.equal(getStudyQueue(p, "extra", now).length, 5);
  p.activeWordbook = "official-cet6";
  assert.equal(getStudyQueue(p, "extra", now).length, cet6.filter((w) => !p.words[w.id]).length);
  for (const word of getStudyQueue(p, "extra", now)) p = applyAnswer(p, word.id, true, now);
  assert.equal(studyAction(p, now).href, "/wordbooks");
  assert.equal(p.dailyGoal, 1);
});
