import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { applyOperations, consumeAuthAttempt, createAccount, findSession, hashToken, issueSession, openDatabase, readServerProgress } from "../lib/server/database.ts";
import { hashPassword, verifyPassword } from "../lib/server/password.ts";
import { validateOperations } from "../lib/server/validation.ts";
import { DEFAULT_OFFICIAL_BOOK, officialAnswerIndex } from "../lib/official-catalog.ts";
import { applyAnswer, createProgress } from "../lib/study-engine.ts";
import { operationDay } from "../lib/sync-engine.ts";
import type { Account, SyncOperation } from "../lib/sync-types.ts";

const account: Account = { id: "one", username: "one", displayName: "第一位学习者" };
const other: Account = { id: "two", username: "two", displayName: "第二位学习者" };
const base = (at = "2026-12-12T12:00:00Z") => ({ id: randomUUID(), at, timezone: "Asia/Shanghai" });
const answer = (wordId: string, choiceIndex: number, at?: string): SyncOperation => ({ ...base(at), type: "answer", wordId, choiceIndex });
const rightOf = (id: string) => officialAnswerIndex(id);
const wrongOf = (id: string) => (officialAnswerIndex(id) + 1) % 4;
function setup() {
  const db = openDatabase(":memory:");
  createAccount(db, account, "test-hash");
  createAccount(db, other, "test-hash");
  return db;
}

test("password hashes are salted and only the correct password matches", async () => {
  const password = "unique-test-password";
  const first = await hashPassword(password);
  const second = await hashPassword(password);
  assert.notEqual(first, second);
  assert.ok(!first.includes(password));
  assert.equal(await verifyPassword(password, first), true);
  assert.equal(await verifyPassword("wrong-password", first), false);
  assert.equal(await verifyPassword(password), false);
});

test("session tokens are hashed, expire, revoke, and identify separate accounts", () => {
  const db = setup();
  try {
    const token = issueSession(db, account.id, 1000);
    const second = issueSession(db, other.id, 1000);
    assert.equal(findSession(db, token, 1001)?.id, account.id);
    assert.equal(findSession(db, second, 1001)?.id, other.id);
    assert.equal(findSession(db, "forged", 1001), null);
    assert.equal(findSession(db, token, 1000 + 31 * 86_400_000), null);
    const stored = db.prepare("SELECT token_hash FROM sessions WHERE user_id = ?").get(account.id) as { token_hash: string };
    assert.notEqual(stored.token_hash, token);
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
    assert.equal(findSession(db, token, 1001), null);
  } finally { db.close(); }
});

test("retries are idempotent, distinct device answers are both kept and accounts stay isolated", () => {
  const db = setup();
  try {
    const op = answer("dict-allocate", rightOf("dict-allocate"));
    applyOperations(db, account, [op]);
    const retry = applyOperations(db, account, [op]);
    assert.equal(retry.progress.words["dict-allocate"].attempts, 1);
    assert.equal(retry.revision, 1);
    applyOperations(db, account, [answer("dict-vivid", rightOf("dict-vivid"))]);
    assert.deepEqual(Object.keys(readServerProgress(db, account).progress.words), ["dict-allocate", "dict-vivid"]);
    assert.deepEqual(readServerProgress(db, other).progress.words, {});
    assert.deepEqual(retry.acknowledged, [op.id]);
  } finally { db.close(); }
});

test("the server grades the submitted choice and records the device's local day", () => {
  const db = setup();
  try {
    const op = answer("dict-allocate", wrongOf("dict-allocate"), "2026-12-12T23:30:00Z");
    const result = applyOperations(db, account, [op]);
    assert.equal(result.progress.words["dict-allocate"].mistaken, true);
    assert.equal(result.progress.words["dict-allocate"].correct, 0);
    assert.deepEqual(result.progress.activity["2026-12-13"], ["dict-allocate"]);
    assert.equal(operationDay({ ...op, timezone: "America/Los_Angeles" }), "2026-12-12");
  } finally { db.close(); }
});

test("late offline answers retain history without reverting newer mistakes or preferences", () => {
  const db = setup();
  try {
    applyOperations(db, account, [answer("dict-allocate", wrongOf("dict-allocate"), "2026-12-12T12:00:00Z"), { ...base("2026-12-12T12:00:00Z"), type: "preferences", dailyGoal: 10, activeWordbook: "official-cet6" }]);
    const result = applyOperations(db, account, [answer("dict-allocate", rightOf("dict-allocate"), "2026-12-11T12:00:00Z"), { ...base("2026-12-11T12:00:00Z"), type: "preferences", dailyGoal: 5, activeWordbook: "official-cet4" }]);
    assert.equal(result.progress.words["dict-allocate"].attempts, 2);
    assert.equal(result.progress.words["dict-allocate"].mistaken, true);
    assert.equal(result.progress.dailyGoal, 10);
    assert.equal(result.progress.activeWordbook, "official-cet6");
    assert.ok(result.progress.activity["2026-12-11"]);
  } finally { db.close(); }
});

test("import unions activity and uses the latest word state without double counting", () => {
  const db = setup();
  try {
    const local = applyAnswer(createProgress(), "dict-allocate", true, new Date("2026-12-11T12:00:00Z"));
    const op: SyncOperation = { ...base(), type: "import", progress: local };
    applyOperations(db, account, [op]);
    applyOperations(db, account, [{ ...op, id: randomUUID() }]);
    assert.equal(readServerProgress(db, account).progress.words["dict-allocate"].attempts, 1);
    assert.deepEqual(Object.values(readServerProgress(db, account).progress.activity), [["dict-allocate"]]);
  } finally { db.close(); }
});

test("a failed batch rolls back the entire transaction including replay ids", () => {
  const db = setup();
  try {
    const good = answer("dict-allocate", rightOf("dict-allocate"));
    const bad = answer("does-not-exist", 0);
    assert.throws(() => applyOperations(db, account, [good, bad]));
    assert.deepEqual(readServerProgress(db, account).progress.words, {});
    assert.equal((db.prepare("SELECT count(*) AS n FROM operations").get() as { n: number }).n, 0);
    assert.equal(applyOperations(db, account, [good]).revision, 1);
  } finally { db.close(); }
});

test("validation rejects invalid choices, goals, timezones, timestamps, and oversize batches", () => {
  const valid = answer("dict-allocate", rightOf("dict-allocate"));
  const at = Date.parse("2026-12-13T12:00:00Z");
  assert.equal(validateOperations([valid], at).length, 1);
  for (const bad of [{ ...valid, choiceIndex: 10 }, { ...valid, wordId: "ghost" }, { ...valid, timezone: "Made/Up" }, { ...valid, at: "bad" }, { ...valid, at: "2099-01-01" }, { ...valid, id: "injection" }, { ...base(), type: "preferences", dailyGoal: 0 }, { ...base(), type: "preferences", activeWordbook: "custom" }]) assert.throws(() => validateOperations([bad], at));
  assert.throws(() => validateOperations([], at));
  assert.throws(() => validateOperations(Array(101).fill(valid), at));
  assert.equal(DEFAULT_OFFICIAL_BOOK, "official-cet4");
});

test("auth throttling blocks repeated attempts and resets after its window", () => {
  const db = setup();
  try {
    for (let i = 0; i < 10; i++) assert.equal(consumeAuthAttempt(db, "user", 1000), true);
    assert.equal(consumeAuthAttempt(db, "user", 1000), false);
    assert.equal(consumeAuthAttempt(db, "user", 1000 + 15 * 60_000), true);
  } finally { db.close(); }
});

test("accounts, sessions, answers and deduplication survive closing and reopening the database", () => {
  const dir = mkdtempSync(join(tmpdir(), "lexi-db-test-"));
  const path = join(dir, "test.sqlite");
  let db = openDatabase(path);
  try {
    createAccount(db, account, "test-hash");
    const token = issueSession(db, account.id);
    const op = answer("dict-allocate", rightOf("dict-allocate"));
    applyOperations(db, account, [op]);
    db.close();
    db = openDatabase(path);
    assert.equal(findSession(db, token)?.id, account.id);
    assert.equal(applyOperations(db, account, [op]).progress.words["dict-allocate"].attempts, 1);
    assert.equal(readServerProgress(db, account).revision, 1);
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});
