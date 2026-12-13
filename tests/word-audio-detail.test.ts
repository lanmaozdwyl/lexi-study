import assert from "node:assert/strict";
import { test } from "node:test";
import { findWordDetail } from "../lib/word-audio-detail.ts";
import { applyAnswer, createProgress } from "../lib/study-engine.ts";
import { addImportedBook } from "../lib/sync-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";
import { applyBookUpdate } from "../lib/book-management.ts";

const at = "2026-12-13T12:00:00Z";
const preview = previewWordbook("word,meaning,context,distractor1,distractor2,distractor3\nallocate,自定词义,We allocate the seats.,一,二,三");
const book = makeImportedBook("测试", "原创", preview.words, at);

test("return to the source book only if it contains this word", () => {
  const state = { ...createProgress(), activeWordbook: "cet4" };
  assert.equal(findWordDetail(state, "allocate", "graduate")?.book.id, "graduate");
  for (const from of ["cet6", "https://invalid.example", null]) {
    assert.equal(findWordDetail(state, "allocate", from)?.book.id, "cet4");
  }
  assert.equal(findWordDetail(state, "resilient", null)?.book.id, "daily");
  assert.equal(findWordDetail(state, "unknown", "daily"), null);
});

test("look up the exact id and history, excluding archived and other spaces", () => {
  const id = book.wordIds[0];
  const state = applyAnswer(addImportedBook(createProgress(), book), id, false, new Date(at));
  const renamed = applyBookUpdate(state, { bookId: book.id, name: "新名称" }, at);
  const before = structuredClone(renamed);
  const detail = findWordDetail(renamed, id, "daily");
  assert.equal(detail?.word.meaning, "自定词义");
  assert.equal(detail?.book.name, "新名称");
  assert.equal(detail?.record.mistaken, true);
  assert.equal(findWordDetail(renamed, "allocate", book.id)?.record, undefined);
  assert.deepEqual(renamed, before);
  const archived = applyBookUpdate(renamed, { bookId: book.id, archived: true }, at);
  assert.equal(findWordDetail(archived, id, book.id), null);
  assert.equal(findWordDetail(createProgress(), id, book.id), null);
  assert.deepEqual(findWordDetail(applyBookUpdate(archived, { bookId: book.id, archived: false }, at), id, null), detail);
});
