import assert from "node:assert/strict";
import test from "node:test";
import { applyBookUpdate } from "../lib/book-management.ts";
import { filterMistakes } from "../lib/mistake-filter.ts";
import { applyAnswer, createProgress, getStudyQueue, type StudyProgress } from "../lib/study-engine.ts";
import { applyCollectionUpdate } from "../lib/word-collection.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const at = "2026-01-01T12:00:00.000Z";
const later = "2026-01-02T12:00:00.000Z";
const preview = previewWordbook([
  "word,meaning,context,distractor1,distractor2,distractor3",
  "allocate,划拨,They allocate funds every May.,胜任,撤离,遭遇",
  "dock,码头,We meet at the dock.,水手,铁锚,海浪",
].join("\n"));
assert.deepEqual(preview.issues, []);
const book = makeImportedBook("航运", "自编", preview.words, at);
const [other, dock] = book.wordIds;
const all = { bookId: "", rating: "" };
const original: StudyProgress = {
  ...createProgress(), activeWordbook: "cet6", dailyGoal: 19, customBooks: [book],
  wordCollection: {
    allocate: { familiarity: { value: "unsure", at } },
    [other]: { familiarity: { value: "known", at } },
    [dock]: { favorite: { value: true, at } },
    vivid: { familiarity: { value: "unmarked", at } },
    retain: { familiarity: { value: "unknown", at } },
  },
};
const mistakes = ["allocate", "vivid", "retain", other, dock];
const data = mistakes.reduce((p, id) => applyAnswer(p, id, false, new Date(at)),
  applyAnswer(original, "assess", true, new Date(at)));
const ids = (progress: StudyProgress, bookId = "", rating = "") =>
  filterMistakes(progress, { bookId, rating }).matches.map(row => row.word.id);

test("the full list matches formal practice, includes shared words once and separates homographs", () => {
  assert.deepEqual(ids(data), mistakes);
  assert.deepEqual(ids(data), getStudyQueue(data, "mistakes", new Date(later)).map(word => word.id));
  assert.deepEqual(ids(data, "daily"), ["allocate", "vivid", "retain"]);
  assert.deepEqual(ids(data, "cet4"), ["allocate", "retain"]);
  assert.deepEqual(ids(data, "graduate"), ["allocate"]);
  assert.deepEqual(ids(data, book.id), [other, dock]);
  assert.equal(filterMistakes(data, all).matches.filter(row => row.word.word === "allocate").length, 2);
  assert.equal(filterMistakes(original, all).total, 0);
});

test("book and current rating intersect, including missing, favorite-only and cleared ratings", () => {
  const before = structuredClone(data);
  assert.deepEqual(ids(data, "", "known"), [other]);
  assert.deepEqual(ids(data, "", "unsure"), ["allocate"]);
  assert.deepEqual(ids(data, "cet4", "unknown"), ["retain"]);
  assert.deepEqual(ids(data, "", "unmarked"), ["vivid", dock]);
  assert.deepEqual(ids(data, "graduate", "known"), []);
  assert.deepEqual(ids(data, "", "invalid"), []);
  assert.equal(filterMistakes(data, { bookId: book.id, rating: "unsure" }).total, 5);
  assert.deepEqual(data, before);
});

test("unavailable book never falls back to all, even after the last visible mistake disappears", () => {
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

test("a rating update changes matches immediately, favorite changes do not change membership", () => {
  const marked = applyCollectionUpdate(data, { field: "familiarity", value: "unknown", at: later, wordId: dock });
  const removed = applyCollectionUpdate(marked, { field: "favorite", value: false, at: later, wordId: dock });
  assert.deepEqual(ids(data, book.id, "unmarked"), [dock]);
  assert.deepEqual(ids(marked, book.id, "unmarked"), []);
  assert.deepEqual(ids(removed, book.id, "unknown"), [dock]);
  assert.deepEqual(filterMistakes(removed, all), filterMistakes(marked, all));
  assert.deepEqual(removed.words, data.words);
});

test("formal success removes only that ID, independent of its rating or the active book", () => {
  const correct = applyAnswer(data, other, true, new Date(later));
  assert.deepEqual(ids(correct, book.id, "known"), []);
  assert.deepEqual(ids(correct, "graduate"), ["allocate"]);
  assert.equal(filterMistakes(correct, all).total, 4);
  assert.deepEqual(ids(applyAnswer(correct, other, false, new Date(Date.parse(later) + 1))), mistakes);
});
