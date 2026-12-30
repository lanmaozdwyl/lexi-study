// End-to-end 0.17.0 public-launch M1 verification across headers, /privacy,
// rate limits, invite signup, online password change, CLI reset, backup, and AI modes.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_APP_ORIGIN);
const PROTECTED_PORTS = new Set(["3000", "3404", "3462", "3847", "41932", "41945", "41961", "41965", "41985", "42035", "42105", "42115", "42155"]);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.protocol, "http:");
assert.ok(origin.port && !PROTECTED_PORTS.has(origin.port), `Refusing protected port ${origin.port}`);
if (process.env.LEXI_PWA_ORIGIN) {
  assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
}
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR || ""), /^\/(?:private\/)?tmp\/lexi-/);

const siteDir = fileURLToPath(new URL("..", import.meta.url));
const shotsDir = process.env.LEXI_INTEGRATION_SHOTS || "";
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
  assert.equal(headers.get("strict-transport-security"), null, `${label} must not emit HSTS on HTTP`);
}

async function freePort() {
  const probe = createServer();
  await new Promise((resolveListen) => probe.listen(0, "127.0.0.1", resolveListen));
  const { port } = probe.address();
  await new Promise((resolveClose) => probe.close(resolveClose));
  return port;
}

async function startTempServer(port, dataDir, extraEnv = {}) {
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
        LEXI_DATA_DIR: dataDir,
        ...extraEnv,
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let logs = "";
  const exited = new Promise((resolveExit) => child.once("exit", resolveExit));
  await new Promise((resolveReady, rejectReady) => {
    const timer = setTimeout(() => rejectReady(new Error(`Server ${port} timed out: ${logs}`)), 20_000);
    const onData = (chunk) => {
      logs += chunk.toString();
      if (logs.includes("Ready")) {
        clearTimeout(timer);
        resolveReady();
      }
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.once("exit", (code) => {
      clearTimeout(timer);
      rejectReady(new Error(`Server ${port} exited (${code}): ${logs}`));
    });
  });
  return {
    origin: serverOrigin,
    stop: async () => {
      if (child.exitCode === null) {
        child.kill("SIGTERM");
        await exited;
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
    try { data = JSON.parse(text); } catch { data = text; }
    return { status: response.status, headers: response.headers, data, text };
  };
}

async function runNodeScript(args, extraEnv = {}) {
  const child = spawn(process.execPath, args, {
    cwd: siteDir,
    env: { ...process.env, ...extraEnv },
    stdio: ["pipe", "pipe", "pipe"],
  });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => { stdout += chunk.toString(); });
  child.stderr.on("data", (chunk) => { stderr += chunk.toString(); });
  const exitPromise = new Promise((resolveExit) => child.once("exit", resolveExit));
  return { child, exitPromise, output: async () => ({ code: await exitPromise, stdout, stderr }) };
}

async function settleAndCheckOverflow(page, label, width, height, shotName) {
  await page.setViewportSize({ width, height });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert.ok(overflow.scrollWidth <= overflow.innerWidth, `${label} overflow at ${width}px: ${overflow.scrollWidth} > ${overflow.innerWidth}`);
  if (shotsDir && shotName) {
    await page.screenshot({ path: join(shotsDir, shotName), animations: "disabled" });
  }
}

const browser = await chromium.launch({
  executablePath: process.env.LEXI_PWA_CHROME,
  headless: true,
});
const errors = [];

try {
  // 1. Primary server: /api/health, security headers, 0.17.0 footer & /privacy navigation
  const healthRes = await fetch(origin.origin + "/api/health");
  assert.equal(healthRes.status, 200);
  assert.match(healthRes.headers.get("cache-control") ?? "", /no-store/);
  assertSecurityHeaders(healthRes.headers, "primary GET /api/health");
  const healthJson = await healthRes.json();
  assert.equal(healthJson.status, "ok");
  assert.equal(healthJson.database, "ok");

  for (const route of ["/", "/privacy", "/app", "/account"]) {
    const res = await fetch(origin.origin + route);
    assert.equal(res.status, 200, `fetch ${route}`);
    assertSecurityHeaders(res.headers, `primary ${route}`);
  }

  const primaryCtx = await browser.newContext({
    baseURL: origin.origin,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  primaryCtx.setDefaultTimeout(12_000);
  primaryCtx.on("page", (tab) => tab.on("pageerror", (err) => errors.push(err.message)));

  const privacyApiHits = [];
  primaryCtx.on("request", (req) => {
    const p = new URL(req.url()).pathname;
    if (p === "/api" || p.startsWith("/api/")) {
      privacyApiHits.push({ url: req.url(), page: req.frame()?.url() ?? "" });
    }
  });

  try {
    const page = await primaryCtx.newPage();
    await page.goto("/");
    const landingPrivacy = page.locator('.landing-footer a[href="/privacy"]');
    await landingPrivacy.waitFor();
    await settleAndCheckOverflow(page, "landing", 390, 844, "v017-landing-390.png");

    privacyApiHits.length = 0;
    await landingPrivacy.click();
    await page.waitForURL((u) => u.pathname === "/privacy");
    await page.waitForLoadState("networkidle");
    assert.equal(privacyApiHits.filter((h) => h.page.includes("/privacy")).length, 0, "/privacy must make zero /api/* calls");
    await settleAndCheckOverflow(page, "/privacy", 320, 680, "v017-privacy-320.png");
    await settleAndCheckOverflow(page, "/privacy", 1280, 900, "v017-privacy-1280.png");

    await page.goto("/app");
    await page.locator(".app-footer").getByText("体验版 " + createRequire(import.meta.url)("../package.json").version, { exact: true }).waitFor();
    const compatEmpty = await page.evaluate(() => {
      const host = document.querySelector("#lexi-browser-compat-host");
      return Boolean(host) && host.children.length === 0;
    });
    assert.equal(compatEmpty, true, "modern browser must have empty #lexi-browser-compat-host");
    await page.locator('.app-footer a[href="/privacy"]').waitFor();
    await settleAndCheckOverflow(page, "/app", 1280, 900, "v017-home-1280.png");

    await page.goto("/account");
    const notePrivacy = page.locator('.account-note a[href="/privacy"]');
    await notePrivacy.waitFor();
    await notePrivacy.click();
    await page.waitForURL((u) => u.pathname === "/privacy");
    console.log("PASS primary 0.17.0 health, security headers, footer, and /privacy entry links");
  } finally {
    await primaryCtx.close();
  }

  // 2. Isolated public-mode server: invite gate, IP/account rate limits, password change,
  //    coming-soon AI, backup + verify-backup, and admin CLI password reset.
  const edgeRoot = await mkdtemp(join(tmpdir(), "lexi-v17-edge-"));
  const edgeDataDir = join(edgeRoot, "database");
  const edgePort = await freePort();
  const edgeServer = await startTempServer(edgePort, edgeDataDir, {
    LEXI_TRUST_PROXY: "cloudflare",
    LEXI_INVITE_CODES: "m1-alpha-01",
    LEXI_AI_PUBLIC_MODE: "coming-soon",
    LEXI_RATE_LIMIT_SIGNUP_MAX: "2",
    LEXI_RATE_LIMIT_LOGIN_MAX: "3",
    LEXI_RATE_LIMIT_PASSWORD_MAX: "2",
    LEXI_RATE_LIMIT_PROGRESS_MAX: "3",
  });

  try {
    // 2a. API-level invite gate + IP rate limit on signup and login
    const clientA = makeClient(edgeServer.origin);
    const clientB = makeClient(edgeServer.origin);
    const ipA = "198.51.100.10";
    const ipB = "203.0.113.20";
    const u1 = { username: "v17_u1_" + randomUUID().slice(0, 6), password: "edge-password-111", displayName: "公测甲" };
    const u2 = { username: "v17_u2_" + randomUUID().slice(0, 6), password: "edge-password-222", displayName: "公测乙" };
    const u3 = { username: "v17_u3_" + randomUUID().slice(0, 6), password: "edge-password-333", displayName: "公测丙" };

    const badInvite = await clientA("/api/account", "POST", { action: "signup", ...u1, inviteCode: "wrong-code" }, { "CF-Connecting-IP": "198.51.100.1" });
    assert.equal(badInvite.status, 403);

    const s1 = await clientA("/api/account", "POST", { action: "signup", ...u1, inviteCode: "m1-alpha-01" }, { "CF-Connecting-IP": ipA });
    assert.equal(s1.status, 200);
    const s2 = await clientA("/api/account", "POST", { action: "signup", ...u2, inviteCode: "m1-alpha-01" }, { "CF-Connecting-IP": ipA });
    assert.equal(s2.status, 200);
    const sBlocked = await clientA("/api/account", "POST", { action: "signup", ...u3, inviteCode: "m1-alpha-01" }, { "CF-Connecting-IP": ipA });
    assert.equal(sBlocked.status, 429);
    assert.ok(Number(sBlocked.headers.get("retry-after")) >= 1);

    const sOtherIp = await clientB("/api/account", "POST", { action: "signup", ...u3, inviteCode: "m1-alpha-01" }, { "CF-Connecting-IP": ipB });
    assert.equal(sOtherIp.status, 200);

    const ipLogin = "198.51.100.30";
    assert.equal((await makeClient(edgeServer.origin)("/api/account", "POST", { action: "login", username: u1.username, password: u1.password }, { "CF-Connecting-IP": ipLogin })).status, 200);
    assert.equal((await makeClient(edgeServer.origin)("/api/account", "POST", { action: "login", username: u2.username, password: u2.password }, { "CF-Connecting-IP": ipLogin })).status, 200);
    assert.equal((await makeClient(edgeServer.origin)("/api/account", "POST", { action: "login", username: u3.username, password: u3.password }, { "CF-Connecting-IP": ipLogin })).status, 200);
    const loginBlocked = await makeClient(edgeServer.origin)("/api/account", "POST", { action: "login", username: u1.username, password: u1.password }, { "CF-Connecting-IP": ipLogin });
    assert.equal(loginBlocked.status, 429);
    assert.ok(Number(loginBlocked.headers.get("retry-after")) >= 1);

    // 2b. Browser flow: invite signup, peer login + answer sync, online password change revokes peer,
    //     coming-soon AI page & 503, backup + verify-backup, CLI reset-password clears rate_limits + sessions.
    const ctx1 = await browser.newContext({
      baseURL: edgeServer.origin,
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      extraHTTPHeaders: { "CF-Connecting-IP": "198.51.100.61" },
    });
    const ctx2 = await browser.newContext({
      baseURL: edgeServer.origin,
      viewport: { width: 1280, height: 900 },
      extraHTTPHeaders: { "CF-Connecting-IP": "198.51.100.62" },
    });
    ctx1.setDefaultTimeout(12_000);
    ctx2.setDefaultTimeout(12_000);
    ctx1.on("page", (tab) => tab.on("pageerror", (err) => errors.push(err.message)));
    ctx2.on("page", (tab) => tab.on("pageerror", (err) => errors.push(err.message)));

    const browserUser = "v17_br_" + randomUUID().slice(0, 6);
    const pass1 = "browser-pass-111";
    const pass2 = "browser-pass-222";
    const pass3 = "cli-reset-pass-333";

    try {
      const p1 = await ctx1.newPage();
      await p1.goto("/account");
      await p1.getByLabel("邀请码", { exact: true }).waitFor();
      await p1.getByLabel("学习昵称").fill("集成主端");
      await p1.getByRole("textbox", { name: "用户名", exact: true }).fill(browserUser);
      await p1.getByLabel("密码", { exact: true }).fill(pass1);
      await p1.getByLabel("邀请码", { exact: true }).fill("m1-alpha-01");
      await p1.getByRole("button", { name: "创建账号并开始同步", exact: true }).click();
      await p1.getByRole("heading", { name: "修改密码", exact: true }).waitFor();

      const p2 = await ctx2.newPage();
      await p2.goto("/account");
      await p2.getByRole("button", { name: "已有账号", exact: true }).click();
      await p2.getByRole("textbox", { name: "用户名", exact: true }).fill(browserUser);
      await p2.getByLabel("密码", { exact: true }).fill(pass1);
      await p2.getByRole("button", { name: "登录并同步", exact: true }).click();
      await p2.getByRole("button", { name: "退出登录", exact: true }).waitFor();

      await p2.goto("/study");
      await p2.locator(".answer-option").first().click();
      await p2.getByText("本题已记录").waitFor();
      await p2.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
      await p2.goto("/account");

      await settleAndCheckOverflow(p1, "account-password", 390, 844, "v017-account-password-390.png");
      await settleAndCheckOverflow(p1, "account-password", 1280, 900, "v017-account-password-1280.png");

      await p1.getByLabel("当前密码", { exact: true }).fill(pass1);
      await p1.getByLabel("新密码", { exact: true }).fill(pass2);
      await p1.getByLabel("确认新密码", { exact: true }).fill(pass2);
      await p1.getByRole("button", { name: "保存新密码", exact: true }).click();
      await p1.getByText("密码已更新，当前设备保持登录，其他设备需使用新密码重新登录。").waitFor();

      assert.equal(await p2.evaluate(async () => (await fetch("/api/progress", { cache: "no-store" })).status), 401);
      await p2.getByRole("button", { name: "立即同步", exact: true }).click();
      await p2.getByText("请重新登录以继续同步").waitFor();

      await p2.getByRole("button", { name: "已有账号", exact: true }).click();
      await p2.getByRole("textbox", { name: "用户名", exact: true }).fill(browserUser);
      await p2.getByLabel("密码", { exact: true }).fill(pass2);
      await p2.getByRole("button", { name: "登录并同步", exact: true }).click();
      await p2.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();

      const snapBeforeReset = await p2.evaluate(async () => (await fetch("/api/account/export", { cache: "no-store" })).json());
      assert.ok(snapBeforeReset.revision >= 1);

      // Verify password rate limit via API client with dedicated CF-Connecting-IP (limit=2)
      const pwIp = "198.51.100.55";
      const pwClient = makeClient(edgeServer.origin);
      assert.equal((await pwClient("/api/account", "POST", { action: "login", username: browserUser, password: pass2 }, { "CF-Connecting-IP": "198.51.100.56" })).status, 200);
      assert.equal((await pwClient("/api/account", "POST", { action: "change-password", currentPassword: "wrong-111111", newPassword: "next-pw-999999" }, { "CF-Connecting-IP": pwIp })).status, 401);
      assert.equal((await pwClient("/api/account", "POST", { action: "change-password", currentPassword: "wrong-222222", newPassword: "next-pw-999999" }, { "CF-Connecting-IP": pwIp })).status, 401);
      const pwBlocked = await pwClient("/api/account", "POST", { action: "change-password", currentPassword: pass2, newPassword: "next-pw-999999" }, { "CF-Connecting-IP": pwIp });
      assert.equal(pwBlocked.status, 429);
      assert.ok(Number(pwBlocked.headers.get("retry-after")) >= 1);

      // Verify coming-soon AI page on 390px and desktop nav retaining AI link
      await p1.setViewportSize({ width: 1280, height: 900 });
      await p1.goto("/ai-practice");
      await p1.locator("#ai-public-status-title").waitFor();
      assert.equal(await p1.locator('.side-nav a[href="/ai-practice"]').count(), 1);
      assert.equal(await p1.locator("form").count(), 0);
      assert.equal(await p1.locator('main [role="alert"]').count(), 0);
      await settleAndCheckOverflow(p1, "ai-coming-soon", 390, 844, "v017-ai-coming-soon-390.png");

      const aiRes = await p1.evaluate(async (accountId) => {
        const res = await fetch("/api/ai/feedback", {
          method: "POST",
          headers: { Origin: location.origin, "Content-Type": "application/json" },
          body: JSON.stringify({ accountId, wordId: "allocate", translation: "测试提交" }),
        });
        return { status: res.status, data: await res.json() };
      }, snapBeforeReset.account.id);
      assert.equal(aiRes.status, 503);
      assert.equal(aiRes.data.code, "AI_COMING_SOON");

      // Verify backup --checksum + verify-backup --require-checksum against live DB with rate_limits
      const backupProc = await runNodeScript(["--experimental-strip-types", "scripts/backup.mts", "--checksum", "--keep", "2"], { LEXI_DATA_DIR: edgeDataDir });
      const backupOut = await backupProc.output();
      assert.equal(backupOut.code, 0, backupOut.stderr);
      const backupsDir = join(edgeDataDir, "backups");
      const sqliteFile = (await readdir(backupsDir)).find((f) => f.endsWith(".sqlite"));
      assert.ok(sqliteFile);
      const verifyProc = await runNodeScript(["--experimental-default-type=module", "--experimental-strip-types", "scripts/verify-backup.mts", "--require-checksum", join(backupsDir, sqliteFile)]);
      const verifyOut = await verifyProc.output();
      assert.equal(verifyOut.code, 0, verifyOut.stderr);

      // Admin CLI reset revokes sessions, clears rate_limits & auth_attempts, preserves progress
      const resetProc = await runNodeScript([
        "--experimental-default-type=module",
        "--experimental-strip-types",
        "scripts/reset-password.mts",
        "--username",
        browserUser,
        "--data-dir",
        edgeDataDir,
        "--password-stdin",
      ]);
      resetProc.child.stdin.end(`${pass3}\n`);
      const resetOut = await resetProc.output();
      assert.equal(resetOut.code, 0, resetOut.stderr);
      assert.doesNotMatch(resetOut.stdout, new RegExp(pass3));

      assert.equal(await p1.evaluate(async () => (await fetch("/api/progress", { cache: "no-store" })).status), 401);
      await p1.goto("/account");
      await p1.getByRole("button", { name: "已有账号", exact: true }).click();
      await p1.getByRole("textbox", { name: "用户名", exact: true }).fill(browserUser);
      await p1.getByLabel("密码", { exact: true }).fill(pass3);
      await p1.getByRole("button", { name: "登录并同步", exact: true }).click();
      await p1.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();

      const snapAfterReset = await p1.evaluate(async () => (await fetch("/api/account/export", { cache: "no-store" })).json());
      assert.equal(snapAfterReset.revision, snapBeforeReset.revision);
      assert.deepEqual(snapAfterReset.progress, snapBeforeReset.progress);
      console.log("PASS isolated M1 security, invite, password change/reset, coming-soon AI, and backup verification");
    } finally {
      await ctx1.close();
      await ctx2.close();
    }
  } finally {
    await edgeServer.stop();
    await rm(edgeRoot, { recursive: true, force: true });
  }

  // 3. Isolated hidden AI mode server: verify nav hiding on desktop & mobile "更多" menu
  const hiddenRoot = await mkdtemp(join(tmpdir(), "lexi-v17-hidden-"));
  const hiddenPort = await freePort();
  const hiddenServer = await startTempServer(hiddenPort, join(hiddenRoot, "database"), {
    LEXI_AI_PUBLIC_MODE: "hidden",
  });
  const hiddenCtx = await browser.newContext({
    baseURL: hiddenServer.origin,
    viewport: { width: 1280, height: 900 },
    hasTouch: true,
  });
  hiddenCtx.setDefaultTimeout(12_000);
  hiddenCtx.on("page", (tab) => tab.on("pageerror", (err) => errors.push(err.message)));

  try {
    const cfgRes = await hiddenCtx.request.get("/api/account");
    assert.equal(cfgRes.status(), 200);
    const cfg = await cfgRes.json();
    assert.equal(cfg.account, null);
    assert.equal(cfg.publicConfig.aiHidden, true);

    const page = await hiddenCtx.newPage();
    await page.goto("/app");
    await page.waitForFunction(() => document.querySelectorAll('.side-nav a[href="/ai-practice"]').length === 0);
    await settleAndCheckOverflow(page, "ai-hidden-nav", 1280, 900, "v017-ai-hidden-nav-1280.png");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "更多", exact: true }).click();
    const dialog = page.locator("#study-tools");
    await dialog.waitFor({ state: "visible" });
    assert.equal(await dialog.locator('a[href="/ai-practice"]').count(), 0, "mobile more dialog must hide /ai-practice when aiHidden=true");
    await page.getByRole("button", { name: "关闭工具", exact: true }).click();

    await page.goto("/account");
    await page.getByLabel("学习昵称").fill("隐藏导航测试");
    await page.getByRole("textbox", { name: "用户名", exact: true }).fill("v17_hid_" + randomUUID().slice(0, 6));
    await page.getByLabel("密码", { exact: true }).fill("hidden-nav-password");
    await page.getByRole("button", { name: "创建账号并开始同步", exact: true }).click();
    await page.getByRole("button", { name: "退出登录", exact: true }).waitFor();

    await page.goto("/ai-practice");
    await page.locator("#ai-public-status-title").waitFor();
    assert.equal(await page.locator("#ai-public-status-title").innerText(), "AI 翻译入口当前未开放");
    const accountData = await (await hiddenCtx.request.get("/api/account")).json();
    const hiddenPost = await hiddenCtx.request.post("/api/ai/feedback", {
      headers: { Origin: hiddenServer.origin, "Content-Type": "application/json" },
      data: { accountId: accountData.account.id, wordId: "allocate", translation: "测试隐藏模式拦截" },
    });
    assert.equal(hiddenPost.status(), 503);
    assert.equal((await hiddenPost.json()).code, "AI_DISABLED");
    console.log("PASS LEXI_AI_PUBLIC_MODE=hidden hides desktop/mobile AI nav & blocks POST 503 AI_DISABLED");
  } finally {
    await hiddenCtx.close();
    await hiddenServer.stop();
    await rm(hiddenRoot, { recursive: true, force: true });
  }

  assert.deepEqual(errors, [], "Unexpected browser page errors: " + errors.join("; "));
} finally {
  await browser.close();
}
