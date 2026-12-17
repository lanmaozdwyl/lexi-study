import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { applyBookUpdate } from "../lib/book-management.ts";
import { officialAnswerIndex } from "../lib/official-catalog.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { applyAnswer, createProgress, normalizeProgress, type StudyProgress } from "../lib/study-engine.ts";
import { catalogWords, clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import { addImportedBook, applyPending, mergeProgress } from "../lib/sync-engine.ts";
import { applyOperations, createAccount, openDatabase, readServerProgress } from "../lib/server/database.ts";
import { validateOperations } from "../lib/server/validation.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";
import type { CollectionChange, Familiarity } from "../lib/word-collection.ts";
import { updateCollection } from "../lib/word-collection-client.ts";
import { readProgress } from "../lib/study-progress.ts";

const at = "2026-01-01T10:00:00.000Z";
const later = "2026-01-02T10:00:00.000Z";
const now = Date.parse(later);
const base = (time = at) => ({ id: randomUUID(), at: time, timezone: "UTC" });
const change = (update: CollectionChange, time = at, wordId = "dict-ability") =>
  ({ ...base(time), type: "word-collection" as const, wordId, ...update });
const favorite = (value: boolean, time = at, wordId?: string) => change({ field: "favorite", value }, time, wordId);
const rate = (value: Familiarity, time = at, wordId?: string) => change({ field: "familiarity", value }, time, wordId);
const book = (context: string) => makeImportedBook("同形词", "自编", previewWordbook(
  "word,meaning,context,distractor1,distractor2,distractor3\ngovernment,政府自定," + context + ",争论,依赖,反对"
).words, at);
const first = book("Please show more government for questions.");
const second = book("They test government in March.");

test("v1 and v2 round trips retain real activity, wrong answers, due dates, preferences and books", () => {
  const legacy = normalizeProgress({ learnedIds: ["dict-ability", "dict-vivid"], mistakeIds: ["dict-vivid"] }, new Date(at));
  assert.deepEqual(legacy.activity, {});
  const old = applyAnswer(addImportedBook({ ...createProgress(), dailyGoal: 12 }, first), first.wordIds[0], false, new Date(at));
  for (const progress of [legacy, old, createProgress()]) {
    assert.deepEqual(normalizeProgress(JSON.parse(JSON.stringify(progress))), progress);
    const marked = applyPending(progress, [rate("known"), favorite(true)]);
    const { wordCollection, ...history } = normalizeProgress(JSON.parse(JSON.stringify(marked)));
    assert.deepEqual(history, progress);
    assert.equal(wordCollection?.["dict-ability"].familiarity?.value, "known");
    assert.deepEqual(mergeProgress(marked, progress), marked);
    const answer = applyAnswer(marked, "dict-ability", false, new Date(later));
    assert.deepEqual(answer.wordCollection, wordCollection);
    assert.equal(answer.words["dict-ability"].attempts, (progress.words["dict-ability"]?.attempts ?? 0) + 1);
  }
});

test("concurrent fields, stale offline operations, guest merges and clearing converge in either order", () => {
  const saved = [favorite(true), rate("known", later)];
  const removed = [favorite(false, later), rate("unknown")];
  const left = applyPending(createProgress(), saved);
  const right = applyPending(createProgress(), removed);
  const merged = mergeProgress(left, right);
  assert.deepEqual(merged.wordCollection?.["dict-ability"], {
    favorite: { value: false, at: later }, familiarity: { value: "known", at: later },
  });
  assert.deepEqual(mergeProgress(right, left), merged);
  assert.deepEqual(applyPending(left, removed), merged);
  assert.deepEqual(applyPending(right, saved), merged);
  const clear = applyPending(createProgress(), [rate("unmarked", later), favorite(true, later)]);
  const both = mergeProgress(merged, clear);
  assert.deepEqual(mergeProgress(clear, merged), both);
  assert.equal(both.wordCollection?.["dict-ability"].favorite?.value, false);
  assert.equal(both.wordCollection?.["dict-ability"].familiarity?.value, "unmarked");
  assert.deepEqual(applyPending(both, [...saved, ...removed]), both);
  assert.deepEqual(both.words, {});
  assert.deepEqual(both.activity, {});
});

test("official and custom homographs stay unique, archive is reversible", (t) => {
  clearLoadedOfficialCache();
  const cet4 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet4.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 10);
  registerLoadedOfficialBook("official-cet4", cet4);
  t.after(() => clearLoadedOfficialCache());

  const wordId = first.wordIds[0];
  const initial = applyPending(addImportedBook(createProgress(), first), [favorite(true), rate("unsure", at, wordId)]);
  const progress = addImportedBook(initial, second);
  assert.equal(catalogWords(progress).filter(word => word.word === "government").length, 3);
  assert.equal(progress.wordCollection?.[second.wordIds[0]], undefined);
  assert.equal(progress.wordCollection?.[wordId].favorite, undefined);
  assert.equal(progress.wordCollection?.["dict-government"]?.familiarity, undefined);
  const archived = applyBookUpdate(progress, { bookId: first.id, archived: true }, at);
  const late = validateOperations([favorite(true, at, wordId)], now, archived);
  const hidden = applyPending(archived, late);
  assert.ok(!catalogWords(hidden, false).some(word => word.id === wordId));
  const restored = applyBookUpdate(hidden, { bookId: first.id, archived: false }, later);
  assert.ok(catalogWords(restored, false).some(word => word.id === wordId));
  assert.equal(restored.wordCollection?.[wordId].favorite?.value, true);
  assert.equal(restored.wordCollection?.[wordId].familiarity?.value, "unsure");
});

test("server validates field, type, timestamp, ownership and guest import while local reads salvage valid fields", () => {
  const op = favorite(true);
  for (const invalid of [
    { field: "attempts" }, { value: "true" }, { value: null }, { wordId: first.wordIds[0] },
    { wordId: "__proto__" }, { at: "bad" }, { at: "2030-01-01T00:00:00.000Z" },
    { field: "familiarity", value: "constructor" }, { field: "familiarity", value: "mastered" },
  ]) assert.throws(() => validateOperations([{ ...op, ...invalid }], now));
  const valid = { favorite: { value: false, at } };
  const bad = { ...valid, familiarity: { value: "known", at: "2040-01-01T00:00:00.000Z" } };
  for (const wordCollection of [[], { "dict-ability": bad }, { [first.wordIds[0]]: valid }, { "dict-vivid": { favorite: true } }]) {
    assert.throws(() => validateOperations([{ ...base(), type: "import", progress: { ...createProgress(), wordCollection } }], now));
  }
  const progress = applyAnswer(createProgress(), "dict-vivid", true, new Date(at));
  const damaged = { "dict-ability": { ...valid, familiarity: { value: 1, at } }, "dict-vivid": [], fake: valid };
  assert.deepEqual(normalizeProgress({ ...progress, wordCollection: damaged }), { ...progress, wordCollection: { "dict-ability": valid } });
  const safe = validateOperations([{ ...op, attempts: 100, correct: true, dueAt: later }], now);
  assert.deepEqual(safe, [op]);
});

test("SQLite deduplicates retransmission and preserves new fields when older clients submit unrelated operations", () => {
  const db = openDatabase(":memory:");
  const a = { id: "a", username: "a", displayName: "A" };
  const b = { id: "b", username: "b", displayName: "B" };
  try {
    createAccount(db, a, "test");
    createAccount(db, b, "test");
    const submit = (batch: unknown[]) => applyOperations(db, a, validateOperations(batch, now, readServerProgress(db, a).progress));
    const ops = [{ ...base(), type: "wordbook-import", book: first }, favorite(true, at, first.wordIds[0]), rate("unsure")];
    const initial = submit(ops);
    assert.equal(initial.revision, 3);
    assert.deepEqual(submit(ops), initial);
    assert.deepEqual(submit(ops), initial);
    const remove = favorite(false, later, first.wordIds[0]);
    submit([remove]);
    const history = submit([
      { ...base(), type: "answer", wordId: "dict-ability", choiceIndex: officialAnswerIndex("dict-ability") },
      { ...base(), type: "preferences", dailyGoal: 20 },
      { ...base(), type: "import", progress: createProgress() },
      favorite(true, at, first.wordIds[0]),
    ]);
    assert.equal(history.progress.wordCollection?.[first.wordIds[0]].favorite?.value, false);
    assert.equal(history.progress.wordCollection?.["dict-ability"].familiarity?.value, "unsure");
    assert.equal(history.progress.words["dict-ability"].correct, 1);
    assert.equal(history.progress.dailyGoal, 20);
    assert.equal(submit([remove]).revision, 8);
    assert.equal(readServerProgress(db, b).progress.wordCollection, undefined);
  } finally { db.close(); }
});

test("guest persistence keeps history on storage failure and ignores clicks for an obsolete owner or archived word", () => {
  const initial = addImportedBook(createProgress(), first);
  let saved = JSON.stringify(initial);
  let denied = true;
  const browser = Object.assign(new EventTarget(), {
    localStorage: {
      getItem: (key: string) => key === "lexi-study-progress-v2" ? saved : null,
      setItem: (_: string, value: string) => {
        if (denied) throw new Error("Quota exceeded");
        saved = value;
      },
    },
  });
  Object.defineProperty(globalThis, "window", { value: browser, configurable: true });
  try {
    const update = { wordId: "dict-ability", field: "favorite" as const, value: true };
    assert.equal(updateCollection("other", update), false);
    assert.equal(updateCollection(null, update), true);
    assert.equal(readProgress().wordCollection?.["dict-ability"].favorite?.value, true);
    assert.equal(JSON.parse(saved).wordCollection, undefined);
    denied = false;
    updateCollection(null, { ...update, field: "familiarity", value: "unknown" });
    const synced: StudyProgress = JSON.parse(saved);
    assert.equal(synced.wordCollection?.["dict-ability"].familiarity?.value, "unknown");
    assert.equal(synced.wordCollection?.["dict-ability"].favorite?.value, true);
    saved = JSON.stringify(applyBookUpdate(synced, { bookId: first.id, archived: true }, at));
    assert.equal(updateCollection(null, { ...update, wordId: first.wordIds[0] }), false);
    assert.deepEqual(readProgress().words, {});
  } finally { Reflect.deleteProperty(globalThis, "window"); }
});
