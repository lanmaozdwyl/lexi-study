import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import { applyAnswer, createProgress, dateKey, getProgressStats, getStudyQueue, normalizeProgress, type StudyProgress } from "../lib/study-engine.ts";
import { applyPlan, defaultPlan, newWordsOn, type PlanSettings } from "../lib/study-planner.ts";
import { reviewPlan, studyAction } from "../lib/study-insights.ts";
import { applyBookUpdate } from "../lib/book-management.ts";
import { addImportedBook } from "../lib/sync-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";
import { DEFAULT_STUDY_DECK_SETTINGS } from "../lib/study-deck.ts";

const now = new Date(2026, 5, 2, 12);
const earlier = new Date(2026, 4, 31, 12);
function planned(p: StudyProgress, settings: Partial<PlanSettings> = {}) {
  return applyPlan(p, { ...defaultPlan, ...settings }, now.toISOString());
}

function loadOfficialSubset() {
  const allCet4 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet4.json", import.meta.url), "utf8")) as OfficialBookPayload);
  const allCet6 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet6.json", import.meta.url), "utf8")) as OfficialBookPayload);
  const cet6Ids = new Set(allCet6.map((w) => w.id));
  const cet4Ids = new Set(allCet4.map((w) => w.id));
  const cet4Only = allCet4.find((w) => !cet6Ids.has(w.id))!;
  const cet6Only = allCet6.find((w) => !cet4Ids.has(w.id))!;
  const cet4 = [cet4Only, ...allCet4.filter((w) => w.id !== cet4Only.id).slice(0, 7)];
  const cet6 = [cet6Only, ...allCet6.filter((w) => w.id !== cet6Only.id).slice(0, 7)];
  registerLoadedOfficialBook("official-cet4", cet4);
  registerLoadedOfficialBook("official-cet6", cet6);
  return { cet4, cet6, cet4Only, cet6Only };
}

function backlog(count = 6) {
  let p = createProgress();
  p.dailyGoal = count;
  for (const word of getStudyQueue(p, "learn", earlier)) p = applyAnswer(p, word.id, true, earlier);
  p.dailyGoal = 6;
  return p;
}

test("overnight recall selects 0/1/3 of four eligible words and shares cross-book order and cap", t => {
  clearLoadedOfficialCache();
  const { cet4, cet6 } = loadOfficialSubset();
  t.after(clearLoadedOfficialCache);
  let p = createProgress();
  assert.equal(getStudyQueue(p, "review-overnight", now).length, 0);
  for (const [i, word] of cet4.slice(0, 4).entries()) {
    p = applyAnswer(p, word.id, false, new Date(earlier.getTime() + i * 60_000));
    assert.equal(getStudyQueue(p, "review-overnight", now).length, Math.min(i + 1, 3));
  }
  // A shared word must not consume two slots before the batch is capped.
  registerLoadedOfficialBook("official-cet6", [cet4[0], ...cet6]);
  const ids = (mode: "review-all" | "review-overnight", value = p) => getStudyQueue(value, mode, now).map(w => w.id);
  assert.equal(new Set(ids("review-all")).size, 4);
  assert.deepEqual(ids("review-overnight"), cet4.slice(0, 3).map(w => w.id));
  p.words[cet4[0].id].mistaken = false;
  p = planned(p, { reviewLimit: 2, strategy: "priority" });
  assert.deepEqual(ids("review-overnight"), ids("review-all").filter(id => p.words[id].mistaken).slice(0, 3));
  p = planned(p, { reviewLimit: 1 });
  assert.deepEqual(ids("review-overnight"), [], "do not search outside the capped batch to fill slots");
});

test("overnight recall honors local midnight and the actual ten-minute due instant", t => {
  clearLoadedOfficialCache();
  const { cet4 } = loadOfficialSubset();
  t.after(clearLoadedOfficialCache);
  const wrongAt = new Date(2026, 5, 2, 23, 58);
  let p = applyAnswer(createProgress(), cet4[0].id, false, wrongAt);
  assert.equal(p.words[cet4[0].id].dueAt, new Date(2026, 5, 3, 0, 8).toISOString());
  assert.equal(getStudyQueue(p, "review-overnight", new Date(2026, 5, 3, 0, 7)).length, 0);
  assert.equal(getStudyQueue(p, "review-overnight", new Date(2026, 5, 3, 0, 8)).length, 1);
  p = applyAnswer(p, cet4[0].id, false, new Date(2026, 5, 3, 0, 8));
  assert.equal(getStudyQueue(p, "review-overnight", new Date(2026, 5, 3, 0, 18)).length, 0);
  // Activity blocks same-day repeats even when the imported latest timestamp is stale.
  p.words[cet4[0].id].lastAnsweredAt = wrongAt.toISOString();
  assert.equal(getStudyQueue(p, "review-overnight", new Date(2026, 5, 3, 0, 18)).length, 0);
});

test("overnight recall excludes manual removals and archive-only words without changing progress", t => {
  clearLoadedOfficialCache();
  const { cet4 } = loadOfficialSubset();
  t.after(clearLoadedOfficialCache);
  const csv = readFileSync(new URL("../public/templates/wordbook-template.csv", import.meta.url), "utf8");
  const book = makeImportedBook("归档隔日", "模板", previewWordbook(csv).words, earlier.toISOString());
  let p = addImportedBook(createProgress(), book);
  for (const id of [book.wordIds[0], cet4[0].id, cet4[1].id]) p = applyAnswer(p, id, false, earlier);
  p = applyBookUpdate(p, { bookId: book.id, archived: true }, now.toISOString());
  const before = structuredClone(p);
  const result = getStudyQueue(p, "review-overnight", now, {
    settings: { ...DEFAULT_STUDY_DECK_SETTINGS, excludedWordIds: [cet4[0].id] },
  });
  assert.deepEqual(result.map(w => w.id), [cet4[1].id]);
  assert.deepEqual(p, before);
});

test("optional plans preserve v2, 0.8 mixed capacity, all reviews and five-word extras", (t) => {
  clearLoadedOfficialCache();
  loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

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

test("daily new allowance counts first active date only, across books, repeats, midnight and goal edits", (t) => {
  clearLoadedOfficialCache();
  const { cet4, cet6, cet6Only } = loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

  let p = planned(applyAnswer(createProgress(), cet4[0].id, true, earlier), { newLimit: 2 });
  p = applyAnswer(p, cet4[0].id, true, now);
  p = applyAnswer(p, cet6Only.id, false, now);
  p = applyAnswer(p, cet6Only.id, true, now);
  assert.equal(newWordsOn(p, dateKey(now)), 1);
  p.activeWordbook = "official-cet6";
  p.dailyGoal = 1;
  assert.equal(getStudyQueue(p, "learn", now).length, 0);
  assert.equal(getStudyQueue(p, "extra", now).length, 1);
  p.dailyGoal = 100;
  const expectedNext = cet6.find((w) => !p.words[w.id])!;
  assert.equal(studyAction(p, now).queue[0].id, expectedNext.id);
  p = applyAnswer(p, expectedNext.id, true, now);
  assert.equal(getStudyQueue(p, "extra", now).length, 0);
  assert.equal(getStudyQueue(p, "learn", now).length, 0);
  const tomorrow = new Date(2026, 5, 3, 0, 0);
  assert.equal(newWordsOn(p, dateKey(tomorrow)), 0);
  assert.equal(getStudyQueue(p, "learn", tomorrow).length, 2);
  assert.equal(getStudyQueue(planned(createProgress(), { newLimit: 0 }), "extra", now).length, 0);
});

test("a per-round limit never hides due words, including after meeting the goal or choosing new first", (t) => {
  clearLoadedOfficialCache();
  loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

  const old = { ...backlog(8), dailyGoal: 2 };
  const allDue = reviewPlan(old, now).due.map((w) => w.id);
  assert.equal(allDue.length, 8);
  // 2 unlearned slots aren't present because backlog has 8/8, so make subset fresh on 6 words:
  const sixBacklog = { ...old };
  const ids = Object.keys(sixBacklog.words);
  const freshTwo = ids.slice(6);
  for (const fid of freshTwo) delete sixBacklog.words[fid];

  const p = planned(sixBacklog, { reviewLimit: 1, order: "new-first" });
  assert.deepEqual(studyAction(p, now).queue.map(w => w.id), freshTwo);
  assert.deepEqual(studyAction(planned(sixBacklog, { reviewLimit: 1 }), now).queue.map(w => w.id), [ids[0], freshTwo[0]]);
  let cur = p;
  for (const word of studyAction(cur, now).queue) cur = applyAnswer(cur, word.id, true, now);
  assert.equal(studyAction(cur, now).queue.length, 1);
  const seen = new Set<string>();
  for (let left = 6; left; left--) {
    assert.equal(getProgressStats(cur, now).dueToday, left);
    assert.equal(reviewPlan(cur, now).due.length, left);
    const batch = getStudyQueue(cur, "review-all", now);
    assert.deepEqual(reviewPlan(cur, now).batch, batch);
    assert.equal(batch.length, 1);
    seen.add(batch[0].id);
    cur = applyAnswer(cur, batch[0].id, true, now);
  }
  assert.equal(seen.size, 6);
  assert.equal(reviewPlan(cur, now).due.length, 0);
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

test("opt-in priority changes only the order and batch, default remains chronological", (t) => {
  clearLoadedOfficialCache();
  const { cet4 } = loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

  const p = backlog(8);
  const ids = cet4.map((w) => w.id);
  function set(id: string, overdue: number, attempts: number, mistaken = false) {
    Object.assign(p.words[id], { dueAt: new Date(now.getTime() - overdue * 60_000).toISOString(), attempts, mistaken });
  }
  set(ids[0], 180, 6);
  set(ids[1], 35, 4);
  set(ids[2], 25, 2);
  set(ids[3], 10, 4, true);
  set(ids[4], 0, 7);
  set(ids[5], -1, 1, true);
  set(ids[6], -2, 1, false);
  set(ids[7], -3, 1, false);
  const before = structuredClone(p);
  const smart = planned(p, { strategy: "priority", reviewLimit: 2 });
  assert.deepEqual(reviewPlan(p, now).due.map(w => w.id), [ids[0], ids[1], ids[2], ids[3], ids[4]]);
  assert.deepEqual(reviewPlan(smart, now).due.map(w => w.id), [ids[0], ids[3], ids[2], ids[1], ids[4]]);
  for (const mode of ["learn", "review", "review-all"] as const) {
    assert.deepEqual(getStudyQueue(smart, mode, now).slice(0, 2).map(w => w.id), [ids[0], ids[3]]);
  }
  assert.deepEqual(smart.words, before.words);
  assert.deepEqual(p, before);
});

test("bounded boost, equal score and future eligibility respect actual due dates", (t) => {
  clearLoadedOfficialCache();
  const { cet4 } = loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

  const [w0, w1] = cet4;
  let p = planned(createProgress(), { strategy: "priority", reviewLimit: 1 });
  p = applyAnswer(p, w0.id, true, earlier);
  p.words[w0.id].attempts = 5;
  p.words[w0.id].dueAt = new Date(now.getTime() - 75 * 60_000).toISOString();
  p = applyAnswer(p, w1.id, false, new Date(now.getTime() - 10 * 60_000));
  assert.equal(getStudyQueue(p, "review", now)[0].id, w0.id);
  p = applyAnswer(p, w0.id, true, now);
  assert.equal(getStudyQueue(p, "review", now)[0].id, w1.id);
  assert.equal(getStudyQueue(p, "review", new Date(now.getTime() - 1)).length, 0);
  const early = applyAnswer(p, w0.id, true, new Date(now.getTime() + 10_000));
  assert.equal(early.words[w0.id].dueAt, p.words[w0.id].dueAt);
});

test("when the new allowance is exhausted, due reviews from other books stay reachable", (t) => {
  clearLoadedOfficialCache();
  const { cet4Only } = loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

  const p = planned(applyAnswer(createProgress(), cet4Only.id, false, earlier), { newLimit: 0 });
  p.activeWordbook = "official-cet6";
  assert.equal(studyAction(p, now).href, "/study?mode=review-all");
  assert.deepEqual(getStudyQueue(p, "review-all", now).map(word => word.id), [cet4Only.id]);
  assert.equal(studyAction(applyAnswer(p, cet4Only.id, true, now), now).href, "/stats");
});
