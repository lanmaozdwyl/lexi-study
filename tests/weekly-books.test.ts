import assert from "node:assert/strict";
import { test } from "node:test";
import { applyBookUpdate } from "../lib/book-management.ts";
import { applyAnswer, createProgress, normalizeProgress, type StudyProgress } from "../lib/study-engine.ts";
import { reportHistory } from "../lib/study-reports.ts";
import { addImportedBook } from "../lib/sync-engine.ts";
import { weeklyBooks } from "../lib/weekly-books.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const now = new Date(2025, 0, 1, 12);
const at = now.toISOString();

function check(progress: StudyProgress, date = now, selected = "") {
  const original = structuredClone(progress);
  const history = reportHistory(progress, date, selected);
  const result = weeklyBooks(progress, history);
  assert.equal(result.total, history.week.distinct);
  const all = new Set(result.books.flatMap(book => book.entries.map(entry => entry.id)));
  assert.equal(all.size + result.hidden, result.total);
  assert.deepEqual(progress, original);
  return result;
}

test("empty weeks and undated legacy progress never use a scheduled review or migration date", () => {
  const empty = { books: [], total: 0, hidden: 0 };
  assert.deepEqual(check(createProgress()), empty);
  assert.deepEqual(check(normalizeProgress({ learnedIds: ["retain"], mistakeIds: ["allocate"] }, now)), empty);
});

test("the selected week ends today across New Year, repeated and shared IDs count once per book and once overall", () => {
  const p = createProgress();
  p.activity = {
    "2024-12-29": ["vivid"], "2024-12-30": ["resilient", "resilient"],
    "2024-12-31": ["allocate", "resilient"], "2025-01-01": ["allocate"],
    "2025-01-02": ["retain"], "2025-01-05": ["vivid"],
  };
  const result = check(p, now, "2024-12-30");
  assert.equal(result.total, 2);
  assert.deepEqual(result.books.map(({ id, entries }) => [id, ...entries.map(word => word.id)]), [
    ["daily", "allocate", "resilient"], ["cet4", "allocate"], ["cet6", "resilient"],
    ["graduate", "allocate"], ["ielts", "resilient"],
  ]);
  assert.equal(check(p, now, "2024-12-23").total, 1);
  assert.equal(check(p, new Date(2025, 0, 6), "2024-12-30").total, 4);
});

test("completed weeks include leap day and Sunday but exclude malformed and out-of-week dates", () => {
  const p = createProgress();
  p.activity = {
    "2024-02-25": ["retain"], "2024-02-29": ["assess"], "2024-02-30": ["emerge"],
    "2024-03-03": ["vivid"], "2024-03-04": ["resilient"],
  };
  const result = check(p, now, "2024-02-26");
  assert.deepEqual(result.books[0].entries.map(item => item.id).sort(), ["assess", "vivid"]);
});

test("a change of time zone at spring forward and fall back uses the report dates without shifting activity", () => {
  const timezone = process.env.TZ;
  try {
    const p = createProgress();
    for (const sunday of ["2024-03-10", "2024-11-03"]) {
      const instant = new Date(sunday + "T18:00:00Z");
      p.activity = { [sunday]: ["allocate"] };
      process.env.TZ = "America/Los_Angeles";
      assert.equal(check(p, instant).total, 1);
      process.env.TZ = "Asia/Shanghai";
      assert.equal(check(p, instant).total, 0);
      assert.equal(check(p, instant, sunday).total, 1);
    }
  } finally {
    if (timezone === undefined) delete process.env.TZ;
    else process.env.TZ = timezone;
  }
});

test("same spelling keeps separate IDs and senses, current names and membership follow rename, archive and restore", () => {
  const book = makeImportedBook("自编练习", "自主创作", previewWordbook(
    "word,meaning,context,distractor1,distractor2,distractor3\nallocate,划拨,We allocate funds for travel.,归还,通知,取消"
  ).words, at);
  const id = book.wordIds[0];
  let p = applyAnswer(addImportedBook(createProgress(), book), id, true, now);
  p = applyAnswer({ ...p, activeWordbook: "cet4" }, "allocate", false, now);
  p.activity["2024-12-31"] = [id, "unknown-id", "unknown-id"];
  const renamed = applyBookUpdate(p, { bookId: book.id, name: "新书名" }, at);
  const initial = check(renamed);
  assert.equal(initial.total, 3);
  assert.equal(initial.hidden, 1);
  assert.equal(initial.books[0].entries[0].meaning, "分配；分派");
  assert.deepEqual(initial.books.at(-1), {
    id: book.id, name: "新书名", entries: [{ id, status: "available", word: "allocate", meaning: "划拨" }],
  });
  const archived = applyBookUpdate(renamed, { bookId: book.id, archived: true }, at);
  const after = check(archived);
  assert.equal(after.hidden, 2);
  assert.equal(after.total, 3);
  for (const value of [book.id, id, "unknown-id", "自编练习", "新书名", "划拨"]) {
    assert.equal(JSON.stringify(after).includes(value), false);
  }
  assert.deepEqual(check(applyBookUpdate(archived, { bookId: book.id, archived: false }, at)), initial);
  assert.deepEqual(check(archived, new Date(2024, 11, 31, 12)), { books: [], total: 2, hidden: 2 });
});
