import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { previewWordbook, makeImportedBook, validateImportedBook, readDelimited, hasTarget } from "../lib/wordbook-import.ts";
import { createProgress, normalizeProgress, applyAnswer, getBookStats, getStudyQueue } from "../lib/study-engine.ts";
import { addImportedBook, applyPending, mergeProgress } from "../lib/sync-engine.ts";
import { catalogWords } from "../lib/study-catalog.ts";
import { validateOperations } from "../lib/server/validation.ts";
import { applyOperations, createAccount, openDatabase, readServerProgress } from "../lib/server/database.ts";
import { randomUUID } from "node:crypto";

const text = readFileSync(new URL("../public/templates/wordbook-template.csv", import.meta.url), "utf8");
const at = "2026-12-12T12:00:00Z";
const book = () => makeImportedBook("我的词汇", "原创词条", previewWordbook(text).words, at);
const operation = () => ({ id: randomUUID(), at, timezone: "Asia/Shanghai" });

test("the downloadable template produces twelve questions with four distinct choices", () => {
  const result = previewWordbook(text);
  assert.equal(result.issues.length, 0, JSON.stringify(result.issues));
  assert.equal(result.words.length, 12);
  for (const word of result.words) {
    assert.equal(word.choices.length, 4);
    assert.equal(new Set(word.choices).size, 4);
    assert.equal(word.choices[word.answerIndex], word.meaning);
  }
  assert.deepEqual(result.words.slice(0, 4).map((word) => word.answerIndex), [0, 1, 2, 3]);
});

test("CSV supports BOM, CRLF, escaped quotes and line breaks in quoted cells", () => {
  const result = readDelimited('\uFEFFword,meaning,context\r\n"adapt","适应,调整","We adapt to ""new""\nplaces."\r\n', ",");
  assert.equal(result.length, 2);
  assert.equal(result[1].cells[1], "适应,调整");
  assert.equal(result[1].cells[2], 'We adapt to "new"\nplaces.');
  assert.throws(() => readDelimited('word\n"open', ","), /未闭合/);
  assert.throws(() => readDelimited('word\n"closed"extra', ","), /多余/);
});

test("TSV and Chinese headers are accepted; complete distractors enable a one-word book", () => {
  const result = previewWordbook("单词\t释义\t例句\t干扰项1\t干扰项2\t干扰项3\nadapt\t适应\tWe adapt to change.\t发现\t保留\t减少", "tsv");
  assert.equal(result.issues.length, 0);
  assert.equal(result.words.length, 1);
});

test("bad rows, duplicates, missing columns and insufficient distractors block import", () => {
  for (const input of ["word,meaning\nadapt,适应", "word,meaning,context\nadapt,适应,No target here.", "word,meaning,context\nadapt,适应,We adapt.\nAdapt,适应,We adapt.", "word,meaning,context\nadapt,适应,We adapt.", "word,meaning,context\nadapt,适应,We adapt.,extra"]) assert.ok(previewWordbook(input).issues.length);
  assert.ok(previewWordbook("x".repeat(200_001)).issues.length);
  assert.equal(hasTarget("An adaptable method.", "adapt"), false);
  assert.equal(hasTarget("We adapt to change.", "adapt"), true);
});

test("content IDs are stable across devices and repeated imports preserve progress", () => {
  const first = book();
  const repeated = makeImportedBook("另一个标题", "另一来源", previewWordbook(text).words, new Date().toISOString());
  assert.equal(first.id, repeated.id);
  let progress = addImportedBook(createProgress(), first);
  progress = applyAnswer(progress, first.wordIds[0], false, new Date(at));
  progress = addImportedBook(progress, repeated);
  assert.equal(progress.customBooks?.length, 1);
  assert.equal(progress.words[first.wordIds[0]].attempts, 1);
  assert.equal(getBookStats(progress, first.id).learned, 1);
  assert.equal(getStudyQueue(progress, "mistakes", new Date(at))[0].word, "adapt");
  assert.equal(getStudyQueue(progress, "review", new Date(Date.parse(at) + 600_000))[0].word, "adapt");
});

test("server content validation rejects tampering and cache normalization preserves good books", () => {
  const valid = book();
  const changed = structuredClone(valid);
  changed.words[0].answerIndex = 3;
  assert.throws(() => validateImportedBook(changed));
  const overwritten = structuredClone(valid);
  overwritten.words[0].context = "We adapt our daily routine.";
  assert.throws(() => validateImportedBook(overwritten), /不一致/);
  const normalized = normalizeProgress({ ...createProgress(), customBooks: [valid, changed], activeWordbook: valid.id });
  assert.equal(normalized.customBooks?.length, 1);
  assert.equal(normalized.activeWordbook, valid.id);
  assert.equal(catalogWords(normalized).length, 12);
});

test("import and its first answer in one batch are validated and persisted with account isolation", () => {
  const db = openDatabase(":memory:");
  const account = { id: "import-user", username: "import_user", displayName: "测试" };
  const other = { id: "other-user", username: "other_user", displayName: "其他" };
  try {
    createAccount(db, account, "test"); createAccount(db, other, "test");
    const imported = book();
    const ops = validateOperations([
      { ...operation(), type: "wordbook-import", book: imported },
      { ...operation(), type: "answer", wordId: imported.wordIds[0], choiceIndex: imported.words[0].answerIndex },
    ], Date.parse(at));
    const result = applyOperations(db, account, ops);
    assert.equal(result.progress.customBooks?.length, 1);
    assert.equal(result.progress.words[imported.wordIds[0]].correct, 1);
    assert.equal(applyOperations(db, account, ops).revision, 2);
    assert.equal(readServerProgress(db, other).progress.customBooks, undefined);
    assert.throws(() => validateOperations([{ ...operation(), type: "answer", wordId: imported.wordIds[0], choiceIndex: 0 }], Date.parse(at), readServerProgress(db, other).progress));
  } finally { db.close(); }
});

test("local-to-account merge keeps custom content and answer history", () => {
  const imported = book();
  let local = addImportedBook(createProgress(), imported);
  local = applyAnswer(local, imported.wordIds[0], true, new Date(at));
  const account = mergeProgress(createProgress(), local);
  assert.equal(account.customBooks?.length, 1);
  assert.equal(account.words[imported.wordIds[0]].attempts, 1);
  const pending = applyPending(createProgress(), [
    { ...operation(), type: "wordbook-import", book: imported },
    { ...operation(), type: "answer", wordId: imported.wordIds[0], choiceIndex: 0 },
  ]);
  assert.equal(pending.words[imported.wordIds[0]].correct, 1);
  const serverOps = validateOperations([{ ...operation(), type: "import", progress: { ...local, customBooks: undefined } }], Date.parse(at), account);
  assert.equal(applyPending(account, serverOps).words[imported.wordIds[0]].attempts, 1);
});


test("catalog size limits reject extra books atomically", () => {
  let progress = createProgress();
  for (let index = 0; index < 10; index++) {
    const words = structuredClone(previewWordbook(text).words);
    words[0].explanation = `内容版本 ${index}`;
    progress = addImportedBook(progress, makeImportedBook(`词书 ${index}`, "原创", words, at));
  }
  const extra = previewWordbook(text).words;
  extra[0].explanation = "超出限制的版本";
  assert.throws(() => addImportedBook(progress, makeImportedBook("第十一本", "原创", extra, at)), /最多/);
  assert.equal(progress.customBooks?.length, 10);
  assert.throws(() => validateOperations([{ ...operation(), type: "import", progress: { version: 2, customBooks: "broken" } }], Date.parse(at)), /格式/);
});
