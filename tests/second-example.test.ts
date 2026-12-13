import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { starterWordbooks } from "../lib/starter-wordbooks.ts";
import { starterPreview } from "../lib/starter-preview.ts";
import { secondExample } from "../lib/second-example.ts";
import { recallSentence } from "../lib/recall.ts";

test("only matching editions and words have a second context, never a new question ID", () => {
  assert.deepEqual(starterWordbooks.map(book => book.slug), ["daily-life", "study-campus", "workplace"]);
  for (const { file, slug } of starterWordbooks) {
    const text = readFileSync(new URL("../public/wordbooks/" + file, import.meta.url), "utf8");
    const book = starterPreview(file, text);
    for (const word of book.words) {
      assert.equal(secondExample(undefined, word), undefined);
      assert.equal(secondExample(book.id + "-new", word), undefined);
      assert.equal(secondExample(book.id, { ...word, word: "different" }), undefined);
      const context = secondExample(book.id, word);
      if (slug === "workplace") assert.equal(context, undefined);
      else {
        assert.ok(context && context !== word.context);
        assert.match(recallSentence({ ...word, context }), /______/);
      }
    }
  }
});
