import { test } from "node:test";
import assert from "node:assert/strict";
import { demoWords } from "../lib/study-data.ts";
import { matchesSpelling, recallSentence } from "../lib/recall.ts";
import { loadStarterInputs } from "../scripts/verify-starter-wordbooks.mts";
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

test("all 108 built-in and trial contexts produce a blank", async () => {
  const items = [...demoWords, ...(await loadStarterInputs()).flatMap(input => previewWordbook(input.text).words)];
  assert.equal(items.length, 108);
  for (const item of items) assert.match(recallSentence(item), /______/, item.word);
});
