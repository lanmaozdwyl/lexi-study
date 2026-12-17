// Isolated production verification for security headers, /api/health, and proxy-aware rate limiting.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_APP_ORIGIN || process.env.LEXI_PWA_ORIGIN || "http://127.0.0.1:42182");
const PROTECTED_PORTS = new Set(["3000", "3404", "3462", "3847", "41932", "41945", "41961", "41965", "41985", "42035", "42105", "42115", "42155"]);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.protocol, "http:");
assert.ok(origin.port && !PROTECTED_PORTS.has(origin.port), `Refusing to run against protected port ${origin.port}`);
if (process.env.LEXI_PWA_ORIGIN) {
  assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
}
assert.match(resolve(process.env.LEXI_DATA_DIR || ""), /^\/(?:private\/)?tmp\/lexi-[^/]+\//);

const siteDir = fileURLToPath(new URL("..", import.meta.url));
const shotsDir = process.env.LEXI_SECURITY_EDGE_SHOTS || process.env.LEXI_TEST_OUTPUT || "";
if (shotsDir) await mkdir(shotsDir, { recursive: true });

const EXPECTED_HEADERS = {
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "x-dns-prefetch-control": "off",
};

function assertSecurityHeaders(headers, label) {
  for (const [key, expected] of Object.entries(EXPECTED_HEADERS)) {
    assert.equal(headers.get(key), expected, `${label} missing/mismatched ${key}`);
  }
  assert.equal(headers.get("strict-transport-security"), null, `${label} must not emit HSTS over HTTP`);
}

function assertPlaywrightHeaders(headers, label) {
  for (const [key, expected] of Object.entries(EXPECTED_HEADERS)) {
    assert.equal(headers[key], expected, `${label} missing/mismatched ${key}`);
  }
  assert.equal(headers["strict-transport-security"], undefined, `${label} must not emit HSTS over HTTP`);
}

async function pickPort(preferred) {
  const probe = createServer();
  try {
    await new Promise((resolveListen, rejectListen) => {
      probe.once("error", rejectListen);
      probe.listen(preferred, "127.0.0.1", resolveListen);
    });
    const addr = probe.address();
    return typeof addr === "object" && addr ? addr.port : preferred;
  } catch {
    const fallback = createServer();
    await new Promise((resolveListen) => fallback.listen(0, "127.0.0.1", resolveListen));
    const addr = fallback.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    await new Promise((resolveClose) => fallback.close(resolveClose));
    return port;
  } finally {
    await new Promise((resolveClose) => probe.close(() => resolveClose()));
  }
}

async function startTempServer(port, extraEnv) {
  const serverOrigin = `http://127.0.0.1:${port}`;
  const child = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)],
    {
      cwd: siteDir,
      env: {
        ...process.env,
        LEXI_ISOLATED_PREVIEW: "1",
        LEXI_APP_ORIGIN: serverOrigin,
        LEXI_PWA_ORIGIN: serverOrigin,
        ...extraEnv,
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let output = "";
  await new Promise((resolveReady, rejectReady) => {
    const timeout = setTimeout(() => rejectReady(new Error(`Server on ${port} timed out: ${output}`)), 20_000);
    const onData = (chunk) => {
      output += chunk;
      if (output.includes("Ready")) {
        clearTimeout(timeout);
        resolveReady();
      }
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.once("exit", (code) => {
      clearTimeout(timeout);
      rejectReady(new Error(`Server on ${port} exited early (${code}): ${output}`));
    });
  });
  return {
    origin: serverOrigin,
    stop: async () => {
      if (child.exitCode === null) {
        child.kill("SIGTERM");
        await new Promise((resolveExit) => child.once("exit", resolveExit));
      }
    },
  };
}

function makeClient(baseOrigin) {
  let cookie = "";
  return async (path, method = "GET", body, extraHeaders = {}) => {
    const headers = {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body === undefined ? {} : { Origin: baseOrigin, "Content-Type": "application/json" }),
      ...extraHeaders,
    };
    const response = await fetch(baseOrigin + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = response.headers.get("set-cookie");
    if (setCookie) cookie = setCookie.split(";")[0];
    const text = await response.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
    return { status: response.status, headers: response.headers, data, text };
  };
}

const browser = await chromium.launch({
  executablePath: process.env.LEXI_PWA_CHROME,
  headless: true,
});

try {
  // 1. Verify /api/health, /sw.js, and security headers across routes in Chromium
  const healthRes = await fetch(origin.origin + "/api/health");
  assert.equal(healthRes.status, 200);
  assert.match(healthRes.headers.get("cache-control") ?? "", /no-store/);
  assertSecurityHeaders(healthRes.headers, "GET /api/health");
  const healthText = await healthRes.text();
  const healthJson = JSON.parse(healthText);
  assert.deepEqual(Object.keys(healthJson).sort(), ["database", "status", "timestamp"]);
  assert.equal(healthJson.status, "ok");
  assert.equal(healthJson.database, "ok");
  assert.ok(Number.isFinite(Date.parse(healthJson.timestamp)));
  assert.doesNotMatch(healthText, /\/Users\/|\/tmp\/|sqlite|16\.5\.1|LEXI_|users|password/i);

  const swRes = await fetch(origin.origin + "/sw.js");
  assert.equal(swRes.status, 200);
  assert.match(swRes.headers.get("cache-control") ?? "", /max-age=0/);
  assertSecurityHeaders(swRes.headers, "GET /sw.js");
  const swText = await swRes.text();
  assert.equal(swText, await readFile(join(siteDir, "public/sw.js"), "utf8"));

  const context = await browser.newContext({
    baseURL: origin.origin,
    viewport: { width: 390, height: 844 },
  });
  context.setDefaultTimeout(10_000);
  const pageErrors = [];
  const consoleErrors = [];
  context.on("page", (tab) => {
    tab.on("pageerror", (error) => pageErrors.push(error.message));
    tab.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
  });

  const page = await context.newPage();
  try {
    for (const route of ["/", "/app", "/account"]) {
      const fetchRes = await fetch(origin.origin + route);
      assert.equal(fetchRes.status, 200, `fetch ${route} status`);
      assertSecurityHeaders(fetchRes.headers, `fetch ${route}`);

      const navRes = await page.goto(route);
      assert.ok(navRes, `missing navigation response for ${route}`);
      assert.equal(navRes.status(), 200, `goto ${route} status`);
      assertPlaywrightHeaders(await navRes.allHeaders(), `browser ${route}`);

      for (const [width, height] of [[320, 680], [390, 844], [1280, 900]]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        });
        const metrics = await page.evaluate(() => {
          const host = document.querySelector("#lexi-browser-compat-host");
          return {
            innerWidth: window.innerWidth,
            scrollWidth: document.documentElement.scrollWidth,
            compatChildren: host ? host.children.length : -1,
          };
        });
        assert.ok(metrics.scrollWidth <= metrics.innerWidth, `${route} overflow at ${width}px`);
        assert.equal(metrics.compatChildren, 0, `${route} unexpected compat DOM at ${width}px`);
      }

      if (shotsDir && route !== "/") {
        const name = route.slice(1);
        await page.setViewportSize({ width: 390, height: 844 });
        await page.screenshot({ path: join(shotsDir, `edge-${name}-390.png`), animations: "disabled" });
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.screenshot({ path: join(shotsDir, `edge-${name}-1280.png`), animations: "disabled" });
      }
    }
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(consoleErrors, []);
    console.log("PASS 42182 /api/health, /sw.js, and security headers across /, /app, /account (no HSTS on HTTP)");
  } finally {
    await context.close();
  }

  // 2. Isolated short-lived server verification for LEXI_TRUST_PROXY=cloudflare & LEXI_RATE_LIMIT_PROGRESS_MAX=3
  const rateDir = await mkdtemp(join(tmpdir(), "lexi-rate-edge-"));
  const testPort = await pickPort(42192);
  let rateServer;
  try {
    rateServer = await startTempServer(testPort, {
      LEXI_DATA_DIR: join(rateDir, "database"),
      LEXI_TRUST_PROXY: "cloudflare",
      LEXI_RATE_LIMIT_PROGRESS_MAX: "3",
    });

    const userA = makeClient(rateServer.origin);
    const userB = makeClient(rateServer.origin);
    const userC = makeClient(rateServer.origin);
    const ipA = "198.51.100.10";
    const ipB = "203.0.113.20";

    const signupA = await userA(
      "/api/account",
      "POST",
      {
        action: "signup",
        username: `rl_a_${randomUUID().slice(0, 8)}`,
        password: "rate-limit-test-password",
        displayName: "限流甲",
      },
      { "CF-Connecting-IP": ipA },
    );
    assert.equal(signupA.status, 200);

    const signupB = await userB(
      "/api/account",
      "POST",
      {
        action: "signup",
        username: `rl_b_${randomUUID().slice(0, 8)}`,
        password: "rate-limit-test-password",
        displayName: "限流乙",
      },
      { "CF-Connecting-IP": ipB },
    );
    assert.equal(signupB.status, 200);

    const signupC = await userC(
      "/api/account",
      "POST",
      {
        action: "signup",
        username: `rl_c_${randomUUID().slice(0, 8)}`,
        password: "rate-limit-test-password",
        displayName: "限流丙",
      },
      { "CF-Connecting-IP": ipA },
    );
    assert.equal(signupC.status, 200);

    const makeOp = () => ({
      id: randomUUID(),
      type: "answer",
      at: new Date().toISOString(),
      timezone: "Asia/Shanghai",
      wordId: "dict-allocate",
      choiceIndex: 1,
    });

    for (let i = 1; i <= 3; i++) {
      const okRes = await userA(
        "/api/progress",
        "POST",
        { accountId: signupA.data.account.id, operations: [makeOp()] },
        { "CF-Connecting-IP": ipA, "X-Real-IP": `192.0.2.${i}` },
      );
      assert.equal(okRes.status, 200, `Attempt ${i} should succeed`);
    }

    const blockedRes = await userA(
      "/api/progress",
      "POST",
      { accountId: signupA.data.account.id, operations: [makeOp()] },
      { "CF-Connecting-IP": ipA, "X-Real-IP": "192.0.2.99" },
    );
    assert.equal(blockedRes.status, 429);
    const retryAfter = Number(blockedRes.headers.get("retry-after"));
    assert.ok(Number.isInteger(retryAfter) && retryAfter >= 1 && retryAfter <= 60, `Unexpected Retry-After: ${retryAfter}`);
    assert.match(blockedRes.headers.get("cache-control") ?? "", /no-store/);
    assert.equal(blockedRes.headers.get("x-content-type-options"), "nosniff");
    assert.equal(blockedRes.data.error, "请求过于频繁，请稍后再试。");

    // Different CF-Connecting-IP + different account remains completely unaffected.
    const isolatedRes = await userB(
      "/api/progress",
      "POST",
      { accountId: signupB.data.account.id, operations: [makeOp()] },
      { "CF-Connecting-IP": ipB },
    );
    assert.equal(isolatedRes.status, 200);

    // Same blocked IP with another account is also blocked by IP bucket.
    const sameIpOtherAcct = await userC(
      "/api/progress",
      "POST",
      { accountId: signupC.data.account.id, operations: [makeOp()] },
      { "CF-Connecting-IP": ipA },
    );
    assert.equal(sameIpOtherAcct.status, 429);

    // Blocked account rotating IP is still blocked by account bucket.
    const sameAcctOtherIp = await userA(
      "/api/progress",
      "POST",
      { accountId: signupA.data.account.id, operations: [makeOp()] },
      { "CF-Connecting-IP": "198.51.100.99" },
    );
    assert.equal(sameAcctOtherIp.status, 429);

    console.log(`PASS isolated rate limit (port ${testPort}): 4th POST /api/progress -> 429 Retry-After=${retryAfter}, isolated by CF-Connecting-IP and accountKey`);
  } finally {
    await rateServer?.stop();
    await rm(rateDir, { recursive: true, force: true });
  }

  // 3. Isolated /api/health 503 check when database cannot be opened
  const brokenDir = await mkdtemp(join(tmpdir(), "lexi-health-fail-"));
  const brokenFile = join(brokenDir, "not-a-directory");
  await writeFile(brokenFile, "blocking-file");
  const healthFailPort = await pickPort(42192);
  let healthFailServer;
  try {
    healthFailServer = await startTempServer(healthFailPort, {
      LEXI_DATA_DIR: brokenFile,
    });
    const failRes = await fetch(healthFailServer.origin + "/api/health");
    assert.equal(failRes.status, 503);
    assert.match(failRes.headers.get("cache-control") ?? "", /no-store/);
    assertSecurityHeaders(failRes.headers, "GET /api/health (503)");
    const failText = await failRes.text();
    const failJson = JSON.parse(failText);
    assert.equal(failJson.status, "error");
    assert.equal(failJson.database, "unavailable");
    assert.ok(Number.isFinite(Date.parse(failJson.timestamp)));
    assert.doesNotMatch(failText, /not-a-directory|\/tmp\/|\/Users\/|sqlite|16\.5\.1|LEXI_/i);
    console.log(`PASS isolated /api/health failure (port ${healthFailPort}): 503 with no-store and zero internal leakage`);
  } finally {
    await healthFailServer?.stop();
    await rm(brokenDir, { recursive: true, force: true });
  }
} finally {
  await browser.close();
}
