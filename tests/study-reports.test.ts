import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { applyBookUpdate } from "../lib/book-management.ts";
import { officialAnswerIndex } from "../lib/official-catalog.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { applySpelling } from "../lib/spelling-progress.ts";
import { clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import { applyAnswer, createProgress, getStudyQueue, normalizeProgress } from "../lib/study-engine.ts";
import { applyPlan, defaultPlan } from "../lib/study-planner.ts";
import { currentStudyReport, reportHistory } from "../lib/study-reports.ts";
import { addImportedBook, applyPending } from "../lib/sync-engine.ts";
import { applyCollectionUpdate } from "../lib/word-collection.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const now = new Date(2027, 0, 1, 9); // Friday
const at = now.toISOString();
const earlier = new Date(now.getTime() - 10 * 60_000);

function loadOfficialSubset() {
  const words = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet4.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 8);
  registerLoadedOfficialBook("official-cet4", words);
  return words;
}

const book = makeImportedBook("同形词", "自编", previewWordbook(
  "word,meaning,context,distractor1,distractor2,distractor3\nability,划拨,We test ability each year.,归还,通知,取消"
).words, at);

test("empty and undated legacy history never borrow the migration date or default spelling results", (t) => {
  clearLoadedOfficialCache();
  const [w0, w1] = loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

  const empty = createProgress();
  assert.equal(reportHistory(empty, now).latest, "");
  assert.equal(reportHistory(empty, now).week.activeDays, 0);
  const start = currentStudyReport(empty, now);
  assert.deepEqual(start.spelling, { enabled: false, totals: null, missed: 0 });
  assert.equal(start.suggestion.href, "/study");
  assert.equal(start.ratings.unmarked, start.visible);
  const old = normalizeProgress({ learnedIds: [w0.id], mistakeIds: [w1.id] }, now);
  const day = reportHistory(old, now);
  assert.equal(day.undated, 2);
  assert.equal(day.firstRecorded, 0);
  assert.equal(day.week.distinct, 0);
  assert.equal(currentStudyReport(old, now).mistakes, 1);
  const later = reportHistory(applyAnswer(old, w1.id, true, now), now);
  assert.equal(later.undated, 1);
  assert.equal(later.firstRecorded, 1);
});

test("one wordId shared across books and repeated in a day counts once, same spelling in a different context stays separate", (t) => {
  clearLoadedOfficialCache();
  const cet4 = loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

  const wAbility = cet4.find((w) => w.id === "dict-ability") ?? cet4[0];
  let p = applyAnswer(createProgress(), wAbility.id, false, now);
  p = applyAnswer({ ...p, activeWordbook: "official-cet4" }, wAbility.id, true, now);
  p = addImportedBook(p, book);
  p = applyAnswer(p, book.wordIds[0], true, now);
  const snapshot = structuredClone(p);
  const history = reportHistory(p, now);
  assert.equal(p.words[wAbility.id].attempts, 2);
  assert.equal(history.week.distinct, 2);
  assert.equal(history.week.repeated, 0);
  assert.equal(history.previous.distinct, 0);
  assert.equal(history.firstRecorded, 2);
  assert.equal(history.entries.filter(w => w.word === wAbility.word).length, 1);
  assert.equal(new Set(history.entries.map(w => w.id)).size, 2);
  currentStudyReport(p, now);
  assert.deepEqual(p, snapshot);
});

test("unfinished week compares Monday through today on both sides, across December and January", (t) => {
  clearLoadedOfficialCache();
  const [w0, w1, w2, w3, w4, w5] = loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

  const p = createProgress();
  p.activity = {
    "2026-12-20": [w1.id], "2026-12-21": [w0.id], "2026-12-25": [w0.id, w2.id],
    "2026-12-26": [w1.id], "2026-12-27": [w3.id], "2026-12-28": [w0.id, w0.id],
    "2026-12-30": [w1.id], "2027-01-01": [w0.id, w1.id, w4.id], "2027-01-02": [w5.id],
  };
  const data = reportHistory(p, now, "2026-12-28");
  assert.deepEqual(data.week, { start: "2026-12-28", through: "2027-01-01", end: "2027-01-03", distinct: 3, activeDays: 3, repeated: 2 });
  assert.deepEqual(data.previous, { start: "2026-12-21", through: "2026-12-25", distinct: 2, activeDays: 2, repeated: 1 });
  assert.deepEqual(data.days.map(d => d.count), [1, 0, 1, 0, 3, null, null]);
  assert.deepEqual(data.days.map(d => d.prior), [1, 0, 0, 0, 2, null, null]);
  assert.equal(data.firstRecorded, 0);
  assert.equal(data.latest, "2027-01-01");
  assert.equal(data.nextWeek, null);
  const today = reportHistory(p, now);
  assert.equal(today.firstRecorded, 1);
  assert.equal(today.previousDay, "2026-12-31");
  assert.equal(today.nextDay, null);
  assert.equal(today.previousWeek, "2026-12-25");
  const past = reportHistory(p, now, "2026-12-27");
  assert.equal(past.week.through, "2026-12-27");
  assert.equal(past.previous.through, "2026-12-20");
  assert.equal(past.week.distinct, 4);
  assert.equal(past.nextWeek, "2027-01-01");
  assert.equal(past.nextDay, "2026-12-28");
});

test("Monday starts a fresh period, Sunday ends it, invalid and future selections fall back to today", (t) => {
  clearLoadedOfficialCache();
  const [w0] = loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

  const p = applyAnswer(createProgress(), w0.id, true, now, "2027-01-03");
  const monday = new Date(2027, 0, 4, 0, 0);
  for (const day of ["2027-01-05", "2026-02-29", "2027-01-32", "garbage", ""]) {
    const history = reportHistory(p, monday, day);
    assert.equal(history.key, "2027-01-04");
    assert.equal(history.week.activeDays, 0);
    assert.equal(history.previous.activeDays, 0);
    assert.equal(history.days.filter(d => d.count === null).length, 6);
    assert.equal(reportHistory(p, monday, history.previousDay).week.activeDays, 1);
  }
  assert.equal(reportHistory(p, now, "2024-03-01").previousDay, "2024-02-29");
});

test("spring-forward and fall-back use local calendar days even at midnight and 23:59", (t) => {
  clearLoadedOfficialCache();
  const [w0] = loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

  const saved = process.env.TZ;
  try {
    process.env.TZ = "America/Los_Angeles";
    for (const [date, start, end] of [
      [new Date(2026, 2, 8, 0, 1), "2026-03-02", "2026-03-08"],
      [new Date(2026, 10, 1, 23, 59), "2026-10-26", "2026-11-01"],
    ] as const) {
      const p = applyAnswer(createProgress(), w0.id, true, date);
      const data = reportHistory(p, date);
      assert.equal(data.week.start, start);
      assert.equal(data.week.end, end);
      assert.equal(data.days[6].count, 1);
      assert.equal(new Set(data.days.map(d => d.key)).size, 7);
      assert.equal(reportHistory(p, date, data.previousDay).nextDay, end);
    }
  } finally {
    if (saved === undefined) delete process.env.TZ;
    else process.env.TZ = saved;
  }
});

test("same instant answered on two devices retains both original local dates after a timezone change", (t) => {
  clearLoadedOfficialCache();
  const [w0] = loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

  const answer = { type: "answer", wordId: w0.id, choiceIndex: officialAnswerIndex(w0.id), at: "2026-12-31T17:00:00.000Z" } as const;
  const p = applyPending(createProgress(), [
    { ...answer, id: "east", timezone: "Asia/Shanghai" },
    { ...answer, id: "west", timezone: "America/Los_Angeles" },
  ]);
  const data = reportHistory(p, now);
  assert.equal(data.week.activeDays, 2);
  assert.equal(data.week.distinct, 1);
  assert.equal(data.week.repeated, 1);
  assert.equal(data.firstRecorded, 0);
  assert.equal(reportHistory(p, now, "2026-12-31").firstRecorded, 1);
});

test("archive keeps history and cumulative spelling but removes current marks, practice and suggestions until restored", (t) => {
  clearLoadedOfficialCache();
  loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

  const wordId = book.wordIds[0];
  let p = applyAnswer(addImportedBook(createProgress(), book), wordId, false, earlier);
  p = applyCollectionUpdate(p, { wordId, field: "favorite", value: true, at });
  p = applyCollectionUpdate(p, { wordId, field: "familiarity", value: "unknown", at });
  p = applySpelling(applySpelling(p, { enabled: true }, at), { wordId, outcome: "wrong", retry: false }, at);
  const before = currentStudyReport(p, now);
  assert.deepEqual([before.due, before.mistakes, before.ratings.unknown, before.favorites, before.spelling.missed], [1, 1, 1, 1, 1]);
  const archived = applyBookUpdate(p, { bookId: book.id, archived: true }, at);
  const history = reportHistory(archived, now);
  assert.equal(history.entries[0].archived, true);
  assert.equal(history.week.distinct, 1);
  const after = currentStudyReport(archived, now);
  assert.deepEqual([after.due, after.mistakes, after.ratings.unknown, after.favorites, after.spelling.missed], [0, 0, 0, 0, 0]);
  assert.equal(after.spelling.totals?.first.wrong, 1);
  assert.equal(after.suggestion.href, "/study");
  const restored = applyBookUpdate(archived, { bookId: book.id, archived: false }, at);
  assert.deepEqual(currentStudyReport(restored, now), before);
  assert.equal(reportHistory(restored, now).entries[0].archived, false);
});

test("suggestions independently follow the current due batch, mistakes, spelling, ratings and favorites", (t) => {
  clearLoadedOfficialCache();
  const [w0, w1, w2] = loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

  let p = applyCollectionUpdate(createProgress(), { wordId: w1.id, field: "favorite", value: true, at });
  assert.equal(currentStudyReport(p, now).suggestion.href, "/collection");
  p = applyCollectionUpdate(p, { wordId: w0.id, field: "familiarity", value: "unsure", at });
  assert.equal(currentStudyReport(p, now).suggestion.href, "/words/" + w0.id);
  p = applyCollectionUpdate(p, { wordId: w2.id, field: "familiarity", value: "unknown", at });
  assert.equal(currentStudyReport(p, now).suggestion.href, "/words/" + w2.id);
  p = applySpelling(p, { enabled: true }, at);
  assert.equal(currentStudyReport(p, now).spelling.totals, null);
  p = applySpelling(p, { wordId: w1.id, outcome: "shown", retry: false }, at);
  p = applySpelling(p, { enabled: false }, at);
  const saved = currentStudyReport(p, now);
  assert.equal(saved.spelling.enabled, false);
  assert.equal(saved.spelling.totals?.revealed, 1);
  assert.equal(saved.spelling.totals?.accuracy, null);
  assert.equal(saved.suggestion.href, "/stats#spelling");
  p = applyAnswer(p, w1.id, false, now);
  assert.equal(currentStudyReport(p, now).suggestion.href, "/mistakes");
  p = applyAnswer(applyAnswer(p, w2.id, false, earlier), w0.id, false, earlier);
  p = applyPlan(p, { ...defaultPlan, reviewLimit: 1 }, at);
  const due = currentStudyReport(p, now);
  assert.equal(due.due, 2);
  assert.equal(due.mistakes, 3);
  assert.equal(due.suggestion.href, "/study?mode=review-all");
  assert.equal(due.suggestion.label, "跨词书复习 " + getStudyQueue(p, "review-all", now).length + " 词");
});

test("no actionable reviews and no new allowance or remaining words lead to calendar or books", () => {
  const p = applyPlan(createProgress(), { ...defaultPlan, newLimit: 0 }, at);
  assert.equal(currentStudyReport(p, now).suggestion.href, "/stats");
  const complete = applyAnswer(addImportedBook(createProgress(), book), book.wordIds[0], true, now);
  assert.equal(currentStudyReport(complete, now).suggestion.href, "/wordbooks");
});
