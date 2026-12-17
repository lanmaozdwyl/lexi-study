import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { applyBookUpdate } from "../lib/book-management.ts";
import { bookMastery } from "../lib/book-mastery.ts";
import { DEFAULT_OFFICIAL_BOOK, OFFICIAL_BOOKS } from "../lib/official-catalog.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { clearLoadedOfficialCache, getLoadedOfficialWords, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import { applyAnswer, createProgress, getBookStats, type StudyProgress } from "../lib/study-engine.ts";
import { addImportedBook } from "../lib/sync-engine.ts";
import { applyCollectionUpdate } from "../lib/word-collection.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const baseTime = new Date(2026, 11, 15, 10, 0, 0, 0);
const at = baseTime.toISOString();

function loadOfficialSubset() {
  for (const id of ["official-cet4", "official-cet6", "official-ky", "official-ielts"]) {
    const raw = readFileSync(new URL(`../public/catalog/books/${id}.json`, import.meta.url), "utf8");
    const payload = JSON.parse(raw) as OfficialBookPayload;
    registerLoadedOfficialBook(id, buildOfficialBookWords(payload).slice(0, 60));
  }
}

function byId(entries: ReturnType<typeof bookMastery>, id: string) {
  const found = entries.find((entry) => entry.id === id);
  assert.ok(found, `expected active book ${id}`);
  return found;
}

function assertInvariants(progress: StudyProgress, entries: ReturnType<typeof bookMastery>, now: Date) {
  for (const entry of entries) {
    const loadedCount = entry.learnedIds.length + entry.unseenIds.length;
    assert.equal(entry.total, loadedCount);
    const familiarityTotal =
      entry.familiarity.known +
      entry.familiarity.unsure +
      entry.familiarity.unknown +
      entry.familiarity.unmarked;
    assert.equal(familiarityTotal, entry.total);
    assert.equal(entry.sharedCount, entry.sharedIds.length);
    for (const id of entry.dueIds) {
      assert.ok(Date.parse(progress.words[id]?.dueAt) <= now.getTime());
    }
    for (const id of entry.mistakenIds) {
      assert.equal(progress.words[id]?.mistaken, true);
    }
    for (const id of entry.favoriteIds) {
      assert.equal(progress.wordCollection?.[id]?.favorite?.value, true);
    }
  }
}

test("empty progress lists all 8 staged official books with active official-cet4", (t) => {
  clearLoadedOfficialCache();
  loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

  const progress = createProgress();
  const snapshot = structuredClone(progress);
  const result = bookMastery(progress, baseTime);
  assert.deepEqual(progress, snapshot);
  assert.deepEqual(
    result.map((item) => item.id),
    [DEFAULT_OFFICIAL_BOOK, ...OFFICIAL_BOOKS.map((b) => b.id).filter((id) => id !== DEFAULT_OFFICIAL_BOOK)],
  );
  assertInvariants(progress, result, baseTime);

  const cet4 = byId(result, "official-cet4");
  assert.equal(cet4.active, true);
  assert.equal(cet4.total, 60);
  assert.deepEqual(cet4.learnedIds, []);
  assert.equal(cet4.unseenIds.length, 60);
  assert.deepEqual(cet4.familiarity, { known: 0, unsure: 0, unknown: 0, unmarked: 60 });
  assert.equal(getBookStats(progress, "official-cet4").wordCount, OFFICIAL_BOOKS.find((b) => b.id === "official-cet4")!.wordCount);
});

test("shared official IDs count in every active book containing them, while homographs isolate by word.id", (t) => {
  clearLoadedOfficialCache();
  loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

  const csv = [
    "word,meaning,context,distractor1,distractor2,distractor3",
    "government,自编政府义,We government custom test.,退回,冻结,借调",
    "harbor,港口,The ship reached the harbor.,机场,车站,桥梁",
  ].join("\n");
  const preview = previewWordbook(csv);
  assert.deepEqual(preview.issues, []);
  const custom = makeImportedBook("港口同形", "自编测试", preview.words, at);
  const [customGovId, customHarborId] = custom.wordIds;

  const cet4Words = getLoadedOfficialWords("official-cet4") ?? [];
  const cet6Ids = new Set((getLoadedOfficialWords("official-cet6") ?? []).map((w) => w.id));
  const kyIds = new Set((getLoadedOfficialWords("official-ky") ?? []).map((w) => w.id));
  const sharedWord = cet4Words.find((w) => kyIds.has(w.id) && !cet6Ids.has(w.id)) ?? cet4Words[0];
  assert.ok(sharedWord, "expected a word shared by official-cet4 and official-ky but absent from official-cet6");
  const sharedId = sharedWord.id;

  let progress = addImportedBook(createProgress(), custom);
  // Shared between official-cet4 and official-ky (and absent from official-cet6)
  progress = applyAnswer(progress, sharedId, false, baseTime);
  progress = applyCollectionUpdate(progress, { wordId: sharedId, field: "favorite", value: true, at });
  progress = applyCollectionUpdate(progress, { wordId: sharedId, field: "familiarity", value: "unsure", at });

  // Custom homograph: right (due in 1 day), unknown, NOT favorite.
  progress = applyAnswer(progress, customGovId, true, baseTime);
  progress = applyCollectionUpdate(progress, { wordId: customGovId, field: "familiarity", value: "unknown", at });

  const beforeDue = new Date(baseTime.getTime() + 10 * 60_000 - 1);
  const beforeEntries = bookMastery(progress, beforeDue);
  assertInvariants(progress, beforeEntries, beforeDue);
  assert.deepEqual(byId(beforeEntries, "official-cet4").dueIds, []);
  assert.deepEqual(byId(beforeEntries, "official-cet4").mistakenIds, [sharedId]);

  const atDue = new Date(baseTime.getTime() + 10 * 60_000);
  const entries = bookMastery(progress, atDue);
  assertInvariants(progress, entries, atDue);

  for (const bookId of ["official-cet4", "official-ky"]) {
    const book = byId(entries, bookId);
    assert.ok(book.learnedIds.includes(sharedId), `${bookId} should include ${sharedId}`);
    assert.deepEqual(book.mistakenIds, [sharedId]);
    assert.deepEqual(book.dueIds, [sharedId]);
    assert.deepEqual(book.favoriteIds, [sharedId]);
    assert.equal(book.familiarity.unsure, 1);
  }
  assert.deepEqual(byId(entries, "official-cet6").mistakenIds, []);

  const customEntry = byId(entries, custom.id);
  assert.equal(customEntry.total, 2);
  assert.deepEqual(customEntry.learnedIds, [customGovId]);
  assert.deepEqual(customEntry.unseenIds, [customHarborId]);
  assert.deepEqual(customEntry.mistakenIds, []);
  assert.deepEqual(customEntry.favoriteIds, []);
  assert.deepEqual(customEntry.familiarity, { known: 0, unsure: 0, unknown: 1, unmarked: 1 });
  assert.equal(customEntry.sharedCount, 0);
});

test("archived books and unknown IDs are strictly isolated, rename and restore preserve mastery", (t) => {
  clearLoadedOfficialCache();
  loadOfficialSubset();
  t.after(() => clearLoadedOfficialCache());

  const csv = [
    "word,meaning,context,distractor1,distractor2,distractor3",
    "lantern,灯笼,They lit a paper lantern.,蜡烛,风筝,镜子",
    "voyage,航行,The voyage lasted three weeks.,会议,野餐,演讲",
  ].join("\n");
  const secretBook = makeImportedBook("隐藏归档词书", "秘密来源", previewWordbook(csv).words, at);
  const [lanternId, voyageId] = secretBook.wordIds;

  let progress = addImportedBook(createProgress(), secretBook);
  progress.activeWordbook = secretBook.id;
  progress = applyAnswer(progress, lanternId, false, baseTime);
  progress = applyAnswer(progress, voyageId, true, baseTime);
  progress = applyCollectionUpdate(progress, { wordId: lanternId, field: "favorite", value: true, at });
  progress = applyCollectionUpdate(progress, { wordId: lanternId, field: "familiarity", value: "unknown", at });
  progress.words["stale-ghost-id"] = { ...progress.words[lanternId] };
  progress.wordCollection!["stale-ghost-id"] = { favorite: { value: true, at }, familiarity: { value: "unsure", at } };

  const renamed = applyBookUpdate(progress, { bookId: secretBook.id, name: "已重命名词书" }, at);
  const activeEntries = bookMastery(renamed, new Date(baseTime.getTime() + 600_000));
  const renamedEntry = byId(activeEntries, secretBook.id);
  assert.equal(renamedEntry.name, "已重命名词书");
  assert.equal(renamedEntry.active, true);
  assert.deepEqual(renamedEntry.mistakenIds, [lanternId]);
  assert.deepEqual(renamedEntry.dueIds, [lanternId]);
  assert.deepEqual(renamedEntry.favoriteIds, [lanternId]);

  const archived = applyBookUpdate(renamed, { bookId: secretBook.id, archived: true }, at);
  const corruptedArchived: StudyProgress = { ...archived, activeWordbook: secretBook.id };
  const afterArchive = bookMastery(corruptedArchived, new Date(baseTime.getTime() + 2 * 86_400_000));
  assertInvariants(corruptedArchived, afterArchive, new Date(baseTime.getTime() + 2 * 86_400_000));

  const serialized = JSON.stringify(afterArchive);
  for (const leaked of [secretBook.id, lanternId, voyageId, "隐藏归档词书", "已重命名词书", "stale-ghost-id"]) {
    assert.equal(serialized.includes(leaked), false, `archived output must not contain ${leaked}`);
  }
  assert.deepEqual(
    afterArchive.map((item) => item.id),
    [DEFAULT_OFFICIAL_BOOK, ...OFFICIAL_BOOKS.map((b) => b.id).filter((id) => id !== DEFAULT_OFFICIAL_BOOK)],
  );

  const restored = applyBookUpdate(archived, { bookId: secretBook.id, archived: false }, at);
  restored.activeWordbook = secretBook.id;
  const afterRestore = bookMastery(restored, new Date(baseTime.getTime() + 600_000));
  assert.deepEqual(byId(afterRestore, secretBook.id), renamedEntry);
});

test("deduplicates malformed wordIds, handles cleared flags, and guards unnormalized fields", (t) => {
  clearLoadedOfficialCache();
  t.after(() => clearLoadedOfficialCache());

  const csv = [
    "word,meaning,context,distractor1,distractor2,distractor3",
    "beacon,灯塔,The beacon guided the boat.,码头,风帆,船锚",
    "anchor,铁锚,Drop the anchor before dusk.,船舵,指南针,救生衣",
  ].join("\n");
  const book = makeImportedBook("异常容错测试", "测试", previewWordbook(csv).words, at);
  const [beaconId, anchorId] = book.wordIds;

  let progress = addImportedBook(createProgress(), book);
  progress = applyAnswer(progress, beaconId, true, baseTime);
  progress = applyCollectionUpdate(progress, { wordId: beaconId, field: "favorite", value: true, at });
  progress = applyCollectionUpdate(progress, { wordId: beaconId, field: "favorite", value: false, at: new Date(baseTime.getTime() + 1000).toISOString() });
  progress = applyCollectionUpdate(progress, { wordId: beaconId, field: "familiarity", value: "known", at });
  progress = applyCollectionUpdate(progress, { wordId: beaconId, field: "familiarity", value: "unmarked", at: new Date(baseTime.getTime() + 2000).toISOString() });

  const malformed: StudyProgress = {
    ...progress,
    customBooks: [{ ...book, wordIds: [beaconId, beaconId, anchorId, "missing-word-id"] }],
    words: {
      ...progress.words,
      [anchorId]: { attempts: 1, correct: 1, stage: 1, dueAt: "not-a-date", lastAnsweredAt: at, mistaken: false },
    },
    wordCollection: {
      ...progress.wordCollection,
      [anchorId]: { familiarity: { value: "invalid" as never, at } },
    },
  };

  const result = bookMastery(malformed, new Date(baseTime.getTime() + 2 * 86_400_000));
  const entry = byId(result, book.id);
  assert.equal(entry.total, 2);
  assert.deepEqual(entry.learnedIds, [beaconId, anchorId]);
  assert.deepEqual(entry.unseenIds, []);
  assert.deepEqual(entry.dueIds, [beaconId]);
  assert.deepEqual(entry.favoriteIds, []);
  assert.deepEqual(entry.familiarity, { known: 0, unsure: 0, unknown: 0, unmarked: 2 });
  assert.equal(entry.sharedCount, 0);
});
