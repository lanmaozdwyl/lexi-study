import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { applyBookUpdate } from "../lib/book-management.ts";
import { filterCollection, previewCollection, startCollectionRound } from "../lib/collection-filter.ts";
import { MAX_ROUND_SIZE } from "../lib/focus-practice.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import { createProgress, type StudyProgress } from "../lib/study-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const at = "2026-01-02T00:00:00.000Z";
const later = "2026-01-03T00:00:00.000Z";
const all = { query: "", bookId: "", rating: "", favoritesOnly: false };
const fixed = () => 0;

function loadOfficialPair() {
  const cet4 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet4.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 12);
  const cet6 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet6.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 12);
  registerLoadedOfficialBook("official-cet4", cet4);
  registerLoadedOfficialBook("official-cet6", cet6);
  return { cet4, cet6 };
}

function book(...rows: string[]) {
  const preview = previewWordbook(["word,meaning,context,distractor1,distractor2,distractor3",
    ...rows.map(row => row + ",甲,乙,丙")].join("\n"));
  assert.deepEqual(preview.issues, []);
  return makeImportedBook("自编", "合成", preview.words, at);
}

test("favorites keep recency and intersect word, meaning, context, book and rating", (t) => {
  clearLoadedOfficialCache();
  const { cet4 } = loadOfficialPair();
  t.after(() => clearLoadedOfficialCache());

  const dictAbility = cet4.find((w) => w.id === "dict-ability") ?? cet4[0];
  const custom = book(`${dictAbility.word},自编能力,They have strong ${dictAbility.word} in funds.`, "sail,航行,We sail home.");
  const [other, sail] = custom.wordIds;
  const progress: StudyProgress = {
    ...createProgress(), customBooks: [custom],
    wordCollection: {
      [dictAbility.id]: { favorite: { value: true, at }, familiarity: { value: "unsure", at } },
      [other]: { favorite: { value: true, at: later }, familiarity: { value: "known", at } },
      [sail]: { favorite: { value: false, at }, familiarity: { value: "known", at } },
    },
  };

  const favorites = { ...all, favoritesOnly: true };
  const ids = (filters: typeof all) => filterCollection(progress, filters).matches.map(word => word.id);
  assert.deepEqual(ids(favorites), [other, dictAbility.id]);
  assert.deepEqual(ids({ ...favorites, query: `  ${dictAbility.word.toUpperCase()} ` }), [other, dictAbility.id]);
  assert.deepEqual(ids({ ...favorites, query: "自编" }), [other]);
  assert.deepEqual(ids({ ...favorites, rating: "unsure" }), [dictAbility.id]);
  assert.deepEqual(ids({ ...favorites, query: "FUNDS", rating: "known", bookId: custom.id }), [other]);
  assert.deepEqual(ids({ ...all, bookId: custom.id, rating: "known" }), [other, sail]);
  assert.ok(ids({ ...all, bookId: "official-cet4", rating: "unmarked" }).length >= 10);
});

test("one match can use other visible books for options, homographs stay distinct by ID", (t) => {
  clearLoadedOfficialCache();
  const { cet4 } = loadOfficialPair();
  t.after(() => clearLoadedOfficialCache());

  const target = cet4[0];
  const custom = book(`${target.word},划拨,They test ${target.word} in March.`, "sail,航行,We sail home.");
  const [other, sail] = custom.wordIds;
  const progress: StudyProgress = {
    ...createProgress(), customBooks: [custom],
    wordCollection: {
      [target.id]: { favorite: { value: true, at }, familiarity: { value: "unsure", at } },
      [other]: { favorite: { value: true, at: later }, familiarity: { value: "known", at } },
      [sail]: { favorite: { value: false, at }, familiarity: { value: "known", at } },
    },
  };

  const before = structuredClone(progress);
  for (const mode of ["text", "listen", "mixed"] as const) {
    for (const bookId of ["", custom.id]) {
      const filters = { ...all, query: target.word, bookId };
      const shown = filterCollection(progress, filters);
      const ids = bookId ? [other] : [target.id, other];
      assert.deepEqual(previewCollection(shown), { available: ids.length, count: ids.length });
      const round = startCollectionRound(progress, filters, shown, mode, fixed)!;
      assert.deepEqual(new Set(round.questions.map(q => q.word.id)), new Set(ids));
      for (const [i, q] of round.questions.entries()) {
        assert.equal(q.mode, mode === "mixed" ? (i ? "listen" : "text") : mode);
        assert.equal(q.options.filter(option => option.word === target.word).length, 1);
        assert.ok(q.options.some(option => !custom.wordIds.includes(option.id) && option.id !== q.word.id));
      }
    }
  }
  assert.deepEqual(progress, before);
});

test("all pages participate before the random 100-question cap", (t) => {
  clearLoadedOfficialCache();
  loadOfficialPair();
  t.after(() => clearLoadedOfficialCache());

  const letters = "abcdefghijklmnopqrstuvwxyz";
  const rows = Array.from({ length: 103 }, (_, i) => {
    const word = "sample" + letters[Math.floor(i / 26)] + letters[i % 26];
    return word + ",词义" + i + ",Read " + word + " aloud.";
  });
  const first = book(...rows.slice(0, 38));
  const last = book(...rows.slice(38));
  const data = { ...createProgress(), customBooks: [first, last] };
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

test("missing, archived and newly changed selections cannot widen a round or use hidden options", (t) => {
  clearLoadedOfficialCache();
  const { cet4 } = loadOfficialPair();
  t.after(() => clearLoadedOfficialCache());

  const custom = book("harbor,港口,They harbor hopes.", "sail,航行,We sail home.");
  const [harborId, sail] = custom.wordIds;
  const progress: StudyProgress = {
    ...createProgress(),
    customBooks: [custom],
    wordCollection: {
      [cet4[0].id]: { favorite: { value: true, at } },
      [harborId]: { favorite: { value: true, at: later } },
    },
  };
  const archived = applyBookUpdate(progress, { bookId: custom.id, archived: true }, later);
  for (const data of [archived, createProgress()]) {
    const filters = { ...all, bookId: custom.id };
    const hidden = filterCollection(data, filters);
    assert.equal(hidden.matches.length, 0);
    assert.deepEqual(previewCollection(hidden), { available: 0, count: 0 });
    assert.equal(startCollectionRound(data, filters, filterCollection(progress, filters), "text"), null);
    const visible = filterCollection(data, all);
    const round = startCollectionRound(data, all, visible, "text", fixed)!;
    assert.ok(round.questions.length > 0);
    assert.ok(round.questions.every(q => q.options.every(item => !custom.wordIds.includes(item.id))));
  }
  const favorites = { ...all, favoritesOnly: true };
  const changed = { ...progress, wordCollection: { [cet4[0].id]: progress.wordCollection![cet4[0].id], [sail]: { favorite: { value: true, at } } } };
  assert.equal(startCollectionRound(changed, favorites, filterCollection(progress, favorites), "text"), null);
});

test("empty and unplayable matches never start, partial results report the playable subset", () => {
  const helper = book("alpha,水果,We eat alpha fruit.", "beta,快乐,We feel beta happy.", "gamma,勇敢,Be gamma brave.");
  const conflict = book("sail,水果、快乐、勇敢、分配、有韧性的、一瞥、深思熟虑的、生动的、保留、评估、出现,We sail back.",
    "anchor,anchor,We anchor here.", "vivid,生动的,Colors are vivid.");
  const data = { ...createProgress(), customBooks: [conflict, helper] };
  for (const query of ["sail", "anchor", "missing", ""]) {
    const filters = { ...all, bookId: conflict.id, query };
    const shown = filterCollection(data, filters);
    assert.equal(shown.matches.length, !query ? 3 : query === "missing" ? 0 : 1);
    assert.deepEqual(previewCollection(shown), { available: query ? 0 : 1, count: query ? 0 : 1 });
    const round = startCollectionRound(data, filters, shown, "text", fixed);
    assert.deepEqual(round?.questions.map(q => q.word.id) ?? [], query ? [] : [conflict.wordIds[2]]);
  }
});
