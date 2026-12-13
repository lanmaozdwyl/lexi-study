import assert from "node:assert/strict";
import test from "node:test";
import { inspectExportData, inspectExportText, MAX_EXPORT_BYTES } from "../lib/export-check.ts";

const checkedAt = new Date("2026-12-13T12:00:00.000Z");
const currentAccount = { id: "account-current", username: "fixture_user", displayName: "虚构账号" };

function baseExport() {
  return {
    schemaVersion: 1,
    exportedAt: "2026-12-12T18:00:00.000Z",
    account: { ...currentAccount },
    revision: 12,
    progress: {
      version: 2,
      dailyGoal: 6,
      activeWordbook: "daily",
      words: {
        allocate: { attempts: 2, correct: 1, stage: 0, dueAt: "2020-01-01T00:00:00.000Z", lastAnsweredAt: "2026-12-01T00:00:00.000Z", mistaken: true },
        retain: { attempts: 1, correct: 0, stage: 2, dueAt: "2030-01-01T00:00:00.000Z", lastAnsweredAt: "2026-12-02T00:00:00.000Z", mistaken: false },
      },
      activity: { "2026-12-01": ["allocate"], "2026-12-02": ["retain"] },
      customBooks: [{
        id: "book-1", name: "虚构词书", subtitle: "测试", wordIds: ["fixture-word"],
        category: "自定义", tint: "mint", mark: "+", source: "本地夹具",
        importedAt: "2026-12-01T00:00:00.000Z",
        words: [{
          id: "fixture-word", word: "fixture", phonetic: "", partOfSpeech: "noun", meaning: "夹具",
          context: "This fixture is synthetic.", prompt: "fixture", choices: ["夹具", "记录"],
          answerIndex: 0, explanation: "合成测试内容。", unit: "测试",
        }],
      }],
      bookMetadata: { "book-1": { archived: true, archivedAt: "2026-12-03T00:00:00.000Z" } },
      studyPlan: { newLimit: 10, reviewLimit: 5, order: "review-first", strategy: "due", updatedAt: "2026-12-01T00:00:00.000Z" },
      spelling: {
        enabled: true,
        updatedAt: "2026-12-01T00:00:00.000Z",
        words: { allocate: {
          first: { correct: 0, wrong: 1, corrected: 0, shown: 0, shownAfterWrong: 0 },
          retry: { correct: 1, wrong: 0, corrected: 0, shown: 0, shownAfterWrong: 0 },
          lastAt: "2026-12-02T00:00:00.000Z", lastOutcome: "correct", lastRetry: true,
        } },
      },
      wordCollection: { allocate: { favorite: { value: true, at: "2026-12-02T00:00:00.000Z" } } },
    },
  };
}

function inspect(value: unknown) {
  return inspectExportData(value, currentAccount.id, checkedAt);
}

test("summarizes only aggregate counts from a structurally valid current-account export", () => {
  const result = inspect(baseExport());
  assert.equal(result.kind, "match");
  if (result.kind !== "match") return;
  assert.deepEqual(result.summary, {
    schemaVersion: 1,
    progressVersion: 2,
    exportedAt: "2026-12-12T18:00:00.000Z",
    revision: 12,
    bookCount: 1,
    archivedBookCount: 1,
    historyWordCount: 2,
    recordedDayCount: 2,
    pendingConsolidationCount: 1,
    dueReviewCount: 1,
    hasStudyPlan: true,
    hasSpelling: true,
    warnings: [],
  });
});

test("accepts older files without optional plan, spelling, and collection fields", () => {
  const data = baseExport();
  delete (data.progress as Partial<typeof data.progress>).studyPlan;
  delete (data.progress as Partial<typeof data.progress>).spelling;
  delete (data.progress as Partial<typeof data.progress>).wordCollection;
  const result = inspect(data);
  assert.equal(result.kind, "match");
  if (result.kind !== "match") return;
  assert.equal(result.summary.hasStudyPlan, false);
  assert.equal(result.summary.hasSpelling, false);
});

test("returns an account mismatch before inspecting private progress fields", () => {
  const data = baseExport();
  data.account.id = "another-account";
  (data as { progress?: unknown }).progress = { privateMarker: "NEVER SHOW THIS" };
  assert.deepEqual(inspect(data), { kind: "account-mismatch" });
});

test("rejects malformed JSON, missing fields, unknown versions, and wrong field types", () => {
  assert.deepEqual(inspectExportText("not json", currentAccount.id), {
    kind: "invalid", message: "文件不是有效的 JSON，或内容已损坏。",
  });

  const missingProgress = baseExport();
  delete (missingProgress as { progress?: unknown }).progress;
  assert.equal(inspect(missingProgress).kind, "invalid");

  const schema = baseExport();
  schema.schemaVersion = 9;
  assert.equal(inspect(schema).kind, "invalid");
  const progressVersion = baseExport();
  progressVersion.progress.version = 1;
  assert.equal(inspect(progressVersion).kind, "invalid");

  const badDailyGoal = baseExport();
  (badDailyGoal.progress as { dailyGoal: unknown }).dailyGoal = "six";
  assert.equal(inspect(badDailyGoal).kind, "invalid");
  const badWord = baseExport();
  (badWord.progress.words.allocate as { mistaken: unknown }).mistaken = "yes";
  assert.equal(inspect(badWord).kind, "invalid");
  const badPlan = baseExport();
  (badPlan.progress.studyPlan as { newLimit: unknown }).newLimit = "ten";
  assert.equal(inspect(badPlan).kind, "invalid");
});

test("reports inconsistent counts without changing the source object", () => {
  const data = baseExport();
  data.progress.words.allocate.correct = 3;
  (data.progress.activity as Record<string, string[]>)["2026-12-03"] = ["missing-word", "retain", "retain"];
  const beforeInspection = structuredClone(data);
  const result = inspect(data);
  assert.equal(result.kind, "match");
  if (result.kind !== "match") return;
  assert.equal(result.summary.historyWordCount, 2);
  assert.equal(result.summary.pendingConsolidationCount, 1);
  assert.equal(result.summary.recordedDayCount, 3);
  assert.ok(result.summary.warnings.length >= 2);
  assert.deepEqual(data, beforeInspection);
});

test("checks top-level timestamps and revisions and documents the byte ceiling", () => {
  assert.equal(MAX_EXPORT_BYTES, 10 * 1024 * 1024);
  const badTime = baseExport();
  badTime.exportedAt = "tomorrow";
  assert.equal(inspect(badTime).kind, "invalid");
  const badRevision = baseExport();
  badRevision.revision = -1;
  assert.equal(inspect(badRevision).kind, "invalid");
});
