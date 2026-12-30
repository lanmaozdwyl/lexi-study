import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import {
  DEFAULT_OFFICIAL_BOOK,
  OFFICIAL_BOOKS,
  OFFICIAL_STAGES,
  isOfficialBookId,
  isOfficialWordId,
  migrateLegacyBookId,
  officialAnswerIndex,
} from "../lib/official-catalog.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";

test("OFFICIAL_STAGES and OFFICIAL_BOOKS define 8 multi-thousand-word staged books", () => {
  assert.equal(OFFICIAL_STAGES.length, 4);
  assert.equal(OFFICIAL_BOOKS.length, 8);
  assert.equal(DEFAULT_OFFICIAL_BOOK, "official-cet4");
  for (const book of OFFICIAL_BOOKS) {
    assert.ok(isOfficialBookId(book.id));
    assert.ok(book.wordCount >= 1600, `${book.id} should have >= 1600 words`);
    assert.ok(book.unitCount >= 30);
    assert.ok(book.exampleCount >= 1500);
  }
});

test("migrateLegacyBookId maps deprecated short booklet IDs to official equivalents", () => {
  assert.equal(migrateLegacyBookId("daily"), "official-cet4");
  assert.equal(migrateLegacyBookId("cet4"), "official-cet4");
  assert.equal(migrateLegacyBookId("cet6"), "official-cet6");
  assert.equal(migrateLegacyBookId("graduate"), "official-ky");
  assert.equal(migrateLegacyBookId("ielts"), "official-ielts");
  assert.equal(migrateLegacyBookId("official-gre"), "official-gre");
});

test("every official book JSON matches catalog wordCount and generates deterministic 4-choice cards", async () => {
  for (const meta of OFFICIAL_BOOKS) {
    const raw = await readFile(join(process.cwd(), "public/catalog/books", `${meta.id}.json`), "utf8");
    const payload = JSON.parse(raw) as OfficialBookPayload;
    assert.equal(payload.id, meta.id);
    assert.equal(payload.words.length, meta.wordCount);

    const built = buildOfficialBookWords(payload);
    assert.equal(built.length, meta.wordCount);
    const sample = built[0];
    assert.ok(isOfficialWordId(sample.id));
    assert.equal(sample.choices.length, 4);
    assert.equal(new Set(sample.choices).size, 4, "4 choices must be distinct");
    assert.equal(sample.answerIndex, officialAnswerIndex(sample.id));
    assert.ok(sample.choices[sample.answerIndex].length > 0);
  }
});
