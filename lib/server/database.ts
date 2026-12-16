import { applySpelling } from "../spelling-progress.ts";
import { applyPlan } from "../study-planner.ts";
import { applyBookUpdate } from "../book-management.ts";
import { applyCollectionUpdate } from "../word-collection.ts";
import Database from "better-sqlite3";
import { mkdirSync, chmodSync } from "node:fs";
import { dirname, join } from "node:path";
import { randomBytes, createHash } from "node:crypto";
import { applyAnswer, createProgress, normalizeProgress } from "../study-engine.ts";
import { catalogWords } from "../study-catalog.ts";
import { addImportedBook, mergeProgress, operationDay } from "../sync-engine.ts";
import type { Account, ServerProgress, SyncOperation } from "../sync-types.ts";

export function openDatabase(filename: string) {
  if (filename !== ":memory:") mkdirSync(dirname(filename), { recursive: true, mode: 0o700 });
  const db = new Database(filename);
  if (filename !== ":memory:") chmodSync(filename, 0o600);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL, password_hash TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
    CREATE TABLE IF NOT EXISTS progress (
      user_id TEXT PRIMARY KEY REFERENCES users(id), data TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0,
      goal_at TEXT NOT NULL DEFAULT '', book_at TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS operations (
      user_id TEXT NOT NULL REFERENCES users(id), id TEXT NOT NULL, payload TEXT NOT NULL, received_at TEXT NOT NULL,
      PRIMARY KEY (user_id, id)
    );
    CREATE TABLE IF NOT EXISTS auth_attempts (
      key TEXT PRIMARY KEY, attempts INTEGER NOT NULL, reset_at INTEGER NOT NULL
    );
    PRAGMA user_version = 1;
  `);
  return db;
}

let database: Database.Database | undefined;
export function getDatabase() {
  return database ??= openDatabase(join(process.env.LEXI_DATA_DIR ?? join(process.cwd(), "data"), "lexi.sqlite"));
}

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
export function issueSession(db: Database.Database, userId: string, now = Date.now()) {
  const token = randomBytes(32).toString("base64url");
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
  db.prepare("INSERT INTO sessions(token_hash, user_id, expires_at) VALUES (?, ?, ?)").run(hashToken(token), userId, now + 30 * 86_400_000);
  return token;
}

export function findSession(db: Database.Database, token: string | undefined, now = Date.now()): Account | null {
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const row = db.prepare(`SELECT u.id, u.username, u.display_name AS displayName FROM sessions s
    JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?`).get(hashToken(token), now);
  return row as Account | undefined ?? null;
}

export function readServerProgress(db: Database.Database, account: Account): ServerProgress {
  const row = db.prepare("SELECT data, revision FROM progress WHERE user_id = ?").get(account.id) as { data: string; revision: number };
  return { account, progress: normalizeProgress(JSON.parse(row.data)), revision: row.revision };
}

export function applyOperations(db: Database.Database, account: Account, operations: SyncOperation[]): ServerProgress & { acknowledged: string[] } {
  return db.transaction(() => {
    const row = db.prepare("SELECT data, revision, goal_at, book_at FROM progress WHERE user_id = ?").get(account.id) as { data: string; revision: number; goal_at: string; book_at: string };
    let progress = normalizeProgress(JSON.parse(row.data));
    let revision = row.revision;
    let goalAt = row.goal_at;
    let bookAt = row.book_at;
    for (const op of operations) {
      const inserted = db.prepare("INSERT OR IGNORE INTO operations(user_id, id, payload, received_at) VALUES (?, ?, ?, ?)").run(account.id, op.id, JSON.stringify(op), new Date().toISOString());
      if (!inserted.changes) continue;
      if (op.type === "answer") {
        const word = catalogWords(progress).find((word) => word.id === op.wordId)!;
        progress = applyAnswer(progress, op.wordId, word.answerIndex === op.choiceIndex, new Date(op.at), operationDay(op));
      } else if (op.type === "spelling-attempt") progress = applySpelling(progress, op, op.at);
      else if (op.type === "wordbook-import") progress = addImportedBook(progress, op.book);
      else if (op.type === "wordbook-update") progress = applyBookUpdate(progress, op, op.at);
      else if (op.type === "word-collection") progress = applyCollectionUpdate(progress, op);
      else if (op.type === "import") progress = mergeProgress(progress, op.progress);
      else {
        if (op.type === "study-plan") progress = applyPlan(progress, op.plan, op.at);
        if (op.dailyGoal !== undefined && op.at >= goalAt) { progress.dailyGoal = op.dailyGoal; goalAt = op.at; }
        if (op.type === "preferences" && op.activeWordbook !== undefined && op.at >= bookAt) { progress.activeWordbook = op.activeWordbook; bookAt = op.at; }
      }
      revision++;
    }
    progress = normalizeProgress(progress);
    db.prepare("UPDATE progress SET data = ?, revision = ?, goal_at = ?, book_at = ? WHERE user_id = ?").run(JSON.stringify(progress), revision, goalAt, bookAt, account.id);
    return { account, progress, revision, acknowledged: operations.map((op) => op.id) };
  })();
}

export function consumeAuthAttempt(db: Database.Database, key: string, now = Date.now()) {
  db.prepare("DELETE FROM auth_attempts WHERE reset_at <= ?").run(now);
  db.prepare(`INSERT INTO auth_attempts(key, attempts, reset_at) VALUES (?, 1, ?)
    ON CONFLICT(key) DO UPDATE SET attempts = attempts + 1`).run(key, now + 15 * 60_000);
  const row = db.prepare("SELECT attempts FROM auth_attempts WHERE key = ?").get(key) as { attempts: number };
  return row.attempts <= 10;
}

export function createAccount(db: Database.Database, account: Account, passwordHash: string, seed = createProgress()) {
  db.transaction(() => {
    db.prepare("INSERT INTO users(id, username, display_name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)").run(account.id, account.username, account.displayName, passwordHash, new Date().toISOString());
    db.prepare("INSERT INTO progress(user_id, data) VALUES (?, ?)").run(account.id, JSON.stringify(normalizeProgress(seed, new Date())));
  })();
}

export function replacePasswordAndRevokeSessions(
  db: Database.Database,
  userId: string,
  passwordHash: string,
  attemptKeys: string[],
  rateLimitKeys: string[] = [],
) {
  return db.transaction(() => {
    const updated = db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(passwordHash, userId);
    if (!updated.changes) return null;
    const revokedSessions = db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId).changes;
    let clearedAttempts = 0;
    const clearAttempt = db.prepare("DELETE FROM auth_attempts WHERE key = ?");
    for (const key of attemptKeys) clearedAttempts += clearAttempt.run(key).changes;
    if (rateLimitKeys.length > 0) {
      const hasRateLimits = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'rate_limits'").get();
      if (hasRateLimits) {
        const clearRateLimit = db.prepare("DELETE FROM rate_limits WHERE key = ?");
        for (const key of rateLimitKeys) clearRateLimit.run(key);
      }
    }
    return { revokedSessions, clearedAttempts };
  })();
}

export function changePasswordAndRotateSession(
  db: Database.Database,
  userId: string,
  username: string,
  passwordHash: string,
  now = Date.now(),
) {
  return db.transaction(() => {
    const result = replacePasswordAndRevokeSessions(db, userId, passwordHash, ["pw:" + username], ["acct:" + userId]);
    if (!result) throw new Error("Account not found");
    const token = issueSession(db, userId, now);
    return { ...result, token };
  })();
}
