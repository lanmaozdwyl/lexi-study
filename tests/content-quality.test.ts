import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { applyBookUpdate, exportWordbookCsv } from "../lib/book-management.ts";
import { secondExample } from "../lib/second-example.ts";
import { applySpelling } from "../lib/spelling-progress.ts";
import { catalogBooks, catalogBookWords } from "../lib/study-catalog.ts";
import { applyAnswer, createProgress, normalizeProgress } from "../lib/study-engine.ts";
import { addImportedBook } from "../lib/sync-engine.ts";
import { applyCollectionUpdate } from "../lib/word-collection.ts";
import { prepareWordbookVersion, wordbookDrafts } from "../lib/wordbook-editor.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";
import { loadQualityInputs, verifyContentQuality } from "../scripts/verify-content-quality.mts";

const inputs = await loadQualityInputs();
const { books } = verifyContentQuality(inputs);
const workplace = books[2];
const at = "2026-12-13T12:00:00.000Z";
function reject(change: (copy: typeof inputs) => void, expected: RegExp) {
  const copy = structuredClone(inputs);
  change(copy);
  assert.throws(() => verifyContentQuality(copy), expected);
}

test("all 300 live contexts and 11 separate drafts resolve by ID even in reverse file order", () => {
  const copy = structuredClone(inputs);
  copy.workplace[0].examples.reverse();
  copy.candidates.reverse();
  const result = verifyContentQuality(copy);
  assert.deepEqual([result.words, result.contexts, result.pending], [150, 300, 11]);
  assert.deepEqual(result.books, books);
});

test("the three original CSVs and the legacy examples reject byte-only changes", () => {
  for (const file of Object.keys(inputs.csv)) {
    reject(data => { data.csv[file] += "\n"; }, /SHA-256/);
  }
  reject(data => { data.original += " "; }, /旧 100 句 SHA-256/);
});

test("the workplace group requires exactly one record for each original word", () => {
  reject(({ workplace }) => workplace.pop(), /一组/);
  reject(({ workplace }) => workplace.push(workplace[0]), /一组/);
  reject(({ workplace: [g] }) => { g.bookId = books[1].id; }, /bookId/);
  reject(({ workplace: [g] }) => g.examples.pop(), /50 条/);
  reject(({ workplace: [g] }) => { g.examples[0].wordId = g.examples[1].wordId; }, /重复 wordId/);
  reject(({ workplace: [g] }) => { g.examples[0].wordId = books[0].wordIds[0]; }, /缺少对应 wordId/);
  reject(({ workplace: [g] }) => { g.examples[0].word = "Reception"; }, /拼写不符/);
  const [item] = workplace.words;
  assert.equal(secondExample(books[1].id, item), undefined);
  assert.equal(secondExample(workplace.id, { ...item, id: workplace.wordIds[1] }), undefined);
  assert.equal(secondExample(workplace.id, { ...item, id: "unknown" }), undefined);
});

test("reject missing, repeated, unmaskable, duplicated or unconnected contexts", () => {
  const check = (text: string, error: RegExp) => reject(data => {
    data.workplace[0].examples[0].context = text;
  }, error);
  check("The receptionist is ready.", /完整目标词/);
  check("Reception told us to wait at reception.", /完整目标词/);
  check("At reception we saw ______.", /已含空格标记/);
  check("At reception " + "a".repeat(500) + ".", /500 字符/);
  check("At reception we saw a\u200b cat.", /控制或替换字符/);
  check(workplace.words[0].context.replace(".", "!"), /重复语境/);
  check("I waited at reception.", /运行时匹配错误/);
});

test("review drafts must point to the exact old ten fields and stay pending in a separate version", () => {
  reject(data => data.candidates.pop(), /11 道/);
  reject(({ candidates: c }) => { c[1] = c[0]; }, /11 道/);
  reject(({ candidates: [c] }) => { c.bookId = workplace.id; }, /bookId/);
  reject(({ candidates: [c] }) => { c.wordId = books[0].wordIds[5]; }, /wordId/);
  reject(({ candidates: [c] }) => { c.original.distractor1 += " "; }, /原文/);
  reject(({ candidates: [c] }) => { c.status = "published"; }, /待审/);
  reject(({ candidates: [c] }) => { c.versionStrategy.migrateProgress = true; }, /不迁移/);
  reject(({ candidates: [c] }) => { c.reason = ""; }, /理由/);
  reject(({ candidates: [c] }) => { c.proposed.meaning = "新义"; }, /目标字段/);
  reject(({ candidates: [c] }) => { c.proposed.context = c.original.context; }, /重复语境/);
  reject(({ candidates: [c] }) => { c.proposed.explanation = c.original.explanation; }, /更新解析/);
  reject(({ candidates: [c] }) => { c.proposed.distractor3 = "毯 子"; }, /重复选项/);
});

test("every review row identifies the source and separately records both contexts", () => {
  const review = readFileSync(new URL("../docs/content-quality-review.md", import.meta.url), "utf8");
  const rows = review.split("\n").filter(line => /^\| [DSW]\d\d /.test(line) && line.split("|").length === 7);
  assert.equal(rows.length, 150);
  const flagged = [];
  for (const [b, book] of books.entries()) {
    for (const [i, w] of book.words.entries()) {
      const code = "DSW"[b] + String(i + 1).padStart(2, "0");
      const [, label, target, distractors, main, second] = rows[b * 50 + i].split("|").map(v => v.trim());
      assert.equal(label, code + " " + w.word);
      const pos = { verb: "v.", noun: "n.", adjective: "adj.", "plural noun": "pl." }[w.partOfSpeech];
      assert.equal(target, [w.phonetic, pos, w.meaning].join(" "));
      assert.equal(distractors, w.choices.filter((_, n) => n !== w.answerIndex).join("、"));
      assert.ok(main && second);
      if (main.includes("**候选**")) flagged.push(code);
    }
  }
  assert.deepEqual(flagged.sort(), inputs.candidates.map(c => c.code).sort());
});

test("name and archive changes keep the same identity while edited versions start without any supplements", () => {
  for (const book of books) {
    let progress = addImportedBook(createProgress(), book);
    const name = "改名测试";
    progress = applyBookUpdate(progress, { bookId: book.id, name }, at);
    const renamed = catalogBooks(progress).find(item => item.name === name)!;
    assert.equal(renamed.id, book.id);
    progress = applyBookUpdate(progress, { bookId: book.id, archived: true }, at);
    assert.deepEqual(catalogBookWords(book.id, progress), []);
    progress = applyBookUpdate(progress, { bookId: book.id, archived: false }, at);
    for (const word of catalogBookWords(renamed.id, progress)) assert.ok(secondExample(renamed.id, word));
    const drafts = wordbookDrafts(book);
    assert.equal(prepareWordbookVersion(progress, book.id, drafts, name, at).kind, "unchanged");
    drafts[0].explanation += "（本地试编）";
    const next = prepareWordbookVersion(progress, book.id, drafts, name, at);
    assert.equal(next.kind, "new");
    assert.notEqual(next.book.id, book.id);
    for (const item of next.book.words) assert.equal(secondExample(next.book.id, item), undefined);
    assert.equal(secondExample(next.book.id, book.words[0]), undefined);
    assert.equal(secondExample(book.id, next.book.words[0]), undefined);
    assert.equal(prepareWordbookVersion(addImportedBook(progress, next.book), book.id, drafts, name, at).kind, "existing");
  }
});

test("reimport and editing preserve historical schedules, errors, activity, marks and spelling in v2 progress", () => {
  let progress = createProgress();
  for (const book of books) {
    progress = addImportedBook(progress, book);
    progress = applyAnswer(progress, book.wordIds[0], true, new Date(at));
    progress = applyAnswer(progress, book.wordIds[1], false, new Date(at));
  }
  const old = structuredClone(progress); // Pre-0.9 snapshots have no optional learning fields.
  assert.deepEqual(normalizeProgress(old), old);
  const wordId = workplace.wordIds[1];
  progress = applyCollectionUpdate(progress, { wordId, field: "favorite", value: true, at });
  progress = applyCollectionUpdate(progress, { wordId, field: "familiarity", value: "unsure", at });
  progress = applySpelling(progress, { enabled: true }, at);
  progress = applySpelling(progress, { wordId, outcome: "wrong", retry: false }, at);
  const snapshot = structuredClone(progress);
  assert.ok(snapshot.words[wordId].mistaken && snapshot.words[wordId].dueAt);
  for (const book of books) {
    const csv = exportWordbookCsv(book);
    const preview = previewWordbook(csv);
    assert.deepEqual(preview.issues, []);
    const restored = makeImportedBook("手动回导", "试用", preview.words, at);
    progress = addImportedBook(progress, restored);
    for (const item of restored.words) {
      const second = secondExample(restored.id, item);
      assert.ok(second && !csv.includes(second));
    }
  }
  assert.deepEqual(normalizeProgress(progress), snapshot);
  const drafts = wordbookDrafts(workplace);
  drafts[0].context = "Meet the driver at reception after lunch.";
  const copy = prepareWordbookVersion(progress, workplace.id, drafts, "试编", at).book;
  const result = addImportedBook(progress, copy);
  assert.deepEqual(result, { ...snapshot, activeWordbook: copy.id, customBooks: [...books, copy] });
  assert.ok(copy.wordIds.every(id => !result.words[id]));
  assert.deepEqual(normalizeProgress(result), result);
});
