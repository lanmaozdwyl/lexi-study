import assert from "node:assert/strict";
import test from "node:test";
import { applyBookUpdate } from "../lib/book-management.ts";
import { filterCollection, previewCollection, startCollectionRound } from "../lib/collection-filter.ts";
import { MAX_ROUND_SIZE } from "../lib/focus-practice.ts";
import { createProgress, type StudyProgress } from "../lib/study-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const at = "2026-01-02T00:00:00.000Z";
const later = "2026-01-03T00:00:00.000Z";
const all = { query: "", bookId: "", rating: "", favoritesOnly: false };
const fixed = () => 0;

function book(...rows: string[]) {
  const preview = previewWordbook(["word,meaning,context,distractor1,distractor2,distractor3",
    ...rows.map(row => row + ",甲,乙,丙")].join("\n"));
  assert.deepEqual(preview.issues, []);
  return makeImportedBook("自编", "合成", preview.words, at);
}

const custom = book("allocate,划拨,They allocate funds in March.", "sail,航行,We sail home.");
const [other, sail] = custom.wordIds;
const progress: StudyProgress = {
  ...createProgress(), customBooks: [custom],
  wordCollection: {
    allocate: { favorite: { value: true, at }, familiarity: { value: "unsure", at } },
    [other]: { favorite: { value: true, at: later }, familiarity: { value: "known", at } },
    [sail]: { favorite: { value: false, at }, familiarity: { value: "known", at } },
  },
};

test("favorites keep recency and intersect word, meaning, context, book and rating", () => {
  const favorites = { ...all, favoritesOnly: true };
  const ids = (filters: typeof all) => filterCollection(progress, filters).matches.map(word => word.id);
  assert.deepEqual(ids(favorites), [other, "allocate"]);
  assert.deepEqual(ids({ ...favorites, query: "  ALLoCate " }), [other, "allocate"]);
  assert.deepEqual(ids({ ...favorites, query: "拨" }), [other]);
  assert.deepEqual(ids({ ...favorites, query: "funds", rating: "unsure" }), ["allocate"]);
  assert.deepEqual(ids({ ...favorites, query: "FUNDS", rating: "known", bookId: custom.id }), [other]);
  assert.deepEqual(ids({ ...all, bookId: custom.id, rating: "known" }), [other, sail]);
  assert.deepEqual(ids({ ...all, bookId: "cet4", rating: "unmarked" }), ["glimpse", "retain", "assess"]);
  assert.equal(filterCollection(progress, { ...favorites, bookId: "cet6" }).savedCount, 2);
});

test("one match can use other visible books for options, homographs stay distinct by ID", () => {
  const before = structuredClone(progress);
  for (const mode of ["text", "listen", "mixed"] as const) {
    for (const bookId of ["", custom.id]) {
      const filters = { ...all, query: "allocate", bookId };
      const shown = filterCollection(progress, filters);
      const ids = bookId ? [other] : ["allocate", other];
      assert.deepEqual(previewCollection(shown), { available: ids.length, count: ids.length });
      const round = startCollectionRound(progress, filters, shown, mode, fixed)!;
      assert.deepEqual(new Set(round.questions.map(q => q.word.id)), new Set(ids));
      for (const [i, q] of round.questions.entries()) {
        assert.equal(q.mode, mode === "mixed" ? (i ? "listen" : "text") : mode);
        assert.equal(q.options.filter(option => option.word === "allocate").length, 1);
        assert.ok(q.options.some(option => !custom.wordIds.includes(option.id) && option.id !== q.word.id));
      }
    }
  }
  assert.deepEqual(progress, before);
});

test("all pages participate before the random 100-question cap", () => {
  const letters = "abcdefghijklmnopqrstuvwxyz";
  const rows = Array.from({ length: 103 }, (_, i) => {
    const word = "sample" + letters[Math.floor(i / 26)] + letters[i % 26];
    return word + ",词义" + i + ",Read " + word + " aloud.";
  });
  const first = book(...rows.slice(0, 38));
  const last = book(...rows.slice(38));
  const data = { ...progress, customBooks: [first, last] };
  for (const bookId of [first.id, ""]) {
    const filters = { ...all, bookId, query: "aloud" };
    const shown = filterCollection(data, filters);
    const available = bookId ? 38 : 103;
    const count = bookId ? 38 : MAX_ROUND_SIZE;
    assert.deepEqual(previewCollection(shown), { available, count });
    const ids = startCollectionRound(data, filters, shown, "text", fixed)!.questions.map(q => q.word.id);
    assert.equal(new Set(ids).size, count);
    assert.ok(ids.includes(first.wordIds[37]));
    if (!bookId) assert.ok(ids.includes(last.wordIds[62]));
    assert.ok(ids.every(id => shown.matches.some(item => item.id === id)));
  }
});

test("missing, archived and newly changed selections cannot widen a round or use hidden options", () => {
  const archived = applyBookUpdate(progress, { bookId: custom.id, archived: true }, later);
  for (const data of [archived, createProgress()]) {
    const filters = { ...all, bookId: custom.id };
    const hidden = filterCollection(data, filters);
    assert.equal(hidden.matches.length, 0);
    assert.deepEqual(previewCollection(hidden), { available: 0, count: 0 });
    assert.equal(startCollectionRound(data, filters, filterCollection(progress, filters), "text"), null);
    const visible = filterCollection(data, all);
    const round = startCollectionRound(data, all, visible, "text", fixed)!;
    assert.equal(round.questions.length, 8);
    assert.ok(round.questions.every(q => q.options.every(item => !custom.wordIds.includes(item.id))));
  }
  const favorites = { ...all, favoritesOnly: true };
  const changed = { ...progress, wordCollection: { allocate: progress.wordCollection!.allocate,
    [sail]: { favorite: { value: true, at } } } };
  assert.equal(startCollectionRound(changed, favorites, filterCollection(progress, favorites), "text"), null);
});

test("empty and unplayable matches never start, partial results report the playable subset", () => {
  const conflict = book("sail,分配、有韧性的、一瞥、深思熟虑的、生动的、保留、评估、出现,We sail back.",
    "anchor,anchor,We anchor here.", "vivid,生动的,Colors are vivid.");
  const data = { ...createProgress(), customBooks: [conflict] };
  for (const query of ["sail", "anchor", "missing", ""]) {
    const filters = { ...all, bookId: conflict.id, query };
    const shown = filterCollection(data, filters);
    assert.equal(shown.matches.length, !query ? 3 : query === "missing" ? 0 : 1);
    assert.deepEqual(previewCollection(shown), { available: query ? 0 : 1, count: query ? 0 : 1 });
    const round = startCollectionRound(data, filters, shown, "text", fixed);
    assert.deepEqual(round?.questions.map(q => q.word.id) ?? [], query ? [] : [conflict.wordIds[2]]);
  }
});
