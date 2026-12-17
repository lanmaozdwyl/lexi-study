import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { applyBookUpdate } from "../lib/book-management.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import { applyAnswer, createProgress, normalizeProgress, type StudyProgress } from "../lib/study-engine.ts";
import { reportHistory } from "../lib/study-reports.ts";
import { addImportedBook } from "../lib/sync-engine.ts";
import { weeklyBooks } from "../lib/weekly-books.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const now = new Date(2025, 0, 1, 12);
const at = now.toISOString();

function loadOfficials() {
  const cet4 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet4.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 15);
  const ky = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-ky.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 15);
  const cet6 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet6.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 15);
  registerLoadedOfficialBook("official-cet4", cet4);
  registerLoadedOfficialBook("official-ky", ky);
  registerLoadedOfficialBook("official-cet6", cet6);
  const shared = cet4.find((w) => ky.some((k) => k.id === w.id) && !cet6.some((s) => s.id === w.id)) ?? cet4[0];
  const wCet4A = cet4.find((w) => w.id !== shared.id)!;
  const wCet4B = cet4.find((w) => w.id !== shared.id && w.id !== wCet4A.id)!;
  const wCet4C = cet4.find((w) => w.id !== shared.id && w.id !== wCet4A.id && w.id !== wCet4B.id)!;
  const wCet6Only = cet6.find((w) => !cet4.some((c) => c.id === w.id) && !ky.some((k) => k.id === w.id)) ?? cet6[0];
  return { shared, wCet4A, wCet4B, wCet4C, wCet6Only };
}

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

test("empty weeks and undated legacy progress never use a scheduled review or migration date", (t) => {
  clearLoadedOfficialCache();
  const { shared, wCet4A } = loadOfficials();
  t.after(() => clearLoadedOfficialCache());

  const empty = { books: [], total: 0, hidden: 0 };
  assert.deepEqual(check(createProgress()), empty);
  assert.deepEqual(check(normalizeProgress({ learnedIds: [wCet4A.id], mistakeIds: [shared.id] }, now)), empty);
});

test("the selected week ends today across New Year, repeated and shared IDs count once per book and once overall", (t) => {
  clearLoadedOfficialCache();
  const { shared, wCet4A, wCet4B, wCet6Only } = loadOfficials();
  t.after(() => clearLoadedOfficialCache());

  const p = createProgress();
  p.activity = {
    "2024-12-29": [wCet4B.id], "2024-12-30": [wCet6Only.id, wCet6Only.id],
    "2024-12-31": [shared.id, wCet6Only.id], "2025-01-01": [shared.id],
    "2025-01-02": [wCet4A.id], "2025-01-05": [wCet4B.id],
  };
  const result = check(p, now, "2024-12-30");
  assert.equal(result.total, 2);
  assert.ok(result.books.some((b) => b.id === "official-cet4" && b.entries.some((e) => e.id === shared.id)));
  assert.ok(result.books.some((b) => b.id === "official-ky" && b.entries.some((e) => e.id === shared.id)));
  assert.ok(result.books.some((b) => b.id === "official-cet6" && b.entries.some((e) => e.id === wCet6Only.id)));
  assert.equal(check(p, now, "2024-12-23").total, 1);
  assert.equal(check(p, new Date(2025, 0, 6), "2024-12-30").total, 4);
});

test("completed weeks include leap day and Sunday but exclude malformed and out-of-week dates", (t) => {
  clearLoadedOfficialCache();
  const { shared, wCet4A, wCet4B, wCet4C, wCet6Only } = loadOfficials();
  t.after(() => clearLoadedOfficialCache());

  const p = createProgress();
  p.activity = {
    "2024-02-25": [wCet4A.id], "2024-02-29": [shared.id], "2024-02-30": [wCet4C.id],
    "2024-03-03": [wCet4B.id], "2024-03-04": [wCet6Only.id],
  };
  const result = check(p, now, "2024-02-26");
  const cet4Entries = result.books.find((b) => b.id === "official-cet4")!.entries.map((item) => item.id).sort();
  assert.deepEqual(cet4Entries, [shared.id, wCet4B.id].sort());
});

test("a change of time zone at spring forward and fall back uses the report dates without shifting activity", (t) => {
  clearLoadedOfficialCache();
  const { shared } = loadOfficials();
  t.after(() => clearLoadedOfficialCache());

  const timezone = process.env.TZ;
  try {
    const p = createProgress();
    for (const sunday of ["2024-03-10", "2024-11-03"]) {
      const instant = new Date(sunday + "T18:00:00Z");
      p.activity = { [sunday]: [shared.id] };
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

test("same spelling keeps separate IDs and senses, current names and membership follow rename, archive and restore", (t) => {
  clearLoadedOfficialCache();
  const { shared } = loadOfficials();
  t.after(() => clearLoadedOfficialCache());

  const book = makeImportedBook("自编练习", "自主创作", previewWordbook(
    `word,meaning,context,distractor1,distractor2,distractor3\n${shared.word},划拨,We test ${shared.word} for travel.,归还,通知,取消`
  ).words, at);
  const id = book.wordIds[0];
  let p = applyAnswer(addImportedBook(createProgress(), book), id, true, now);
  p = applyAnswer({ ...p, activeWordbook: "official-cet4" }, shared.id, false, now);
  p.activity["2024-12-31"] = [id, "unknown-id", "unknown-id"];
  const renamed = applyBookUpdate(p, { bookId: book.id, name: "新书名" }, at);
  const initial = check(renamed);
  assert.equal(initial.total, 3);
  assert.equal(initial.hidden, 1);
  assert.equal(initial.books[0].entries[0].meaning, shared.meaning);
  assert.deepEqual(initial.books.at(-1), {
    id: book.id, name: "新书名", entries: [{ id, status: "available", word: shared.word, meaning: "划拨" }],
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
