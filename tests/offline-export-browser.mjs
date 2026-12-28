// Run against an isolated local production build with a disposable database.
// Setup and scope: docs/parallel/integration.md. Uses the PWA test runtime.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const url = new URL(process.env.LEXI_PWA_ORIGIN);
assert.equal(url.hostname, "127.0.0.1");
assert.ok(url.port && !["3000", "3462", "3471", "3847", "3404"].includes(url.port));
assert.equal(url.origin, process.env.LEXI_APP_ORIGIN);
assert.ok(process.env.LEXI_DATA_DIR && process.env.LEXI_DATA_DIR.startsWith("/tmp/lexi-"));
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 390, height: 844 } });
context.setDefaultTimeout(10000);
const errors = [];
context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
const account = await context.newPage();
const button = (page, name) => page.getByRole("button", { name, exact: true });
const download = button(account, "导出学习数据");
const files = [];
account.on("download", file => files.push(file));
const pending = () => account.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("lexi-pending-v1:")).length);
const snapshot = () => account.evaluate(async () => (await fetch("/api/progress", { cache: "no-store" })).json());
const username = "coord_" + randomUUID().slice(0, 8);
const label = "协调测试词书";
async function until(test, description) {
  for (let i = 0; i < 120; i++) {
    if (await test()) return;
    await delay(75);
  }
  assert.fail(description);
}
async function checkInterruptedDownload(duringDownload) {
  const count = files.length;
  let unpause;
  const resume = new Promise(resolve => { unpause = resolve; });
  let held = false;
  await account.route("**/api/account/export", async route => {
    const response = await route.fetch();
    held = true;
    await resume;
    await route.fulfill({ response });
  }, { times: 1 });
  try {
    await download.click();
    await until(() => held, "No export response to hold");
    await duringDownload();
  } finally { unpause(); }
  await account.locator(".auth-error").filter({ hasText: /已变化|已切换|同步|登录/ }).waitFor();
  assert.equal(files.length, count, "A stale download escaped the final state check");
}
async function compareFile() {
  await until(() => download.isEnabled(), "Export did not become ready");
  const [file] = await Promise.all([account.waitForEvent("download"), download.click()]);
  const raw = await readFile(await file.path(), "utf8");
  const copy = JSON.parse(raw);
  const current = await snapshot();
  assert.equal(copy.schemaVersion, 1);
  assert.equal(copy.exportedAt, new Date(copy.exportedAt).toISOString());
  assert.equal(file.suggestedFilename(), "lexi-study-export-" + copy.exportedAt.replace(/[:.]/g, "-") + ".json");
  assert.deepEqual(Object.keys(copy).sort(), ["account", "exportedAt", "progress", "revision", "schemaVersion"]);
  assert.deepEqual(Object.keys(copy.account).sort(), ["displayName", "id", "username"]);
  assert.equal(copy.account.username, username);
  assert.equal(copy.account.id, current.account.id);
  assert.equal(copy.revision, current.revision);
  assert.deepEqual(copy.progress, current.progress);
  assert.equal(copy.progress.customBooks[0].name, label);
  assert.equal(copy.progress.customBooks[0].words.length, 12);
  return copy;
}
try {
  await account.goto(url.origin + "/account");
  assert.equal(await download.count(), 0);
  await account.getByLabel("学习昵称").fill("临时验收");
  await account.getByRole("textbox", { name: "用户名", exact: true }).fill(username);
  await account.getByLabel("密码", { exact: true }).fill(randomUUID());
  await button(account, "创建账号并开始同步").click();
  await download.waitFor();
  const study = await context.newPage();
  await study.goto(url.origin + "/wordbooks/import");
  await study.getByLabel("选择 CSV 或 TSV 词表").setInputFiles(resolve("public/templates/wordbook-template.csv"));
  await study.getByLabel("词书名称").fill(label);
  await study.getByLabel("内容来源").fill("项目模板");
  await study.getByRole("checkbox").check();
  await button(study, "生成词书并设为当前").click();
  await study.getByText("已加入我的词书").waitFor();
  await until(async () => await pending() === 0 && (await snapshot()).progress.customBooks?.length === 1, "Import was not saved");
  const imported = (await snapshot()).progress.customBooks[0];
  const firstWord = imported.wordIds[0];
  await study.goto(url.origin + "/wordbooks");
  await study.getByRole("link", { name: "离线包管理", exact: true }).click();
  await study.waitForURL(url.origin + "/account#offline");
  assert.equal(await study.getByLabel("离线词书", { exact: true }).inputValue(), imported.id);
  await button(study, "准备离线学习").click();
  await button(study, "移除离线副本").waitFor();
  await study.getByRole("link", { name: "打开离线练习 · " + label, exact: true }).waitFor();
  for (const width of [320, 390, 1280]) {
    await account.setViewportSize({ width, height: 920 });
    assert.ok(await account.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Account layout overflows at " + width);
  }
  await context.setOffline(true);
  await study.goto(url.origin + "/app");
  await button(study, "开始练习").click();
  await study.locator(".choice").first().click();
  await button(study, "下一题").waitFor();
  await study.reload();
  await study.getByRole("heading", { name: "curious", exact: true }).waitFor();
  await until(async () => await pending() === 1, "Expected one pending answer");
  if (await download.isEnabled()) {
    await download.click();
    await account.locator(".auth-error").filter({ hasText: /离线|网络|同步/ }).waitFor();
  } else {
    await account.getByText(/请恢复连接.*再导出/).waitFor();
  }
  assert.equal(files.length, 0);
  assert.equal(await pending(), 1);
  console.log("PASS offline download blocked, answer retained, account fits 320/390/1280px");
  let posts = 0;
  context.on("request", request => {
    if (request.method() === "POST" && request.url() === url.origin + "/api/progress") posts++;
  });
  await context.setOffline(false);
  await until(async () => await pending() === 0 && await download.isEnabled(), "Pending answer did not sync");
  const first = await compareFile();
  assert.equal(first.progress.words[firstWord].attempts, 1);
  assert.equal(posts, 1);
  console.log("PASS real JSON download includes the 12-word import and exactly one attempt, matching server revision and progress", { posts });
  // Hold the response after the server took its snapshot. A second tab
  // submits the next answer before the first tab can save that snapshot.
  await checkInterruptedDownload(async () => {
    await study.locator(".choice").first().click();
    await until(async () => (await snapshot()).revision > first.revision && await pending() === 0, "Second answer did not sync");
  });
  const second = await compareFile();
  assert.equal(second.progress.words[firstWord].attempts, 1);
  assert.equal(second.progress.words[second.progress.customBooks[0].wordIds[1]].attempts, 1);
  assert.equal(second.revision, first.revision + 1);
  assert.equal(posts, 2);
  const cached = await account.evaluate(async () => {
    const result = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const req of await cache.keys()) result.push(new URL(req.url).pathname);
    }
    return result;
  });
  assert.equal(cached.length, 7);
  assert.ok(!cached.some(path => path.startsWith("/api") || path.startsWith("/account")));
  console.log("PASS in-flight stale file rejected, retry includes both answers once, public-only cache");
  // Confirm the original tab cannot save a response that arrives after
  // a logout from a different tab, even if the server already sent it.
  await study.goto(url.origin + "/account");
  await button(study, "退出登录").waitFor();
  await checkInterruptedDownload(async () => {
    await button(study, "退出登录").click();
    await button(study, "创建账号并开始同步").waitFor();
    // The submit button still says "正在处理…" while the export is held.
    await account.getByLabel("学习昵称").waitFor();
  });
  console.log("PASS cross-tab logout discards an in-flight download");
  await button(account, "创建账号并开始同步").waitFor();
  assert.equal(await download.count(), 0);
  assert.deepEqual(errors, []);
  console.log("PASS export hidden on logout", browser.version());
} finally {
  await context.close();
  await browser.close();
}
