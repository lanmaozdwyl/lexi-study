import type Database from "better-sqlite3";
import { isIP } from "node:net";
import { ApiError } from "./http.ts";

export type RateLimitRule = {
  limit: number;
  windowMs: number;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

export type EnforceRateLimitOptions = {
  limit: number;
  windowMs: number;
  accountKey?: string;
  now?: number;
  env?: Record<string, string | undefined>;
};

const initializedDbs = new WeakSet<Database.Database>();

function ensureRateLimitsTable(db: Database.Database) {
  if (initializedDbs.has(db)) return;
  db.exec(`
    CREATE TABLE IF NOT EXISTS rate_limits (
      bucket TEXT NOT NULL,
      key TEXT NOT NULL,
      attempts INTEGER NOT NULL,
      reset_at INTEGER NOT NULL,
      PRIMARY KEY (bucket, key)
    );
    CREATE INDEX IF NOT EXISTS rate_limits_reset ON rate_limits(reset_at);
  `);
  initializedDbs.add(db);
}

function firstForwardedHop(header: string | null): string | undefined {
  if (!header) return undefined;
  const first = header.split(",", 1)[0]?.trim();
  return first || undefined;
}

function normalizeIp(raw: string | undefined): string {
  if (!raw || /[\r\n\t]/.test(raw)) return "unknown";
  let value = raw.trim();
  if (!value || value.length > 64) return "unknown";
  const bracketed = value.match(/^\[([^\]]+)\](?::\d{1,5})?$/);
  if (bracketed) {
    value = bracketed[1];
  } else {
    const ipv4WithPort = value.match(/^(\d{1,3}(?:\.\d{1,3}){3}):\d{1,5}$/);
    if (ipv4WithPort) value = ipv4WithPort[1];
  }
  value = value.toLowerCase();
  if (!/^[0-9a-f:.]{1,64}$/.test(value) || isIP(value) === 0) return "unknown";
  return value;
}

/**
 * Extract the client IP only when reverse proxy headers are explicitly trusted.
 * Untrusted direct deployments return "local" so attackers cannot spoof IP headers.
 */
export function extractClientIp(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): string {
  const trust = env.LEXI_TRUST_PROXY?.trim().toLowerCase();
  if (!trust || trust === "0" || trust === "false") return "local";
  if (trust !== "cloudflare" && trust !== "1" && trust !== "true") return "local";

  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (trust === "cloudflare") {
    const raw = cfIp || firstForwardedHop(request.headers.get("x-forwarded-for"));
    return normalizeIp(raw);
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  const raw = cfIp || realIp || firstForwardedHop(request.headers.get("x-forwarded-for"));
  return normalizeIp(raw);
}

function parseLimit(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number(raw.trim());
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return parsed;
}

/**
 * Read configurable rate limit thresholds that protect public deployments
 * without disrupting serial local regressions.
 */
export function rateLimitRules(
  env: Record<string, string | undefined> = process.env,
) {
  return {
    progress: { limit: parseLimit(env.LEXI_RATE_LIMIT_PROGRESS_MAX, 120), windowMs: 60_000 },
    signup: { limit: parseLimit(env.LEXI_RATE_LIMIT_SIGNUP_MAX, 20), windowMs: 15 * 60_000 },
    login: { limit: parseLimit(env.LEXI_RATE_LIMIT_LOGIN_MAX, 40), windowMs: 15 * 60_000 },
    password: { limit: parseLimit(env.LEXI_RATE_LIMIT_PASSWORD_MAX, 20), windowMs: 15 * 60_000 },
  };
}

/**
 * Atomically clean expired rate-limit rows and increment the bucket counter.
 */
export function consumeRateLimit(
  db: Database.Database,
  bucket: string,
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): RateLimitResult {
  ensureRateLimitsTable(db);
  const safeLimit = Math.max(0, Math.floor(limit));
  const safeWindowMs = Math.max(1, Math.floor(windowMs));
  const nextResetAt = now + safeWindowMs;

  const row = db.transaction(() => {
    db.prepare("DELETE FROM rate_limits WHERE reset_at <= ?").run(now);
    return db.prepare(`
      INSERT INTO rate_limits (bucket, key, attempts, reset_at)
      VALUES (?, ?, 1, ?)
      ON CONFLICT(bucket, key) DO UPDATE SET
        attempts = CASE WHEN rate_limits.reset_at <= ? THEN 1 ELSE rate_limits.attempts + 1 END,
        reset_at = CASE WHEN rate_limits.reset_at <= ? THEN excluded.reset_at ELSE rate_limits.reset_at END
      RETURNING attempts, reset_at
    `).get(bucket, key, nextResetAt, now, now) as { attempts: number; reset_at: number };
  }).immediate();

  const allowed = row.attempts <= safeLimit;
  const remaining = Math.max(0, safeLimit - row.attempts);
  const retryAfterSeconds = allowed ? 0 : Math.max(1, Math.ceil((row.reset_at - now) / 1000));
  return { allowed, remaining, retryAfterSeconds };
}

/**
 * Enforce rate limiting by extracted client IP and optional account identifier.
 */
export function enforceRateLimit(
  db: Database.Database,
  request: Request,
  bucket: string,
  options: EnforceRateLimitOptions,
) {
  const env = options.env ?? process.env;
  if (env.LEXI_RATE_LIMIT_DISABLED === "1") return;

  const now = options.now ?? Date.now();
  const ip = extractClientIp(request, env);
  const ipResult = consumeRateLimit(db, bucket, `ip:${ip}`, options.limit, options.windowMs, now);
  if (!ipResult.allowed) {
    throw new ApiError(429, "请求过于频繁，请稍后再试。", ipResult.retryAfterSeconds);
  }

  if (options.accountKey) {
    const acctResult = consumeRateLimit(
      db,
      bucket,
      `acct:${options.accountKey}`,
      options.limit,
      options.windowMs,
      now,
    );
    if (!acctResult.allowed) {
      throw new ApiError(429, "请求过于频繁，请稍后再试。", acctResult.retryAfterSeconds);
    }
  }
}
