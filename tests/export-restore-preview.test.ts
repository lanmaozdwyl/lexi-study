import assert from "node:assert/strict";
import test from "node:test";
import {
  inspectExportBytes,
  inspectExportData,
  inspectExportDataWithProgress,
  inspectExportWithProgress,
  MAX_EXPORT_BYTES,
} from "../lib/export-check.ts";
import {
  buildExportRestorePreview,
  filterRestorePreview,
  RESTORE_CURRENT_LOSS_NOTICE,
  RESTORE_PENDING_NOTICE,
  RESTORE_READONLY_DECLARATION,
  RESTORE_REFERENCE_NOTICE,
  slicePreviewItems,
} from "../lib/export-restore-preview.ts";
import type { BookMetadata } from "../lib/book-management.ts";
import type { StudyProgress, WordProgress } from "../lib/study-engine.ts";
import type { ImportedBook } from "../lib/wordbook-import.ts";

const owner = { id: "acct-restore-1", username: "restore_tester", displayName: "预检测试" };

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.freeze(value);
    for (const key of Object.keys(value)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
  }
  return value;
}

function makeBook(id: string, name: string, words: { id: string; word: string; meaning: string }[]): ImportedBook {
  return {
    id,
    name,
    subtitle: `${words.length} 个词 · 自定义词书`,
    category: "自定义",
    tint: "ink",
    mark: "词",
    source: "本地夹具",
    importedAt: "2026-12-01T00:00:00.000Z",
    wordIds: words.map((w) => w.id),
    words: words.map((w) => ({
      id: w.id,
      word: w.word,
      phonetic: "",
      partOfSpeech: "noun",
      meaning: w.meaning,
      context: `Sample context for ${w.word}.`,
      prompt: `Prompt for ${w.word}`,
      choices: [w.meaning, "干扰一", "干扰二", "干扰三"],
      answerIndex: 0,
      explanation: "测试词条。",
      unit: "测试",
    })),
  };
}

function baseExport() {
  const sharedBook = makeBook("book-shared", "共享词书", [
    { id: "book-shared-w1", word: "ledger", meaning: "账本" },
  ]);
  const exportOnlyBook = makeBook("book-export-archived", "仅文件归档词书", [
    { id: "book-export-archived-w1", word: "allocate", meaning: "分派（自定义）" },
  ]);
  const progress: StudyProgress = {
    version: 2,
    dailyGoal: 6,
    activeWordbook: "daily",
    words: {
      allocate: {
        attempts: 2,
        correct: 1,
        stage: 1,
        dueAt: "2026-12-11T00:00:00Z",
        lastAnsweredAt: "2026-12-10T08:00:00.000Z",
        mistaken: true,
      },
      retain: {
        attempts: 3,
        correct: 3,
        stage: 3,
        dueAt: "2026-12-20T00:00:00.000Z",
        lastAnsweredAt: "2026-12-10T09:00:00.000Z",
        mistaken: false,
      },
      "book-export-archived-w1": {
        attempts: 1,
        correct: 1,
        stage: 1,
        dueAt: "2026-12-12T00:00:00.000Z",
        lastAnsweredAt: "2026-12-10T10:00:00.000Z",
        mistaken: false,
      },
    } satisfies Record<string, WordProgress>,
    activity: { "2026-12-10": ["allocate", "retain", "book-export-archived-w1"] } satisfies Record<string, string[]>,
    customBooks: [sharedBook, exportOnlyBook],
    bookMetadata: {
      "book-shared": { name: "共享词书", nameAt: "2026-12-02T00:00:00.000Z" },
      "book-export-archived": { archived: true, archivedAt: "2026-12-03T00:00:00.000Z" },
    } satisfies Record<string, BookMetadata>,
    studyPlan: {
      newLimit: 8,
      reviewLimit: null,
      order: "review-first",
      strategy: "due",
      updatedAt: "2026-12-02T00:00:00.000Z",
    },
    spelling: {
      enabled: true,
      updatedAt: "2026-12-02T00:00:00.000Z",
      words: {
        allocate: {
          first: { correct: 1, wrong: 0, corrected: 0, shown: 0, shownAfterWrong: 0 },
          retry: { correct: 0, wrong: 0, corrected: 0, shown: 0, shownAfterWrong: 0 },
          lastAt: "2026-12-10T08:05:00.000Z",
          lastOutcome: "correct",
          lastRetry: false,
        },
      },
    },
    wordCollection: {
      allocate: {
        favorite: { value: true, at: "2026-12-10T08:10:00.000Z" },
        familiarity: { value: "unsure", at: "2026-12-10T08:10:00.000Z" },
      },
    },
  };
  return {
    schemaVersion: 1,
    exportedAt: "2026-12-10T12:00:00.000Z",
    account: { ...owner },
    revision: 8,
    progress,
  };
}

test("inspectExport*WithProgress preserves backward compatibility and blocks cross-account or malformed inputs", () => {
  const raw = baseExport();
  const frozen = deepFreeze(structuredClone(raw));
  const legacyInspection = inspectExportData(frozen, owner);
  const progressInspection = inspectExportDataWithProgress(frozen, owner);

  assert.equal(legacyInspection.kind, "match");
  assert.equal("progress" in legacyInspection, false);
  assert.equal(progressInspection.kind, "match");
  if (progressInspection.kind !== "match") return;
  assert.deepEqual(progressInspection.summary, legacyInspection.summary);
  assert.deepEqual(progressInspection.progress, raw.progress);

  const bytes = new TextEncoder().encode(JSON.stringify(raw)).buffer;
  const fromBytes = inspectExportWithProgress(bytes, owner);
  assert.deepEqual(fromBytes, progressInspection);
  assert.deepEqual(inspectExportBytes(bytes, owner), legacyInspection);

  // Cross-account interception by id or username must not expose summary or progress.
  for (const patch of [{ id: "other-id" }, { username: "other_user" }]) {
    const cross = {
      ...raw,
      account: { ...owner, ...patch },
      progress: { secretMarker: "PRIVATE_NO_LEAK" },
    };
    const res = inspectExportDataWithProgress(cross, owner);
    assert.deepEqual(res, { kind: "account-mismatch" });
    assert.doesNotMatch(JSON.stringify(res), /PRIVATE_NO_LEAK|summary|progress/);
  }

  // Invalid inputs must not leak payload content.
  const invalidPayload = new TextEncoder().encode('{"secret":"PRIVATE_BAD", broken').buffer;
  const invalidBytes = inspectExportWithProgress(invalidPayload, owner);
  assert.equal(invalidBytes.kind, "invalid");
  assert.doesNotMatch(JSON.stringify(invalidBytes), /PRIVATE_BAD/);
  assert.equal(inspectExportWithProgress(new ArrayBuffer(MAX_EXPORT_BYTES + 1), owner).kind, "invalid");
});

test("distinguishes homographs strictly by wordId, tracks archived custom books, and reports field-level diffs without mutation", () => {
  const raw = baseExport();
  // Inject a pre-normalization warning (correct > attempts) to verify raw progress preservation + warning notice.
  raw.progress.words.retain.correct = 5;

  const inspected = inspectExportDataWithProgress(deepFreeze(raw), owner);
  assert.equal(inspected.kind, "match");
  if (inspected.kind !== "match") return;

  const currentSharedBook = makeBook("book-shared", "共享词书", [
    { id: "book-shared-w1", word: "ledger", meaning: "账本" },
  ]);
  const currentOnlyArchivedBook = makeBook("book-current-archived", "仅当前已归档词书", [
    { id: "book-current-archived-w1", word: "allocate", meaning: "拨付（另一同形词）" },
  ]);

  const currentProgress: StudyProgress = deepFreeze({
    version: 2,
    dailyGoal: 12,
    activeWordbook: "cet4",
    words: {
      // Same spelling "allocate" as custom homographs, different progress/mistaken/dueAt
      allocate: {
        attempts: 4,
        correct: 3,
        stage: 2,
        dueAt: "2026-12-15T00:00:00.000Z",
        lastAnsweredAt: "2026-12-12T08:00:00.000Z",
        mistaken: false,
      },
      // Retain has identical attempts/correct/stage/mistaken? No, export had raw correct:5 vs 3,
      // and dueAt matches instant (Z vs .000Z tested separately below).
      retain: {
        attempts: 3,
        correct: 3,
        stage: 3,
        dueAt: "2026-12-20T00:00:00.000Z",
        lastAnsweredAt: "2026-12-10T09:00:00.000Z",
        mistaken: false,
      },
      // Another homograph with spelling "allocate" and completely distinct ID
      "book-current-archived-w1": {
        attempts: 1,
        correct: 0,
        stage: 0,
        dueAt: "2026-12-13T00:00:00.000Z",
        lastAnsweredAt: "2026-12-12T11:00:00.000Z",
        mistaken: true,
      },
    },
    activity: {
      "2026-12-10": ["allocate", "retain"],
      "2026-12-12": ["allocate", "book-current-archived-w1"],
    },
    customBooks: [currentSharedBook, currentOnlyArchivedBook],
    bookMetadata: {
      "book-shared": {
        name: "共享词书改名版",
        nameAt: "2026-12-12T00:00:00.000Z",
        archived: true,
        archivedAt: "2026-12-12T01:00:00.000Z",
      },
      "book-current-archived": {
        archived: true,
        archivedAt: "2026-12-12T02:00:00.000Z",
      },
    },
    studyPlan: {
      newLimit: 8,
      reviewLimit: 10,
      order: "new-first",
      strategy: "priority",
      updatedAt: "2026-12-12T00:00:00.000Z",
    },
    spelling: {
      enabled: false,
      updatedAt: "2026-12-12T00:00:00.000Z",
      words: {
        allocate: {
          first: { correct: 1, wrong: 1, corrected: 1, shown: 0, shownAfterWrong: 0 },
          retry: { correct: 1, wrong: 0, corrected: 0, shown: 0, shownAfterWrong: 0 },
          lastAt: "2026-12-12T08:05:00.000Z",
          lastOutcome: "corrected",
          lastRetry: true,
        },
      },
    },
    wordCollection: {
      allocate: {
        favorite: { value: false, at: "2026-12-12T08:10:00.000Z" },
        familiarity: { value: "known", at: "2026-12-12T08:10:00.000Z" },
      },
    },
  });

  const beforeSummary = structuredClone(inspected.summary);
  const beforeExported = structuredClone(inspected.progress);
  const beforeCurrent = structuredClone(currentProgress);

  const preview = buildExportRestorePreview({
    summary: inspected.summary,
    exportedProgress: inspected.progress,
    currentProgress,
    pendingCount: 2,
    syncPhase: "offline",
  });

  // Zero input mutation
  assert.deepEqual(inspected.summary, beforeSummary);
  assert.deepEqual(inspected.progress, beforeExported);
  assert.deepEqual(currentProgress, beforeCurrent);

  // Read-only declaration and risk notices
  assert.equal(preview.readonlyMode, true);
  assert.equal(preview.declaration, RESTORE_READONLY_DECLARATION);
  assert.ok(preview.riskNotices.some((n) => n.severity === "high" && n.message.includes(RESTORE_PENDING_NOTICE)));
  assert.ok(preview.riskNotices.some((n) => n.message.includes(RESTORE_REFERENCE_NOTICE)));
  assert.ok(preview.riskNotices.some((n) => n.severity === "warning" && n.message.includes("检查单份")));

  // Category 1: Only in export (homograph book-export-archived-w1 stays separate from allocate and book-current-archived-w1)
  assert.equal(preview.counts.onlyInExportBooks, 1);
  assert.equal(preview.counts.onlyInExportArchivedBooks, 1);
  assert.equal(preview.onlyInExport.books[0].bookId, "book-export-archived");
  assert.equal(preview.onlyInExport.books[0].archived, true);
  assert.deepEqual(preview.onlyInExport.words.map((w) => w.wordId), ["book-export-archived-w1"]);
  assert.equal(preview.onlyInExport.words[0].wordText, "allocate");

  // Category 3: Only in current (homograph book-current-archived-w1 + archived book)
  assert.equal(preview.counts.onlyInCurrentBooks, 1);
  assert.equal(preview.counts.onlyInCurrentArchivedBooks, 1);
  assert.equal(preview.onlyInCurrent.books[0].bookId, "book-current-archived");
  assert.equal(preview.onlyInCurrent.books[0].archived, true);
  assert.deepEqual(preview.onlyInCurrent.words.map((w) => w.wordId), ["book-current-archived-w1"]);
  assert.equal(preview.onlyInCurrent.lossRiskNotice, RESTORE_CURRENT_LOSS_NOTICE);

  // Category 2: Shared conflicts (word-level, book metadata, global settings)
  assert.equal(preview.counts.sharedBooksWithDiff, 1);
  assert.equal(preview.conflicts.books[0].nameChanged, true);
  assert.equal(preview.conflicts.books[0].archivedChanged, true);
  assert.deepEqual(
    preview.conflicts.settings.map((s) => s.key),
    ["dailyGoal", "activeWordbook", "studyPlan", "spellingEnabled"],
  );

  // allocate differs on all 5 dimensions; retain differs on progress (5 vs 3 due to pre-normalization preservation)
  assert.equal(preview.counts.sharedWordsTotal, 2);
  assert.equal(preview.counts.sharedWordsWithDiff, 2);
  assert.equal(preview.counts.wordDiffByKind.progress, 2);
  assert.equal(preview.counts.wordDiffByKind.mistaken, 1);
  assert.equal(preview.counts.wordDiffByKind.dueAt, 1);
  assert.equal(preview.counts.wordDiffByKind.collection, 1);
  assert.equal(preview.counts.wordDiffByKind.spelling, 1);

  const allocateConflict = preview.conflicts.words.find((w) => w.wordId === "allocate");
  assert.ok(allocateConflict);
  assert.deepEqual(allocateConflict.diffKinds, ["progress", "mistaken", "dueAt", "collection", "spelling"]);
});

test("handles legacy exports missing studyPlan, spelling, and wordCollection without false errors or mutation", () => {
  const raw = baseExport();
  delete (raw.progress as Partial<typeof raw.progress>).studyPlan;
  delete (raw.progress as Partial<typeof raw.progress>).spelling;
  delete (raw.progress as Partial<typeof raw.progress>).wordCollection;
  // Normalize dueAt formatting equivalence (Z vs .000Z)
  raw.progress.words = {
    allocate: {
      attempts: 2,
      correct: 1,
      stage: 1,
      dueAt: "2026-12-11T00:00:00Z",
      lastAnsweredAt: "2026-12-10T08:00:00Z",
      mistaken: true,
    },
  };
  raw.progress.activity = { "2026-12-10": ["allocate"] };
  raw.progress.customBooks = [];
  raw.progress.bookMetadata = {};

  const inspected = inspectExportDataWithProgress(deepFreeze(raw), owner);
  assert.equal(inspected.kind, "match");
  if (inspected.kind !== "match") return;

  // Case A: Current also has no optional fields and same timestamp instant (.000Z vs Z) -> zero conflicts
  const cleanCurrent: StudyProgress = deepFreeze({
    version: 2,
    dailyGoal: 6,
    activeWordbook: "daily",
    words: {
      allocate: {
        attempts: 2,
        correct: 1,
        stage: 1,
        dueAt: "2026-12-11T00:00:00.000Z",
        lastAnsweredAt: "2026-12-10T08:00:00.000Z",
        mistaken: true,
      },
    },
    activity: { "2026-12-10": ["allocate"] },
  });

  const cleanPreview = buildExportRestorePreview({
    summary: inspected.summary,
    exportedProgress: inspected.progress,
    currentProgress: cleanCurrent,
    pendingCount: 0,
    syncPhase: "ready",
  });

  assert.equal(cleanPreview.riskNotices.some((n) => n.severity === "high"), false);
  assert.equal(cleanPreview.counts.sharedWordsWithDiff, 0);
  assert.equal(cleanPreview.counts.sharedWordsIdentical, 1);
  assert.equal(cleanPreview.counts.settingDiffs, 0);

  // Case B: Current has studyPlan, spelling, wordCollection (including cleared unmarked entry vs active mark)
  const enrichedCurrent: StudyProgress = deepFreeze({
    ...cleanCurrent,
    studyPlan: {
      newLimit: 5,
      reviewLimit: 10,
      order: "review-first",
      strategy: "due",
      updatedAt: "2026-12-11T00:00:00.000Z",
    },
    spelling: {
      enabled: true,
      updatedAt: "2026-12-11T00:00:00.000Z",
      words: {},
    },
    wordCollection: {
      allocate: { favorite: { value: true, at: "2026-12-11T00:00:00.000Z" } },
      // Cleared tombstone on a word never answered should not create phantom only-current entry
      glimpse: { familiarity: { value: "unmarked", at: "2026-12-11T00:00:00.000Z" } },
    },
  });

  const enrichedPreview = buildExportRestorePreview({
    summary: inspected.summary,
    exportedProgress: inspected.progress,
    currentProgress: enrichedCurrent,
    pendingCount: 0,
    syncPhase: "ready",
  });

  assert.deepEqual(enrichedPreview.conflicts.settings.map((s) => s.key), ["studyPlan", "spellingEnabled"]);
  assert.equal(enrichedPreview.counts.wordDiffByKind.collection, 1);
  assert.equal(enrichedPreview.counts.onlyInCurrentWords, 0);
});

test("triggers pending-sync alert when syncPhase is not ready even if pendingCount is 0, and supports filter/slice helpers", () => {
  const inspected = inspectExportDataWithProgress(baseExport(), owner);
  assert.equal(inspected.kind, "match");
  if (inspected.kind !== "match") return;

  const preview = buildExportRestorePreview({
    summary: inspected.summary,
    exportedProgress: inspected.progress,
    currentProgress: { version: 2, dailyGoal: 6, activeWordbook: "daily", words: {}, activity: {} },
    pendingCount: 0,
    syncPhase: "syncing",
  });

  assert.ok(preview.riskNotices.some((n) => n.severity === "high" && n.message.includes(RESTORE_PENDING_NOTICE)));

  assert.deepEqual(filterRestorePreview("all"), {
    filter: "all",
    showOnlyInExport: true,
    showConflicts: true,
    showOnlyInCurrent: true,
  });
  assert.deepEqual(filterRestorePreview("only-export"), {
    filter: "only-export",
    showOnlyInExport: true,
    showConflicts: false,
    showOnlyInCurrent: false,
  });
  assert.deepEqual(filterRestorePreview("conflicts"), {
    filter: "conflicts",
    showOnlyInExport: false,
    showConflicts: true,
    showOnlyInCurrent: false,
  });
  assert.deepEqual(filterRestorePreview("only-current"), {
    filter: "only-current",
    showOnlyInExport: false,
    showConflicts: false,
    showOnlyInCurrent: true,
  });

  const many = Array.from({ length: 15 }, (_, index) => index);
  assert.deepEqual(slicePreviewItems(many, 8, false), {
    visible: [0, 1, 2, 3, 4, 5, 6, 7],
    hiddenCount: 7,
    total: 15,
    expandable: true,
  });
  assert.deepEqual(slicePreviewItems(many, 8, true), {
    visible: many,
    hiddenCount: 0,
    total: 15,
    expandable: true,
  });
});
