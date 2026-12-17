// The CSV is the source of truth. Build a small lookup for saved book editions
// without changing the existing import format, progress hashes or offline schema.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { openWordbooks } from "../lib/starter-wordbooks.ts";
import { starterPreview } from "../lib/starter-preview.ts";
import { readDelimited } from "../lib/wordbook-import.ts";

export function indexOpenExamples() {
  return openWordbooks.map(({ file, slug }) => {
    const csv = readFileSync(new URL("../public/wordbooks/" + file, import.meta.url), "utf8");
    const { id: bookId, words } = starterPreview(file, csv);
    const [header, ...rows] = readDelimited(csv, ",");
    assert.deepEqual(header.cells.slice(10), ["lexiconSource","secondContext","translation","exampleSource"]);
    const examples = rows.map(({ cells }, i) => {
      assert.equal(cells.length, 14);
      const [word] = cells;
      const [lexicon, context, translation, credit] = cells.slice(10);
      assert.ok(lexicon.includes("Open English Wordnet Community 2026") && lexicon.includes("creativecommons.org/licenses/by/4.0/"));
      assert.equal(words[i].word, word);
      const match = /^Tatoeba CC0 https:\/\/tatoeba\.org\/en\/sentences\/show\/([1-9]\d*)$/.exec(credit);
      assert.ok(match || credit === "词舟原创", word);
      return { word, context, translation, ...(match && { tatoebaId: Number(match[1]) }) };
    });
    return { slug, bookId, examples };
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(new URL("../content/open-examples.json", import.meta.url), JSON.stringify(indexOpenExamples(), null, 2) + "\n");
}
