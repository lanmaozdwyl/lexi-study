// Run against an isolated production build with a disposable database.
// Uses the same external Playwright and Chrome as tests/pwa-browser.mjs.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { setTimeout as pause } from "node:timers/promises";
import { join } from "node:path";
import { readFile } from "node:fs/promises";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const base = new URL(process.env.LEXI_PWA_ORIGIN);
assert.ok(["localhost", "127.0.0.1"].includes(base.hostname) && base.port && base.port !== "3000");
const origin = base.origin;
const browser = await chromium.launch({ headless: true, executablePath: process.env.LEXI_PWA_CHROME });
const context = await browser.newContext({ viewport: { width: 1280, height: 920 } });
context.setDefaultTimeout(8000);
const errors = [];
context.on("page", (tab) => tab.on("pageerror", (error) => errors.push(error.message)));
const password = randomUUID();
const custom = "仅甲可见 <b>私人练习</b>";
let page = await context.newPage();
const button = (name) => page.getByRole("button", { name, exact: true });
const goto = (path) => page.goto(origin + path);
const pending = () => page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("lexi-pending-v1:")).length);
const server = () => page.evaluate(async () => (await (await fetch("/api/progress", { cache: "no-store" })).json()).progress);
const narrow = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
async function capture(file) {
  if (process.env.LEXI_TEST_OUTPUT) await page.screenshot({ path: join(process.env.LEXI_TEST_OUTPUT, file) });
}
async function signup() {
  await goto("/account");
  await page.getByLabel("学习昵称").fill("离线临时测试");
  await page.getByRole("textbox", { name: "用户名", exact: true }).fill("test_" + randomUUID().slice(0, 8));
  await page.getByLabel("密码", { exact: true }).fill(password);
  await button("创建账号并开始同步").click();
  await button("退出登录").waitFor();
}
async function waitForSync() {
  for (let i = 0; i < 100; i++) {
    if (await pending() === 0) return;
    await pause(50);
  }
  assert.fail("Pending operations did not drain");
}
async function failWrites(prefix) {
  await page.evaluate((prefix) => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith(prefix)) throw new DOMException("test quota", "QuotaExceededError");
      return set.call(this, key, value);
    };
  }, prefix);
}
async function checkCache() {
  const result = await page.evaluate(async () => {
    const all = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const key of await cache.keys()) {
        const url = new URL(key.url);
        all.push({ path: url.pathname + url.search, text: url.pathname.endsWith(".png") ? "" : await (await cache.match(key)).text() });
      }
    }
    return all;
  });
  assert.deepEqual(result.map((entry) => entry.path).sort(), ["/offline.html", "/offline-study.js", "/offline-store.js",
    "/icons/apple-touch-icon.png", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png"].sort());
  assert.ok(result.every(({ text }) => !text.includes(custom) && !text.includes("离线临时测试")));
  assert.ok(await page.evaluate((secret) => !JSON.stringify(localStorage).includes(secret), password));
}

try {
  await goto("/account");
  await page.getByText(/游客可以在已打开的页面练习/).waitFor();
  await signup();
  await goto("/wordbooks/import");
  await page.getByLabel("选择 CSV 或 TSV 词表").setInputFiles(new URL("../public/templates/wordbook-template.csv", import.meta.url).pathname);
  await page.getByLabel("词书名称").fill(custom);
  await page.getByLabel("内容来源").fill("自测模板");
  await page.getByRole("checkbox").check();
  await button("生成词书并设为当前").click();
  await page.getByText("已加入我的词书").waitFor();
  await waitForSync();
  await goto("/account");
  const selector = () => page.getByLabel("离线词书", { exact: true });
  await selector().waitFor();
  const bookId = await selector().inputValue();
  assert.notEqual(bookId, "official-cet4");
  await failWrites("lexi-offline-book-v1:");
  await button("准备离线学习").click();
  await page.getByText(/存储失败/).waitFor();
  assert.equal(await button("移除离线副本").count(), 0);
  await page.reload();
  await button("准备离线学习").click();
  await button("移除离线副本").waitFor();
  await capture("prepared.png");
  await selector().selectOption("official-cet4");
  await button("准备离线学习").click();
  await button("移除离线副本").waitFor();
  await page.setViewportSize({ width: 320, height: 800 });
  await narrow();
  await capture("library.png");
  await checkCache();
  console.log("PASS guest guidance, custom import, visible quota failure, two prepared books, public-only cache");

  await page.close();
  await context.setOffline(true);
  page = await context.newPage();
  await page.setViewportSize({ width: 320, height: 820 });
  await goto("/app");
  await page.getByText(custom).waitFor();
  assert.equal(await page.locator("#practice b").count(), 0);
  await narrow();
  const row = page.locator(".row").filter({ hasText: custom });
  await row.getByRole("button", { name: "开始练习" }).click();
  await page.getByRole("heading", { name: "adapt", exact: true }).waitFor();
  await failWrites("lexi-pending-v1:");
  await page.locator(".choice").first().click();
  await page.getByText(/本题未保存/).waitFor();
  assert.equal(await pending(), 0);
  await page.reload();
  await page.getByRole("heading", { name: "adapt", exact: true }).waitFor();
  await page.locator(".choice").filter({ hasText: "适应" }).click();
  await button("下一题").waitFor();
  assert.equal(await pending(), 1);
  await page.getByText("离线 · 1 条待同步").waitFor();
  await narrow();
  await capture("feedback.png");
  await page.reload();
  await page.getByRole("heading", { name: "curious", exact: true }).waitFor();
  assert.equal(await pending(), 1);
  await goto("/study");
  await row.getByRole("button", { name: "继续练习" }).click();
  await page.getByRole("heading", { name: "curious", exact: true }).waitFor();
  await page.locator(".choice").first().click();
  assert.equal(await pending(), 2);
  await button("← 已准备的词书").click();
  page.once("dialog", (dialog) => dialog.accept());
  await row.getByRole("button", { name: "移除" }).click();
  await row.waitFor({ state: "hidden" });
  assert.equal(await pending(), 2);
  await page.reload();
  await page.getByText("大学英语四级").waitFor();
  assert.equal(await page.getByText(custom).count(), 0);
  console.log("PASS cold tab, offline navigation, quota failure, choice persisted, resume after reload, removal preserves two answers");

  let uploads = 0;
  page.on("request", (request) => {
    if (request.url() === origin + "/api/progress" && request.method() === "POST") uploads++;
  });
  await context.setOffline(false);
  await waitForSync();
  await page.getByText("在线 · 0 条待同步").waitFor();
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await page.getByText(/答题记录已同步/).waitFor();
  const progress = await server();
  const words = progress.customBooks.find((book) => book.id === bookId).wordIds;
  assert.equal(progress.words[words[0]].attempts, 1);
  assert.equal(progress.words[words[0]].correct, 1);
  assert.equal(progress.words[words[1]].attempts, 1);
  assert.equal(uploads, 1);
  await checkCache();
  console.log("PASS standalone reconnect, one POST for two answers, one attempt each after repeat online event");

  // A normal tab and an offline round share the same pending operations.
  const normal = await context.newPage();
  await normal.goto(origin + "/app");
  await normal.getByText("已同步", { exact: true }).waitFor();
  const beforeConcurrentKeys = new Set(Object.keys((await server()).words));
  await context.setOffline(true);
  await button("开始练习").click();
  await page.locator(".choice").first().click();
  assert.equal(await pending(), 1);
  let concurrentUploads = 0;
  context.on("request", (request) => {
    if (request.url() === origin + "/api/progress" && request.method() === "POST") concurrentUploads++;
  });
  await context.setOffline(false);
  await waitForSync();
  await normal.getByText("已同步", { exact: true }).waitFor();
  const afterConcurrentWords = (await server()).words;
  const addedWordIds = Object.keys(afterConcurrentWords).filter((id) => !beforeConcurrentKeys.has(id));
  assert.equal(addedWordIds.length, 1);
  assert.equal(afterConcurrentWords[addedWordIds[0]].attempts, 1);
  assert.equal(concurrentUploads, 1, "One shared outbox must only be drained once");
  console.log("PASS normal and offline tabs reconnect together without a second POST");
  // Keep the signed-in account page open while a different tab signs out.
  await normal.goto(origin + "/account");
  const download = normal.getByRole("button", { name: "导出学习数据", exact: true });
  await download.waitFor();
  const old = page;
  page = await context.newPage();
  await goto("/account");
  await button("退出登录").click();
  await button("创建账号并开始同步").waitFor();
  await normal.getByLabel("学习昵称").waitFor();
  assert.equal(await download.count(), 0);
  assert.equal(await normal.getByText("记录已与服务器同步", { exact: true }).count(), 0);
  await old.getByText("学习空间已变化").waitFor();
  assert.equal(await old.locator(".choice").count(), 0);
  await context.setOffline(true);
  await goto("/app");
  await page.getByText("尚未登录或登录已过期").waitFor();
  assert.equal(await page.getByText("大学英语四级").count(), 0);
  await context.setOffline(false);
  await signup();
  await download.waitFor();
  const [file] = await Promise.all([normal.waitForEvent("download"), download.click()]);
  const copy = JSON.parse(await readFile(await file.path(), "utf8"));
  assert.deepEqual(copy.progress, await server());
  assert.deepEqual(copy.progress.words, {});
  assert.equal(copy.progress.customBooks, undefined);
  await normal.close();
  console.log("PASS cross-tab logout hides export, new login downloads only the new account");
  await context.setOffline(true);
  await goto("/app");
  await page.getByText("还没有准备词书").waitFor();
  assert.equal(await page.getByText("大学英语四级").count(), 0);
  await checkCache();
  assert.deepEqual(errors, []);
  console.log("PASS sign-out locks old tab, guest and second account have no access to earlier copies", browser.version());
} catch (error) {
  console.error("Browser failures", errors, "current status", await page.locator("#status, #warning, #practice, .auth-error, [aria-label='离线学习']").allInnerTexts());
  throw error;
} finally {
  await context.close();
  await browser.close();
}
