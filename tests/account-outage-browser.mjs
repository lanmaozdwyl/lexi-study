// Run only against an isolated local account build. No real account or database.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const base = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(base.hostname, "127.0.0.1");
assert.ok(base.port && base.port !== "3000");
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/(?:private\/)?tmp\/lexi-[^/]+\//);
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const issues = [];
try {
  const context = await browser.newContext({
    baseURL: base.origin, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: "block",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on("pageerror", error => issues.push(error.message));
  const button = name => page.getByRole("button", { name, exact: true });
  const notice = page.getByRole("status").filter({ hasText: "账号服务暂不可用" });
  const calls = [];
  let outage = false;
  let uploadOutage = false;
  await context.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== base.origin) {
      issues.push("off-origin " + url.pathname);
      return route.abort();
    }
    if (url.pathname.startsWith("/api/")) calls.push([request.method(), url.pathname]);
    if (outage && url.pathname === "/api/health") {
      return route.fulfill({ status: 503, json: { status: "error", database: "unavailable" } });
    }
    if (outage && url.pathname === "/api/account") return route.fulfill({ json: { account: null } });
    if (uploadOutage && url.pathname === "/api/progress") {
      return route.fulfill({ status: 503, contentType: "text/html", body: "<h1>unavailable</h1>" });
    }
    await route.continue();
  });
  const state = () => page.evaluate(() => ({
    active: localStorage.getItem("lexi-active-account-v1"),
    access: localStorage.getItem("lexi-offline-access-v1"),
    queued: Object.keys(localStorage).filter(k => k.startsWith("lexi-pending-v1:")).map(k => localStorage.getItem(k)),
  }));
  const burst = () => page.evaluate(async () => {
    for (let n = 0; n < 20; n++) {
      dispatchEvent(new Event("online"));
      dispatchEvent(new Event("focus"));
      dispatchEvent(new StorageEvent("storage", { key: "lexi-theme-v1" }));
    }
    await new Promise(resolve => setTimeout(resolve, 350));
  });
  await page.goto("/account");
  await page.getByRole("textbox", { name: "学习昵称" }).fill("本机测试");
  await page.getByRole("textbox", { name: "用户名", exact: true }).fill("local_" + randomUUID().slice(0, 8));
  await page.getByLabel("密码", { exact: true }).fill(randomUUID());
  await button("创建账号并开始同步").tap();
  await button("退出登录").waitFor();
  const initial = await state();
  assert.ok(initial.active && initial.active === initial.access);
  calls.length = 0;
  outage = true;
  await page.goto("/study/dict-allocate?track=normal");
  await notice.waitFor();
  await page.locator(".answer-option").first().tap();
  await page.getByText("本题已记录", { exact: true }).waitFor();
  await burst();
  assert.deepEqual(calls, [["GET", "/api/health"]]);
  const saved = await state();
  assert.equal(saved.queued.length, 1);
  assert.equal(saved.active, initial.active);
  assert.equal(saved.access, initial.access);
  if (process.env.LEXI_TEST_OUTPUT) await page.screenshot({ path: join(process.env.LEXI_TEST_OUTPUT, "503-study.png") });
  await page.reload();
  await notice.waitFor();
  await page.locator(".answer-option").first().waitFor();
  assert.deepEqual(await state(), saved);
  assert.equal(calls.length, 2);
  console.log("PASS cold health 503, 60 focus/online/storage events, one local answer and unchanged owner/outbox after reload");
  outage = false;
  uploadOutage = true;
  const failure = page.waitForResponse(r => r.url().endsWith("/api/progress") && r.status() === 503);
  await button("重新连接").tap();
  await failure;
  await notice.waitFor();
  await burst();
  assert.deepEqual(await state(), saved);
  assert.equal(calls.length, 5);
  uploadOutage = false;
  const committed = page.waitForResponse(r => r.url().endsWith("/api/progress") && r.status() === 200);
  await button("重新连接").tap();
  const result = await (await committed).json();
  assert.equal(result.progress.words["dict-allocate"].attempts, 1);
  assert.deepEqual(result.acknowledged, [JSON.parse(saved.queued[0]).id]);
  await notice.waitFor({ state: "detached" });
  assert.deepEqual(await state(), initial);
  console.log("PASS HTML 503 on upload preserves original ID, manual reconnect acknowledged exactly once");
  await context.clearCookies();
  await page.evaluate(() => localStorage.clear());
  outage = true;
  calls.length = 0;
  await page.goto("/study/dict-allocate?track=normal");
  await notice.waitFor();
  await page.locator(".answer-option").first().tap();
  await page.getByText("本题已记录", { exact: true }).waitFor();
  await burst();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("lexi-study-progress-v2")).words["dict-allocate"].attempts), 1);
  assert.deepEqual(calls, [["GET", "/api/health"]]);
  assert.deepEqual(issues, []);
  console.log("PASS anonymous account-mode outage, local progress only, no background writes or unhandled browser errors");
} finally {
  await browser.close();
}
