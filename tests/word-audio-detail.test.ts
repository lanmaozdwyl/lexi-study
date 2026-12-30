import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { applyBookUpdate } from "../lib/book-management.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import { applyAnswer, createProgress } from "../lib/study-engine.ts";
import { addImportedBook } from "../lib/sync-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";
import { findDictation, findWordDetail } from "../lib/word-audio-detail.ts";

const at = "2026-12-13T12:00:00Z";
const preview = previewWordbook("word,meaning,context,distractor1,distractor2,distractor3\nallocate,自定词义,We allocate the seats.,一,二,三");
const book = makeImportedBook("测试", "原创", preview.words, at);

function loadOfficialPair() {
  const cet4 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet4.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 8);
  const ky = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-ky.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 8);
  const cet6 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet6.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 8);
  registerLoadedOfficialBook("official-cet4", cet4);
  registerLoadedOfficialBook("official-ky", ky);
  registerLoadedOfficialBook("official-cet6", cet6);
  const shared = cet4.find((w) => ky.some((k) => k.id === w.id) && !cet6.some((s) => s.id === w.id)) ?? cet4[0];
  const cet6Only = cet6.find((w) => !cet4.some((c) => c.id === w.id)) ?? cet6[0];
  return { cet4, cet6, shared, cet6Only };
}

test("return to the requested source book or fall back cleanly", (t) => {
  clearLoadedOfficialCache();
  const { shared, cet6Only } = loadOfficialPair();
  t.after(() => clearLoadedOfficialCache());

  const state = { ...createProgress(), activeWordbook: "official-cet4" };
  assert.equal(findWordDetail(state, shared.id, "official-ky")?.book?.id, "official-ky");
  for (const from of ["official-cet6", "https://invalid.example", null]) {
    assert.equal(findWordDetail(state, shared.id, from)?.book?.id, "official-cet4");
  }
  assert.equal(findWordDetail(state, cet6Only.id, null)?.book?.id, "official-cet6");
  assert.equal(findWordDetail(state, "unknown", "official-cet4"), null);
});

test("look up the exact id and history, excluding archived and other spaces", (t) => {
  clearLoadedOfficialCache();
  const { shared } = loadOfficialPair();
  t.after(() => clearLoadedOfficialCache());

  const id = book.wordIds[0];
  const state = applyAnswer(addImportedBook(createProgress(), book), id, false, new Date(at));
  const renamed = applyBookUpdate(state, { bookId: book.id, name: "新名称" }, at);
  const before = structuredClone(renamed);
  const detail = findWordDetail(renamed, id, "official-cet4");
  assert.equal(detail?.word.meaning, "自定词义");
  assert.equal(detail?.book?.name, "新名称");
  assert.equal(detail?.record?.mistaken, true);
  assert.equal(findWordDetail(renamed, shared.id, book.id)?.record, undefined);
  assert.deepEqual(renamed, before);
  const archived = applyBookUpdate(renamed, { bookId: book.id, archived: true }, at);
  assert.equal(findWordDetail(archived, id, book.id), null);
  assert.equal(findWordDetail(createProgress(), id, book.id), null);
  assert.deepEqual(findWordDetail(applyBookUpdate(archived, { bookId: book.id, archived: false }, at), id, null), detail);
});

test("dictation resolves only valid positions from the current visible book", (t) => {
  clearLoadedOfficialCache();
  const { cet4, cet6 } = loadOfficialPair();
  t.after(() => clearLoadedOfficialCache());

  const state = addImportedBook(createProgress(), book);
  assert.equal(findDictation(state, "official-cet4", "1")?.word.id, cet4[0].id);
  assert.equal(findDictation(state, "official-cet6", "1")?.word.id, cet6[0].id);
  for (const item of ["-1", "0", "99999", "1.5", "01", null]) {
    assert.equal(findDictation(state, "official-cet4", item), null);
  }
  assert.equal(findDictation(state, book.id, "1")?.word.id, book.wordIds[0]);
  const archived = applyBookUpdate(state, { bookId: book.id, archived: true }, at);
  assert.equal(findDictation(archived, book.id, "1"), null);
  assert.equal(findDictation(createProgress(), book.id, "1"), null);
});
