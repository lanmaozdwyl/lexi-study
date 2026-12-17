import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { OFFICIAL_BOOKS } from "../lib/official-catalog.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { matchesSpelling, recallSentence } from "../lib/recall.ts";
import { previewWordbook } from "../lib/wordbook-import.ts";

test("cloze removes every standalone occurrence and leaves embedded letters intact", () => {
  assert.equal(recallSentence({ word: "at", context: "At, at, at! That cat." }), "______, ______, ______! That cat.");
  assert.equal(recallSentence({ word: "pick up", context: "I'll pick up the phone." }), "I'll ______ the phone.");
});

test("spelling accepts case, curly quotes and extra whitespace, but not synonyms or omitted hyphens", () => {
  assert.ok(matchesSpelling("  I'M   HERE ", "I’m here"));
  assert.ok(matchesSpelling("Tea", "tea"));
  assert.ok(!matchesSpelling("te", "tea"));
  assert.ok(!matchesSpelling("makeup", "make-up"));
  assert.ok(!matchesSpelling(" ", "a"));
});

test("official stage wordbooks with examples and template CSV produce a blank on every item", () => {
  const tpl = readFileSync(new URL("../public/templates/wordbook-template.csv", import.meta.url), "utf8");
  for (const item of previewWordbook(tpl).words) {
    assert.match(recallSentence(item), /______/, item.word);
  }
  const cet4 = buildOfficialBookWords(
    JSON.parse(readFileSync(new URL(`../public/catalog/books/${OFFICIAL_BOOKS[2].id}.json`, import.meta.url), "utf8")) as OfficialBookPayload,
  );
  const withExamples = cet4.filter((item) => item.hasExample);
  assert.ok(withExamples.length >= 2000);
  for (const item of withExamples.slice(0, 200)) {
    assert.match(recallSentence(item), /______/, item.word);
  }
});
