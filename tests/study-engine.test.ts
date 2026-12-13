import test from "node:test";
import assert from "node:assert/strict";
import { applyAnswer, createProgress, dateKey, getBookStats, getProgressStats, getStudyQueue, normalizeProgress } from "../lib/study-engine.ts";

const now = new Date("2026-12-12T12:00:00-08:00");
const later = (minutes: number) => new Date(now.getTime() + minutes * 60_000);

test("new accounts start with real zero statistics and only their book's words", () => {
  const progress = { ...createProgress(), activeWordbook: "cet6" };
  const stats = getProgressStats(progress, now);
  assert.equal(stats.dailyDone, 0);
  assert.equal(stats.streak, 0);
  assert.equal(stats.dueToday, 0);
  assert.equal(stats.week.reduce((sum, day) => sum + day.value, 0), 0);
  assert.deepEqual(getStudyQueue(progress, "learn", now).map((word) => word.id), ["resilient", "deliberate", "emerge", "vivid"]);
});

test("a wrong answer goes to mistakes immediately and becomes due in ten minutes", () => {
  const progress = applyAnswer(createProgress(), "allocate", false, now);
  assert.deepEqual(getProgressStats(progress, now).mistakeIds, ["allocate"]);
  assert.equal(getStudyQueue(progress, "review", later(9)).length, 0);
  assert.deepEqual(getStudyQueue(progress, "review", later(10)).map((word) => word.id), ["allocate"]);
});

test("correctly retrying a mistake clears it and schedules tomorrow", () => {
  const wrong = applyAnswer(createProgress(), "allocate", false, now);
  const right = applyAnswer(wrong, "allocate", true, later(1));
  assert.equal(right.words.allocate.stage, 1);
  assert.equal(right.words.allocate.attempts, 2);
  assert.equal(right.words.allocate.correct, 1);
  assert.equal(Date.parse(right.words.allocate.dueAt) - later(1).getTime(), 86_400_000);
  assert.equal(getStudyQueue(right, "mistakes", later(1)).length, 0);
});

test("scheduled successful reviews advance through 1, 3, 7, 14 and 30 days", () => {
  let progress = createProgress();
  let cursor = now;
  for (const days of [1, 3, 7, 14, 30, 30]) {
    progress = applyAnswer(progress, "allocate", true, cursor);
    assert.equal(Date.parse(progress.words.allocate.dueAt) - cursor.getTime(), days * 86_400_000);
    cursor = new Date(progress.words.allocate.dueAt);
  }
});

test("early practice does not advance the stage or postpone a scheduled review", () => {
  const progress = applyAnswer(createProgress(), "allocate", true, now);
  const repeated = applyAnswer(progress, "allocate", true, later(1));
  assert.equal(repeated.words.allocate.stage, progress.words.allocate.stage);
  assert.equal(repeated.words.allocate.dueAt, progress.words.allocate.dueAt);
});

test("repeating one word counts only once for today's goal", () => {
  let progress = applyAnswer(createProgress(), "allocate", false, now);
  progress = applyAnswer(progress, "allocate", true, later(1));
  progress = applyAnswer(progress, "resilient", true, later(2));
  assert.equal(getProgressStats(progress, later(2)).dailyDone, 2);
  assert.equal(getBookStats(progress, "daily").learned, 2);
});

test("midnight resets the daily total, preserves history and maintains the streak", () => {
  const before = new Date(2026, 11, 12, 23, 59);
  const after = new Date(2026, 11, 13, 0, 1);
  let progress = applyAnswer(createProgress(), "allocate", true, before);
  assert.equal(getProgressStats(progress, after).dailyDone, 0);
  assert.equal(getProgressStats(progress, after).streak, 1);
  progress = applyAnswer(progress, "resilient", true, after);
  assert.equal(getProgressStats(progress, after).streak, 2);
  assert.deepEqual(progress.activity[dateKey(before)], ["allocate"]);
  assert.equal(getProgressStats(progress, new Date(2026, 11, 15)).streak, 0);
});

test("mistake practice contains only mistakes across books; due reviews follow the active book", () => {
  let progress = applyAnswer(createProgress(), "allocate", false, now);
  progress = applyAnswer(progress, "vivid", false, now);
  progress.activeWordbook = "cet4";
  assert.deepEqual(getStudyQueue(progress, "mistakes", now).map((word) => word.id), ["allocate", "vivid"]);
  assert.deepEqual(getStudyQueue(progress, "review", later(10)).map((word) => word.id), ["allocate"]);
});

test("legacy records migrate without inventing dates, counts or streaks", () => {
  const migrated = normalizeProgress({ dailyGoal: 12, dailyDone: 80, streak: 4, activeWordbook: "cet4", learnedIds: ["allocate", "ghost"], mistakeIds: ["resilient"] }, now);
  assert.deepEqual(Object.keys(migrated.words), ["allocate", "resilient"]);
  assert.equal(migrated.words.resilient.mistaken, true);
  assert.equal(migrated.dailyGoal, 12);
  assert.equal(getProgressStats(migrated, now).dailyDone, 0);
  assert.equal(getProgressStats(migrated, now).streak, 0);
});

test("malformed storage is sanitized and cannot inject unknown words or empty active books", () => {
  assert.deepEqual(normalizeProgress(null, now), createProgress());
  const valid = applyAnswer(createProgress(), "allocate", true, now);
  const migrated = normalizeProgress({ ...valid, dailyGoal: -20, activeWordbook: "custom", words: { ...valid.words, ghost: valid.words.allocate, vivid: { dueAt: "broken" } }, activity: { [dateKey(now)]: ["allocate", "allocate", "ghost", null] } }, now);
  assert.equal(migrated.dailyGoal, 1);
  assert.equal(migrated.activeWordbook, "daily");
  assert.deepEqual(Object.keys(migrated.words), ["allocate"]);
  assert.equal(getProgressStats(migrated, now).dailyDone, 1);
});

test("due words come first, fresh words respect the remaining goal, completed plans stay empty", () => {
  let progress = { ...createProgress(), dailyGoal: 2 };
  progress = applyAnswer(progress, "allocate", false, now);
  const queue = getStudyQueue(progress, "learn", later(10));
  assert.deepEqual(queue.map((word) => word.id), ["allocate", "resilient"]);
  progress = applyAnswer(progress, "resilient", true, later(10));
  assert.equal(getStudyQueue(progress, "learn", later(10))[0].id, "allocate");
  progress = applyAnswer(progress, "allocate", true, later(10));
  assert.deepEqual(getStudyQueue(progress, "learn", later(10)), []);
});

test("a serialization round trip preserves answers, activity and review schedules", () => {
  const progress = applyAnswer(createProgress(), "allocate", true, now);
  assert.deepEqual(normalizeProgress(JSON.parse(JSON.stringify(progress)), now), progress);
  assert.equal(applyAnswer(progress, "unknown", true, now), progress);
});
