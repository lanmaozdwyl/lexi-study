import assert from "node:assert/strict";
import test from "node:test";
import { inspectExportBytes, MAX_EXPORT_BYTES } from "../lib/export-check.ts";
import { compareExports, formatTimeDifference, type FileView } from "../lib/export-compare.ts";

const owner = { id: "one", username: "compare_fixture", displayName: "PRIVATE_NAME" };
const at = "2026-10-01T00:00:00Z";
const before = {
  schemaVersion: 1, account: owner, exportedAt: at, revision: 3,
  progress: { version: 2, dailyGoal: 6, activeWordbook: "daily", words: {}, activity: {} },
};
const word = {
  attempts: 1, correct: 0, stage: 0, mistaken: true, lastAnsweredAt: at, dueAt: "2026-10-01T00:10:00Z",
};
const after = {
  ...before, exportedAt: "2026-10-02T01:02:03.004Z", revision: 7,
  progress: {
    ...before.progress,
    words: { PRIVATE_WORD: word },
    activity: { "2026-10-01": ["PRIVATE_WORD"], "2026-10-02": [] },
    studyPlan: { order: "new-first", newLimit: 1, reviewLimit: null, updatedAt: at },
    spelling: { enabled: false, updatedAt: at, words: {} },
  },
};

function inspect(value: unknown) {
  return inspectExportBytes(new TextEncoder().encode(JSON.stringify(value)).buffer, owner);
}

const left = inspect(before);
const right = inspect(after);

function rejectsEither(view: FileView) {
  assert.equal(compareExports(left, view), null);
  assert.equal(compareExports(view, right), null);
}

test("right minus left only exposes selected aggregates and field presence", () => {
  const result = compareExports(left, right);
  assert.ok(result);
  assert.deepEqual(result.exportedAt, { left: at, right: after.exportedAt, differenceMs: 90_123_004 });
  assert.deepEqual(result.counts.map(row => [row.label, row.left, row.right, row.difference]), [
    ["修订号", 3, 7, 4], ["自定义词书", 0, 0, 0], ["其中已归档", 0, 0, 0],
    ["历史词数", 0, 1, 1], ["待巩固词数", 0, 1, 1], ["学习天数", 0, 1, 1],
  ]);
  assert.deepEqual(result.fields.map(row => [row.label, row.left, row.right, row.difference]), [
    ["学习计划", "未提供", "已提供", "仅右侧"], ["拼写记录", "未提供", "已提供", "仅右侧"],
  ]);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE|compare_fixture|dueReviewCount|schemaVersion|warnings/);
});

test("reversing the order reverses signed deltas, including a timestamp with milliseconds", () => {
  const result = compareExports(right, left);
  assert.ok(result);
  assert.deepEqual(result.counts.map(row => row.difference), [-4, 0, 0, -1, -1, -1]);
  assert.deepEqual(result.fields.map(row => row.difference), ["仅左侧", "仅左侧"]);
  assert.equal(formatTimeDifference(result.exportedAt.differenceMs), "-1 天 1 小时 2 分 3.004 秒");
  assert.equal(formatTimeDifference(1), "+0.001 秒");
  assert.equal(formatTimeDifference(60_000), "+1 分");
});

test("same file gives zero and a later export alone does not imply a learning change", () => {
  const same = compareExports(right, right);
  assert.ok(same);
  assert.equal(formatTimeDifference(same.exportedAt.differenceMs), "0 秒");
  assert.ok(same.counts.every(row => row.difference === 0));
  assert.ok(same.fields.every(row => row.difference === "无变化"));
  const earlier = inspect({ ...after, exportedAt: at });
  assert.ok(earlier.kind === "match" && right.kind === "match");
  assert.notEqual(earlier.summary.dueReviewCount, right.summary.dueReviewCount);
  assert.deepEqual(compareExports(earlier, right)?.counts, same.counts);
});

test("missing, pending, mismatched id or username never produce a partial result", () => {
  rejectsEither(null);
  rejectsEither({ kind: "reading" });
  for (const patch of [{ id: "two" }, { username: "another" }]) {
    const other = inspect({ ...after, account: { ...owner, ...patch } });
    assert.deepEqual(other, { kind: "account-mismatch" });
    rejectsEither(other);
  }
});

test("both sides require the original export and progress versions, structure and valid optional fields", () => {
  for (const bad of [
    { ...before, schemaVersion: 2 }, { ...before, revision: -1 }, { ...before, exportedAt: "2026-02-30T00:00:00Z" },
    ...[{ version: 1 }, { dailyGoal: 0 }, { activeWordbook: null }, { activity: [] }, { words: { id: {} } },
      { customBooks: {} }, { studyPlan: null }, { spelling: false }, { wordCollection: [] }]
      .map(patch => ({ ...before, progress: { ...before.progress, ...patch } })),
  ]) {
    const view = inspect(bad);
    assert.equal(view.kind, "invalid");
    rejectsEither(view);
  }
});

test("count warnings remain readable in single mode but block either comparison input", () => {
  for (const patch of [
    { words: { PRIVATE_WORD: { ...word, correct: 2 } } },
    { activity: { "2026-10-01": ["PRIVATE_WORD", "PRIVATE_WORD"] } },
    { activity: { "2026-10-01": ["missing"] } },
    { bookMetadata: { missing: { archived: true, archivedAt: at } } },
  ]) {
    const view = inspect({ ...after, progress: { ...after.progress, ...patch } });
    assert.ok(view.kind === "match" && view.summary.warnings.length > 0);
    rejectsEither(view);
  }
});

test("strict bytes on either side reject empty, malformed, invalid UTF-8 and over-limit input", () => {
  const encoder = new TextEncoder();
  const max = encoder.encode(JSON.stringify(before).padEnd(MAX_EXPORT_BYTES));
  assert.ok(compareExports(left, inspectExportBytes(max.buffer, owner)));
  for (const bytes of [new ArrayBuffer(0), encoder.encode("PRIVATE_BAD").buffer,
    Uint8Array.of(0xff).buffer, new ArrayBuffer(MAX_EXPORT_BYTES + 1)]) {
    const view = inspectExportBytes(bytes, owner);
    assert.equal(view.kind, "invalid");
    assert.doesNotMatch(JSON.stringify(view), /PRIVATE/);
    rejectsEither(view);
  }
});
