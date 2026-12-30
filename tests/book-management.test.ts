import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { applyBookUpdate, exportWordbookCsv } from "../lib/book-management.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";
import { addImportedBook, applyPending, mergeProgress } from "../lib/sync-engine.ts";
import { DEFAULT_OFFICIAL_BOOK } from "../lib/official-catalog.ts";
import { applyAnswer, createProgress, getBookStats, getStudyQueue, normalizeProgress } from "../lib/study-engine.ts";
import { catalogBooks, catalogWords } from "../lib/study-catalog.ts";
import { validateOperations } from "../lib/server/validation.ts";
import { applyOperations, createAccount, openDatabase, readServerProgress } from "../lib/server/database.ts";

const text = readFileSync(new URL("../public/templates/wordbook-template.csv", import.meta.url), "utf8");
const at = "2026-12-12T12:00:00.000Z";
const later = "2026-12-13T12:00:00.000Z";
const book = makeImportedBook("原名称", "原创模板", previewWordbook(text).words, at);
function setup() {
  return applyAnswer(addImportedBook(createProgress(), book), book.wordIds[0], false, new Date(at));
}

test("rename changes display name without changing content identity or learned history", () => {
  const before = setup();
  const after = applyBookUpdate(before, { bookId: book.id, name: "  新的名字  " }, at);
  assert.equal(catalogBooks(after).find((item) => item.id === book.id)?.name, "新的名字");
  assert.equal(after.customBooks?.[0].id, before.customBooks?.[0].id);
  assert.equal(after.customBooks?.[0].name, "原名称");
  assert.deepEqual(after.words, before.words);
  assert.equal(getBookStats(after, book.id).learned, 1);
});

test("archiving removes a book from study, mistakes and search while preserving all history", () => {
  const before = setup();
  const archived = applyBookUpdate(before, { bookId: book.id, archived: true }, later);
  assert.equal(archived.activeWordbook, DEFAULT_OFFICIAL_BOOK);
  assert.equal(catalogBooks(archived).some((item) => item.id === book.id), false);
  assert.equal(catalogBooks(archived, true).some((item) => item.id === book.id), true);
  assert.equal(catalogWords(archived, false).some((word) => word.id === book.wordIds[0]), false);
  assert.equal(getStudyQueue(archived, "mistakes", new Date(later)).length, 0);
  assert.deepEqual(archived.words, before.words);
  assert.deepEqual(archived.activity, before.activity);
  assert.equal(getBookStats(archived, book.id).learned, 1);
  const restored = applyBookUpdate(archived, { bookId: book.id, archived: false }, "2026-12-14T12:00:00.000Z");
  assert.equal(catalogBooks(restored).some((item) => item.id === book.id), true);
  assert.equal(getStudyQueue(restored, "mistakes", new Date(later))[0].id, book.wordIds[0]);
  assert.deepEqual(restored.words, before.words);
});

test("older offline metadata cannot overwrite newer rename or restore decisions", () => {
  let progress = applyBookUpdate(setup(), { bookId: book.id, name: "最新名称", archived: false }, later);
  progress = applyBookUpdate(progress, { bookId: book.id, name: "旧名称", archived: true }, at);
  assert.equal(progress.bookMetadata?.[book.id].name, "最新名称");
  assert.equal(progress.bookMetadata?.[book.id].archived, false);
  const oldLocal = applyBookUpdate(setup(), { bookId: book.id, name: "旧本地", archived: true }, at);
  const merged = mergeProgress(progress, oldLocal);
  assert.equal(merged.bookMetadata?.[book.id].archived, false);
  assert.equal(merged.bookMetadata?.[book.id].name, "最新名称");
});

test("late settings or repeated content imports cannot silently reactivate archived content", () => {
  const progress = applyBookUpdate(setup(), { bookId: book.id, archived: true }, later);
  assert.equal(addImportedBook(progress, book).activeWordbook, DEFAULT_OFFICIAL_BOOK);
  const result = applyPending(progress, [{ id: randomUUID(), at, timezone: "UTC", type: "preferences", activeWordbook: book.id }]);
  assert.equal(result.activeWordbook, DEFAULT_OFFICIAL_BOOK);
  assert.equal(result.bookMetadata?.[book.id].archived, true);
});

test("normalization strips unknown metadata and rejects invalid names and built-in updates", () => {
  assert.throws(() => applyBookUpdate(setup(), { bookId: DEFAULT_OFFICIAL_BOOK, name: "不可改" }, at));
  assert.throws(() => applyBookUpdate(setup(), { bookId: book.id, name: "  " }, at));
  assert.throws(() => applyBookUpdate(setup(), { bookId: book.id, archived: "yes" as unknown as boolean }, at));
  const progress = normalizeProgress({ ...setup(), bookMetadata: { [DEFAULT_OFFICIAL_BOOK]: { name: "bad", nameAt: at }, [book.id]: { name: "x".repeat(41), nameAt: at, archived: true, archivedAt: later } } });
  assert.equal(progress.bookMetadata?.[DEFAULT_OFFICIAL_BOOK], undefined);
  assert.equal(progress.bookMetadata?.[book.id].name, undefined);
  assert.equal(progress.bookMetadata?.[book.id].archived, true);
});

test("CSV export retains every question and reimports with the same content ID", () => {
  const exported = exportWordbookCsv(book);
  assert.equal(exported.charCodeAt(0), 0xfeff);
  const preview = previewWordbook(exported);
  assert.deepEqual(preview.issues, []);
  const reimported = makeImportedBook("从备份恢复", "导出备份", preview.words, later);
  assert.equal(reimported.id, book.id);
  assert.deepEqual(reimported.words, book.words);
});

test("CSV export quotes delimiters and guards spreadsheet formula prefixes", () => {
  const copy = structuredClone(book);
  copy.words[0].explanation = '=HYPERLINK("https://example.com","test")';
  copy.words[1].explanation = '第一行,有逗号\n第二行有"引号"';
  const preview = previewWordbook(exportWordbookCsv(copy));
  assert.equal(preview.issues.length, 0);
  assert.equal(preview.words[0].explanation[0], "'");
  assert.equal(preview.words[1].explanation, copy.words[1].explanation);
});

test("metadata sync is idempotent, isolated by account, and preserves answers across archive and restore", () => {
  const db = openDatabase(":memory:");
  const account = { id: "owner", username: "owner", displayName: "本人" };
  const other = { id: "other", username: "other", displayName: "他人" };
  try {
    createAccount(db, account, "test", setup()); createAccount(db, other, "test");
    const rename = { id: randomUUID(), at, timezone: "UTC", type: "wordbook-update", bookId: book.id, name: "同步名称" };
    const operations = validateOperations([rename], Date.parse(later), setup());
    const result = applyOperations(db, account, operations);
    assert.equal(result.progress.bookMetadata?.[book.id].name, "同步名称");
    assert.equal(applyOperations(db, account, operations).revision, result.revision);
    const archived = applyOperations(db, account, validateOperations([{ ...rename, id: randomUUID(), at: later, name: undefined, archived: true }], Date.parse(later), result.progress));
    assert.equal(archived.progress.activeWordbook, DEFAULT_OFFICIAL_BOOK);
    const restored = applyOperations(db, account, validateOperations([{ ...rename, id: randomUUID(), at: later, name: undefined, archived: false }], Date.parse(later), archived.progress));
    assert.equal(restored.progress.words[book.wordIds[0]].attempts, 1);
    assert.equal(restored.progress.bookMetadata?.[book.id].archived, false);
    assert.equal(readServerProgress(db, other).progress.bookMetadata, undefined);
    assert.throws(() => validateOperations([rename], Date.parse(later), readServerProgress(db, other).progress));
  } finally { db.close(); }
});
