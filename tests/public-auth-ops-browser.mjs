// Real Chrome verification for online password change, invite-gated signup,
// admin CLI password reset, session revocation, and responsive account UI.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.protocol, "http:");
assert.ok(origin.port && !["3000", "41961", "42035", "42105", "42115", "42155"].includes(origin.port));
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
const dataDir = resolve(process.env.LEXI_DATA_DIR);
assert.match(dataDir, /^\/tmp\/lexi-/);

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const shotsDir = process.env.LEXI_PUBLIC_AUTH_SHOTS;
if (shotsDir) await mkdir(shotsDir, { recursive: true });

const RESERVED_PORTS = new Set([3000, 41961, 42035, 42105, 42115, 42155, 42181, 42182, 42183, 42184, 42185]);

async function findFreeLoopbackPort() {
  for (let attempt = 0; attempt < 20; attempt++) {
    const probe = createServer();
    await new Promise((resolveListen) => probe.listen(0, "127.0.0.1", resolveListen));
    const { port } = probe.address();
    await new Promise((resolveClose) => probe.close(resolveClose));
    if (!RESERVED_PORTS.has(port)) return port;
  }
  throw new Error("Could not allocate a non-reserved loopback port");
}

async function runCliReset(username, targetDataDir, newPassword) {
  const child = spawn(
    process.execPath,
    [
      "--experimental-default-type=module",
      "--experimental-strip-types",
      "scripts/reset-password.mts",
      "--username",
      username,
      "--data-dir",
      targetDataDir,
      "--password-stdin",
    ],
    { cwd: process.cwd(), stdio: ["pipe", "pipe", "pipe"] },
  );
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => { stdout += chunk; });
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  child.stdin.end(`${newPassword}\n`);
  const code = await new Promise((resolveExit) => child.on("exit", resolveExit));
  return { code, stdout, stderr };
}

async function startEphemeralServer(port, extraEnv) {
  const server = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        ...extraEnv,
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let logs = "";
  await new Promise((resolveReady, rejectReady) => {
    const timer = setTimeout(() => rejectReady(new Error("Ephemeral server failed to start: " + logs)), 20_000);
    server.stdout.on("data", (chunk) => {
      logs += chunk;
      if (logs.includes("Ready")) {
        clearTimeout(timer);
        resolveReady();
      }
    });
    server.stderr.on("data", (chunk) => { logs += chunk; });
    server.on("exit", (code) => {
      clearTimeout(timer);
      rejectReady(new Error(`Ephemeral server exited (${code}): ${logs}`));
    });
  });
  return server;
}

async function startInviteServer(port, inviteDataDir) {
  const inviteOrigin = `http://127.0.0.1:${port}`;
  const server = await startEphemeralServer(port, {
    LEXI_DATA_DIR: inviteDataDir,
    LEXI_APP_ORIGIN: inviteOrigin,
    LEXI_PWA_ORIGIN: inviteOrigin,
    LEXI_ISOLATED_PREVIEW: "1",
    LEXI_INVITE_CODES: "beta-invite-01",
  });
  return { server, inviteOrigin };
}

async function checkLayoutAndFocus(page, label) {
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await delay(50);
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    assert.ok(
      overflow.scrollWidth <= overflow.innerWidth,
      `${label} overflows horizontally at ${width}px: ${overflow.scrollWidth} > ${overflow.innerWidth}`,
    );
  }
  const saveButton = page.getByRole("button", { name: "保存新密码", exact: true });
  const box = await saveButton.boundingBox();
  assert.ok(box && box.height >= 44, `Expected password submit button >= 44px tall, got ${box?.height}`);

  await saveButton.focus();
  const outline = await saveButton.evaluate((el) => {
    const style = getComputedStyle(el);
    return { style: style.outlineStyle, width: style.outlineWidth };
  });
  assert.notEqual(outline.style, "none", "Submit button focus outline should be visible");
  assert.notEqual(outline.width, "0px", "Submit button focus outline width should be non-zero");

  if (shotsDir) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: join(shotsDir, "account-password-390.png"), fullPage: true });
    await page.setViewportSize({ width: 320, height: 844 });
    await page.screenshot({ path: join(shotsDir, "account-password-320.png"), fullPage: true });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.screenshot({ path: join(shotsDir, "account-password-1280.png"), fullPage: true });
  }
}

const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const errors = [];
const context1 = await browser.newContext({ baseURL: origin.origin, viewport: { width: 390, height: 844 }, hasTouch: true });
const context2 = await browser.newContext({ baseURL: origin.origin, viewport: { width: 1280, height: 900 } });
context1.setDefaultTimeout(12_000);
context2.setDefaultTimeout(12_000);
context1.on("page", (tab) => tab.on("pageerror", (err) => errors.push(err.message)));
context2.on("page", (tab) => tab.on("pageerror", (err) => errors.push(err.message)));

const username = "pubauth_" + randomUUID().slice(0, 8);
const oldPassword = "init-pass-" + randomUUID().slice(0, 8);
const newPassword = "next-pass-" + randomUUID().slice(0, 8);
const cliPassword = "cli-reset-" + randomUUID().slice(0, 8);

try {
  // (a) Signup -> peer login & sync -> online password change -> peer revoked, primary active -> relogin.
  const page1 = await context1.newPage();
  await page1.goto("/account");
  await page1.getByLabel("学习昵称").fill("公开安全测试");
  assert.equal(await page1.getByLabel("邀请码").count(), 0, "Invite code field must stay hidden when disabled");
  await page1.getByRole("textbox", { name: "用户名", exact: true }).fill(username);
  await page1.getByLabel("密码", { exact: true }).fill(oldPassword);
  await page1.getByRole("button", { name: "创建账号并开始同步", exact: true }).click();
  await page1.getByRole("heading", { name: "修改密码", exact: true }).waitFor();
  await page1.getByText("修改密码后其他设备需重新登录；当前暂不提供自助找回密码，如忘记密码请联系管理员通过服务端工具重置").waitFor();

  const page2 = await context2.newPage();
  await page2.goto("/account");
  await page2.getByRole("button", { name: "已有账号", exact: true }).click();
  await page2.getByRole("textbox", { name: "用户名", exact: true }).fill(username);
  await page2.getByLabel("密码", { exact: true }).fill(oldPassword);
  await page2.getByRole("button", { name: "登录并同步", exact: true }).click();
  await page2.getByRole("button", { name: "退出登录", exact: true }).waitFor();

  // Sync one study answer from context2.
  await page2.goto("/study");
  await page2.locator(".answer-option").first().click();
  await page2.getByText("本题已记录").waitFor();
  await page2.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
  await page2.goto("/account");
  await page2.getByRole("heading", { name: "修改密码", exact: true }).waitFor();

  // Check client validation and wrong current password error feedback in context1.
  const currentInput = page1.getByLabel("当前密码", { exact: true });
  const newInput = page1.getByLabel("新密码", { exact: true });
  const confirmInput = page1.getByLabel("确认新密码", { exact: true });
  const saveBtn = page1.getByRole("button", { name: "保存新密码", exact: true });

  await currentInput.fill(oldPassword);
  await newInput.fill(newPassword);
  await confirmInput.fill("mismatch-password-123");
  await saveBtn.click();
  await page1.getByRole("alert").filter({ hasText: "两次输入的新密码不一致" }).waitFor();

  await newInput.fill(oldPassword);
  await confirmInput.fill(oldPassword);
  await saveBtn.click();
  await page1.getByRole("alert").filter({ hasText: "新密码不能与当前密码相同" }).waitFor();

  await currentInput.fill("wrong-old-password");
  await newInput.fill(newPassword);
  await confirmInput.fill(newPassword);
  await saveBtn.click();
  await page1.getByRole("alert").filter({ hasText: "当前密码不正确" }).waitFor();

  // Perform valid online password change in context1.
  await currentInput.fill(oldPassword);
  await newInput.fill(newPassword);
  await confirmInput.fill(newPassword);
  await saveBtn.click();
  await page1.getByText("密码已更新，当前设备保持登录，其他设备需使用新密码重新登录。").waitFor();

  // Context 2 old session must immediately return 401 and transition UI to expired state.
  const peerStatus = await page2.evaluate(async () => (await fetch("/api/progress", { cache: "no-store" })).status);
  assert.equal(peerStatus, 401, "Peer session must be revoked immediately after password change");
  await page2.getByRole("button", { name: "立即同步", exact: true }).click();
  await page2.getByText("请重新登录以继续同步").waitFor();

  // Context 1 remains authenticated and can continue syncing a new study answer.
  await page1.goto("/study?mode=extra");
  await page1.locator(".answer-option").first().click();
  await page1.getByText("本题已记录").waitFor();
  await page1.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();

  // Old password is rejected on context2; new password succeeds.
  await page2.getByRole("button", { name: "已有账号", exact: true }).click();
  await page2.getByRole("textbox", { name: "用户名", exact: true }).fill(username);
  await page2.getByLabel("密码", { exact: true }).fill(oldPassword);
  await page2.getByRole("button", { name: "登录并同步", exact: true }).click();
  await page2.getByRole("alert").filter({ hasText: "用户名或密码不正确" }).waitFor();

  await page2.getByLabel("密码", { exact: true }).fill(newPassword);
  await page2.getByRole("button", { name: "登录并同步", exact: true }).click();
  await page2.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
  const snapshotBeforeCli = await page2.evaluate(async () => (await fetch("/api/account/export", { cache: "no-store" })).json());
  assert.ok(snapshotBeforeCli.revision >= 2, "Expected synced study progress from both contexts");

  // Responsive layout + touch target + focus visibility check on /account.
  await page1.goto("/account");
  await page1.getByRole("heading", { name: "修改密码", exact: true }).waitFor();
  await checkLayoutAndFocus(page1, "Logged-in account password panel");

  // Also verify HTTPS secure cookie deletion header behavior is unreachable on HTTP,
  // and verify normal logout clears session cleanly.
  const logoutCheck = await page2.evaluate(async () => {
    const res = await fetch("/api/account", {
      method: "DELETE",
      headers: { Origin: location.origin, "Content-Type": "application/json" },
      body: "{}",
    });
    const after = await fetch("/api/progress", { cache: "no-store" });
    return { delStatus: res.status, afterStatus: after.status };
  });
  assert.equal(logoutCheck.delStatus, 200);
  assert.equal(logoutCheck.afterStatus, 401);

  // Verify unauthenticated change-password -> 401 and 10 failed attempts -> 429 rate limit.
  const unauthChangeStatus = await page2.evaluate(async () => {
    const res = await fetch("/api/account", {
      method: "POST",
      headers: { Origin: location.origin, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "change-password", currentPassword: "some-password-1", newPassword: "other-password-2" }),
    });
    return res.status;
  });
  assert.equal(unauthChangeStatus, 401, "Unauthenticated change-password must return 401");

  const rateUser = "pwrate_" + randomUUID().slice(0, 8);
  const ratePass = "rate-pass-" + randomUUID().slice(0, 8);
  const rateRes = await fetch(origin.origin + "/api/account", {
    method: "POST",
    headers: { Origin: origin.origin, "Content-Type": "application/json" },
    body: JSON.stringify({ action: "signup", username: rateUser, password: ratePass, displayName: "限流测试" }),
  });
  assert.equal(rateRes.status, 200);
  const rateCookie = (rateRes.headers.get("set-cookie") ?? "").split(";")[0];
  for (let i = 0; i < 10; i++) {
    const badAttempt = await fetch(origin.origin + "/api/account", {
      method: "POST",
      headers: { Origin: origin.origin, "Content-Type": "application/json", Cookie: rateCookie },
      body: JSON.stringify({ action: "change-password", currentPassword: "wrong-password-attempt", newPassword: "next-rate-password-1" }),
    });
    assert.equal(badAttempt.status, 401);
  }
  const lockedAttempt = await fetch(origin.origin + "/api/account", {
    method: "POST",
    headers: { Origin: origin.origin, "Content-Type": "application/json", Cookie: rateCookie },
    body: JSON.stringify({ action: "change-password", currentPassword: ratePass, newPassword: "next-rate-password-1" }),
  });
  assert.equal(lockedAttempt.status, 429, "11th change-password attempt within 15m window must return 429");
  console.log("PASS (a) online password change revokes peer session, keeps primary active, rate-limit 429 & responsive 320/390/1280 OK");

  // (b) Invite-code gated signup server on isolated temporary loopback port.
  const inviteRoot = await mkdtemp(join(tmpdir(), "lexi-invite-e2e-"));
  const invitePort = await findFreeLoopbackPort();
  const { server: inviteServer, inviteOrigin } = await startInviteServer(invitePort, join(inviteRoot, "database"));
  const inviteContext = await browser.newContext({ baseURL: inviteOrigin, viewport: { width: 390, height: 844 }, hasTouch: true });
  inviteContext.setDefaultTimeout(12_000);
  inviteContext.on("page", (tab) => tab.on("pageerror", (err) => errors.push(err.message)));
  try {
    const invitePage = await inviteContext.newPage();
    const configRes = await inviteContext.request.get("/api/account");
    assert.equal(configRes.status(), 200);
    const configText = await configRes.text();
    assert.ok(!configText.includes("beta-invite-01"), "API response must never leak configured invite codes");
    assert.deepEqual(JSON.parse(configText), { account: null, publicConfig: { inviteRequired: true } });

    await invitePage.goto("/account");
    const inviteInput = invitePage.getByLabel("邀请码", { exact: true });
    await inviteInput.waitFor();

    // Check login tab hides invite code and signup tab restores it.
    await invitePage.getByRole("button", { name: "已有账号", exact: true }).click();
    assert.equal(await inviteInput.count(), 0);
    await invitePage.getByRole("button", { name: "创建账号", exact: true }).click();
    await inviteInput.waitFor();

    // Check layout overflow at 320px & 390px with invite code visible.
    for (const width of [320, 390]) {
      await invitePage.setViewportSize({ width, height: 844 });
      const overflow = await invitePage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
      assert.ok(overflow, `Invite signup form overflows at ${width}px`);
    }

    const inviteUser = "inv_" + randomUUID().slice(0, 8);
    const invitePass = "invite-pass-" + randomUUID().slice(0, 8);
    await invitePage.getByLabel("学习昵称").fill("受邀用户");
    await invitePage.getByRole("textbox", { name: "用户名", exact: true }).fill(inviteUser);
    await invitePage.getByLabel("密码", { exact: true }).fill(invitePass);
    await inviteInput.fill("wrong-invite-code");

    const [badSignupRes] = await Promise.all([
      invitePage.waitForResponse((res) => new URL(res.url()).pathname === "/api/account" && res.request().method() === "POST"),
      invitePage.getByRole("button", { name: "创建账号并开始同步", exact: true }).click(),
    ]);
    assert.equal(badSignupRes.status(), 403);
    await invitePage.getByRole("alert").filter({ hasText: "需要有效的邀请码才能注册。" }).waitFor();

    await inviteInput.fill("beta-invite-01");
    await invitePage.getByRole("button", { name: "创建账号并开始同步", exact: true }).click();
    await invitePage.getByRole("button", { name: "退出登录", exact: true }).waitFor();
    console.log("PASS (b) invite-code gated registration (403 on wrong code, 200 on beta-invite-01) on port", invitePort);
  } finally {
    await inviteContext.close();
    inviteServer.kill("SIGTERM");
    if (inviteServer.exitCode === null) await new Promise((resolveExit) => inviteServer.once("exit", resolveExit));
    await rm(inviteRoot, { recursive: true, force: true });
  }

  // (c) Admin CLI reset-password subprocess on LEXI_DATA_DIR revokes old sessions and preserves progress.
  const cliResult = await runCliReset(username, dataDir, cliPassword);
  assert.equal(cliResult.code, 0, cliResult.stderr);
  assert.doesNotMatch(cliResult.stdout, /scrypt:/);
  assert.doesNotMatch(cliResult.stdout, new RegExp(cliPassword));

  // Existing session on page1 must now be revoked (401).
  const postCliStatus = await page1.evaluate(async () => (await fetch("/api/progress", { cache: "no-store" })).status);
  assert.equal(postCliStatus, 401, "Active session must be revoked after CLI password reset");
  await page1.reload();
  await page1.getByText("请重新登录以继续同步").waitFor();

  // Pre-CLI password no longer works; CLI password logs in and retains full progress & revision.
  await page1.getByRole("button", { name: "已有账号", exact: true }).click();
  await page1.getByRole("textbox", { name: "用户名", exact: true }).fill(username);
  await page1.getByLabel("密码", { exact: true }).fill(newPassword);
  await page1.getByRole("button", { name: "登录并同步", exact: true }).click();
  await page1.getByRole("alert").filter({ hasText: "用户名或密码不正确" }).waitFor();

  await page1.getByLabel("密码", { exact: true }).fill(cliPassword);
  await page1.getByRole("button", { name: "登录并同步", exact: true }).click();
  await page1.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();

  const snapshotAfterCli = await page1.evaluate(async () => (await fetch("/api/account/export", { cache: "no-store" })).json());
  assert.equal(snapshotAfterCli.revision, snapshotBeforeCli.revision);
  assert.deepEqual(snapshotAfterCli.progress, snapshotBeforeCli.progress);
  console.log("PASS (c) CLI reset-password revokes old session and preserves full progress/revision", browser.version());

  // Verify HTTPS origin makes DELETE /api/account include Secure flag matching attachSession.
  const httpsRoot = await mkdtemp(join(tmpdir(), "lexi-https-cookie-"));
  const httpsPort = await findFreeLoopbackPort();
  const httpsOrigin = "https://lexi.example.test";
  const httpsServer = await startEphemeralServer(httpsPort, {
    LEXI_DATA_DIR: join(httpsRoot, "database"),
    LEXI_APP_ORIGIN: httpsOrigin,
    LEXI_PWA_ORIGIN: httpsOrigin,
    LEXI_ISOLATED_PREVIEW: "0",
  });
  try {
    const signupRes = await fetch(`http://127.0.0.1:${httpsPort}/api/account`, {
      method: "POST",
      headers: { Origin: httpsOrigin, "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "signup",
        username: "https_" + randomUUID().slice(0, 8),
        password: "https-test-password-1",
        displayName: "HTTPS检查",
      }),
    });
    assert.equal(signupRes.status, 200);
    const setCookie = signupRes.headers.get("set-cookie") ?? "";
    assert.match(setCookie, /;\s*Secure(?:;|$)/i);
    assert.match(setCookie, /;\s*HttpOnly(?:;|$)/i);

    const deleteRes = await fetch(`http://127.0.0.1:${httpsPort}/api/account`, {
      method: "DELETE",
      headers: {
        Origin: httpsOrigin,
        "Content-Type": "application/json",
        Cookie: setCookie.split(";")[0],
      },
      body: "{}",
    });
    assert.equal(deleteRes.status, 200);
    const clearCookie = deleteRes.headers.get("set-cookie") ?? "";
    assert.match(clearCookie, /;\s*Secure(?:;|$)/i);
    assert.match(clearCookie, /;\s*HttpOnly(?:;|$)/i);
    assert.match(clearCookie, /;\s*SameSite=lax(?:;|$)/i);
    assert.match(clearCookie, /Max-Age=0/i);
    console.log("PASS HTTPS DELETE /api/account clears session cookie with Secure flag");
  } finally {
    httpsServer.kill("SIGTERM");
    if (httpsServer.exitCode === null) await new Promise((resolveExit) => httpsServer.once("exit", resolveExit));
    await rm(httpsRoot, { recursive: true, force: true });
  }

  assert.deepEqual(errors, [], "Unexpected browser page errors: " + errors.join("; "));
} finally {
  await context1.close();
  await context2.close();
  await browser.close();
}
