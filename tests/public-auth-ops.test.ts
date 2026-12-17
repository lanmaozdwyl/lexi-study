import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { authenticate, changePassword, flushSync, refreshAccount, useAccountSync } from "../lib/account-sync.ts";
import {
  applyOperations,
  changePasswordAndRotateSession,
  consumeAuthAttempt,
  createAccount,
  findSession,
  issueSession,
  openDatabase,
  readServerProgress,
} from "../lib/server/database.ts";
import { hashPassword, verifyPassword } from "../lib/server/password.ts";
import {
  generateStrongPassword,
  getPublicAuthConfig,
  normalizeStdinPassword,
  parseInviteCodes,
  parseResetPasswordArgs,
  resetUserPassword,
  verifyInviteCode,
} from "../lib/server/public-auth.ts";
import { officialAnswerIndex } from "../lib/official-catalog.ts";
import { createProgress } from "../lib/study-engine.ts";
import type { Account, SyncOperation } from "../lib/sync-types.ts";

test("invite code parsing and constant-time verification handle empty, multi-line and invalid inputs", () => {
  assert.deepEqual(parseInviteCodes(undefined), []);
  assert.deepEqual(parseInviteCodes(" , \n \r\n "), []);
  assert.deepEqual(getPublicAuthConfig(""), { inviteRequired: false });
  assert.equal(verifyInviteCode(undefined, ""), true);
  assert.equal(verifyInviteCode("", undefined), true);

  const configured = " alpha-01 , \nbeta-02\r\n , gamma-03 , alpha-01 ";
  assert.deepEqual(parseInviteCodes(configured), ["alpha-01", "beta-02", "gamma-03"]);
  assert.deepEqual(getPublicAuthConfig(configured), { inviteRequired: true });
  assert.equal(verifyInviteCode("alpha-01", configured), true);
  assert.equal(verifyInviteCode("  beta-02 ", configured), true);
  assert.equal(verifyInviteCode("gamma-03", configured), true);
  assert.equal(verifyInviteCode("", configured), false);
  assert.equal(verifyInviteCode("   ", configured), false);
  assert.equal(verifyInviteCode(undefined, configured), false);
  assert.equal(verifyInviteCode(12345, configured), false);
  assert.equal(verifyInviteCode("ALPHA-01", configured), false);
  assert.equal(verifyInviteCode("alpha-0", configured), false);
  assert.equal(verifyInviteCode("wrong-code", configured), false);
});

test("online password change revokes all existing sessions, clears pw attempts, and issues a fresh session", async () => {
  const db = openDatabase(":memory:");
  try {
    const primary: Account = { id: "u1", username: "primary_user", displayName: "主账号" };
    const secondary: Account = { id: "u2", username: "other_user", displayName: "他人" };
    const oldHash = await hashPassword("old-unique-password");
    const otherHash = await hashPassword("other-unique-password");
    createAccount(db, primary, oldHash);
    createAccount(db, secondary, otherHash);

    const answerOp: SyncOperation = {
      id: randomUUID(),
      at: "2026-12-16T08:00:00Z",
      timezone: "Asia/Shanghai",
      type: "answer",
      wordId: "dict-allocate",
      choiceIndex: officialAnswerIndex("dict-allocate"),
    };
    applyOperations(db, primary, [answerOp]);

    const tabOne = issueSession(db, primary.id);
    const tabTwo = issueSession(db, primary.id);
    const otherSession = issueSession(db, secondary.id);
    assert.equal(findSession(db, tabOne)?.id, primary.id);
    assert.equal(findSession(db, tabTwo)?.id, primary.id);
    assert.equal(findSession(db, otherSession)?.id, secondary.id);

    consumeAuthAttempt(db, "pw:" + primary.username);
    consumeAuthAttempt(db, primary.username);

    const newHash = await hashPassword("new-unique-password");
    const result = changePasswordAndRotateSession(db, primary.id, primary.username, newHash);

    assert.equal(result.revokedSessions, 2);
    assert.equal(result.clearedAttempts, 1);
    assert.equal(findSession(db, tabOne), null);
    assert.equal(findSession(db, tabTwo), null);
    assert.equal(findSession(db, result.token)?.id, primary.id);
    assert.equal(findSession(db, otherSession)?.id, secondary.id);

    const row = db.prepare("SELECT password_hash FROM users WHERE id = ?").get(primary.id) as { password_hash: string };
    assert.equal(await verifyPassword("new-unique-password", row.password_hash), true);
    assert.equal(await verifyPassword("old-unique-password", row.password_hash), false);

    assert.equal(db.prepare("SELECT attempts FROM auth_attempts WHERE key = ?").get("pw:" + primary.username), undefined);
    assert.ok(db.prepare("SELECT attempts FROM auth_attempts WHERE key = ?").get(primary.username));
    assert.equal(readServerProgress(db, primary).progress.words["dict-allocate"].attempts, 1);
  } finally {
    db.close();
  }
});

test("reset-password parser and helper reject plaintext --password, missing db, and unknown users while preserving data", async () => {
  assert.throws(() => parseResetPasswordArgs(["--username", "alice", "--password", "secret123456"]), /明文密码/);
  assert.throws(() => parseResetPasswordArgs(["--username", "alice", "--password=secret123456"]), /明文密码/);
  assert.throws(() => parseResetPasswordArgs(["--username", "Alice", "--generate"]), /3–24/);
  assert.throws(() => parseResetPasswordArgs(["--username", "ab", "--generate"]), /3–24/);
  assert.throws(() => parseResetPasswordArgs(["--username", "alice", "--generate", "--password-stdin"]), /不能同时/);
  assert.throws(() => parseResetPasswordArgs(["--username", "alice"]), /必须指定/);

  const generated = generateStrongPassword();
  assert.ok(generated.length >= 16 && generated.length <= 128);
  assert.notEqual(generated, generateStrongPassword());
  assert.equal(normalizeStdinPassword("valid-pass-123\r\n"), "valid-pass-123");
  assert.throws(() => normalizeStdinPassword("short\n"), /10–128/);

  const root = mkdtempSync(join(tmpdir(), "lexi-public-auth-unit-"));
  const user: Account = { id: "u-reset", username: "reset_target", displayName: "待重置用户" };
  const peer: Account = { id: "u-peer", username: "peer_user", displayName: "旁观用户" };
  try {
    const missingDir = join(root, "does-not-exist");
    await assert.rejects(
      () => resetUserPassword({ username: "nobody", newPassword: "valid-password-123", dataDir: missingDir }),
      /无法打开数据库文件/,
    );
    assert.equal(existsSync(missingDir), false);
    assert.equal(existsSync(join(missingDir, "lexi.sqlite")), false);

    const dataDir = join(root, "db");
    const op: SyncOperation = {
      id: randomUUID(),
      at: "2026-12-16T08:10:00Z",
      timezone: "Asia/Shanghai",
      type: "answer",
      wordId: "dict-allocate",
      choiceIndex: officialAnswerIndex("dict-allocate"),
    };
    const db = openDatabase(join(dataDir, "lexi.sqlite"));
    let sessionA: string;
    let sessionB: string;
    let peerSession: string;
    try {
      createAccount(db, user, await hashPassword("initial-password-1"));
      createAccount(db, peer, await hashPassword("peer-password-1234"));
      applyOperations(db, user, [op]);
      sessionA = issueSession(db, user.id);
      sessionB = issueSession(db, user.id);
      peerSession = issueSession(db, peer.id);
      for (let i = 0; i < 10; i++) consumeAuthAttempt(db, user.username);
      for (let i = 0; i < 10; i++) consumeAuthAttempt(db, "pw:" + user.username);
      consumeAuthAttempt(db, peer.username);
    } finally {
      db.close();
    }

    await assert.rejects(
      () => resetUserPassword({ username: "missing_user", newPassword: "valid-password-123", dataDir }),
      /未找到用户/,
    );

    const summary = await resetUserPassword({
      username: user.username,
      newPassword: "admin-reset-password",
      dataDir,
    });
    assert.equal(summary.revokedSessions, 2);
    assert.equal(summary.clearedAttempts, 2);

    const cliFail = spawnSync(
      process.execPath,
      [
        "--experimental-default-type=module",
        "--experimental-strip-types",
        "scripts/reset-password.mts",
        "--username",
        "no_such_user",
        "--data-dir",
        dataDir,
        "--generate",
      ],
      { cwd: process.cwd(), encoding: "utf8" },
    );
    assert.notEqual(cliFail.status, 0);
    assert.match(cliFail.stderr, /未找到用户/);

    const cliGenerate = spawnSync(
      process.execPath,
      [
        "--experimental-default-type=module",
        "--experimental-strip-types",
        "scripts/reset-password.mts",
        "--username",
        user.username,
        "--data-dir",
        dataDir,
        "--generate",
      ],
      { cwd: process.cwd(), encoding: "utf8" },
    );
    assert.equal(cliGenerate.status, 0, cliGenerate.stderr);
    assert.doesNotMatch(cliGenerate.stdout, /scrypt:/);
    const match = cliGenerate.stdout.match(/新随机密码（仅显示一次）：([^\r\n]+)/);
    assert.ok(match && match[1].length >= 16);
    const generatedFromCli = match[1];
    assert.equal(cliGenerate.stdout.split(generatedFromCli).length - 1, 1);

    const verifyGenDb = openDatabase(join(dataDir, "lexi.sqlite"));
    try {
      const genRow = verifyGenDb.prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id) as { password_hash: string };
      assert.equal(await verifyPassword(generatedFromCli, genRow.password_hash), true);
    } finally {
      verifyGenDb.close();
    }

    const cliOk = spawnSync(
      process.execPath,
      [
        "--experimental-default-type=module",
        "--experimental-strip-types",
        "scripts/reset-password.mts",
        "--username",
        user.username,
        "--data-dir",
        dataDir,
        "--password-stdin",
      ],
      { cwd: process.cwd(), input: "cli-stdin-password-99\n", encoding: "utf8" },
    );
    assert.equal(cliOk.status, 0, cliOk.stderr);
    assert.doesNotMatch(cliOk.stdout, /scrypt:/);
    assert.doesNotMatch(cliOk.stdout, /cli-stdin-password-99/);

    const verifyDb = openDatabase(join(dataDir, "lexi.sqlite"));
    try {
      assert.equal(findSession(verifyDb, sessionA), null);
      assert.equal(findSession(verifyDb, sessionB), null);
      assert.equal(findSession(verifyDb, peerSession)?.id, peer.id);
      assert.equal(verifyDb.prepare("SELECT attempts FROM auth_attempts WHERE key = ?").get(user.username), undefined);
      assert.equal(verifyDb.prepare("SELECT attempts FROM auth_attempts WHERE key = ?").get("pw:" + user.username), undefined);
      assert.ok(verifyDb.prepare("SELECT attempts FROM auth_attempts WHERE key = ?").get(peer.username));

      const row = verifyDb.prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id) as { password_hash: string };
      assert.equal(await verifyPassword("cli-stdin-password-99", row.password_hash), true);
      assert.equal(await verifyPassword("initial-password-1", row.password_hash), false);

      const saved = readServerProgress(verifyDb, user);
      assert.equal(saved.revision, 1);
      assert.equal(saved.progress.words["dict-allocate"].attempts, 1);
      const opCount = verifyDb.prepare("SELECT count(*) AS n FROM operations WHERE user_id = ?").get(user.id) as { n: number };
      assert.equal(opCount.n, 1);
    } finally {
      verifyDb.close();
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("client sync changePassword and optional publicConfig preserve old mocks and handle 401 distinction", async (t) => {
  const storage = new Map<string, string>();
  const browser = Object.assign(new EventTarget(), {
    localStorage: {
      get length() { return storage.size; },
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
      key: (index: number) => [...storage.keys()][index] ?? null,
    },
  });
  for (const [key, value] of Object.entries({ window: browser, localStorage: browser.localStorage, navigator: { onLine: true } })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else Reflect.deleteProperty(globalThis, key);
    });
  }

  const account: Account = { id: "sync-u1", username: "sync_user", displayName: "同步用户" };
  let inviteRequired: boolean | undefined = undefined;
  let signedIn = false;
  let sessionExpired = false;
  let lastInviteSent: string | undefined;

  t.mock.method(globalThis, "fetch", async (path: string, options?: RequestInit) => {
    const body = options?.body ? JSON.parse(String(options.body)) : undefined;
    if (path === "/api/account" && (!options?.method || options.method === "GET")) {
      const payload = signedIn && !sessionExpired
        ? { account, progress: createProgress(), revision: 0 }
        : { account: null };
      return Response.json(inviteRequired === undefined ? payload : { ...payload, publicConfig: { inviteRequired } });
    }
    if (path === "/api/account" && options?.method === "POST") {
      if (body.action === "signup") {
        lastInviteSent = body.inviteCode;
        if (inviteRequired && body.inviteCode !== "beta-invite-01") {
          return Response.json({ error: "需要有效的邀请码才能注册。" }, { status: 403 });
        }
        signedIn = true;
        sessionExpired = false;
        return Response.json({ account, progress: createProgress(), revision: 0 });
      }
      if (body.action === "change-password") {
        if (sessionExpired) return Response.json({ error: "登录已过期，请重新登录。" }, { status: 401 });
        if (body.currentPassword !== "password-one-123") return Response.json({ error: "当前密码不正确。" }, { status: 401 });
        return Response.json({ account, progress: createProgress(), revision: 0 });
      }
    }
    return Response.json({ error: "Unexpected request" }, { status: 500 });
  });

  // Missing publicConfig in mock does not throw.
  await refreshAccount();
  assert.equal(lastInviteSent, undefined);

  inviteRequired = true;
  await refreshAccount();
  await assert.rejects(
    () => authenticate("signup", { username: account.username, password: "password-one-123", displayName: "同步", inviteCode: "bad" }),
    /需要有效的邀请码才能注册/,
  );
  await authenticate("signup", { username: account.username, password: "password-one-123", displayName: "同步", inviteCode: "beta-invite-01" });
  assert.equal(lastInviteSent, "beta-invite-01");

  // Wrong current password keeps session intact without throwing away offline access.
  await assert.rejects(() => changePassword("wrong-password", "password-two-456"), /当前密码不正确/);
  assert.equal(storage.get("lexi-offline-access-v1"), account.id);

  // Valid password change succeeds and keeps local state ready.
  const updated = await changePassword("password-one-123", "password-two-456");
  assert.equal(updated.id, account.id);
  assert.equal(storage.get("lexi-offline-access-v1"), account.id);

  // Expired session on changePassword triggers refreshAccount and revokes offline access.
  sessionExpired = true;
  await assert.rejects(() => changePassword("password-two-456", "password-three-789"), /登录已过期/);
  assert.equal(storage.get("lexi-offline-access-v1"), undefined);
  await flushSync();
  void useAccountSync;
});
