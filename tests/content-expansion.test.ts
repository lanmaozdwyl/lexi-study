import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { validateOperations } from "../lib/server/validation.ts";
import { createProgress } from "../lib/study-engine.ts";
import { applyPending } from "../lib/sync-engine.ts";
import { previewWordbook, readDelimited } from "../lib/wordbook-import.ts";
import { choiceOrder } from "../public/offline-store.js";
import { loadExpansionInputs, verifyContentExpansion } from "../scripts/verify-content-expansion.mts";

const inputs = await loadExpansionInputs();
const workplace = "workplace-50.csv";
const daily = "daily-life-50.csv";

function editWorkplace(edit: (rows: string[][]) => void) {
  const changed = structuredClone(inputs);
  const rows = readDelimited(changed.csv[workplace], ",").map(row => row.cells);
  edit(rows);
  changed.csv[workplace] = rows.map(row =>
    row.map(value => '"' + value.replaceAll('"', '""') + '"').join(",")
  ).join("\n");
  return changed;
}

test("three books round-trip, retain their IDs and yield 250 distinct cloze sentences", () => {
  const { books, exampleCount, sentenceCount } = verifyContentExpansion(inputs);
  assert.deepEqual(books.map(book => book.wordIds.length), [50, 50, 50]);
  // Pin the reviewed workplace choices too: swapping a meaning and distractor still parses.
  assert.equal(books[2].id, "custom-b9b4452ef4cd2c0da9c78c9b8346c09ad669bb0664fa9cbb98b8482d31f904ff");
  assert.equal(exampleCount, 100);
  assert.equal(sentenceCount, 250);
  const positions = books[2].words.map(word => {
    const order = choiceOrder(word.id);
    const position = order.findIndex(i => word.choices[i] === word.meaning);
    assert.equal(order[position], word.answerIndex);
    return position;
  });
  assert.equal(new Set(positions).size, 4);
});

test("even an importer-neutral byte change to either 0.8 CSV is rejected", () => {
  for (const file of [daily, "study-campus-50.csv"]) {
    const changed = structuredClone(inputs);
    changed.csv[file] += "\n";
    assert.deepEqual(previewWordbook(changed.csv[file]), previewWordbook(inputs.csv[file]));
    assert.throws(() => verifyContentExpansion(changed), /原书 SHA-256/);
  }
});

test("workplace requires ten explicit fields, five balanced topics and exactly fifty entries", () => {
  const fewer = editWorkplace(rows => rows.pop());
  assert.throws(() => verifyContentExpansion(fewer), /50 词/);
  const renamed = editWorkplace(rows => { rows[0][3] = "音标"; });
  assert.throws(() => verifyContentExpansion(renamed), /十列表头/);
  const unbalanced = editWorkplace(rows => { rows[1][6] = rows[11][6]; });
  assert.throws(() => verifyContentExpansion(unbalanced), /10 词/);
  const blank = editWorkplace(rows => { rows[1][3] = ""; });
  assert.throws(() => verifyContentExpansion(blank), /phonetic 不得留空/);
  const long = editWorkplace(rows => { rows[1][5] = "长".repeat(501); });
  assert.throws(() => verifyContentExpansion(long), /可选字段过长/);
});

test("automatic options and visually duplicated options cannot replace the three distractors", () => {
  const missing = editWorkplace(rows => rows[1].fill("", 7));
  assert.deepEqual(previewWordbook(missing.csv[workplace]).issues, []);
  assert.throws(() => verifyContentExpansion(missing), /distractor1 不得留空/);
  const same = editWorkplace(rows => { rows[1][7] = rows[1][1]; });
  assert.throws(() => verifyContentExpansion(same), /不同于正确释义/);
  const spaces = editWorkplace(rows => { rows[1][9] = rows[1][8].split("").join(" "); });
  assert.throws(() => verifyContentExpansion(spaces), /选项重复/);
});

test("rejects incomplete targets and collisions within a book, across books and with demo words", () => {
  const partial = editWorkplace(rows => { rows[1][2] = "The receptionist greeted us."; });
  assert.throws(() => verifyContentExpansion(partial), /完整目标词/);
  for (const word of ["shift", "Kettle", "notebook", "allocate"]) {
    const changed = editWorkplace(rows => {
      rows[1][0] = word;
      rows[1][2] = `The word is ${word}.`;
    });
    assert.throws(() => verifyContentExpansion(changed), /重复/);
  }
});

test("example lookup follows the book and word IDs independently of file order", () => {
  const reordered = structuredClone(inputs);
  reordered.examples.reverse();
  for (const group of reordered.examples) group.examples.reverse();
  assert.equal(verifyContentExpansion(reordered).exampleCount, 100);
});

test("examples cannot omit a word, reuse an ID or move to a different edition", () => {
  const reject = (change: (groups: typeof inputs.examples) => void, message: RegExp) => {
    const changed = structuredClone(inputs);
    change(changed.examples);
    assert.throws(() => verifyContentExpansion(changed), message);
  };
  reject(groups => groups.pop(), /两本原书/);
  reject(([a]) => a.examples.pop(), /50 条/);
  reject(([a, b]) => { b.bookId = a.bookId; }, /bookId/);
  reject(([a]) => { a.bookId += "-edited"; }, /bookId/);
  reject(([a]) => { a.examples[1].wordId = a.examples[0].wordId; }, /wordId/);
  reject(([a, b]) => { a.examples[0].wordId = b.examples[0].wordId; }, /wordId/);
  reject(([a]) => { a.examples[0].word = "drawer"; }, /原词不符/);
});

test("one new, bounded, complete occurrence per alternate context is required", () => {
  const reject = (context: string, message: RegExp) => {
    const changed = structuredClone(inputs);
    changed.examples[0].examples[0].context = context;
    assert.throws(() => verifyContentExpansion(changed), message);
  };
  reject("Two kettles stood on the shelf.", /完整目标词/);
  reject("A kettle stood next to another kettle.", /一个空/);
  reject("My kettle " + "x".repeat(500) + ".", /500 字符/);
  reject(previewWordbook(inputs.csv[daily]).words[0].context.replace(".", "!"), /重复例句/);
});

test("in-memory addition and reimport preserve both old books, wrong answers and due dates", () => {
  const { books } = verifyContentExpansion(inputs);
  const at = "2026-12-13T12:00:00.000Z";
  const operation = () => ({ id: randomUUID(), at, timezone: "America/Los_Angeles" });
  const imports = books.map(book => ({ ...operation(), type: "wordbook-import", book }));
  const old = applyPending(createProgress(), validateOperations(imports.slice(0, 2), Date.parse(at)));
  const answers = books.slice(0, 2).map(({ words: [first] }, i) => ({
    ...operation(), type: "answer", wordId: first.id, choiceIndex: (first.answerIndex + i) % 4,
  }));
  const studied = applyPending(old, validateOperations(answers, Date.parse(at), old));
  assert.equal(studied.words[answers[0].wordId].correct, 1);
  assert.equal(studied.words[answers[1].wordId].mistaken, true);
  const snapshot = structuredClone(studied.words);
  const expanded = applyPending(studied, validateOperations(imports, Date.parse(at), studied));
  assert.deepEqual(expanded.customBooks?.map(book => book.id), books.map(book => book.id));
  assert.deepEqual(expanded.words, snapshot);
});
