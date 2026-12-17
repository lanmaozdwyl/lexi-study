import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { applyBookUpdate } from "../lib/book-management.ts";
import { MAX_ROUND_SIZE, advanceQuestion, answerQuestion, retryRound, retrySelected } from "../lib/focus-practice.ts";
import { filterMistakes } from "../lib/mistake-filter.ts";
import { previewMistakes, startMistakeRound } from "../lib/mistake-practice.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import { applyAnswer, createProgress, type StudyProgress } from "../lib/study-engine.ts";
import { applyCollectionUpdate } from "../lib/word-collection.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const at = "2026-01-02T12:00:00.000Z";
const time = new Date(at);
const all = { bookId: "", rating: "" };
const fixed = () => 0;

function makeBook(rows: string[]) {
  const preview = previewWordbook(["word,meaning,context,distractor1,distractor2,distractor3",
    ...rows.map(row => row + ",甲,乙,丙")].join("\n"));
  assert.deepEqual(preview.issues, []);
  return makeImportedBook("练习", "自编", preview.words, at);
}

function mistakes(progress: StudyProgress, ids: string[]) {
  return ids.reduce((state, id) => applyAnswer(state, id, false, time), progress);
}

function setup() {
  const cet4 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet4.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 10);
  const ky = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-ky.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 10);
  registerLoadedOfficialBook("official-cet4", cet4);
  registerLoadedOfficialBook("official-ky", ky);
  const shared = cet4.find((w) => ky.some((k) => k.id === w.id)) ?? cet4[0];
  const otherOfficial = cet4.find((w) => w.id !== shared.id)!;
  const thirdOfficial = cet4.find((w) => w.id !== shared.id && w.id !== otherOfficial.id)!;
  const custom = makeBook([`${shared.word},划拨,We test ${shared.word} in May.`, "sail,航行,We sail to port."]);
  const [other, sail] = custom.wordIds;
  const data = mistakes({
    ...createProgress(), customBooks: [custom],
    wordCollection: { [shared.id]: { familiarity: { value: "unsure", at } } },
  }, [shared.id, otherOfficial.id, other, sail]);
  return { shared, otherOfficial, thirdOfficial, custom, other, sail, data };
}

test("targets use the full book and rating intersection by ID, options use active books", (t) => {
  clearLoadedOfficialCache();
  const { shared, otherOfficial, custom, other, sail, data } = setup();
  t.after(() => clearLoadedOfficialCache());

  const before = structuredClone(data);
  for (const [bookId, rating, ids] of [
    ["", "", [shared.id, otherOfficial.id, other, sail]],
    ["", "unmarked", [otherOfficial.id, other, sail]],
    ["official-ky", "unsure", [shared.id]],
    ["official-cet4", "unsure", [shared.id]],
    [custom.id, "unmarked", [other, sail]],
  ] as const) {
    const filters = { bookId, rating };
    const { matches, total } = filterMistakes(data, filters);
    assert.equal(total, 4);
    assert.deepEqual(previewMistakes(data, matches), { available: ids.length, count: ids.length });
    for (const mode of ["text", "listen", "mixed"] as const) {
      const round = startMistakeRound(data, filters, matches, mode, fixed)!;
      assert.deepEqual(round.questions.map(q => q.word.id).sort(), [...ids].sort());
      for (const [index, question] of round.questions.entries()) {
        assert.equal(question.mode, mode === "mixed" ? (index % 2 ? "listen" : "text") : mode);
        assert.equal(question.options.filter(item => item.word === question.word.word).length, 1);
        assert.ok(question.options.some(item => !custom.wordIds.includes(item.id) && item.id !== question.word.id));
      }
    }
  }
  assert.deepEqual(data, before);
});

test("hidden pages participate in the random draw before the shared cap", (t) => {
  clearLoadedOfficialCache();
  setup();
  t.after(() => clearLoadedOfficialCache());

  const letters = "abcdefghijklmnopqrstuvwxyz";
  const rows = Array.from({ length: MAX_ROUND_SIZE + 1 }, (_, i) => {
    const word = "ship" + letters[Math.floor(i / 26)] + letters[i % 26];
    return word + ",海船" + i + ",We board " + word + " in May.";
  });
  const books = [makeBook(rows.slice(0, 20)), makeBook(rows.slice(20))];
  const ids = books.flatMap(book => book.wordIds);
  const progress = mistakes({ ...createProgress(), customBooks: books }, ids);
  const { matches } = filterMistakes(progress, all);
  assert.deepEqual(previewMistakes(progress, matches), { available: ids.length, count: MAX_ROUND_SIZE });
  const actual = startMistakeRound(progress, all, matches, "text", fixed)!.questions.map(q => q.word.id);
  assert.equal(new Set(actual).size, MAX_ROUND_SIZE);
  assert.ok(actual.includes(ids.at(-1)!));
});

test("no round on an empty or unusable subset, no hidden options after archive", (t) => {
  clearLoadedOfficialCache();
  const { shared } = setup();
  t.after(() => clearLoadedOfficialCache());

  const conflict = makeBook(["anchor,anchor,We anchor here.", "dock,码头,We reach the dock."]);
  const data = mistakes({ ...createProgress(), customBooks: [conflict] }, [shared.id, ...conflict.wordIds]);
  const progress = applyCollectionUpdate(data, { wordId: conflict.wordIds[0], field: "familiarity", value: "known", at });
  for (const rating of ["unsure", "known", ""]) {
    const filters = { bookId: conflict.id, rating };
    const { matches } = filterMistakes(progress, filters);
    assert.equal(matches.length, !rating ? 2 : rating === "known" ? 1 : 0);
    const count = rating ? 0 : 1;
    assert.deepEqual(previewMistakes(progress, matches), { available: count, count });
    const round = startMistakeRound(progress, filters, matches, "text", fixed);
    assert.deepEqual(round?.questions.map(q => q.word.id) ?? [], rating ? [] : [conflict.wordIds[1]]);
  }
  const archived = applyBookUpdate(progress, { bookId: conflict.id, archived: true }, at);
  const selected = { ...all, bookId: conflict.id };
  assert.equal(startMistakeRound(archived, selected, filterMistakes(progress, selected).matches, "text"), null);
  const round = startMistakeRound(archived, all, filterMistakes(archived, all).matches, "text", fixed)!;
  assert.equal(round.questions.length, 1);
  assert.ok(round.questions[0].options.every(item => !conflict.wordIds.includes(item.id)));
});

test("same-size substitutions, formal corrections and changed ratings before launch require review", (t) => {
  clearLoadedOfficialCache();
  const { shared, thirdOfficial, custom, other, sail, data } = setup();
  t.after(() => clearLoadedOfficialCache());

  const { matches } = filterMistakes(data, all);
  const correct = applyAnswer(data, sail, true, time);
  const swapped = applyAnswer(correct, thirdOfficial.id, false, time);
  assert.equal(filterMistakes(swapped, all).matches.length, matches.length);
  for (const state of [correct, swapped]) assert.equal(startMistakeRound(state, all, matches, "text"), null);
  const filters = { ...all, rating: "unmarked" };
  const marked = applyCollectionUpdate(data, { wordId: other, field: "familiarity", value: "known", at });
  assert.equal(startMistakeRound(marked, filters, filterMistakes(data, filters).matches, "text"), null);

  const before = structuredClone(data);
  const bookFilters = { ...all, bookId: custom.id };
  const round = startMistakeRound(data, bookFilters, filterMistakes(data, bookFilters).matches, "text", fixed)!;
  const first = round.questions[0];
  const right = first.options.findIndex(word => word.id === first.word.id);
  const next = advanceQuestion(answerQuestion(round, 0, right), 0);
  const done = advanceQuestion(answerQuestion(next, 1, null), 1);
  assert.deepEqual(done.answers.map(a => a.outcome), ["right", "revealed"]);
  assert.equal(retryRound(done, "revealed").questions[0].word.id, done.questions[1].word.id);
  const selected = retrySelected(done, new Set([shared.id, first.word.id]), data, custom.id, "listen")!;
  assert.deepEqual(selected.questions.map(q => q.word.id), [first.word.id]);
  assert.deepEqual(data, before);
});
