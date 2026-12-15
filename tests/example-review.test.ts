import assert from "node:assert/strict";
import test from "node:test";
import { secondExample } from "../lib/second-example.ts";
import { loadQualityInputs, verifyContentQuality } from "../scripts/verify-content-quality.mts";
import { pairExamples, readSources } from "../tools/example-review/data.mts";

const input = await readSources();
const rows = pairExamples(input);

test("D/S/W 各 50 题按 CSV 行号逐字对应正式题和站内第二句，排除 11 份改稿", async () => {
  const quality = await loadQualityInputs();
  const { books } = verifyContentQuality(quality);
  assert.equal(rows.length, 150);
  assert.equal(new Set(rows.flatMap(row => [row.context, row.second])).size, 300);
  for (const [i, book] of books.entries()) {
    const slice = rows.slice(50 * i, 50 * (i + 1));
    assert.equal(new Set(slice.map(row => row.unit)).size, 5);
    for (const [j, item] of book.words.entries()) {
      const row = slice[j];
      assert.equal(row.code, "DSW"[i] + String(j + 1).padStart(2, "0"));
      assert.equal(row.line, j + 2);
      assert.equal(row.file, ["daily-life-50.csv", "study-campus-50.csv", "workplace-50.csv"][i]);
      assert.equal(row.title, ["日常生活", "学习与校园", "职场沟通"][i]);
      for (const field of ["word", "meaning", "unit", "context"] as const) assert.equal(row[field], item[field]);
      assert.equal(row.second, secondExample(book.id, item));
    }
  }
  for (const { code, original, proposed } of quality.candidates) {
    assert.equal(rows.find(row => row.code === code)?.context, original.context);
    assert.ok(rows.every(row => ![row.context, row.second].includes(proposed.context)));
  }
});

test("补句与书目乱序仍按文件和 ID 关联", () => {
  const copy = structuredClone(input);
  copy.books.reverse();
  for (const group of copy.groups.reverse()) group.examples.reverse();
  assert.deepEqual(pairExamples(copy), rows);
});

function reject(change: (copy: typeof input) => void, error: RegExp) {
  const copy = structuredClone(input);
  change(copy);
  assert.throws(() => pairExamples(copy), error);
}

test("拒绝重复书号、缺补句、重号、跨书和错行", () => {
  reject(({ groups }) => { groups[0] = groups[1]; }, /书号重复/);
  reject(({ groups }) => groups[2].examples.pop(), /50 条/);
  reject(({ groups }) => { groups[1].examples[0] = groups[1].examples[1]; }, /编号重复/);
  reject(({ groups }) => { groups[2].examples[0].wordId = groups[0].examples[0].wordId; }, /W01/);
  reject(({ books }) => books[1].words.reverse(), /S01/);
});

test("拒绝拼写不符、语境错配、重复语境和重复目标词", () => {
  reject(({ groups }) => { groups[0].examples[0].word = "Kettle"; }, /D01/);
  reject(({ groups }) => { groups[1].examples[49].context = groups[0].examples[0].context; }, /S50/);
  reject(({ books, groups }) => { groups[2].examples[49].context = books[2].words[49].context; }, /W50 语境重复/);
  reject(({ groups }) => { groups[0].examples[0].context = "Kettle or kettle?"; }, /D01/);
});
