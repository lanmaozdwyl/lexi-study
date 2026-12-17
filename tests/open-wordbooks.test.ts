import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { demoWords } from "../lib/study-data.ts";
import { allStarterWordbooks, openWordbooks } from "../lib/starter-wordbooks.ts";
import { starterPreview } from "../lib/starter-preview.ts";
import { exampleFor } from "../lib/second-example.ts";
import { recallSentence } from "../lib/recall.ts";
import { exportWordbookCsv } from "../lib/book-management.ts";
import { previewWordbook, makeImportedBook } from "../lib/wordbook-import.ts";
import { validateOperations } from "../lib/server/validation.ts";
import { applyPending } from "../lib/sync-engine.ts";
import { createProgress, getStudyQueue } from "../lib/study-engine.ts";
import { indexOpenExamples } from "../scripts/index-open-examples.mts";
import selected from "../content/open-examples.json" with { type: "json" };

const at = "2026-12-16T18:00:00Z";
const books = allStarterWordbooks.map(({file}) => {
  const text = readFileSync(new URL("../public/wordbooks/" + file, import.meta.url), "utf8");
  const trial = starterPreview(file, text);
  const upload = makeImportedBook("改过书名", trial.source, previewWordbook(text).words, at);
  assert.equal(trial.id, upload.id);
  return upload;
});

test("精选十一册覆盖 550 词、1100 个语境，例句版次与下载文件一致", () => {
  assert.deepEqual(selected, indexOpenExamples());
  assert.equal(openWordbooks.length, 8);
  assert.equal(new Set(books.map(book => book.id)).size, 11);
  const targets = new Set(demoWords.map(item => item.word));
  const contexts = new Set<string>();
  const ids = new Set<number>();
  let translated = 0;
  for (const book of books) {
    const units = new Map<string, number>();
    const restored = makeImportedBook("复原", book.source, previewWordbook(exportWordbookCsv(book)).words, at);
    assert.equal(restored.id, book.id);
    for (const word of book.words) {
      const key = word.word.toLowerCase();
      assert.ok(!targets.has(key), key);
      targets.add(key);
      units.set(word.unit, (units.get(word.unit) || 0) + 1);
      assert.equal(new Set(word.choices).size, 4);
      assert.equal(word.choices[word.answerIndex], word.meaning);
      const extra = exampleFor(book.id, word);
      assert.ok(extra, key);
      assert.equal(exampleFor(book.id + "x", word), undefined);
      assert.equal(exampleFor(book.id, {id: word.id, word: key + "x"}), undefined);
      for (const sentence of [word.context, extra.context]) {
        assert.ok(!contexts.has(sentence.toLowerCase()), sentence);
        contexts.add(sentence.toLowerCase());
        assert.equal(recallSentence({word:key, context:sentence}).split("______").length, 2, sentence);
      }
      if (selected.some(group => group.bookId === book.id)) {
        assert.match(word.phonetic, /^\/[^/]+\/$/);
        assert.ok(["noun","adjective","verb"].includes(word.partOfSpeech));
        assert.match(word.explanation, /[\u4e00-\u9fff]/);
        assert.match(extra.translation ?? "", /[\u4e00-\u9fff].*[。？！]$/);
        translated++;
        if (extra.tatoebaId) ids.add(extra.tatoebaId);
      }
    }
    assert.deepEqual([...units.values()], [10,10,10,10,10]);
  }
  assert.equal(contexts.size, 1100);
  assert.equal(translated, 400);
  assert.equal(ids.size, 305);
});

test("整套逐本导入与重放保留原进度，均能出题并受 10 本容量上限约束", () => {
  let progress = createProgress();
  for (const book of books.slice(0, 10)) {
    const ops = validateOperations([{type:"wordbook-import", id:randomUUID(), at, timezone:"Asia/Shanghai", book}], Date.parse(at), progress);
    progress = applyPending(progress, ops);
    const queue = getStudyQueue({...progress, activeWordbook:book.id}, "learn", new Date(at));
    assert.ok(queue.length && queue.every(word => book.wordIds.includes(word.id)));
    const word = queue[0];
    const answer = validateOperations([{type:"answer", id:randomUUID(), at, timezone:"Asia/Shanghai", wordId:word.id, choiceIndex:word.answerIndex}], Date.parse(at), progress);
    progress = applyPending(applyPending(progress, answer), ops);
    assert.equal(progress.words[word.id].correct, 1);
  }
  assert.equal(progress.customBooks?.length, 10);
  assert.equal(progress.customBooks?.flatMap(b => b.words).length, 500);
  assert.equal(Object.keys(progress.words).length, 10);
  assert.throws(
    () => validateOperations([{type:"wordbook-import", id:randomUUID(), at, timezone:"Asia/Shanghai", book:books[10]}], Date.parse(at), progress),
    /最多保存 10 本/
  );

  let openProgress = createProgress();
  for (const book of books.slice(3)) {
    const ops = validateOperations([{type:"wordbook-import", id:randomUUID(), at, timezone:"Asia/Shanghai", book}], Date.parse(at), openProgress);
    openProgress = applyPending(openProgress, ops);
    const queue = getStudyQueue({...openProgress, activeWordbook:book.id}, "learn", new Date(at));
    assert.ok(queue.length && queue.every(word => book.wordIds.includes(word.id)));
    const word = queue[0];
    const answer = validateOperations([{type:"answer", id:randomUUID(), at, timezone:"Asia/Shanghai", wordId:word.id, choiceIndex:word.answerIndex}], Date.parse(at), openProgress);
    openProgress = applyPending(applyPending(openProgress, answer), ops);
    assert.equal(openProgress.words[word.id].correct, 1);
  }
  assert.equal(openProgress.customBooks?.length, 8);
  assert.equal(openProgress.customBooks?.flatMap(b => b.words).length, 400);
  assert.equal(Object.keys(openProgress.words).length, 8);
});
