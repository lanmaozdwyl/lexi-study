import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { applyBookUpdate } from "../lib/book-management.ts";
import { filterMistakes } from "../lib/mistake-filter.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import { applyAnswer, createProgress, getStudyQueue, type StudyProgress } from "../lib/study-engine.ts";
import { applyCollectionUpdate } from "../lib/word-collection.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const at = "2026-01-01T12:00:00.000Z";
const later = "2026-01-02T12:00:00.000Z";
const all = { bookId: "", rating: "" };

function setupFixtures() {
  const cet4 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet4.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 20);
  const cet6 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet6.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 20);
  const ky = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-ky.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 20);
  registerLoadedOfficialBook("official-cet4", cet4);
  registerLoadedOfficialBook("official-cet6", cet6);
  registerLoadedOfficialBook("official-ky", ky);

  // wShared: in cet4 & ky, NOT cet6; wCet4Only: in cet4, NOT ky/cet6; wAllThree: in cet4, cet6, ky
  const wShared = cet4.find((w) => ky.some((k) => k.id === w.id) && !cet6.some((s) => s.id === w.id)) ?? cet4[0];
  const wCet4Only = cet4.find((w) => !ky.some((k) => k.id === w.id) && w.id !== wShared.id) ?? cet4[1];
  const wThird = cet4.find((w) => w.id !== wShared.id && w.id !== wCet4Only.id)!;
  const wPass = cet4.find((w) => w.id !== wShared.id && w.id !== wCet4Only.id && w.id !== wThird.id)!;

  const preview = previewWordbook([
    "word,meaning,context,distractor1,distractor2,distractor3",
    `${wShared.word},自编含义,They ${wShared.word} funds every May.,胜任,撤离,遭遇`,
    "dock,码头,We meet at the dock.,水手,铁锚,海浪",
  ].join("\n"));
  assert.deepEqual(preview.issues, []);
  const book = makeImportedBook("航运", "自编", preview.words, at);
  const [other, dock] = book.wordIds;

  const original: StudyProgress = {
    ...createProgress(), activeWordbook: "official-cet6", dailyGoal: 19, customBooks: [book],
    wordCollection: {
      [wShared.id]: { familiarity: { value: "unsure", at } },
      [other]: { familiarity: { value: "known", at } },
      [dock]: { favorite: { value: true, at } },
      [wThird.id]: { familiarity: { value: "unmarked", at } },
      [wCet4Only.id]: { familiarity: { value: "unknown", at } },
    },
  };
  const mistakes = [wShared.id, wCet4Only.id, wThird.id, other, dock];
  const data = mistakes.reduce((p, id) => applyAnswer(p, id, false, new Date(at)),
    applyAnswer(original, wPass.id, true, new Date(at)));
  return { wShared, wCet4Only, wThird, book, other, dock, original, mistakes, data };
}

const ids = (progress: StudyProgress, bookId = "", rating = "") =>
  filterMistakes(progress, { bookId, rating }).matches.map(row => row.word.id);

test("the full list matches formal practice, includes shared words once and separates homographs", (t) => {
  clearLoadedOfficialCache();
  const { wShared, wCet4Only, wThird, book, other, dock, original, mistakes, data } = setupFixtures();
  t.after(() => clearLoadedOfficialCache());

  assert.deepEqual(new Set(ids(data)), new Set(mistakes));
  assert.deepEqual(new Set(ids(data)), new Set(getStudyQueue(data, "mistakes", new Date(later)).map(w => w.id)));
  assert.deepEqual(new Set(ids(data, "official-cet4")), new Set([wShared.id, wCet4Only.id, wThird.id]));
  assert.ok(ids(data, "official-ky").includes(wShared.id));
  assert.deepEqual(ids(data, book.id), [other, dock]);
  assert.equal(filterMistakes(data, all).matches.filter(row => row.word.word === wShared.word).length, 2);
  assert.equal(filterMistakes(original, all).total, 0);
});

test("book and current rating intersect, including missing, favorite-only and cleared ratings", (t) => {
  clearLoadedOfficialCache();
  const { wShared, wCet4Only, wThird, book, other, dock, data } = setupFixtures();
  t.after(() => clearLoadedOfficialCache());

  const before = structuredClone(data);
  assert.deepEqual(ids(data, "", "known"), [other]);
  assert.deepEqual(ids(data, "", "unsure"), [wShared.id]);
  assert.deepEqual(ids(data, "official-cet4", "unknown"), [wCet4Only.id]);
  assert.deepEqual(new Set(ids(data, "", "unmarked")), new Set([wThird.id, dock]));
  assert.deepEqual(ids(data, "official-ky", "known"), []);
  assert.deepEqual(ids(data, "", "invalid"), []);
  assert.equal(filterMistakes(data, { bookId: book.id, rating: "unsure" }).total, 5);
  assert.deepEqual(data, before);
});

test("unavailable book never falls back to all, even after the last visible mistake disappears", (t) => {
  clearLoadedOfficialCache();
  const { book, other, data } = setupFixtures();
  t.after(() => clearLoadedOfficialCache());

  const selected = { bookId: book.id, rating: "known" };
  const archived = applyBookUpdate(data, { bookId: book.id, archived: true }, at);
  for (const [progress, total] of [[archived, 3], [createProgress(), 0]] as const) {
    const result = filterMistakes(progress, selected);
    assert.equal(result.missingBook, true);
    assert.ok(!result.books.some(item => item.id === book.id));
    assert.deepEqual(result.matches, []);
    assert.equal(result.total, total);
  }
  const restored = applyBookUpdate(archived, { bookId: book.id, archived: false, name: "港口" }, later);
  const result = filterMistakes(restored, selected);
  assert.equal(result.missingBook, false);
  assert.equal(result.books.find(item => item.id === book.id)?.name, "港口");
  assert.deepEqual(ids(restored, book.id, "known"), [other]);
  assert.deepEqual(restored.words, data.words);
});

test("a rating update changes matches immediately, favorite changes do not change membership", (t) => {
  clearLoadedOfficialCache();
  const { book, dock, data } = setupFixtures();
  t.after(() => clearLoadedOfficialCache());

  const marked = applyCollectionUpdate(data, { field: "familiarity", value: "unknown", at: later, wordId: dock });
  const removed = applyCollectionUpdate(marked, { field: "favorite", value: false, at: later, wordId: dock });
  assert.deepEqual(ids(data, book.id, "unmarked"), [dock]);
  assert.deepEqual(ids(marked, book.id, "unmarked"), []);
  assert.deepEqual(ids(removed, book.id, "unknown"), [dock]);
  assert.deepEqual(filterMistakes(removed, all), filterMistakes(marked, all));
  assert.deepEqual(removed.words, data.words);
});

test("formal success removes only that ID, independent of its rating or the active book", (t) => {
  clearLoadedOfficialCache();
  const { wShared, book, other, mistakes, data } = setupFixtures();
  t.after(() => clearLoadedOfficialCache());

  const correct = applyAnswer(data, other, true, new Date(later));
  assert.deepEqual(ids(correct, book.id, "known"), []);
  assert.ok(ids(correct, "official-ky").includes(wShared.id));
  assert.equal(filterMistakes(correct, all).total, 4);
  assert.deepEqual(new Set(ids(applyAnswer(correct, other, false, new Date(Date.parse(later) + 1)))), new Set(mistakes));
});
