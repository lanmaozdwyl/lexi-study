import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { prepareWordbookVersion, previewWordbookEdits, wordbookDrafts } from "../lib/wordbook-editor.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";
import { addImportedBook } from "../lib/sync-engine.ts";
import { applyAnswer, createProgress, getBookStats } from "../lib/study-engine.ts";
import { applyBookUpdate } from "../lib/book-management.ts";
import { validateOperations } from "../lib/server/validation.ts";
import { applyOperations, createAccount, openDatabase, readServerProgress } from "../lib/server/database.ts";

const at = "2026-12-12T12:00:00.000Z";
const template = readFileSync(new URL("../public/templates/wordbook-template.csv", import.meta.url), "utf8");
const book = makeImportedBook("原词书", "原创模板", previewWordbook(template).words, at);
const setup = () => applyAnswer(addImportedBook(createProgress(), book), book.wordIds[0], false, new Date(at));

test("unchanged drafts retain hash, answer positions and history even at the book limit", () => {
  let progress = setup();
  for (let i = 1; i < 10; i++) {
    const words = structuredClone(previewWordbook(template).words);
    words[0].explanation = `版本 ${i}`;
    progress = addImportedBook(progress, makeImportedBook("版本", "原创", words, at));
  }
  const before = structuredClone(progress);
  const result = prepareWordbookVersion(progress, book.id, wordbookDrafts(book), "不会改名", at);
  assert.equal(result.kind, "unchanged");
  assert.equal(result.book, progress.customBooks?.[0]);
  assert.deepEqual(result.book.words, book.words);
  assert.deepEqual(progress, before);
});

test("editing preserves literal text, optional empty fields and nonstandard prompts / answer positions", () => {
  const words = structuredClone(previewWordbook(template).words);
  words[0] = { ...words[0], explanation: '=Literal, "quoted"\nsecond line', unit: "", prompt: "保留原有提问", answerIndex: 3, choices: [" 错一 ", "错二", "错三", words[0].meaning] };
  const original = makeImportedBook("特殊文本", "原创", words, at);
  const result = prepareWordbookVersion(addImportedBook(createProgress(), original), original.id, wordbookDrafts(original), "名称", at);
  assert.equal(result.kind, "unchanged");
  assert.equal(result.book.id, original.id);
});

test("invalid contexts, duplicate or missing choices, duplicate words and field limits block saving", () => {
  for (const update of [
    { context: "An adaptable plan." }, { distractor1: book.words[0].meaning },
    { distractor1: " 重复 ", distractor2: "重复" }, { distractor3: "" },
    { meaning: "" }, { context: "adapt " + "x".repeat(500) }, { unit: "x".repeat(41) },
    { word: book.words[1].word, context: book.words[1].context },
  ]) {
    const drafts = wordbookDrafts(book);
    drafts[0] = { ...drafts[0], ...update };
    const preview = previewWordbookEdits(book, drafts);
    assert.ok(preview.issues.some((issue) => issue.entry > 0), JSON.stringify(update));
    assert.throws(() => prepareWordbookVersion(setup(), book.id, drafts, "新版", at));
  }
  assert.throws(() => prepareWordbookVersion(setup(), book.id, [], "新版", at), /全部词条/);
  assert.throws(() => prepareWordbookVersion(setup(), "daily", wordbookDrafts(book), "新版", at), /自定义/);
});

test("changed content creates an independent version while preview leaves the original untouched", () => {
  const progress = setup();
  const before = structuredClone(progress);
  const drafts = wordbookDrafts(book);
  drafts[0].word = "adjust";
  drafts[0].context = "We adjust the plan together.";
  drafts[0].meaning = "调整";
  drafts[0].phonetic = "/əˈdʒʌst/";
  drafts[0].partOfSpeech = "v.";
  drafts[0].explanation = "adjust 表示调整计划。";
  drafts[0].unit = "新主题";
  drafts[0].distractor1 = "打开";
  drafts[0].distractor2 = "关闭";
  drafts[0].distractor3 = "测量";
  const candidate = prepareWordbookVersion(progress, book.id, drafts, "新版本", at);
  assert.equal(candidate.kind, "new");
  assert.notEqual(candidate.book.id, book.id);
  assert.match(candidate.book.words[0].prompt, /adjust/);
  assert.deepEqual(progress, before); // Preview or discarding drafts performs no write.
  const saved = addImportedBook(progress, candidate.book);
  assert.equal(saved.customBooks?.length, 2);
  assert.equal(getBookStats(saved, candidate.book.id).learned, 0);
  assert.deepEqual(saved.words, before.words);
  assert.deepEqual(saved.activity, before.activity);
  assert.deepEqual(saved.customBooks?.[0], book);
  assert.equal(prepareWordbookVersion(saved, book.id, drafts, "另一个名字", at).kind, "existing");
});

test("book and aggregate word capacity reject new versions atomically, including archived originals", () => {
  for (const count of [10, 5]) {
    let progress = createProgress();
    let original = book;
    for (let i = 0; i < count; i++) {
      const words = count === 10 ? structuredClone(previewWordbook(template).words) : Array.from({ length: 100 }, (_, index) => ({ ...structuredClone(book.words[0]), word: `term ${String.fromCharCode(97 + Math.floor(index / 26))}${String.fromCharCode(97 + index % 26)}`, context: `We study term ${String.fromCharCode(97 + Math.floor(index / 26))}${String.fromCharCode(97 + index % 26)} today.` }));
      words[0].explanation = `容量版本 ${i}`;
      const item = makeImportedBook("容量", "原创", words, at);
      if (i === 0) original = item;
      progress = addImportedBook(progress, item);
    }
    progress = applyBookUpdate(progress, { bookId: original.id, archived: true }, at);
    const before = structuredClone(progress);
    const drafts = wordbookDrafts(original);
    assert.equal(prepareWordbookVersion(progress, original.id, drafts, "名称", at).kind, "unchanged");
    drafts[0].explanation = "新的内容版本";
    assert.throws(() => prepareWordbookVersion(progress, original.id, drafts, "新版", at), /最多/);
    assert.deepEqual(progress, before);
  }
});

test("edited versions sync through existing account operations with retry deduplication and isolation", () => {
  const db = openDatabase(":memory:");
  const account = { id: "editor-owner", username: "editor_owner", displayName: "测试" };
  const other = { id: "editor-other", username: "editor_other", displayName: "其他" };
  try {
    const original = setup();
    createAccount(db, account, "test", original); createAccount(db, other, "test");
    const drafts = wordbookDrafts(book);
    drafts[0].explanation = "账号编辑后的新解析。";
    const edited = prepareWordbookVersion(original, book.id, drafts, "新版本", at).book;
    const operations = validateOperations([{ id: randomUUID(), at, timezone: "UTC", type: "wordbook-import", book: edited }], Date.parse(at), original);
    const saved = applyOperations(db, account, operations);
    assert.equal(saved.progress.customBooks?.length, 2);
    assert.deepEqual(saved.progress.words, original.words);
    assert.deepEqual(saved.progress.activity, original.activity);
    assert.equal(saved.progress.words[edited.wordIds[0]], undefined);
    assert.equal(applyOperations(db, account, operations).revision, saved.revision);
    assert.equal(readServerProgress(db, account).progress.customBooks?.[1].id, edited.id);
    assert.equal(readServerProgress(db, other).progress.customBooks, undefined);
    assert.throws(() => prepareWordbookVersion(readServerProgress(db, other).progress, book.id, drafts, "新版", at));
  } finally { db.close(); }
});
