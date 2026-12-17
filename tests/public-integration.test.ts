import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  applyOperations,
  consumeAuthAttempt,
  createAccount,
  findSession,
  issueSession,
  openDatabase,
  readServerProgress,
  replacePasswordAndRevokeSessions,
} from "../lib/server/database.ts";
import { hashPassword, verifyPassword } from "../lib/server/password.ts";
import { resetUserPassword } from "../lib/server/public-auth.ts";
import { consumeRateLimit } from "../lib/server/rate-limit.ts";
import { officialAnswerIndex } from "../lib/official-catalog.ts";
import type { Account, SyncOperation } from "../lib/sync-types.ts";

test("replacePasswordAndRevokeSessions clears targeted rate_limits without changing clearedAttempts or user_version", async (t) => {
  const db = openDatabase(":memory:");
  t.after(() => db.close());

  const userA: Account = { id: "u-a", username: "alpha_user", displayName: "甲" };
  const userB: Account = { id: "u-b", username: "beta_user", displayName: "乙" };
  createAccount(db, userA, await hashPassword("alpha-password-1"));
  createAccount(db, userB, await hashPassword("beta-password-1"));

  consumeAuthAttempt(db, "pw:" + userA.username);
  consumeRateLimit(db, "account-password", "acct:" + userA.id, 5, 60_000, 10_000);
  consumeRateLimit(db, "account-login", "acct:" + userA.username, 5, 60_000, 10_000);
  consumeRateLimit(db, "account-password", "acct:" + userB.id, 5, 60_000, 10_000);

  const nextHash = await hashPassword("alpha-password-2");
  const result = replacePasswordAndRevokeSessions(
    db,
    userA.id,
    nextHash,
    ["pw:" + userA.username],
    ["acct:" + userA.id],
  );

  assert.deepEqual(result, { revokedSessions: 0, clearedAttempts: 1 });
  assert.equal(db.pragma("user_version", { simple: true }), 1);
  const countA = db.prepare("SELECT count(*) AS n FROM rate_limits WHERE key = ?").get("acct:" + userA.id) as { n: number };
  const countAName = db.prepare("SELECT count(*) AS n FROM rate_limits WHERE key = ?").get("acct:" + userA.username) as { n: number };
  const countB = db.prepare("SELECT count(*) AS n FROM rate_limits WHERE key = ?").get("acct:" + userB.id) as { n: number };
  assert.equal(countA.n, 0);
  assert.equal(countAName.n, 1);
  assert.equal(countB.n, 1);
});

test("replacePasswordAndRevokeSessions succeeds when rate_limits table does not exist yet", async (t) => {
  const db = openDatabase(":memory:");
  t.after(() => db.close());

  const user: Account = { id: "u-plain", username: "plain_user", displayName: "普通" };
  createAccount(db, user, await hashPassword("plain-password-1"));
  assert.equal(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'rate_limits'").get(), undefined);

  const result = replacePasswordAndRevokeSessions(
    db,
    user.id,
    await hashPassword("plain-password-2"),
    ["pw:" + user.username],
    ["acct:" + user.id, "acct:" + user.username],
  );

  assert.deepEqual(result, { revokedSessions: 0, clearedAttempts: 0 });
  assert.equal(db.pragma("user_version", { simple: true }), 1);
});

test("resetUserPassword clears sessions, auth_attempts, and acct rate_limits while preserving progress", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "lexi-pub-int-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const dbPath = join(root, "lexi.sqlite");
  const user: Account = { id: randomUUID(), username: "reset_target", displayName: "重置对象" };
  const other: Account = { id: randomUUID(), username: "reset_other", displayName: "旁观账号" };
  const op: SyncOperation = {
    id: randomUUID(),
    at: "2026-12-16T08:00:00Z",
    timezone: "Asia/Shanghai",
    type: "answer",
    wordId: "dict-allocate",
    choiceIndex: officialAnswerIndex("dict-allocate"),
  };

  let sessionToken = "";
  {
    const db = openDatabase(dbPath);
    try {
      createAccount(db, user, await hashPassword("initial-password-1"));
      createAccount(db, other, await hashPassword("other-password-1"));
      applyOperations(db, user, [op]);
      sessionToken = issueSession(db, user.id);
      consumeAuthAttempt(db, user.username);
      consumeAuthAttempt(db, "pw:" + user.username);
      consumeRateLimit(db, "account-login", "acct:" + user.username, 5, 60_000, Date.now());
      consumeRateLimit(db, "account-password", "acct:" + user.id, 5, 60_000, Date.now());
      consumeRateLimit(db, "account-login", "acct:" + other.username, 5, 60_000, Date.now());
    } finally {
      db.close();
    }
  }

  const reset = await resetUserPassword({
    username: user.username,
    newPassword: "reset-password-2",
    dataDir: root,
  });

  assert.equal(reset.revokedSessions, 1);
  assert.equal(reset.clearedAttempts, 2);

  const verifyDb = openDatabase(dbPath);
  try {
    assert.equal(verifyDb.pragma("user_version", { simple: true }), 1);
    assert.equal(findSession(verifyDb, sessionToken), null);
    const row = verifyDb.prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id) as { password_hash: string };
    assert.equal(await verifyPassword("reset-password-2", row.password_hash), true);
    assert.equal(
      (verifyDb.prepare("SELECT count(*) AS n FROM rate_limits WHERE key IN (?, ?)").get("acct:" + user.id, "acct:" + user.username) as { n: number }).n,
      0,
    );
    assert.equal(
      (verifyDb.prepare("SELECT count(*) AS n FROM rate_limits WHERE key = ?").get("acct:" + other.username) as { n: number }).n,
      1,
    );
    const progress = readServerProgress(verifyDb, user);
    assert.equal(progress.revision, 1);
    assert.equal(progress.progress.words["dict-allocate"].correct, 1);
  } finally {
    verifyDb.close();
  }
});
