import { choiceOrder } from "../public/offline-store.js";
import { starterPreview } from "../lib/starter-preview.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { loadStarterInputs, verifyStarterWordbooks } from "../scripts/verify-starter-wordbooks.mts";
import { exportWordbookCsv } from "../lib/book-management.ts";
import { makeImportedBook, previewWordbook, readDelimited } from "../lib/wordbook-import.ts";
import { validateOperations } from "../lib/server/validation.ts";
import { applyPending } from "../lib/sync-engine.ts";
import { createProgress, getBookStats, getStudyQueue } from "../lib/study-engine.ts";

const inputs = await loadStarterInputs();
const at = "2026-12-12T12:00:00.000Z";
const operation = () => ({ id: randomUUID(), at, timezone: "America/Los_Angeles" });

test("starter CSVs pass the existing importer with 50 words each and 100 distinct targets", () => {
  const reports = verifyStarterWordbooks(inputs);
  assert.deepEqual(reports.map(({ book }) => book.words.length), [50, 50]);
});

test("starter verification rejects cross-book duplicates even when each CSV is valid alone", () => {
  const changed = structuredClone(inputs);
  changed[1].text = changed[1].text.replaceAll("notebook", "kettle");
  assert.deepEqual(previewWordbook(changed[1].text).issues, []);
  assert.throws(() => verifyStarterWordbooks(changed), /重复词 kettle/);
});

test("starter verification rejects missing explicit distractors instead of accepting generated ones", () => {
  const changed = structuredClone(inputs);
  const rows = readDelimited(changed[0].text, ",");
  rows[1].cells[7] = rows[1].cells[8] = rows[1].cells[9] = "";
  changed[0].text = rows.map(({ cells }) => cells.map((value) => '"' + value.replaceAll('"', '""') + '"').join(",")).join("\n");
  assert.deepEqual(previewWordbook(changed[0].text).issues, []);
  assert.throws(() => verifyStarterWordbooks(changed), /distractor1 不得留空/);
});

test("both starter books export and reimport without content or answer changes", () => {
  for (const { book } of verifyStarterWordbooks(inputs)) {
    const preview = previewWordbook(exportWordbookCsv(book));
    assert.deepEqual(preview.issues, []);
    const repeated = makeImportedBook(book.name, book.source, preview.words, at);
    assert.deepEqual(repeated.words, book.words);
    assert.equal(repeated.id, book.id);
  }
});

test("both starter books can be validated, studied and reimported entirely in memory", () => {
  const books = verifyStarterWordbooks(inputs).map(({ book }) => book);
  const imports = validateOperations(books.map((book) => ({ ...operation(), type: "wordbook-import", book })), Date.parse(at));
  const progress = applyPending(createProgress(), imports);
  assert.equal(progress.customBooks?.length, 2);
  assert.equal(progress.customBooks?.reduce((count, book) => count + book.words.length, 0), 100);

  for (const book of books) {
    const queue = getStudyQueue({ ...progress, activeWordbook: book.id }, "learn", new Date(at));
    assert.ok(queue.length > 0 && queue.every((word) => book.wordIds.includes(word.id)));
    const answers = validateOperations(book.words.map((word) => ({ ...operation(), type: "answer", wordId: word.id, choiceIndex: word.answerIndex })), Date.parse(at), progress);
    const answered = applyPending(progress, answers);
    assert.equal(getBookStats(answered, book.id).learned, 50);
    for (const id of book.wordIds) {
      assert.equal(answered.words[id].correct, 1);
      assert.equal(answered.words[id].mistaken, false);
    }
    const repeated = applyPending(answered, imports);
    assert.equal(repeated.customBooks?.length, 2);
    assert.deepEqual(repeated.words, answered.words);

    const first = book.words[0];
    const wrong = validateOperations([{ ...operation(), type: "answer", wordId: first.id, choiceIndex: (first.answerIndex + 1) % 4 }], Date.parse(at), progress);
    const mistaken = applyPending(progress, wrong);
    assert.equal(mistaken.words[first.id].correct, 0);
    assert.equal(mistaken.words[first.id].mistaken, true);
  }
});

test("online trials and manual CSV imports share IDs and validated content", () => {
  inputs.forEach(({ file, text }) => {
    const trial = starterPreview(file, text);
    const manual = makeImportedBook("个人书名", "原创", previewWordbook(text).words, at);
    assert.equal(trial.id, manual.id);
    assert.deepEqual(trial.words, manual.words);
    assert.equal(new Set(trial.words.map(w => w.unit)).size, 5);
    assert.equal(makeImportedBook(trial.name, trial.source, trial.words, at).id, manual.id);
  });
});

test("online trials reject unknown files and incomplete starter material", () => {
  assert.throws(() => starterPreview("unknown.csv", inputs[0].text), /找不到/);
  assert.throws(() => starterPreview(inputs[0].file, inputs[0].text.split("\n").slice(0, 10).join("\n")), /未通过/);
});

test("the learner sees varied, reproducible positions and the original answer IDs still score", () => {
  assert.deepEqual(choiceOrder("allocate"), [0, 1, 2, 3]);
  for (const { book } of verifyStarterWordbooks(inputs)) {
    const positions = book.words.map(word => {
      const order = choiceOrder(word.id);
      assert.deepEqual(order, choiceOrder(word.id));
      assert.deepEqual([...order].sort(), [0, 1, 2, 3]);
      const position = order.findIndex(index => word.choices[index] === word.meaning);
      assert.equal(order[position], word.answerIndex);
      return position;
    });
    assert.equal(new Set(positions).size, 4);
    assert.ok(positions.filter((value, i) => value !== i % 4).length > 25);
  }
});
