import assert from "node:assert/strict";
import test from "node:test";
import { applyBookUpdate } from "../lib/book-management.ts";
import { bookMastery } from "../lib/book-mastery.ts";
import { applyAnswer, createProgress, getBookStats, type StudyProgress } from "../lib/study-engine.ts";
import { addImportedBook } from "../lib/sync-engine.ts";
import { applyCollectionUpdate } from "../lib/word-collection.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const baseTime = new Date(2026, 11, 15, 10, 0, 0, 0);
const at = baseTime.toISOString();

function byId(entries: ReturnType<typeof bookMastery>, id: string) {
  const found = entries.find((entry) => entry.id === id);
  assert.ok(found, `expected active book ${id}`);
  return found;
}

function assertInvariants(progress: StudyProgress, entries: ReturnType<typeof bookMastery>, now: Date) {
  for (const entry of entries) {
    const legacy = getBookStats(progress, entry.id);
    assert.equal(entry.total, legacy.wordCount);
    assert.equal(entry.learnedIds.length, legacy.learned);
    assert.equal(entry.percent, legacy.percent);
    assert.equal(entry.learnedIds.length + entry.unseenIds.length, entry.total);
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

test("empty progress lists only active built-in books with zero mastery and full unmarked counts", () => {
  const progress = createProgress();
  const snapshot = structuredClone(progress);
  const result = bookMastery(progress, baseTime);
  assert.deepEqual(progress, snapshot);
  assert.deepEqual(
    result.map((item) => item.id),
    ["daily", "cet4", "cet6", "graduate", "ielts"],
  );
  assertInvariants(progress, result, baseTime);

  const daily = byId(result, "daily");
  assert.equal(daily.active, true);
  assert.equal(daily.total, 8);
  assert.deepEqual(daily.learnedIds, []);
  assert.equal(daily.unseenIds.length, 8);
  assert.deepEqual(daily.mistakenIds, []);
  assert.deepEqual(daily.dueIds, []);
  assert.deepEqual(daily.favoriteIds, []);
  assert.deepEqual(daily.familiarity, { known: 0, unsure: 0, unknown: 0, unmarked: 8 });
  assert.equal(daily.sharedCount, 8);

  const cet4 = byId(result, "cet4");
  assert.equal(cet4.active, false);
  assert.equal(cet4.total, 4);
  assert.equal(cet4.sharedCount, 4);
});

test("shared built-in IDs count in every active book containing them, while homographs isolate by word.id", () => {
  const csv = [
    "word,meaning,context,distractor1,distractor2,distractor3",
    "allocate,划拨资金,We allocate budget monthly.,退回,冻结,借调",
    "harbor,港口,The ship reached the harbor.,机场,车站,桥梁",
  ].join("\n");
  const preview = previewWordbook(csv);
  assert.deepEqual(preview.issues, []);
  const custom = makeImportedBook("港口同形", "自编测试", preview.words, at);
  const [customAllocateId, customHarborId] = custom.wordIds;

  let progress = addImportedBook(createProgress(), custom);
  // Built-in allocate: wrong (due in 10 min), favorite, unsure.
  progress = applyAnswer(progress, "allocate", false, baseTime);
  progress = applyCollectionUpdate(progress, { wordId: "allocate", field: "favorite", value: true, at });
  progress = applyCollectionUpdate(progress, { wordId: "allocate", field: "familiarity", value: "unsure", at });

  // Built-in resilient: right (due in 1 day), known.
  progress = applyAnswer(progress, "resilient", true, baseTime);
  progress = applyCollectionUpdate(progress, { wordId: "resilient", field: "familiarity", value: "known", at });

  // Custom allocate homograph: right (due in 1 day), unknown, NOT favorite.
  progress = applyAnswer(progress, customAllocateId, true, baseTime);
  progress = applyCollectionUpdate(progress, { wordId: customAllocateId, field: "familiarity", value: "unknown", at });

  // Before allocate becomes due (baseTime + 10m - 1ms).
  const beforeDue = new Date(baseTime.getTime() + 10 * 60_000 - 1);
  const beforeEntries = bookMastery(progress, beforeDue);
  assertInvariants(progress, beforeEntries, beforeDue);
  assert.deepEqual(byId(beforeEntries, "cet4").dueIds, []);
  assert.deepEqual(byId(beforeEntries, "cet4").mistakenIds, ["allocate"]);

  // At the exact millisecond allocate becomes due (baseTime + 10m).
  const atDue = new Date(baseTime.getTime() + 10 * 60_000);
  const entries = bookMastery(progress, atDue);
  assertInvariants(progress, entries, atDue);

  // Built-in allocate appears in daily, cet4, and graduate — all three reflect its state.
  for (const bookId of ["daily", "cet4", "graduate"]) {
    const book = byId(entries, bookId);
    assert.ok(book.learnedIds.includes("allocate"));
    assert.deepEqual(book.mistakenIds, ["allocate"]);
    assert.deepEqual(book.dueIds, ["allocate"]);
    assert.deepEqual(book.favoriteIds, ["allocate"]);
    assert.equal(book.familiarity.unsure, 1);
  }
  assert.deepEqual(byId(entries, "daily").learnedIds, ["allocate", "resilient"]);
  assert.deepEqual(byId(entries, "daily").familiarity, { known: 1, unsure: 1, unknown: 0, unmarked: 6 });

  // cet6 and ielts include resilient, not allocate.
  for (const bookId of ["cet6", "ielts"]) {
    const book = byId(entries, bookId);
    assert.deepEqual(book.learnedIds, ["resilient"]);
    assert.deepEqual(book.mistakenIds, []);
    assert.deepEqual(book.dueIds, []);
    assert.deepEqual(book.favoriteIds, []);
    assert.deepEqual(book.familiarity, { known: 1, unsure: 0, unknown: 0, unmarked: 3 });
  }

  // Custom book keeps homograph allocate strictly separate by real word.id.
  const customEntry = byId(entries, custom.id);
  assert.equal(customEntry.total, 2);
  assert.deepEqual(customEntry.learnedIds, [customAllocateId]);
  assert.deepEqual(customEntry.unseenIds, [customHarborId]);
  assert.deepEqual(customEntry.mistakenIds, []);
  assert.deepEqual(customEntry.dueIds, []);
  assert.deepEqual(customEntry.favoriteIds, []);
  assert.deepEqual(customEntry.familiarity, { known: 0, unsure: 0, unknown: 1, unmarked: 1 });
  assert.equal(customEntry.sharedCount, 0);
});

test("archived books and unknown IDs are strictly isolated, rename and restore preserve mastery", () => {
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
  // Also inject a stale unknown word ID into words and collection.
  progress.words["stale-ghost-id"] = { ...progress.words[lanternId] };
  progress.wordCollection!["stale-ghost-id"] = { favorite: { value: true, at }, familiarity: { value: "unsure", at } };

  const renamed = applyBookUpdate(progress, { bookId: secretBook.id, name: "已重命名词书" }, at);
  const activeEntries = bookMastery(renamed, new Date(baseTime.getTime() + 600_000));
  assert.equal(activeEntries[0].id, secretBook.id);
  assert.equal(activeEntries[0].name, "已重命名词书");
  assert.equal(activeEntries[0].active, true);
  assert.deepEqual(activeEntries[0].mistakenIds, [lanternId]);
  assert.deepEqual(activeEntries[0].dueIds, [lanternId]);
  assert.deepEqual(activeEntries[0].favoriteIds, [lanternId]);

  const archived = applyBookUpdate(renamed, { bookId: secretBook.id, archived: true }, at);
  // Even if activeWordbook somehow still pointed to the archived ID in unnormalized input, it must be excluded.
  const corruptedArchived: StudyProgress = { ...archived, activeWordbook: secretBook.id };
  const afterArchive = bookMastery(corruptedArchived, new Date(baseTime.getTime() + 2 * 86_400_000));
  assertInvariants(corruptedArchived, afterArchive, new Date(baseTime.getTime() + 2 * 86_400_000));

  const serialized = JSON.stringify(afterArchive);
  for (const leaked of [secretBook.id, lanternId, voyageId, "隐藏归档词书", "已重命名词书", "stale-ghost-id"]) {
    assert.equal(serialized.includes(leaked), false, `archived output must not contain ${leaked}`);
  }
  assert.deepEqual(
    afterArchive.map((item) => item.id),
    ["daily", "cet4", "cet6", "graduate", "ielts"],
  );

  // Restore preserves full history, familiarity, favorite, mistakes, and due dates.
  const restored = applyBookUpdate(archived, { bookId: secretBook.id, archived: false }, at);
  restored.activeWordbook = secretBook.id;
  const afterRestore = bookMastery(restored, new Date(baseTime.getTime() + 600_000));
  assert.deepEqual(afterRestore[0], activeEntries[0]);
});

test("deduplicates malformed wordIds, handles cleared flags, and guards unnormalized fields", () => {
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

  // Inject duplicate wordIds and malformed unnormalized fields to test defensive boundaries.
  const malformed: StudyProgress = {
    ...progress,
    customBooks: [
      {
        ...book,
        wordIds: [beaconId, beaconId, anchorId, "missing-word-id"],
      },
    ],
    words: {
      ...progress.words,
      [anchorId]: {
        attempts: 1,
        correct: 1,
        stage: 1,
        dueAt: "not-a-date",
        lastAnsweredAt: at,
        mistaken: false,
      },
    },
    wordCollection: {
      ...progress.wordCollection,
      [anchorId]: {
        familiarity: { value: "invalid" as never, at },
      },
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
