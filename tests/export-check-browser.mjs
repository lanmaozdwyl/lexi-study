// Run against this task's isolated production build and disposable database.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_PWA_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.ok(origin.port && !["3000", "3462", "3471", "3847", "41981", "41983", "41984", "41985"].includes(origin.port));
assert.equal(origin.origin, process.env.LEXI_APP_ORIGIN);
assert.ok(process.env.LEXI_DATA_DIR?.startsWith("/tmp/lexi-export-check."));
assert.ok(process.env.LEXI_EXPORT_CHECK_ROOT?.startsWith("/tmp/lexi-export-check."));
const screenshotRoot = resolve(process.env.LEXI_EXPORT_CHECK_ROOT, "screenshots");
await mkdir(screenshotRoot, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const context = await browser.newContext({
  acceptDownloads: true,
  viewport: { width: 1280, height: 900 },
  hasTouch: true,
  deviceScaleFactor: 1,
});
context.setDefaultTimeout(10_000);
const requests = [];
const pageErrors = [];
const downloads = [];
context.on("request", (request) => requests.push({ url: request.url(), method: request.method(), body: request.postData() ?? "" }));
context.on("page", (page) => page.on("pageerror", (error) => pageErrors.push(error.message)));
const page = await context.newPage();
const accountPage = await context.newPage();
const fileInput = page.locator('input[type="file"]');
const clearButton = page.getByRole("button", { name: "清除检查结果", exact: true });
const resultHeading = page.getByRole("heading", { name: "文件结构可识别", exact: true });
const username = "export_" + randomUUID().slice(0, 8);
const password = randomUUID();
let firstExport;

function wordRecord({ mistaken = false, dueAt = "2020-01-01T00:00:00.000Z", attempts = 2, correct = 1 } = {}) {
  return { attempts, correct, stage: 0, dueAt, lastAnsweredAt: "2026-12-01T00:00:00.000Z", mistaken };
}

function richCopy(copy, revision, marker = "LOCAL_PRIVATE_EXPORT_SENTINEL") {
  const progress = structuredClone(copy.progress);
  progress.words = {
    fixture_due: wordRecord({ mistaken: true }),
    fixture_future: wordRecord({ mistaken: false, dueAt: "2035-01-01T00:00:00.000Z", attempts: 1, correct: 1 }),
  };
  progress.activity = { "2026-12-01": ["fixture_due"], "2026-12-02": ["fixture_future"] };
  progress.customBooks = [{
    id: "fixture-book", name: marker, subtitle: "synthetic", wordIds: ["fixture-word"],
    category: "自定义", tint: "mint", mark: "+", source: "local fixture",
    importedAt: "2026-12-01T00:00:00.000Z",
    words: [{
      id: "fixture-word", word: "synthetic", phonetic: "", partOfSpeech: "noun", meaning: marker,
      context: "Synthetic local test content.", prompt: "synthetic", choices: [marker, "record", "second", "third"],
      answerIndex: 0, explanation: marker, unit: "test",
    }],
  }];
  progress.bookMetadata = { "fixture-book": { archived: true, archivedAt: "2026-12-03T00:00:00.000Z" } };
  progress.studyPlan = { newLimit: 10, reviewLimit: 5, order: "review-first", strategy: "due", updatedAt: "2026-12-01T00:00:00.000Z" };
  progress.spelling = {
    enabled: true,
    updatedAt: "2026-12-01T00:00:00.000Z",
    words: { fixture_due: {
      first: { correct: 0, wrong: 1, corrected: 0, shown: 0, shownAfterWrong: 0 },
      retry: { correct: 1, wrong: 0, corrected: 0, shown: 0, shownAfterWrong: 0 },
      lastAt: "2026-12-02T00:00:00.000Z", lastOutcome: "correct", lastRetry: true,
    } },
  };
  progress.wordCollection = { fixture_due: { favorite: { value: true, at: "2026-12-02T00:00:00.000Z" } } };
  return { ...copy, revision, progress };
}

async function choose(bytes, name = "local-export.json", mimeType = "application/json") {
  await fileInput.setInputFiles({ name, mimeType, buffer: Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes) });
}

async function remoteSnapshot(target = page) {
  return target.evaluate(async () => {
    const remote = await (await fetch("/api/account", { cache: "no-store" })).json();
    const storage = Object.keys(localStorage).sort().map((key) => [key, localStorage.getItem(key)]);
    const queue = storage.filter(([key]) => key.startsWith("lexi-pending-v1:")).map(([key]) => key);
    return { remote, storage, queue };
  });
}

async function waitForInputEnabled() {
  await page.waitForFunction(() => {
    const input = document.querySelector('input[type="file"]');
    return input && !input.disabled;
  });
}

async function count(label) {
  return page.locator(`[data-count-label="${label}"] strong`).textContent();
}

try {
  await page.goto(origin.origin + "/account");
  await page.getByLabel("学习昵称").fill("本机导出检查");
  await page.getByRole("textbox", { name: "用户名", exact: true }).fill(username);
  await page.getByLabel("密码", { exact: true }).fill(password);
  await page.getByRole("checkbox", { name: "一并保存本机学习记录、计划、生词本和拼写记录" }).uncheck();
  await page.getByRole("button", { name: "创建账号并开始同步", exact: true }).click();
  await page.getByRole("button", { name: "导出学习数据", exact: true }).waitFor();

  const [firstDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "导出学习数据", exact: true }).click(),
  ]);
  downloads.push(firstDownload);
  firstExport = JSON.parse(await readFile(await firstDownload.path(), "utf8"));
  assert.equal(firstExport.account.username, username);

  await page.goto(origin.origin + "/account/check-export");
  await waitForInputEnabled();
  const baseline = await remoteSnapshot();
  assert.equal(baseline.remote.revision, firstExport.revision);
  assert.deepEqual(baseline.remote.progress, firstExport.progress);

  let requestStart = requests.length;
  await choose(await readFile(await firstDownload.path()));
  await resultHeading.waitFor();
  assert.equal(await count("自定义词书"), "0");
  assert.equal(await count("历史词数"), "0");
  assert.equal(await count("待巩固词数"), "0");
  assert.match(await page.locator("body").innerText(), /学习计划字段\s+未提供/);
  const emptyAfter = await remoteSnapshot();
  assert.equal(emptyAfter.remote.revision, baseline.remote.revision);
  assert.deepEqual(emptyAfter.remote.progress, baseline.remote.progress);
  assert.deepEqual(emptyAfter.queue, baseline.queue);
  assert.deepEqual(emptyAfter.storage, baseline.storage);
  await page.waitForTimeout(100);
  assert.ok(!requests.slice(requestStart).some((request) => request.body.includes("LOCAL_PRIVATE_EXPORT_SENTINEL")));
  console.log("PASS real temporary-account JSON download, empty record summary, and unchanged revision/progress/queue/storage");

  const rich = richCopy(firstExport, firstExport.revision + 41);
  const marker = "LOCAL_PRIVATE_EXPORT_SENTINEL";
  requestStart = requests.length;
  await choose(JSON.stringify(rich));
  await resultHeading.waitFor();
  assert.equal(await count("自定义词书"), "1");
  assert.equal(await count("其中已归档"), "1");
  assert.equal(await count("历史词数"), "2");
  assert.equal(await count("历史日期"), "2");
  assert.equal(await count("待巩固词数"), "1");
  assert.equal(await count("已到期复习词数"), "1");
  assert.match(await page.locator("body").innerText(), /学习计划字段\s+存在/);
  assert.match(await page.locator("body").innerText(), /拼写记录字段\s+存在/);
  assert.equal(await page.getByText(marker, { exact: false }).count(), 0, "Private wordbook contents must not be shown");
  await page.waitForTimeout(100);
  assert.ok(!requests.slice(requestStart).some((request) => request.body.includes(marker)));

  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 920 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Horizontal overflow at ${width}px`);
    await page.screenshot({ path: resolve(screenshotRoot, `check-export-${width}.png`), fullPage: true, animations: "disabled" });
  }
  console.log("PASS valid file counts, archive state, plan/spelling presence, private content hidden, 320/390/1280px screenshots");

  const oldCopy = structuredClone(firstExport);
  delete oldCopy.progress.wordCollection;
  delete oldCopy.progress.studyPlan;
  delete oldCopy.progress.spelling;
  await choose(JSON.stringify(oldCopy));
  await resultHeading.waitFor();
  assert.match(await page.locator("body").innerText(), /学习计划字段\s+未提供/);
  assert.match(await page.locator("body").innerText(), /拼写记录字段\s+未提供/);

  const mismatch = richCopy(firstExport, firstExport.revision, marker);
  mismatch.account = { ...mismatch.account, id: "another-temporary-account" };
  mismatch.progress = { privateContents: marker };
  await choose(JSON.stringify(mismatch));
  await page.getByRole("alert").filter({ hasText: "不属于当前登录账号" }).waitFor();
  assert.equal(await resultHeading.count(), 0);
  assert.equal(await page.getByText(marker, { exact: false }).count(), 0);

  const unsupported = structuredClone(firstExport);
  unsupported.schemaVersion = 99;
  await choose(JSON.stringify(unsupported));
  await page.getByRole("alert").filter({ hasText: "不支持此导出格式版本" }).waitFor();
  const missing = structuredClone(firstExport);
  delete missing.progress.activeWordbook;
  await choose(JSON.stringify(missing));
  await page.getByRole("alert").filter({ hasText: "必需的进度字段缺失" }).waitFor();
  const wrongType = structuredClone(firstExport);
  wrongType.progress.words.allocate = "bad";
  await choose(JSON.stringify(wrongType));
  await page.getByRole("alert").filter({ hasText: "历史记录中有字段缺失" }).waitFor();
  await choose("not json", "damaged.json");
  await page.getByRole("alert").filter({ hasText: "不是有效的 JSON" }).waitFor();
  await choose(Buffer.from([0x7b, 0x22, 0x61, 0x22, 0x3a, 0xff, 0x7d]), "bad-utf8.json");
  await page.getByRole("alert").filter({ hasText: "不是有效的 UTF-8" }).waitFor();
  await choose(Buffer.alloc(10 * 1024 * 1024 + 1, 0x20), "oversize.json");
  await page.getByRole("alert").filter({ hasText: "文件超过 10 MiB" }).waitFor();

  const inconsistent = richCopy(firstExport, firstExport.revision + 42);
  inconsistent.progress.words.fixture_due.correct = 7;
  inconsistent.progress.activity["2026-12-03"] = ["missing-history-id", "fixture_future", "fixture_future"];
  await choose(JSON.stringify(inconsistent));
  await resultHeading.waitFor();
  await page.getByText("发现需要留意的计数差异").waitFor();
  assert.ok(await page.getByRole("status").filter({ hasText: "发现需要留意的计数差异" }).innerText().then((text) => text.includes("不一致")));
  console.log("PASS old optional fields, account mismatch, unknown version, missing and mistyped fields, invalid JSON/UTF-8, size ceiling, inconsistent counts");

  // Two overlapping reads resolve out of order. The newest selection wins.
  await page.evaluate(() => {
    const original = File.prototype.arrayBuffer;
    Object.defineProperty(window, "__exportReadGates", { value: [], configurable: true });
    Object.defineProperty(window, "__exportOriginalArrayBuffer", { value: original, configurable: true });
    File.prototype.arrayBuffer = function () { return new Promise((resolve) => window.__exportReadGates.push(async () => resolve(await Reflect.apply(original, this, [])))); };
  });
  const olderRead = richCopy(firstExport, firstExport.revision + 50);
  const newerRead = richCopy(firstExport, firstExport.revision + 51);
  await choose(JSON.stringify(olderRead), "first-choice.json");
  await page.waitForFunction(() => window.__exportReadGates?.length === 1);
  await page.getByRole("status").filter({ hasText: "正在本机读取" }).waitFor();
  await choose(JSON.stringify(newerRead), "second-choice.json");
  await page.waitForFunction(() => window.__exportReadGates?.length === 2);
  await page.evaluate(() => window.__exportReadGates[0]());
  await delay(50);
  assert.equal(await resultHeading.count(), 0);
  await page.evaluate(() => window.__exportReadGates[1]());
  await resultHeading.waitFor();
  assert.equal(await page.locator("dd").filter({ hasText: String(newerRead.revision) }).count(), 1);

  const clearedRead = richCopy(firstExport, firstExport.revision + 52);
  await choose(JSON.stringify(clearedRead), "clear-pending.json");
  await page.waitForFunction(() => window.__exportReadGates?.length === 3);
  await clearButton.click();
  await page.evaluate(() => window.__exportReadGates[2]());
  await delay(50);
  assert.equal(await resultHeading.count(), 0);
  await page.evaluate(() => {
    File.prototype.arrayBuffer = window.__exportOriginalArrayBuffer;
    delete window.__exportReadGates;
    delete window.__exportOriginalArrayBuffer;
  });
  console.log("PASS out-of-order async file reads and clear-during-read discard stale results");

  await choose(JSON.stringify(rich));
  await resultHeading.waitFor();
  await fileInput.focus();
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.textContent?.includes("清除检查结果")), true);
  await page.keyboard.press("Enter");
  assert.equal(await resultHeading.count(), 0);
  await choose(JSON.stringify(rich));
  await resultHeading.waitFor();
  await clearButton.tap();
  assert.equal(await resultHeading.count(), 0);
  console.log("PASS keyboard focus/Enter and touch clear control");

  await choose(JSON.stringify(rich));
  await resultHeading.waitFor();
  await page.getByRole("link", { name: "返回账号页" }).click();
  await page.getByRole("link", { name: "检查本地导出文件" }).waitFor();
  await page.goBack();
  await page.waitForURL("**/account/check-export");
  await waitForInputEnabled();
  assert.equal(await resultHeading.count(), 0, "Navigating away and back must discard the prior result");

  // Sign out in a second tab. The open checker must immediately discard its view.
  await choose(JSON.stringify(rich));
  await resultHeading.waitFor();
  await accountPage.goto(origin.origin + "/account");
  await accountPage.getByRole("button", { name: "退出登录", exact: true }).click();
  await page.waitForFunction(() => document.querySelector('input[type="file"]')?.disabled === true);
  assert.equal(await resultHeading.count(), 0);
  await accountPage.getByLabel("学习昵称").fill("第二个虚构账号");
  await accountPage.getByRole("textbox", { name: "用户名", exact: true }).fill("export_" + randomUUID().slice(0, 8));
  await accountPage.getByLabel("密码", { exact: true }).fill(randomUUID());
  await accountPage.getByRole("checkbox", { name: "一并保存本机学习记录、计划、生词本和拼写记录" }).uncheck();
  await accountPage.getByRole("button", { name: "创建账号并开始同步", exact: true }).click();
  await waitForInputEnabled();
  assert.equal(await resultHeading.count(), 0, "Switching accounts must not retain the old result");
  await choose(await readFile(await firstDownload.path()));
  await page.getByRole("alert").filter({ hasText: "不属于当前登录账号" }).waitFor();
  assert.equal(await resultHeading.count(), 0);

  const [secondDownload] = await Promise.all([
    accountPage.waitForEvent("download"),
    accountPage.getByRole("button", { name: "导出学习数据", exact: true }).click(),
  ]);
  downloads.push(secondDownload);
  await choose(await readFile(await secondDownload.path()));
  await resultHeading.waitFor();

  await page.route("**/api/account", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ account: null }) });
    } else await route.continue();
  });
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.getByRole("alert").filter({ hasText: "登录已过期" }).waitFor();
  assert.equal(await resultHeading.count(), 0, "Session expiration must clear the summary");
  await page.unroute("**/api/account");
  console.log("PASS navigation, sign-out, account switch, mismatched account, and expired-session cleanup");

  assert.ok(requests.every((request) => new URL(request.url).origin === origin.origin), "The page made an external request");
  assert.ok(!requests.some((request) => request.body.includes("LOCAL_PRIVATE_EXPORT_SENTINEL")), "File contents were sent in a request");
  assert.deepEqual(pageErrors, []);
  console.log("PASS no external requests, no file-content request body, no browser runtime errors", browser.version());
  console.log("SCREENSHOTS", JSON.stringify([320, 390, 1280].map((width) => resolve(screenshotRoot, `check-export-${width}.png`))));
} finally {
  await context.close();
  await browser.close();
}
