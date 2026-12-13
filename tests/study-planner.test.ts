import test from "node:test";
import assert from "node:assert/strict";
import { applyAnswer, createProgress, dateKey, getProgressStats, getStudyQueue, normalizeProgress, type StudyProgress } from "../lib/study-engine.ts";
import { applyPlan, defaultPlan, newWordsOn, type PlanSettings } from "../lib/study-planner.ts";
import { reviewPlan, studyAction } from "../lib/study-insights.ts";
import { applyBookUpdate } from "../lib/book-management.ts";
import { addImportedBook } from "../lib/sync-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";
import { readFileSync } from "node:fs";

const now = new Date(2026, 5, 2, 12);
const earlier = new Date(2026, 4, 31, 12);
function planned(p: StudyProgress, settings: Partial<PlanSettings> = {}) {
  return applyPlan(p, { ...defaultPlan, ...settings }, now.toISOString());
}
function backlog() {
  let p = createProgress();
  for (const word of getStudyQueue(p, "learn", earlier)) p = applyAnswer(p, word.id, true, earlier);
  return p;
}

test("optional plans preserve v2, 0.8 mixed capacity, all reviews and five-word extras", () => {
  const legacy = { ...backlog(), dailyGoal: 2 };
  assert.deepEqual(normalizeProgress(legacy), legacy);
  assert.equal(normalizeProgress({ ...legacy, studyPlan: { ...defaultPlan, reviewLimit: 0, updatedAt: now.toISOString() } }).studyPlan, undefined);
  for (const p of [legacy, planned(legacy)]) {
    assert.equal(getStudyQueue(p, "learn", now).length, 2);
    assert.equal(getStudyQueue(p, "review", now).length, 6);
    assert.deepEqual(getStudyQueue(p, "review-all", now), reviewPlan(p, now).due);
    assert.equal(getStudyQueue(p, "extra", now).length, 2);
  }
  assert.equal(getStudyQueue(planned(createProgress()), "extra", now).length, 5);
});

test("daily new allowance counts first active date only, across books, repeats, midnight and goal edits", () => {
  let p = planned(applyAnswer(createProgress(), "allocate", true, earlier), { newLimit: 2 });
  p = applyAnswer(p, "allocate", true, now);
  p = applyAnswer(p, "resilient", false, now);
  p = applyAnswer(p, "resilient", true, now);
  assert.equal(newWordsOn(p, dateKey(now)), 1);
  p.activeWordbook = "cet4";
  p.dailyGoal = 1;
  assert.equal(getStudyQueue(p, "learn", now).length, 0);
  assert.equal(getStudyQueue(p, "extra", now).length, 1);
  p.dailyGoal = 100;
  assert.deepEqual(studyAction(p, now).queue.map(w => w.id), ["retain"]);
  p = applyAnswer(p, "retain", true, now);
  assert.equal(getStudyQueue(p, "extra", now).length, 0);
  assert.equal(getStudyQueue(p, "learn", now).length, 0);
  const tomorrow = new Date(2026, 5, 3, 0, 0);
  assert.equal(newWordsOn(p, dateKey(tomorrow)), 0);
  assert.equal(getStudyQueue(p, "learn", tomorrow).length, 2);
  assert.equal(getStudyQueue(planned(createProgress(), { newLimit: 0 }), "extra", now).length, 0);
});

test("a per-round limit never hides due words, including after meeting the goal or choosing new first", () => {
  const old = { ...backlog(), dailyGoal: 2 };
  let p = planned(old, { reviewLimit: 1, order: "new-first" });
  assert.deepEqual(studyAction(p, now).queue.map(w => w.id), ["assess", "emerge"]);
  assert.deepEqual(studyAction(planned(old, { reviewLimit: 1 }), now).queue.map(w => w.id), ["allocate", "assess"]);
  for (const word of studyAction(p, now).queue) p = applyAnswer(p, word.id, true, now);
  assert.equal(studyAction(p, now).queue.length, 1);
  const seen = new Set<string>();
  for (let left = 6; left; left--) {
    assert.equal(getProgressStats(p, now).dueToday, left);
    assert.equal(reviewPlan(p, now).due.length, left);
    const batch = getStudyQueue(p, "review-all", now);
    assert.deepEqual(reviewPlan(p, now).batch, batch);
    assert.equal(batch.length, 1);
    seen.add(batch[0].id);
    p = applyAnswer(p, batch[0].id, true, now);
  }
  assert.equal(seen.size, 6);
  assert.equal(reviewPlan(p, now).due.length, 0);
});

test("archive removes reviews without refunding today's first encounters, restore preserves dates", () => {
  const csv = readFileSync(new URL("../public/templates/wordbook-template.csv", import.meta.url), "utf8");
  const book = makeImportedBook("归档", "模板", previewWordbook(csv).words, earlier.toISOString());
  let p = planned(addImportedBook(createProgress(), book), { newLimit: 1, reviewLimit: 1 });
  p = applyAnswer(p, book.wordIds[0], false, earlier);
  p = applyAnswer(p, book.wordIds[1], true, now);
  const dates = structuredClone(p.words);
  p = applyBookUpdate(p, { bookId: book.id, archived: true }, now.toISOString());
  assert.equal(getStudyQueue(p, "learn", now).length, 0);
  assert.equal(reviewPlan(p, now).due.length, 0);
  p = applyBookUpdate(p, { bookId: book.id, archived: false }, now.toISOString());
  assert.deepEqual(reviewPlan(p, now).due.map(w => w.id), [book.wordIds[0]]);
  assert.deepEqual(p.words, dates);
});

test("opt-in priority changes only the order and batch, default remains chronological", () => {
  const p = backlog();
  function set(id: string, overdue: number, attempts: number, mistaken = false) {
    Object.assign(p.words[id], { dueAt: new Date(now.getTime() - overdue * 60_000).toISOString(), attempts, mistaken });
  }
  set("allocate", 180, 6);
  set("resilient", 35, 4);
  set("glimpse", 25, 2);
  set("deliberate", 10, 4, true);
  set("vivid", 0, 7);
  set("retain", -1, 1, true);
  const before = structuredClone(p);
  const smart = planned(p, { strategy: "priority", reviewLimit: 2 });
  assert.deepEqual(reviewPlan(p, now).due.map(w => w.id), ["allocate", "resilient", "glimpse", "deliberate", "vivid"]);
  assert.deepEqual(reviewPlan(smart, now).due.map(w => w.id), ["allocate", "deliberate", "glimpse", "resilient", "vivid"]);
  for (const mode of ["learn", "review", "review-all"] as const) {
    assert.deepEqual(getStudyQueue(smart, mode, now).slice(0, 2).map(w => w.id), ["allocate", "deliberate"]);
  }
  assert.deepEqual(smart.words, before.words);
  assert.deepEqual(p, before);
});

test("bounded boost, equal score and future eligibility respect actual due dates", () => {
  let p = planned(createProgress(), { strategy: "priority", reviewLimit: 1 });
  p = applyAnswer(p, "allocate", true, earlier);
  p.words.allocate.attempts = 5;
  p.words.allocate.dueAt = new Date(now.getTime() - 75 * 60_000).toISOString();
  p = applyAnswer(p, "resilient", false, new Date(now.getTime() - 10 * 60_000));
  assert.equal(getStudyQueue(p, "review", now)[0].id, "allocate");
  p = applyAnswer(p, "allocate", true, now);
  assert.equal(getStudyQueue(p, "review", now)[0].id, "resilient");
  assert.equal(getStudyQueue(p, "review", new Date(now.getTime() - 1)).length, 0);
  const early = applyAnswer(p, "allocate", true, new Date(now.getTime() + 10_000));
  assert.equal(early.words.allocate.dueAt, p.words.allocate.dueAt);
});

test("when the new allowance is exhausted, due reviews from other books stay reachable", () => {
  const p = planned(applyAnswer(createProgress(), "allocate", false, earlier), { newLimit: 0 });
  p.activeWordbook = "cet6";
  assert.equal(studyAction(p, now).href, "/study?mode=review-all");
  assert.deepEqual(getStudyQueue(p, "review-all", now).map(word => word.id), ["allocate"]);
  assert.equal(studyAction(applyAnswer(p, "allocate", true, now), now).href, "/stats");
});
