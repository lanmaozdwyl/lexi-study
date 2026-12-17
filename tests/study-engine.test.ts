import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DEFAULT_OFFICIAL_BOOK } from "../lib/official-catalog.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import { applyAnswer, createProgress, dateKey, getBookStats, getProgressStats, getStudyQueue, normalizeProgress } from "../lib/study-engine.ts";

const now = new Date("2026-12-12T12:00:00-08:00");
const later = (minutes: number) => new Date(now.getTime() + minutes * 60_000);

function loadOfficialPair() {
  const cet4 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet4.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 8);
  const cet6 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet6.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 8);
  registerLoadedOfficialBook("official-cet4", cet4);
  registerLoadedOfficialBook("official-cet6", cet6);
  const cet6Only = cet6.find((w) => !cet4.some((c) => c.id === w.id)) ?? cet6[0];
  return { cet4, cet6, cet6Only };
}

test("new accounts start with real zero statistics and only their book's words", (t) => {
  clearLoadedOfficialCache();
  const { cet6 } = loadOfficialPair();
  t.after(() => clearLoadedOfficialCache());

  const progress = { ...createProgress(), activeWordbook: "official-cet6" };
  const stats = getProgressStats(progress, now);
  assert.equal(stats.dailyDone, 0);
  assert.equal(stats.streak, 0);
  assert.equal(stats.dueToday, 0);
  assert.equal(stats.week.reduce((sum, day) => sum + day.value, 0), 0);
  assert.deepEqual(getStudyQueue(progress, "learn", now).map((word) => word.id), cet6.map((w) => w.id));
});

test("a wrong answer goes to mistakes immediately and becomes due in ten minutes", (t) => {
  clearLoadedOfficialCache();
  const { cet4 } = loadOfficialPair();
  t.after(() => clearLoadedOfficialCache());

  const w0 = cet4[0].id;
  const progress = applyAnswer(createProgress(), w0, false, now);
  assert.deepEqual(getProgressStats(progress, now).mistakeIds, [w0]);
  assert.equal(getStudyQueue(progress, "review", later(9)).length, 0);
  assert.deepEqual(getStudyQueue(progress, "review", later(10)).map((word) => word.id), [w0]);
});

test("correctly retrying a mistake clears it and schedules tomorrow", (t) => {
  clearLoadedOfficialCache();
  const { cet4 } = loadOfficialPair();
  t.after(() => clearLoadedOfficialCache());

  const w0 = cet4[0].id;
  const wrong = applyAnswer(createProgress(), w0, false, now);
  const right = applyAnswer(wrong, w0, true, later(1));
  assert.equal(right.words[w0].stage, 1);
  assert.equal(right.words[w0].attempts, 2);
  assert.equal(right.words[w0].correct, 1);
  assert.equal(Date.parse(right.words[w0].dueAt) - later(1).getTime(), 86_400_000);
  assert.equal(getStudyQueue(right, "mistakes", later(1)).length, 0);
});

test("scheduled successful reviews expand intervals adaptively up to cap", () => {
  let progress = createProgress();
  let cursor = now;
  let prevDelta = 0;
  for (let i = 0; i < 6; i++) {
    progress = applyAnswer(progress, "dict-allocate", true, cursor);
    const delta = Date.parse(progress.words["dict-allocate"].dueAt) - cursor.getTime();
    assert.ok(delta >= prevDelta && delta >= 86_400_000);
    prevDelta = delta;
    cursor = new Date(progress.words["dict-allocate"].dueAt);
  }
  assert.ok(prevDelta >= 30 * 86_400_000);
});

test("early practice does not advance the stage or postpone a scheduled review", () => {
  const progress = applyAnswer(createProgress(), "dict-allocate", true, now);
  const repeated = applyAnswer(progress, "dict-allocate", true, later(1));
  assert.equal(repeated.words["dict-allocate"].stage, progress.words["dict-allocate"].stage);
  assert.equal(repeated.words["dict-allocate"].dueAt, progress.words["dict-allocate"].dueAt);
});

test("repeating one word counts only once for today's goal", (t) => {
  clearLoadedOfficialCache();
  const { cet4 } = loadOfficialPair();
  t.after(() => clearLoadedOfficialCache());

  let progress = applyAnswer(createProgress(), cet4[0].id, false, now);
  progress = applyAnswer(progress, cet4[0].id, true, later(1));
  progress = applyAnswer(progress, cet4[1].id, true, later(2));
  assert.equal(getProgressStats(progress, later(2)).dailyDone, 2);
  assert.equal(getBookStats(progress, "official-cet4").learned, 2);
});

test("midnight resets the daily total, preserves history and maintains the streak", () => {
  const before = new Date(2026, 11, 12, 23, 59);
  const after = new Date(2026, 11, 13, 0, 1);
  let progress = applyAnswer(createProgress(), "dict-allocate", true, before);
  assert.equal(getProgressStats(progress, after).dailyDone, 0);
  assert.equal(getProgressStats(progress, after).streak, 1);
  progress = applyAnswer(progress, "dict-resilient", true, after);
  assert.equal(getProgressStats(progress, after).streak, 2);
  assert.deepEqual(progress.activity[dateKey(before)], ["dict-allocate"]);
  assert.equal(getProgressStats(progress, new Date(2026, 11, 15)).streak, 0);
});

test("mistake practice contains only mistakes across books; due reviews follow the active book", (t) => {
  clearLoadedOfficialCache();
  const { cet4, cet6Only } = loadOfficialPair();
  t.after(() => clearLoadedOfficialCache());

  let progress = applyAnswer(createProgress(), cet4[0].id, false, now);
  progress = applyAnswer(progress, cet6Only.id, false, now);
  progress.activeWordbook = "official-cet4";
  assert.deepEqual(getStudyQueue(progress, "mistakes", now).map((word) => word.id), [cet4[0].id, cet6Only.id]);
  assert.deepEqual(getStudyQueue(progress, "review", later(10)).map((word) => word.id), [cet4[0].id]);
});

test("legacy records migrate without inventing dates, counts or streaks", () => {
  const migrated = normalizeProgress(
    { dailyGoal: 12, dailyDone: 80, streak: 4, activeWordbook: "cet4", learnedIds: ["dict-allocate", "ghost"], mistakeIds: ["dict-resilient"] },
    now,
  );
  assert.equal(migrated.activeWordbook, "official-cet4");
  assert.deepEqual(Object.keys(migrated.words), ["dict-allocate", "dict-resilient"]);
  assert.equal(migrated.words["dict-resilient"].mistaken, true);
  assert.equal(migrated.dailyGoal, 12);
  assert.equal(getProgressStats(migrated, now).dailyDone, 0);
  assert.equal(getProgressStats(migrated, now).streak, 0);
});

test("malformed storage is sanitized and cannot inject unknown words or empty active books", () => {
  assert.deepEqual(normalizeProgress(null, now), createProgress());
  const valid = applyAnswer(createProgress(), "dict-allocate", true, now);
  const migrated = normalizeProgress({
    ...valid,
    dailyGoal: -20,
    activeWordbook: "custom",
    words: { ...valid.words, ghost: valid.words["dict-allocate"], "dict-vivid": { dueAt: "broken" } },
    activity: { [dateKey(now)]: ["dict-allocate", "dict-allocate", "ghost", null] },
  }, now);
  assert.equal(migrated.dailyGoal, 1);
  assert.equal(migrated.activeWordbook, DEFAULT_OFFICIAL_BOOK);
  assert.deepEqual(Object.keys(migrated.words), ["dict-allocate"]);
  assert.equal(getProgressStats(migrated, now).dailyDone, 1);
});

test("due words come first, fresh words respect the remaining goal, completed plans stay empty", (t) => {
  clearLoadedOfficialCache();
  const { cet4 } = loadOfficialPair();
  t.after(() => clearLoadedOfficialCache());

  let progress = { ...createProgress(), dailyGoal: 2 };
  progress = applyAnswer(progress, cet4[0].id, false, now);
  const queue = getStudyQueue(progress, "learn", later(10));
  assert.deepEqual(queue.map((word) => word.id), [cet4[0].id, cet4[1].id]);
  progress = applyAnswer(progress, cet4[1].id, true, later(10));
  assert.equal(getStudyQueue(progress, "learn", later(10))[0].id, cet4[0].id);
  progress = applyAnswer(progress, cet4[0].id, true, later(10));
  assert.deepEqual(getStudyQueue(progress, "learn", later(10)), []);
});

test("a serialization round trip preserves answers, activity and review schedules", () => {
  const progress = applyAnswer(createProgress(), "dict-allocate", true, now);
  assert.deepEqual(normalizeProgress(JSON.parse(JSON.stringify(progress)), now), progress);
  assert.equal(applyAnswer(progress, "unknown", true, now), progress);
});
