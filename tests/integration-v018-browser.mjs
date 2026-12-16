// End-to-end 0.18.0 integration verification across mobile shortcuts UX,
// offline quota guard, read-only restore preview, security headers, and zero-write guarantees.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const require = createRequire(import.meta.url);
const pkg = require("../package.json");
const { chromium } = require(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_APP_ORIGIN);
const PROTECTED_PORTS = new Set([
  "3000", "3404", "3462", "3847", "41932", "41945", "41961",
  "41965", "41985", "42035", "42105", "42115", "42155", "42185",
]);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.protocol, "http:");
assert.ok(origin.port && !PROTECTED_PORTS.has(origin.port), `Refusing protected port ${origin.port}`);
if (process.env.LEXI_PWA_ORIGIN) {
  assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
}
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR || ""), /^\/(?:private\/)?tmp\/lexi-/);

const shotsDir = process.env.LEXI_INTEGRATION_SHOTS || "";
if (shotsDir) await mkdir(shotsDir, { recursive: true });

const EXPECTED_HEADERS = {
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "x-dns-prefetch-control": "off",
};

const digest = (obj) => createHash("sha256").update(JSON.stringify(obj)).digest("hex");

async function settleAndCapture(page, width, height, shotName, fontPx = 16) {
  await page.setViewportSize({ width, height });
  await page.evaluate(async (size) => {
    document.documentElement.style.fontSize = `${size}px`;
    await document.fonts.ready;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, fontPx);
  const overflow = await page.evaluate(() => [window.innerWidth, document.documentElement.scrollWidth]);
  assert.deepEqual(overflow, [width, width], `Horizontal overflow at ${width}x${height} (${shotName}): ${JSON.stringify(overflow)}`);
  if (shotsDir && shotName) {
    await page.screenshot({ path: join(shotsDir, shotName), animations: "disabled" });
  }
}

const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const errors = [];

try {
  // 1. Health & security header sanity check
  const healthRes = await fetch(origin.origin + "/api/health");
  assert.equal(healthRes.status, 200);
  assert.match(healthRes.headers.get("cache-control") ?? "", /no-store/);
  for (const [key, value] of Object.entries(EXPECTED_HEADERS)) {
    assert.equal(healthRes.headers.get(key), value, `Missing/mismatched header ${key}`);
  }
  const healthBody = await healthRes.json();
  assert.equal(healthBody.status, "ok");
  assert.equal(healthBody.database, "ok");

  const context = await browser.newContext({
    baseURL: origin.origin,
    acceptDownloads: true,
    viewport: { width: 1280, height: 900 },
    hasTouch: true,
  });
  context.setDefaultTimeout(12_000);
  context.on("page", (tab) => tab.on("pageerror", (err) => errors.push(err.message)));

  const button = (page, name) => page.getByRole("button", { name, exact: true });
  const synced = (page) => page.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();

  try {
    const page = await context.newPage();
    const userA = { username: "v18_a_" + randomUUID().slice(0, 8), password: "v18-password-1" };

    // Sign up user A
    await page.goto("/account");
    await page.getByLabel("学习昵称").fill("十八联测");
    await page.getByRole("textbox", { name: "用户名", exact: true }).fill(userA.username);
    await page.getByLabel("密码", { exact: true }).fill(userA.password);
    await button(page, "创建账号并开始同步").click();
    await button(page, "退出登录").waitFor();
    await synced(page);

    // Check footer version & privacy link
    await page.locator(".app-footer").getByText("体验版 " + pkg.version, { exact: true }).waitFor();
    await page.locator('.app-footer a[href="/privacy"]').waitFor();

    // 2. Window B integration: /app desktop (1280), mobile (390) with shortcuts collapse/expand, and 320px@24px
    await page.goto("/app");
    await page.locator(".welcome-actions a.button-primary").waitFor();
    assert.equal(await page.locator(".study-shortcuts a").count(), 9);
    await settleAndCapture(page, 1280, 900, "v018-app-1280.png");

    await page.evaluate(() => {
      const event = new Event("beforeinstallprompt", { cancelable: true });
      Object.defineProperty(event, "prompt", { value: async () => {} });
      Object.defineProperty(event, "userChoice", { value: Promise.resolve({ outcome: "dismissed", platform: "web" }) });
      window.dispatchEvent(event);
    });
    await settleAndCapture(page, 390, 844, "v018-app-390.png");

    const mobileMetrics = await page.evaluate(() => {
      const primary = document.querySelector(".welcome-actions a.button-primary").getBoundingClientRect();
      const nav = document.querySelector(".mobile-nav").getBoundingClientRect();
      const links = [...document.querySelectorAll(".mobile-nav-link")].filter((el) => getComputedStyle(el).display !== "none");
      const visibleShortcuts = [...document.querySelectorAll(".study-shortcuts a")].filter((el) => el.getBoundingClientRect().height > 0);
      return {
        primaryHeight: primary.height,
        primaryBottom: primary.bottom,
        navTop: nav.top,
        mobileLinkCount: links.length,
        shortcutCount: visibleShortcuts.length,
        minShortcutHeight: Math.min(...visibleShortcuts.map((el) => el.getBoundingClientRect().height)),
      };
    });
    assert.ok(mobileMetrics.primaryHeight >= 44, `Primary CTA height too small: ${mobileMetrics.primaryHeight}`);
    assert.ok(mobileMetrics.primaryBottom <= mobileMetrics.navTop + 1, "Primary CTA must sit above mobile nav on 390x844");
    assert.equal(mobileMetrics.mobileLinkCount, 6);
    assert.equal(mobileMetrics.shortcutCount, 9);
    assert.ok(mobileMetrics.minShortcutHeight >= 44, `Shortcut link too short: ${mobileMetrics.minShortcutHeight}`);

    // Collapse secondary shortcuts & restore
    const toggleShortcutsBtn = button(page, "收起次要入口");
    await toggleShortcutsBtn.waitFor();
    await toggleShortcutsBtn.click();
    assert.equal(await page.locator(".study-shortcuts a:visible").count(), 4);
    await settleAndCapture(page, 390, 844, "v018-app-390-collapsed.png");
    await button(page, "展开次要入口").click();
    assert.equal(await page.locator(".study-shortcuts a:visible").count(), 9);

    // 320px with 24px enlarged root font & keyboard #study-tools test
    await settleAndCapture(page, 320, 680, "v018-app-320-24px.png", 24);
    await button(page, "更多").click();
    const toolsDialog = page.locator("#study-tools");
    await toolsDialog.waitFor({ state: "visible" });
    await page.keyboard.press("Escape");
    await toolsDialog.waitFor({ state: "hidden" });
    await page.evaluate(() => { document.documentElement.style.fontSize = "16px"; });

    // 3. Window D integration: prepare workplace + daily offline, trigger QuotaExceededError,
    //    answer offline in a second tab to create a protected pending operation, then safely remove daily
    await page.goto("/wordbooks/starter/workplace");
    await button(page, "加入并开始学习").click();
    await page.waitForURL("**/study");
    await synced(page);

    const workplaceExport = await (await context.request.get("/api/account/export")).json();
    const workplaceId = workplaceExport.progress.customBooks.find((b) => b.name.includes("职场沟通"))?.id;
    assert.ok(workplaceId, "Expected workplace book in account export");

    await page.goto("/wordbooks#offline");
    await synced(page);
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await page.getByLabel("离线词书", { exact: true }).waitFor();
    await page.getByLabel("离线词书", { exact: true }).selectOption(workplaceId);
    await button(page, "准备离线学习").click();
    await button(page, "移除离线副本").waitFor();

    await page.getByLabel("离线词书", { exact: true }).selectOption("daily");
    await button(page, "准备离线学习").click();
    await button(page, "移除离线副本").waitFor();

    // Verify collapsed Tab order on /wordbooks#offline & exact 6 <dd> on #device-check
    await button(page, "待同步明细").focus();
    await page.keyboard.press("Tab");
    assert.equal(await button(page, "检查这台设备").evaluate((el) => el === document.activeElement), true);
    await page.keyboard.press("Tab");
    assert.equal(await button(page, "本机存储与安全清理").evaluate((el) => el === document.activeElement), true);
    await button(page, "检查这台设备").click();
    assert.equal(await page.locator("#device-check dd").count(), 6);
    await button(page, "检查这台设备").click();

    // Simulate QuotaExceededError when preparing cet4 -> auto-expands restricted guidance
    await page.getByLabel("离线词书", { exact: true }).selectOption("cet4");
    await page.evaluate(() => {
      const orig = Storage.prototype.setItem;
      window.__restoreSetItem = () => {
        Storage.prototype.setItem = orig;
        delete window.__restoreSetItem;
      };
      Storage.prototype.setItem = function (key, value) {
        if (String(key).startsWith("lexi-offline-book-v1:")) {
          throw new DOMException("Simulated quota full", "QuotaExceededError");
        }
        return orig.apply(this, arguments);
      };
    });
    await button(page, "准备离线学习").click();
    const quotaRegion = page.locator("#offline-quota-guard");
    await quotaRegion.getByText("状态：存储受限", { exact: true }).waitFor();
    await page.evaluate(() => window.__restoreSetItem?.());

    // Keep /wordbooks#offline open; answer offline in a second tab via SW offline fallback
    await context.setOffline(true);
    const practice = await context.newPage();
    try {
      await practice.goto("/app");
      await practice.locator(".row").filter({ hasText: "职场沟通" }).getByRole("button", { name: "开始练习" }).click();
      await practice.locator(".choice").first().click();
      await practice.waitForFunction(() => Object.keys(localStorage).some((k) => k.startsWith("lexi-pending-v1:")));
    } finally {
      await practice.close();
    }

    // Verify pending protection alert, capture 390/1280 quota screenshots, and remove daily safely
    await quotaRegion.getByText(/请勿清除站点数据，先联网确认待同步记录归零/).waitFor();
    await quotaRegion.getByText(/1 条 ·/).waitFor();
    await quotaRegion.scrollIntoViewIfNeeded();
    await settleAndCapture(page, 390, 844, "v018-quota-390.png");
    await quotaRegion.scrollIntoViewIfNeeded();
    await settleAndCapture(page, 1280, 900, "v018-quota-1280.png");

    page.once("dialog", (dialog) => dialog.accept());
    await quotaRegion.getByRole("button", { name: "移除副本 · 日常核心", exact: true }).click();
    await quotaRegion.getByText(/已移除《日常核心》的本机副本/).waitFor();
    await quotaRegion.getByText(/1 条 ·/).waitFor();

    // Reconnect and sync queued operation before restore preview step
    await context.setOffline(false);
    await page.waitForFunction(() => !Object.keys(localStorage).some((k) => k.startsWith("lexi-pending-v1:")));
    await synced(page);

    // 4. Window A integration: export snapshot -> make 1 progress change -> read-only restore preview
    await page.goto("/account");
    const [dl] = await Promise.all([page.waitForEvent("download"), button(page, "导出学习数据").click()]);
    const exportedPath = await dl.path();
    const exportedJson = JSON.parse(await readFile(exportedPath, "utf8"));

    // Create a post-export difference on current account
    await page.goto("/words/resilient");
    await button(page, "收藏 resilient").click();
    await button(page, "取消收藏 resilient").waitFor();
    await synced(page);

    // Go to /account/check-export -> "恢复预检"
    await page.goto("/account/check-export");
    await synced(page);
    await button(page, "恢复预检").waitFor();
    const preRemote = await (await context.request.get("/api/account/export")).json();
    const preLocalDigest = digest(await page.evaluate(() =>
      Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));

    await button(page, "恢复预检").click();
    await page.getByLabel("选择待预检备份 JSON 文件").setInputFiles(exportedPath);
    const restoreRegion = page.getByRole("region", { name: "恢复预检结果" });
    await restoreRegion.waitFor();
    await restoreRegion.getByText(/仅本机只读预检，当前不执行导入或覆盖/).waitFor();
    await restoreRegion.getByRole("button", { name: "仅当前", exact: true }).click();
    await restoreRegion.getByText(/resilient/).first().waitFor();
    await restoreRegion.getByRole("button", { name: "全部", exact: true }).click();
    await restoreRegion.scrollIntoViewIfNeeded();
    await settleAndCapture(page, 390, 844, "v018-restore-390.png");
    await restoreRegion.scrollIntoViewIfNeeded();
    await settleAndCapture(page, 1280, 900, "v018-restore-1280.png");

    // Verify ZERO writes during restore preview
    const postRemote = await (await context.request.get("/api/account/export")).json();
    const postLocalDigest = digest(await page.evaluate(() =>
      Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));
    assert.equal(postRemote.revision, preRemote.revision);
    assert.equal(digest(postRemote.progress), digest(preRemote.progress));
    assert.equal(postLocalDigest, preLocalDigest);

    // Verify wrong-account export is rejected with zero summary exposure, then sign out clears preview
    const fakeOtherExport = {
      ...exportedJson,
      account: { id: randomUUID(), username: "other_user", displayName: "他人" },
    };
    await page.getByLabel("选择待预检备份 JSON 文件").setInputFiles({
      name: "other.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(fakeOtherExport)),
    });
    await page.getByRole("alert").filter({ hasText: "此文件不属于当前登录账号" }).waitFor();
    assert.equal(await restoreRegion.count(), 0);

    await page.goto("/account");
    await button(page, "退出登录").click();
    await button(page, "已有账号").waitFor();
    await page.goto("/account/check-export");
    await page.getByRole("alert").filter({ hasText: "请先登录账号" }).waitFor();

    console.log("PASS 0.18.0 joint integration: mobile shortcuts/CTA, quota guard, restore preview zero-write & auth clearing");
  } finally {
    await context.close();
  }

  assert.deepEqual(errors, [], `Unexpected pageerror(s): ${errors.join("; ")}`);
} finally {
  await browser.close();
}
