import assert from "node:assert/strict";
import test from "node:test";
import { choiceOrder } from "../public/offline-store.js";
import { loadQualityInputs, verifyContentQuality } from "../scripts/verify-content-quality.mts";
import { readChoices } from "../tools/choice-review/data.mts";

const input = await loadQualityInputs();
const rows = await readChoices();

test("三册 150 个原题按文件、主题和 CSV 行号对应，排除 11 个候选", () => {
  const { books } = verifyContentQuality(input);
  assert.equal(rows.length, 150);
  assert.equal(new Set(rows.map(row => row.unit)).size, 15);
  for (const [i, row] of rows.entries()) {
    const book = Math.floor(i / 50);
    assert.equal(row.code, "DSW"[book] + String(i % 50 + 1).padStart(2, "0"));
    assert.equal(row.file, ["daily-life-50.csv", "study-campus-50.csv", "workplace-50.csv"][book]);
    assert.equal(row.line, i % 50 + 2);
    assert.equal(row.title, ["日常生活", "学习与校园", "职场沟通"][book]);
    const original = books[book].words[i % 50];
    for (const key of ["word", "context", "prompt", "unit", "explanation"] as const) {
      assert.equal(row[key], original[key]);
    }
  }
  assert.equal(input.candidates.length, 11);
  for (const { code, original, proposed } of input.candidates) {
    assert.equal(rows.find(row => row.code === code)?.context, original.context);
    assert.ok(!rows.some(row => row.context === proposed.context));
  }
});

test("600 个选项与试学、正式及离线练习逐位一致，正确字母按实际显示位置核对", () => {
  const items = verifyContentQuality(input).books.flatMap(book => book.words);
  assert.equal(rows.flatMap(row => row.choices).length, 600);
  assert.equal(new Set(rows.map(row => row.answer)).size, 4);
  assert.ok(rows.some((row, i) => row.answer !== items[i].answerIndex));
  for (const [i, item] of items.entries()) {
    const row = rows[i];
    assert.equal(row.choices[row.answer], item.meaning);
    assert.equal(new Set(row.choices).size, 4);
    for (const [position, original] of choiceOrder(item.id).entries()) {
      assert.equal(row.choices[position], item.choices[original], row.code);
      assert.equal(row.answer === position, item.answerIndex === original);
    }
  }
});
