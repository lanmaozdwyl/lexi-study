import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { applyBookUpdate } from "../lib/book-management.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { reportOverlap } from "../lib/report-overlap.ts";
import { clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import { applyAnswer, createProgress, normalizeProgress, type StudyProgress } from "../lib/study-engine.ts";
import { reportHistory } from "../lib/study-reports.ts";
import { addImportedBook } from "../lib/sync-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const now = new Date(2025, 0, 1, 12); // Wednesday
const at = now.toISOString();

function loadOfficial() {
  const words = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet4.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 8);
  registerLoadedOfficialBook("official-cet4", words);
  return words;
}

function check(progress: StudyProgress, expected: string[][], date = now, selected = "") {
  const snapshot = structuredClone(progress);
  const history = reportHistory(progress, date, selected);
  const overlap = reportOverlap(progress, history);
  const { both, previousOnly, weekOnly, total } = overlap;
  const groups = [both, previousOnly, weekOnly].map(group => group.map(word => word.id));
  assert.deepEqual(groups, expected);
  assert.equal(both.length + previousOnly.length, history.previous.distinct);
  assert.equal(both.length + weekOnly.length, history.week.distinct);
  assert.equal(total, groups.flat().length);
  assert.equal(total, new Set(groups.flat()).size);
  assert.deepEqual(progress, snapshot);
  return { ...overlap, history };
}

test("partial overlap across New Year stops both weeks on Wednesday, even when Monday is selected", (t) => {
  clearLoadedOfficialCache();
  const [w0, w1, w2, w3, w4] = loadOfficial();
  t.after(() => clearLoadedOfficialCache());

  const p = createProgress();
  p.activity = {
    "2024-12-22": [w3.id], "2024-12-23": [w1.id, w0.id, w0.id],
    "2024-12-25": [w0.id], "2024-12-26": [w2.id, w4.id],
    "2024-12-30": [w2.id], "2024-12-31": [w0.id, w0.id],
    "2025-01-01": [w0.id, w2.id], "2025-01-02": [w1.id],
  };
  const { history } = check(p, [[w0.id], [w1.id], [w2.id]], now, "2024-12-30");
  assert.equal(history.previous.through, "2024-12-25");
  assert.equal(history.week.through, "2025-01-01");
  check(p, [[], [w3.id], [w1.id, w0.id, w2.id, w4.id]], now, "2024-12-24");
});

test("Monday compares one day, with no overlap, either side missing or both weeks empty", (t) => {
  clearLoadedOfficialCache();
  const [w0, w1, w2, w3, w4] = loadOfficial();
  t.after(() => clearLoadedOfficialCache());

  const monday = new Date(2025, 0, 6, 0, 1);
  const p = createProgress();
  p.activity = { "2024-12-31": [w2.id], "2025-01-05": [w4.id], "2025-01-07": [w3.id] };
  check(p, [[], [], []], monday);
  p.activity["2024-12-30"] = [w0.id];
  check(p, [[], [w0.id], []], monday);
  p.activity["2025-01-06"] = [w1.id];
  check(p, [[], [w0.id], [w1.id]], monday);
  delete p.activity["2024-12-30"];
  check(p, [[], [], [w1.id]], monday);
});

test("complete weeks include leap day and Sunday but ignore invalid dates and undated legacy schedules", (t) => {
  clearLoadedOfficialCache();
  const [w0, w1, w2, w3, w4] = loadOfficial();
  t.after(() => clearLoadedOfficialCache());

  const p = normalizeProgress({ learnedIds: [w3.id], mistakeIds: [w1.id] }, now);
  assert.equal(check(p, [[], [], []]).history.undated, 2);
  p.activity = {
    "2024-02-19": [w0.id], "2024-02-25": [w2.id],
    "2024-02-29": [w2.id, w0.id], "2024-02-30": [w3.id], "2024-03-03": [w4.id],
  };
  const { history } = check(p, [[w0.id, w2.id], [], [w4.id]], now, "2024-02-26");
  assert.equal(history.week.through, "2024-03-03");
  assert.equal(history.undated, 2);
});

test("the same instant switches week in another timezone without moving recorded dates", (t) => {
  clearLoadedOfficialCache();
  const [w0, w1, , w3, w4] = loadOfficial();
  t.after(() => clearLoadedOfficialCache());

  const saved = process.env.TZ;
  const instant = new Date("2024-03-10T18:00:00Z");
  const p = createProgress();
  p.activity = { "2024-02-29": [w0.id], "2024-03-04": [w3.id], "2024-03-10": [w1.id], "2024-03-11": [w3.id] };
  try {
    process.env.TZ = "America/Los_Angeles";
    assert.equal(check(p, [[], [w0.id], [w3.id, w1.id]], instant).history.today, "2024-03-10");
    process.env.TZ = "Asia/Shanghai";
    assert.equal(check(p, [[w3.id], [], []], instant).history.today, "2024-03-11");
    process.env.TZ = "America/Los_Angeles";
    p.activity = { "2024-10-27": [w4.id], "2024-11-03": [w4.id] };
    check(p, [[w4.id], [], []], new Date(2024, 10, 3, 23, 59));
  } finally {
    if (saved === undefined) delete process.env.TZ;
    else process.env.TZ = saved;
  }
});

test("full overlap counts shared IDs once, separates homographs, and withholds archived and unknown details", (t) => {
  clearLoadedOfficialCache();
  const [w0] = loadOfficial();
  t.after(() => clearLoadedOfficialCache());

  const book = makeImportedBook("同形词", "自编", previewWordbook(
    `word,meaning,context,distractor1,distractor2,distractor3\n${w0.word},划拨,We test ${w0.word} for travel.,归还,通知,取消`
  ).words, at);
  const id = book.wordIds[0];
  let p = applyAnswer(createProgress(), w0.id, false, now);
  p = applyAnswer({ ...p, activeWordbook: "official-cet4" }, w0.id, true, now);
  p = applyAnswer(addImportedBook(p, book), id, true, now);
  p.activity["2024-12-23"] = [id, w0.id, "missing"];
  p.activity["2024-12-30"] = ["missing", w0.id];
  const groups = [[id, w0.id, "missing"], [], []];
  const { both } = check(p, groups);
  assert.deepEqual(both[0], { id, status: "available", word: w0.word, meaning: "划拨" });
  assert.deepEqual(both[1], { id: w0.id, status: "available", word: w0.word, meaning: w0.meaning });
  assert.deepEqual(both[2], { id: "missing", status: "unknown" });
  const archived = applyBookUpdate(p, { bookId: book.id, archived: true }, at);
  assert.deepEqual(check(archived, groups).both[0], { id, status: "archived" });
  const restored = applyBookUpdate(archived, { bookId: book.id, archived: false }, at);
  assert.deepEqual(check(restored, groups).both, both);
  check(createProgress(), [[], [], []]);
});
