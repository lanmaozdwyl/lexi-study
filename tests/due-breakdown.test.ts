import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { applyBookUpdate } from "../lib/book-management.ts";
import { dueBreakdown, nextReviewChange } from "../lib/due-breakdown.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import { applyAnswer, createProgress, getStudyQueue, type StudyProgress } from "../lib/study-engine.ts";
import { reviewPlan } from "../lib/study-insights.ts";
import { applyPlan, defaultPlan } from "../lib/study-planner.ts";
import { addImportedBook } from "../lib/sync-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const noon = new Date(2026, 5, 8, 12);
const earlier = new Date(noon.getTime() - 600_000);

function loadCet4Slice() {
  const payload = JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet4.json", import.meta.url), "utf8")) as OfficialBookPayload;
  const words = buildOfficialBookWords(payload).slice(0, 12);
  registerLoadedOfficialBook("official-cet4", words);
  return words;
}

function check(progress: StudyProgress, now = noon) {
  const before = structuredClone(progress);
  const plan = reviewPlan(progress, now);
  const groups = dueBreakdown(plan);
  assert.deepEqual(groups.current, getStudyQueue(progress, "review-all", now).map(word => word.id));
  const ids = [...groups.current, ...groups.later];
  assert.deepEqual(ids, plan.due.map(word => word.id));
  const combined = [...ids, ...plan.days.flatMap(day => day.ids)];
  assert.equal(new Set(combined).size, combined.length);
  assert.deepEqual(progress, before);
  return groups;
}

test("empty and future-only plans keep both due groups empty until the exact millisecond", (t) => {
  clearLoadedOfficialCache();
  const [w0] = loadCet4Slice();
  t.after(() => clearLoadedOfficialCache());

  const empty = { current: [], later: [] };
  assert.deepEqual(check(createProgress()), empty);
  const p = applyAnswer(createProgress(), w0.id, false, earlier);
  const before = new Date(noon.getTime() - 1);
  assert.deepEqual(check(p, before), empty);
  const plan = reviewPlan(p, before);
  assert.deepEqual(plan.days[0].ids, [w0.id]);
  assert.equal(nextReviewChange(before, plan.next), noon.getTime());
  assert.deepEqual(check(p), { current: [w0.id], later: [] });
  assert.deepEqual(reviewPlan(p, noon).days[0].ids, []);
});

test("ties keep catalog order and a one-word round advances after a real answer", (t) => {
  clearLoadedOfficialCache();
  const [w0, w1, w2] = loadCet4Slice();
  t.after(() => clearLoadedOfficialCache());

  let p = createProgress();
  for (const id of [w2.id, w1.id, w0.id]) p = applyAnswer(p, id, false, earlier);
  assert.deepEqual(check(p), { current: [w0.id, w1.id, w2.id], later: [] });
  p = applyPlan(p, { ...defaultPlan, reviewLimit: 1, order: "new-first" }, earlier.toISOString());
  assert.deepEqual(check(p), { current: [w0.id], later: [w1.id, w2.id] });
  p = applyAnswer(p, w0.id, true, noon);
  assert.deepEqual(check(p), { current: [w1.id], later: [w2.id] });
  assert.deepEqual(reviewPlan(p, noon).days[1].ids, [w0.id]);
});

test("priority and the round limit come from the planner, even when the daily goal is met", (t) => {
  clearLoadedOfficialCache();
  const [w0, w1, w2, w3] = loadCet4Slice();
  t.after(() => clearLoadedOfficialCache());

  let p = applyPlan(createProgress(), { ...defaultPlan, strategy: "priority", reviewLimit: 2 }, earlier.toISOString());
  p.dailyGoal = 1;
  p = applyAnswer(p, w0.id, true, new Date(noon.getTime() - 86_400_000 - 60_000));
  p = applyAnswer(p, w1.id, false, earlier);
  p = applyAnswer(p, w2.id, false, earlier);
  p = applyAnswer(p, w3.id, false, noon);
  assert.deepEqual(check(p), { current: [w1.id, w2.id], later: [w0.id] });
  const [first, second, last] = reviewPlan(p, noon).due;
  assert.deepEqual(dueBreakdown({ due: [first, first, second, last, last], batch: [first, first, second] }),
    { current: [first.id, second.id], later: [last.id] });
});

test("shared words, homographs, archive and restore stay separate from current-book review", (t) => {
  clearLoadedOfficialCache();
  const cet4 = loadCet4Slice();
  const cet6All = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet6.json", import.meta.url), "utf8")) as OfficialBookPayload);
  registerLoadedOfficialBook("official-cet6", cet6All.slice(0, 60));
  const w0 = cet4[0];
  const w1 = cet6All.slice(0, 60).find((w) => !cet4.some((c) => c.id === w.id))!;
  t.after(() => clearLoadedOfficialCache());

  const csv = "word,meaning,context,distractor1,distractor2,distractor3\nallocate,划拨,We allocate funds.,借用,追加,拒绝";
  const words = previewWordbook(csv).words;
  const book = makeImportedBook("练习", "模板", words, earlier.toISOString());
  const id = book.wordIds[0];
  let p = applyPlan(addImportedBook(createProgress(), book), { ...defaultPlan, reviewLimit: 2 }, earlier.toISOString());
  p.activeWordbook = "official-cet4";
  for (const word of [id, w0.id, w1.id]) p = applyAnswer(p, word, false, earlier);
  p.words.unknown = { ...p.words[w0.id] };
  assert.deepEqual(check(p), { current: [w0.id, w1.id], later: [id] });
  assert.deepEqual(getStudyQueue(p, "review", noon).map(word => word.id), [w0.id]);
  const archived = applyBookUpdate(p, { bookId: book.id, archived: true }, noon.toISOString());
  assert.deepEqual(check(archived), { current: [w0.id, w1.id], later: [] });
  const restored = applyBookUpdate(archived, { bookId: book.id, archived: false }, noon.toISOString());
  assert.deepEqual(check(restored), check(p));
});

test("local midnight refreshes the seven dates on leap day and at the turn of the year", (t) => {
  clearLoadedOfficialCache();
  const [w0] = loadCet4Slice();
  t.after(() => clearLoadedOfficialCache());

  for (const [before, key] of [
    [new Date(2024, 1, 28, 23, 59, 59, 999), "2024-02-29"],
    [new Date(2024, 1, 29, 23, 59, 59, 999), "2024-03-01"],
    [new Date(2026, 11, 31, 23, 59, 59, 999), "2027-01-01"],
  ] as const) {
    const p = applyAnswer(createProgress(), w0.id, false, before);
    const plan = reviewPlan(p, before);
    assert.equal(plan.days[1].key, key);
    const nextDay = nextReviewChange(before, plan.next);
    assert.equal(nextDay, before.getTime() + 1);
    const after = reviewPlan(p, new Date(nextDay));
    assert.equal(after.days[0].key, key);
    assert.deepEqual(after.days[0].ids, [w0.id]);
    assert.deepEqual(check(p, new Date(nextDay)), { current: [], later: [] });
  }
});

test("23 and 25 hour local days and repeated wall times use absolute due instants", (t) => {
  clearLoadedOfficialCache();
  const [w0, w1] = loadCet4Slice();
  t.after(() => clearLoadedOfficialCache());

  const zone = process.env.TZ;
  t.after(() => {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  });
  process.env.TZ = "America/Los_Angeles";
  for (const [start, hours] of [[new Date(2026, 2, 8), 23], [new Date(2026, 10, 1), 25]] as const) {
    assert.equal(nextReviewChange(start, null) - start.getTime(), hours * 3_600_000);
    const p = applyAnswer(createProgress(), w0.id, true, start);
    assert.deepEqual(reviewPlan(p, start).days[hours === 23 ? 1 : 0].ids, [w0.id]);
  }
  const first = new Date("2026-11-01T01:30:00-07:00");
  const second = new Date("2026-11-01T01:30:00-08:00");
  const p = applyAnswer(createProgress(), w1.id, false, new Date(second.getTime() - 600_000));
  assert.deepEqual(check(p, first), { current: [], later: [] });
  assert.equal(nextReviewChange(first, reviewPlan(p, first).next), second.getTime());
  assert.deepEqual(check(p, second), { current: [w1.id], later: [] });
});
