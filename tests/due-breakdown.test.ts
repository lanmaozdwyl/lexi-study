import assert from "node:assert/strict";
import test from "node:test";
import { applyBookUpdate } from "../lib/book-management.ts";
import { dueBreakdown, nextReviewChange } from "../lib/due-breakdown.ts";
import { applyAnswer, createProgress, getStudyQueue, type StudyProgress } from "../lib/study-engine.ts";
import { reviewPlan } from "../lib/study-insights.ts";
import { applyPlan, defaultPlan } from "../lib/study-planner.ts";
import { addImportedBook } from "../lib/sync-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const noon = new Date(2026, 5, 8, 12);
const earlier = new Date(noon.getTime() - 600_000);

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

test("empty and future-only plans keep both due groups empty until the exact millisecond", () => {
  const empty = { current: [], later: [] };
  assert.deepEqual(check(createProgress()), empty);
  const p = applyAnswer(createProgress(), "allocate", false, earlier);
  const before = new Date(noon.getTime() - 1);
  assert.deepEqual(check(p, before), empty);
  const plan = reviewPlan(p, before);
  assert.deepEqual(plan.days[0].ids, ["allocate"]);
  assert.equal(nextReviewChange(before, plan.next), noon.getTime());
  assert.deepEqual(check(p), { current: ["allocate"], later: [] });
  assert.deepEqual(reviewPlan(p, noon).days[0].ids, []);
});

test("ties keep catalog order and a one-word round advances after a real answer", () => {
  let p = createProgress();
  for (const id of ["vivid", "resilient", "allocate"]) p = applyAnswer(p, id, false, earlier);
  assert.deepEqual(check(p), { current: ["allocate", "resilient", "vivid"], later: [] });
  p = applyPlan(p, { ...defaultPlan, reviewLimit: 1, order: "new-first" }, earlier.toISOString());
  assert.deepEqual(check(p), { current: ["allocate"], later: ["resilient", "vivid"] });
  p = applyAnswer(p, "allocate", true, noon);
  assert.deepEqual(check(p), { current: ["resilient"], later: ["vivid"] });
  assert.deepEqual(reviewPlan(p, noon).days[1].ids, ["allocate"]);
});

test("priority and the round limit come from the planner, even when the daily goal is met", () => {
  let p = applyPlan(createProgress(), { ...defaultPlan, strategy: "priority", reviewLimit: 2 }, earlier.toISOString());
  p.dailyGoal = 1;
  p = applyAnswer(p, "allocate", true, new Date(noon.getTime() - 86_400_000 - 60_000));
  p = applyAnswer(p, "resilient", false, earlier);
  p = applyAnswer(p, "glimpse", false, earlier);
  p = applyAnswer(p, "vivid", false, noon);
  assert.deepEqual(check(p), { current: ["resilient", "glimpse"], later: ["allocate"] });
  const [first, second, last] = reviewPlan(p, noon).due;
  assert.deepEqual(dueBreakdown({ due: [first, first, second, last, last], batch: [first, first, second] }),
    { current: [first.id, second.id], later: [last.id] });
});

test("shared demo words, homographs, archive and restore stay separate from current-book review", () => {
  const csv = "word,meaning,context,distractor1,distractor2,distractor3\nallocate,划拨,We allocate funds.,借用,追加,拒绝";
  const words = previewWordbook(csv).words;
  const book = makeImportedBook("练习", "模板", words, earlier.toISOString());
  const id = book.wordIds[0];
  let p = applyPlan(addImportedBook(createProgress(), book), { ...defaultPlan, reviewLimit: 2 }, earlier.toISOString());
  p.activeWordbook = "cet4";
  for (const word of [id, "allocate", "resilient"]) p = applyAnswer(p, word, false, earlier);
  p.words.unknown = { ...p.words.allocate };
  assert.deepEqual(check(p), { current: ["allocate", "resilient"], later: [id] });
  assert.deepEqual(getStudyQueue(p, "review", noon).map(word => word.id), ["allocate"]);
  const archived = applyBookUpdate(p, { bookId: book.id, archived: true }, noon.toISOString());
  assert.deepEqual(check(archived), { current: ["allocate", "resilient"], later: [] });
  const restored = applyBookUpdate(archived, { bookId: book.id, archived: false }, noon.toISOString());
  assert.deepEqual(check(restored), check(p));
});

test("local midnight refreshes the seven dates on leap day and at the turn of the year", () => {
  for (const [before, key] of [
    [new Date(2024, 1, 28, 23, 59, 59, 999), "2024-02-29"],
    [new Date(2024, 1, 29, 23, 59, 59, 999), "2024-03-01"],
    [new Date(2026, 11, 31, 23, 59, 59, 999), "2027-01-01"],
  ] as const) {
    const p = applyAnswer(createProgress(), "retain", false, before);
    const plan = reviewPlan(p, before);
    assert.equal(plan.days[1].key, key);
    const nextDay = nextReviewChange(before, plan.next);
    assert.equal(nextDay, before.getTime() + 1);
    const after = reviewPlan(p, new Date(nextDay));
    assert.equal(after.days[0].key, key);
    assert.deepEqual(after.days[0].ids, ["retain"]);
    assert.deepEqual(check(p, new Date(nextDay)), { current: [], later: [] });
  }
});

test("23 and 25 hour local days and repeated wall times use absolute due instants", t => {
  const zone = process.env.TZ;
  t.after(() => {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  });
  process.env.TZ = "America/Los_Angeles";
  for (const [start, hours] of [[new Date(2026, 2, 8), 23], [new Date(2026, 10, 1), 25]] as const) {
    assert.equal(nextReviewChange(start, null) - start.getTime(), hours * 3_600_000);
    const p = applyAnswer(createProgress(), "allocate", true, start);
    assert.deepEqual(reviewPlan(p, start).days[hours === 23 ? 1 : 0].ids, ["allocate"]);
  }
  const first = new Date("2026-11-01T01:30:00-07:00");
  const second = new Date("2026-11-01T01:30:00-08:00");
  const p = applyAnswer(createProgress(), "retain", false, new Date(second.getTime() - 600_000));
  assert.deepEqual(check(p, first), { current: [], later: [] });
  assert.equal(nextReviewChange(first, reviewPlan(p, first).next), second.getTime());
  assert.deepEqual(check(p, second), { current: ["retain"], later: [] });
});
