import assert from "node:assert/strict";
import { test } from "node:test";
import { applyBookUpdate } from "../lib/book-management.ts";
import { reportOverlap } from "../lib/report-overlap.ts";
import { applyAnswer, createProgress, normalizeProgress, type StudyProgress } from "../lib/study-engine.ts";
import { reportHistory } from "../lib/study-reports.ts";
import { addImportedBook } from "../lib/sync-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const now = new Date(2025, 0, 1, 12); // Wednesday
const at = now.toISOString();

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

test("partial overlap across New Year stops both weeks on Wednesday, even when Monday is selected", () => {
  const p = createProgress();
  p.activity = {
    "2024-12-22": ["vivid"], "2024-12-23": ["retain", "allocate", "allocate"],
    "2024-12-25": ["allocate"], "2024-12-26": ["assess", "emerge"],
    "2024-12-30": ["assess"], "2024-12-31": ["allocate", "allocate"],
    "2025-01-01": ["allocate", "assess"], "2025-01-02": ["retain"],
  };
  const { history } = check(p, [["allocate"], ["retain"], ["assess"]], now, "2024-12-30");
  assert.equal(history.previous.through, "2024-12-25");
  assert.equal(history.week.through, "2025-01-01");
  check(p, [[], ["vivid"], ["retain", "allocate", "assess", "emerge"]], now, "2024-12-24");
});

test("Monday compares one day, with no overlap, either side missing or both weeks empty", () => {
  const monday = new Date(2025, 0, 6, 0, 1);
  const p = createProgress();
  p.activity = { "2024-12-31": ["assess"], "2025-01-05": ["emerge"], "2025-01-07": ["vivid"] };
  check(p, [[], [], []], monday);
  p.activity["2024-12-30"] = ["allocate"];
  check(p, [[], ["allocate"], []], monday);
  p.activity["2025-01-06"] = ["retain"];
  check(p, [[], ["allocate"], ["retain"]], monday);
  delete p.activity["2024-12-30"];
  check(p, [[], [], ["retain"]], monday);
});

test("complete weeks include leap day and Sunday but ignore invalid dates and undated legacy schedules", () => {
  const p = normalizeProgress({ learnedIds: ["vivid"], mistakeIds: ["retain"] }, now);
  assert.equal(check(p, [[], [], []]).history.undated, 2);
  p.activity = {
    "2024-02-19": ["allocate"], "2024-02-25": ["assess"],
    "2024-02-29": ["assess", "allocate"], "2024-02-30": ["vivid"], "2024-03-03": ["emerge"],
  };
  const { history } = check(p, [["allocate", "assess"], [], ["emerge"]], now, "2024-02-26");
  assert.equal(history.week.through, "2024-03-03");
  assert.equal(history.undated, 2);
});

test("the same instant switches week in another timezone without moving recorded dates", () => {
  const saved = process.env.TZ;
  const instant = new Date("2024-03-10T18:00:00Z"); // US spring forward, Monday in Shanghai
  const p = createProgress();
  p.activity = { "2024-02-29": ["allocate"], "2024-03-04": ["vivid"], "2024-03-10": ["retain"], "2024-03-11": ["vivid"] };
  try {
    process.env.TZ = "America/Los_Angeles";
    assert.equal(check(p, [[], ["allocate"], ["vivid", "retain"]], instant).history.today, "2024-03-10");
    process.env.TZ = "Asia/Shanghai";
    assert.equal(check(p, [["vivid"], [], []], instant).history.today, "2024-03-11");
    process.env.TZ = "America/Los_Angeles";
    p.activity = { "2024-10-27": ["emerge"], "2024-11-03": ["emerge"] };
    check(p, [["emerge"], [], []], new Date(2024, 10, 3, 23, 59));
  } finally {
    if (saved === undefined) delete process.env.TZ;
    else process.env.TZ = saved;
  }
});

test("full overlap counts shared IDs once, separates homographs, and withholds archived and unknown details", () => {
  const book = makeImportedBook("同形词", "自编", previewWordbook(
    "word,meaning,context,distractor1,distractor2,distractor3\nallocate,划拨,We allocate funds for travel.,归还,通知,取消"
  ).words, at);
  const id = book.wordIds[0];
  let p = applyAnswer(createProgress(), "allocate", false, now);
  p = applyAnswer({ ...p, activeWordbook: "cet4" }, "allocate", true, now);
  p = applyAnswer(addImportedBook(p, book), id, true, now);
  p.activity["2024-12-23"] = [id, "allocate", "missing"];
  p.activity["2024-12-30"] = ["missing", "allocate"];
  const groups = [[id, "allocate", "missing"], [], []];
  const { both } = check(p, groups);
  assert.deepEqual(both[0], { id, status: "available", word: "allocate", meaning: "划拨" });
  assert.deepEqual(both[1], { id: "allocate", status: "available", word: "allocate", meaning: "分配；分派" });
  assert.deepEqual(both[2], { id: "missing", status: "unknown" });
  const archived = applyBookUpdate(p, { bookId: book.id, archived: true }, at);
  assert.deepEqual(check(archived, groups).both[0], { id, status: "archived" });
  const restored = applyBookUpdate(archived, { bookId: book.id, archived: false }, at);
  assert.deepEqual(check(restored, groups).both, both);
  check(createProgress(), [[], [], []]);
});
