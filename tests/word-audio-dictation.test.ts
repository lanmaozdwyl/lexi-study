import assert from "node:assert/strict";
import { test } from "node:test";
import { checkDictation, dictationHint } from "../lib/word-audio-dictation.ts";

test("dictation reuses recall normalization for multi-word, case and typographic variants", () => {
  for (const input of ["  I’M   HERE  ", "Ｉ'm here", "i‘m here"]) {
    assert.equal(checkDictation(input, "I'm here").correct, true);
  }
  for (const input of ["", " ", "wellbeing", "well being", "well-beign"]) {
    assert.equal(checkDictation(input, "well-being").correct, false);
  }
});

test("feedback counts English letters only and does not reveal the word", () => {
  assert.match(checkDictation("taking", "taking off").message, /少了 3/);
  assert.match(checkDictation("words", "word").message, /多了 1/);
  assert.match(checkDictation("Im", "I'm").message, /标点/);
  assert.equal(dictationHint("I'm here"), "首字母是 I，共 6 个字母");
  assert.doesNotMatch(dictationHint("a"), /a/);
  assert.match(dictationHint("b".repeat(80)), /80/);
});
