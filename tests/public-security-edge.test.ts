import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { openDatabase } from "../lib/server/database.ts";
import { ApiError, failure, json } from "../lib/server/http.ts";
import {
  consumeRateLimit,
  enforceRateLimit,
  extractClientIp,
  rateLimitRules,
} from "../lib/server/rate-limit.ts";
import nextConfig, { securityHeaders } from "../next.config.ts";

function makeRequest(headers: Record<string, string> = {}) {
  return new Request("http://127.0.0.1:42182/api/progress", {
    method: "POST",
    headers,
  });
}

test("extractClientIp ignores proxy headers when untrusted and validates proxy modes strictly", () => {
  const spoofedHeaders = {
    "cf-connecting-ip": "203.0.113.10",
    "x-real-ip": "198.51.100.20",
    "x-forwarded-for": "192.0.2.30, 10.0.0.1",
  };
  const spoofedReq = makeRequest(spoofedHeaders);

  for (const trust of [undefined, "", "0", "false", "FALSE", "unknown-mode"]) {
    assert.equal(
      extractClientIp(spoofedReq, trust === undefined ? {} : { LEXI_TRUST_PROXY: trust }),
      "local",
    );
  }

  // Cloudflare mode prioritizes cf-connecting-ip, normalizes IPv6/ports, and falls back only to XFF first hop.
  assert.equal(
    extractClientIp(spoofedReq, { LEXI_TRUST_PROXY: "cloudflare" }),
    "203.0.113.10",
  );
  assert.equal(
    extractClientIp(makeRequest({ "cf-connecting-ip": "[2001:DB8::1]:443" }), {
      LEXI_TRUST_PROXY: "cloudflare",
    }),
    "2001:db8::1",
  );
  assert.equal(
    extractClientIp(makeRequest({ "cf-connecting-ip": "198.51.100.7:8443" }), {
      LEXI_TRUST_PROXY: "cloudflare",
    }),
    "198.51.100.7",
  );
  assert.equal(
    extractClientIp(
      makeRequest({
        "x-real-ip": "198.51.100.20",
        "x-forwarded-for": "192.0.2.30, 10.0.0.1",
      }),
      { LEXI_TRUST_PROXY: "cloudflare" },
    ),
    "192.0.2.30",
  );
  assert.equal(
    extractClientIp(makeRequest({ "x-real-ip": "198.51.100.20" }), {
      LEXI_TRUST_PROXY: "cloudflare",
    }),
    "unknown",
  );
  assert.equal(
    extractClientIp(
      makeRequest({
        "cf-connecting-ip": "invalid-ip",
        "x-forwarded-for": "192.0.2.30",
      }),
      { LEXI_TRUST_PROXY: "cloudflare" },
    ),
    "unknown",
  );

  // Generic proxy mode checks cf-connecting-ip -> x-real-ip -> x-forwarded-for first hop.
  for (const mode of ["1", "true", "TRUE"]) {
    assert.equal(extractClientIp(spoofedReq, { LEXI_TRUST_PROXY: mode }), "203.0.113.10");
    assert.equal(
      extractClientIp(
        makeRequest({
          "x-real-ip": "198.51.100.20",
          "x-forwarded-for": "192.0.2.30, 10.0.0.1",
        }),
        { LEXI_TRUST_PROXY: mode },
      ),
      "198.51.100.20",
    );
    assert.equal(
      extractClientIp(makeRequest({ "x-forwarded-for": "::ffff:192.0.2.55, 10.0.0.1" }), {
        LEXI_TRUST_PROXY: mode,
      }),
      "::ffff:192.0.2.55",
    );
    assert.equal(extractClientIp(makeRequest({}), { LEXI_TRUST_PROXY: mode }), "unknown");
  }

  // Malformed, oversized, or injection payloads always sanitize to "unknown".
  const badValues = [
    "not-an-ip",
    "999.999.999.999",
    "1.2.3",
    ":::",
    "2001:db8::1%eth0",
    "1.2.3.4; DROP TABLE rate_limits",
    " , 10.0.0.1",
    "a".repeat(65),
  ];
  for (const bad of badValues) {
    assert.equal(
      extractClientIp(makeRequest({ "x-real-ip": bad }), { LEXI_TRUST_PROXY: "1" }),
      "unknown",
      `Expected unknown for ${bad}`,
    );
  }
});

test("consumeRateLimit tracks counts, preserves fixed window, cleans expired rows, and resets cleanly", (t) => {
  const db = openDatabase(":memory:");
  t.after(() => db.close());

  const versionBefore = db.pragma("user_version", { simple: true });
  assert.equal(versionBefore, 1);

  assert.deepEqual(consumeRateLimit(db, "progress-post", "ip:203.0.113.1", 3, 60_000, 10_000), {
    allowed: true,
    remaining: 2,
    retryAfterSeconds: 0,
  });
  assert.equal(db.pragma("user_version", { simple: true }), 1);

  assert.deepEqual(consumeRateLimit(db, "progress-post", "ip:203.0.113.1", 3, 60_000, 20_000), {
    allowed: true,
    remaining: 1,
    retryAfterSeconds: 0,
  });
  assert.deepEqual(consumeRateLimit(db, "progress-post", "ip:203.0.113.1", 3, 60_000, 30_000), {
    allowed: true,
    remaining: 0,
    retryAfterSeconds: 0,
  });

  // 4th attempt within the same fixed window (reset_at = 70_000) is blocked.
  const blocked = consumeRateLimit(db, "progress-post", "ip:203.0.113.1", 3, 60_000, 45_500);
  assert.deepEqual(blocked, {
    allowed: false,
    remaining: 0,
    retryAfterSeconds: 25,
  });

  // Other keys and buckets stay independent.
  assert.deepEqual(consumeRateLimit(db, "progress-post", "ip:203.0.113.2", 3, 60_000, 45_500), {
    allowed: true,
    remaining: 2,
    retryAfterSeconds: 0,
  });
  assert.deepEqual(consumeRateLimit(db, "signup", "ip:203.0.113.1", 3, 60_000, 45_500), {
    allowed: true,
    remaining: 2,
    retryAfterSeconds: 0,
  });

  // Once now >= reset_at (70_000), expired rows are deleted and counter restarts.
  assert.deepEqual(consumeRateLimit(db, "progress-post", "ip:203.0.113.1", 3, 60_000, 70_000), {
    allowed: true,
    remaining: 2,
    retryAfterSeconds: 0,
  });
});

test("rateLimitRules reads defaults, supports positive overrides, and rejects invalid overrides", () => {
  assert.deepEqual(rateLimitRules({}), {
    progress: { limit: 120, windowMs: 60_000 },
    signup: { limit: 20, windowMs: 900_000 },
    login: { limit: 40, windowMs: 900_000 },
    password: { limit: 20, windowMs: 900_000 },
  });

  assert.deepEqual(
    rateLimitRules({
      LEXI_RATE_LIMIT_PROGRESS_MAX: "3",
      LEXI_RATE_LIMIT_SIGNUP_MAX: "5",
      LEXI_RATE_LIMIT_LOGIN_MAX: "12",
      LEXI_RATE_LIMIT_PASSWORD_MAX: "7",
    }),
    {
      progress: { limit: 3, windowMs: 60_000 },
      signup: { limit: 5, windowMs: 900_000 },
      login: { limit: 12, windowMs: 900_000 },
      password: { limit: 7, windowMs: 900_000 },
    },
  );

  assert.deepEqual(
    rateLimitRules({
      LEXI_RATE_LIMIT_PROGRESS_MAX: "0",
      LEXI_RATE_LIMIT_SIGNUP_MAX: "-4",
      LEXI_RATE_LIMIT_LOGIN_MAX: "not-a-number",
      LEXI_RATE_LIMIT_PASSWORD_MAX: "1.5",
    }),
    rateLimitRules({}),
  );
});

test("enforceRateLimit checks IP and accountKey, respects disabled flag, and failure sets Retry-After", async (t) => {
  const db = openDatabase(":memory:");
  t.after(() => db.close());

  const env = { LEXI_TRUST_PROXY: "cloudflare" };
  const reqIp1 = makeRequest({ "cf-connecting-ip": "198.51.100.1" });
  const reqIp2 = makeRequest({ "cf-connecting-ip": "198.51.100.2" });

  // Exhaust IP1 across two calls with account A.
  enforceRateLimit(db, reqIp1, "progress-post", {
    limit: 2,
    windowMs: 60_000,
    accountKey: "acct-a",
    now: 10_000,
    env,
  });
  enforceRateLimit(db, reqIp1, "progress-post", {
    limit: 2,
    windowMs: 60_000,
    accountKey: "acct-a",
    now: 11_000,
    env,
  });

  let caught: unknown;
  try {
    enforceRateLimit(db, reqIp1, "progress-post", {
      limit: 2,
      windowMs: 60_000,
      accountKey: "acct-b",
      now: 12_000,
      env,
    });
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof ApiError);
  assert.equal(caught.status, 429);
  assert.equal(caught.message, "请求过于频繁，请稍后再试。");
  assert.equal(caught.retryAfter, 58);

  const response = failure(caught);
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("retry-after"), "58");
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.deepEqual(await response.json(), { error: "请求过于频繁，请稍后再试。" });

  // Account A rotating to a new IP still hits its accountKey limit.
  assert.throws(
    () =>
      enforceRateLimit(db, reqIp2, "progress-post", {
        limit: 2,
        windowMs: 60_000,
        accountKey: "acct-a",
        now: 12_000,
        env,
      }),
    (error: unknown) => error instanceof ApiError && error.status === 429 && error.retryAfter === 58,
  );

  // Disabled flag bypasses rate limiting cleanly.
  enforceRateLimit(db, reqIp1, "progress-post", {
    limit: 1,
    windowMs: 60_000,
    accountKey: "acct-a",
    now: 12_000,
    env: { ...env, LEXI_RATE_LIMIT_DISABLED: "1" },
  });

  // ApiError without retryAfter does not emit Retry-After header.
  const withoutRetryAfter = failure(new ApiError(400, "参数有误"));
  assert.equal(withoutRetryAfter.status, 400);
  assert.equal(withoutRetryAfter.headers.get("retry-after"), null);
});

test("securityHeaders and nextConfig.headers apply baseline headers and gate HSTS strictly on HTTPS", async (t) => {
  const httpHeaders = securityHeaders("http://127.0.0.1:42182");
  const unsetHeaders = securityHeaders(undefined);
  const httpsHeaders = securityHeaders("https://cizhou.example.com");

  const expectedBase = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    { key: "X-DNS-Prefetch-Control", value: "off" },
  ];

  assert.deepEqual(httpHeaders, expectedBase);
  assert.deepEqual(unsetHeaders, expectedBase);
  assert.equal(
    httpHeaders.some((header) => header.key.toLowerCase() === "strict-transport-security"),
    false,
  );
  assert.equal(
    httpHeaders.some((header) => header.key.toLowerCase() === "content-security-policy"),
    false,
  );

  assert.deepEqual(httpsHeaders, [
    ...expectedBase,
    { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  ]);

  const previousOrigin = process.env.LEXI_APP_ORIGIN;
  t.after(() => {
    if (previousOrigin === undefined) delete process.env.LEXI_APP_ORIGIN;
    else process.env.LEXI_APP_ORIGIN = previousOrigin;
  });

  assert.equal(typeof nextConfig.headers, "function");
  process.env.LEXI_APP_ORIGIN = "http://127.0.0.1:42182";
  const httpRules = await nextConfig.headers!();
  assert.equal(httpRules.length, 1);
  assert.equal(httpRules[0].source, "/:path*");
  assert.deepEqual(httpRules[0].headers, expectedBase);

  process.env.LEXI_APP_ORIGIN = "https://cizhou.example.com";
  const httpsRules = await nextConfig.headers!();
  assert.deepEqual(httpsRules[0].headers, httpsHeaders);
});

test("/api/health route calls connection(), runs SELECT 1 without leaking internals, and handles DB failure", async () => {
  const source = await readFile(new URL("../app/api/health/route.ts", import.meta.url), "utf8");
  assert.match(source, /await connection\(\)/);
  assert.match(source, /prepare\("SELECT 1"\)\.pluck\(\)\.get\(\)/);
  assert.match(source, /503/);
  assert.doesNotMatch(source, /process\.env|next\/package\.json|users|lexi\.sqlite|error\.message/);

  const db = openDatabase(":memory:");
  assert.equal(db.prepare("SELECT 1").pluck().get(), 1);
  const okRes = json({ status: "ok", database: "ok", timestamp: new Date().toISOString() });
  assert.equal(okRes.status, 200);
  assert.equal(okRes.headers.get("cache-control"), "no-store");
  assert.equal(okRes.headers.get("x-content-type-options"), "nosniff");
  const okBody = await okRes.json();
  assert.equal(okBody.status, "ok");
  assert.equal(okBody.database, "ok");
  assert.ok(Number.isFinite(Date.parse(okBody.timestamp)));

  db.close();
  assert.throws(() => db.prepare("SELECT 1").pluck().get());
  const failRes = json({ status: "error", database: "unavailable", timestamp: new Date().toISOString() }, 503);
  assert.equal(failRes.status, 503);
  assert.equal(failRes.headers.get("cache-control"), "no-store");
  assert.equal(failRes.headers.get("x-content-type-options"), "nosniff");
  const failText = await failRes.text();
  assert.doesNotMatch(failText, /sqlite|Users|tmp|next|users|LEXI_/i);
});
