// Isolated loopback production build with a disposable database and temporary accounts.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { mkdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.ok(origin.port && !["3000", "3462", "41932", "41941", "41945", "41961", "41962", "41965"].includes(origin.port));
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/tmp\/lexi-/);
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
const shots = process.env.LEXI_EXPORT_CHECK_SHOTS;
if (shots) await mkdir(shots, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const context = await browser.newContext({
  baseURL: origin.origin, acceptDownloads: true, viewport: { width: 1280, height: 960 }, hasTouch: true,
});
context.setDefaultTimeout(10000);
const marker = "FILE_ONLY_" + randomUUID();
let errors = 0, leaks = 0, writes = 0, extraRequests = 0, downloads = 0;
context.on("page", tab => {
  tab.on("pageerror", () => errors++);
  tab.on("console", msg => { if (msg.text().includes(marker)) leaks++; });
  tab.on("download", () => downloads++);
});
context.on("request", request => {
  const url = new URL(request.url());
  if (url.origin !== origin.origin || request.url().includes(marker) ||
      JSON.stringify(request.headers()).includes(marker) || request.postDataBuffer()?.includes(marker)) leaks++;
  if (request.method() !== "GET") writes++;
  if (url.pathname.startsWith("/api/") && url.pathname !== "/api/account") extraRequests++;
});

const page = await context.newPage();
const other = await context.newPage();
const button = (tab, name) => tab.getByRole("button", { name, exact: true });
const checkLink = tab => tab.getByRole("link", { name: "检查本地导出文件", exact: true });
const input = page.getByLabel("选择个人数据 JSON 文件");
const clear = button(page, "清除检查结果");
const summary = page.getByRole("region", { name: "文件结构可识别" });
const alert = text => page.getByRole("alert").filter({ hasText: text }).waitFor();
const value = label => summary.locator("dt").filter({ hasText: label }).locator("+ dd");
const digest = obj => createHash("sha256").update(JSON.stringify(obj)).digest("hex");
const jsonFile = obj => ({ name: marker + ".json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(obj)) });
const select = async file => {
  await input.setInputFiles(file);
  assert.equal(await input.evaluate(el => el.files.length), 0);
};
const choose = obj => select(jsonFile(obj));
const credentials = () => ({ username: "check_" + randomUUID().slice(0, 8), password: randomUUID() });
const first = credentials();
const second = credentials();

async function account(tab, user, create) {
  await tab.goto("/account");
  if (create) {
    await tab.getByLabel("学习昵称").fill("本机验收");
    await tab.getByRole("checkbox").uncheck();
  } else await button(tab, "已有账号").click();
  await tab.getByLabel("用户名", { exact: true }).fill(user.username);
  await tab.getByLabel("密码", { exact: true }).fill(user.password);
  await button(tab, create ? "创建账号并开始同步" : "登录并同步").click();
  // An expired account still shows the logout button while login is pending.
  await tab.getByLabel("密码", { exact: true }).waitFor({ state: "hidden" });
  await button(tab, "退出登录").waitFor();
  await tab.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
}

async function server() {
  const response = await context.request.get("/api/progress");
  assert.equal(response.status(), 200);
  return response.json();
}

async function download(tab) {
  const [file] = await Promise.all([tab.waitForEvent("download"), button(tab, "导出学习数据").click()]);
  const path = await file.path();
  const copy = JSON.parse(await readFile(path, "utf8"));
  const remote = await server();
  assert.equal(copy.revision, remote.revision);
  assert.equal(digest(copy.progress), digest(remote.progress));
  assert.equal(copy.account.id, remote.account.id);
  return { path, copy };
}

async function addHistory(accountId) {
  const text = await readFile(new URL("../public/templates/wordbook-template.csv", import.meta.url), "utf8");
  const at = "2025-03-10T10:00:00.000Z";
  const book = makeImportedBook("临时归档词书", "词舟模板", previewWordbook(text).words, at);
  const operations = [
    { type: "wordbook-import", book },
    { type: "answer", wordId: book.wordIds[0], choiceIndex: (book.words[0].answerIndex + 1) % 4 },
    { type: "wordbook-update", bookId: book.id, archived: true },
    { type: "answer", wordId: "allocate", choiceIndex: 0 },
    { type: "answer", wordId: "glimpse", choiceIndex: 1, at: "2025-03-11T10:00:00.000Z" },
    { type: "study-plan", plan: { newLimit: 8, reviewLimit: null, order: "review-first", strategy: "priority" } },
    { type: "spelling-attempt", enabled: true },
    { type: "spelling-attempt", wordId: "allocate", outcome: "correct", retry: false, at: "2025-03-12T10:00:00.000Z" },
    { type: "word-collection", field: "familiarity", wordId: "allocate", value: "unmarked" },
  ].map(op => ({ id: randomUUID(), at, timezone: "UTC", ...op }));
  const response = await context.request.post("/api/progress", { headers: { Origin: origin.origin }, data: { accountId, operations } });
  assert.equal(response.status(), 200);
  assert.equal((await response.json()).acknowledged.length, operations.length);
}

// Compare complete serialized values without writing account data into failing assertions or logs.
async function snapshot() {
  const remote = await server();
  const stored = await page.evaluate(async () => {
    const entries = storage => Object.keys(storage).sort().map(key => [key, storage.getItem(key)]);
    const local = entries(localStorage);
    const queue = local.filter(([key]) => key.startsWith("lexi-pending-v1:"));
    const cached = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      cached.push([name, (await cache.keys()).map(req => req.url).sort()]);
    }
    return { local, queue, session: entries(sessionStorage), cached, databases: await indexedDB.databases() };
  });
  return {
    revision: remote.revision, progress: digest(remote.progress), storage: digest(stored),
    queue: digest(stored.queue), pending: stored.queue.length, writes, extraRequests, downloads, leaks,
  };
}

async function checkResult(copy, expected) {
  await summary.waitFor();
  assert.equal(await value("导出格式").textContent(), "schemaVersion 1");
  assert.equal(await value("进度格式").textContent(), "version 2");
  assert.equal(await summary.locator("time").getAttribute("datetime"), copy.exportedAt);
  assert.equal(await value("修订号").textContent(), String(copy.revision));
  for (const [label, answer] of Object.entries(expected)) assert.equal(await value(label).textContent(), String(answer), label);
  assert.equal(await summary.getByRole("status").count(), 0);
  assert.ok(!(await page.locator("body").textContent()).includes(marker));
}

async function fit(width, height, name, result = false) {
  await page.setViewportSize({ width, height });
  await page.evaluate(async () => {
    await document.fonts.ready;
    scrollTo(0, 0);
  });
  if (result) await summary.evaluate(el => {
    el.scrollIntoView({ block: "center" });
    if (innerWidth === 390) scrollBy(0, -46);
  });
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Overflow " + width);
  if (await input.isVisible()) {
    assert.ok((await input.boundingBox()).height >= 44);
    if (await clear.isVisible()) assert.ok((await clear.boundingBox()).height >= 44);
  }
  if (shots) await page.screenshot({ path: join(shots, name + ".png"), animations: "disabled" });
}

// Hold exactly one user-initiated read. Subsequent reads run normally until the delayed one finishes.
async function hold(copy) {
  await page.evaluate(() => {
    const original = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = function () {
      File.prototype.arrayBuffer = original;
      return new Promise(resolve => {
        window.finishRead = async () => resolve(await original.call(this));
      });
    };
  });
  await choose(copy);
  await page.getByText("正在本机读取并检查文件…").waitFor();
  assert.equal(await summary.count(), 0);
}

async function release() {
  await page.evaluate(async () => {
    await window.finishRead();
    delete window.finishRead;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
  });
}

async function back() {
  await page.getByRole("link", { name: "返回账号页" }).click();
  await checkLink(page).waitFor();
  await page.goBack();
  await page.waitForURL("**/account/check-export");
  await input.waitFor();
  assert.equal(await summary.count(), 0);
}

async function expireSession() {
  const response = await context.request.delete("/api/account", { data: {}, headers: { Origin: origin.origin } });
  assert.equal(response.status(), 200);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await alert("登录已过期");
  assert.equal(await input.count(), 0);
  assert.equal(await summary.count(), 0);
}

try {
  await page.goto("/account/check-export");
  await alert("请先登录账号");
  assert.equal(await input.count(), 0);
  await account(page, first, true);
  const empty = await download(page);
  await addHistory(empty.copy.account.id);
  const rich = await download(page);
  assert.equal(rich.copy.progress.customBooks.length, 1);
  assert.equal(Object.keys(rich.copy.progress.words).length, 3);
  await checkLink(page).press("Enter");
  await input.waitFor();
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.active);
  await fit(390, 844, "select-390");
  const baseline = await snapshot();
  assert.equal(baseline.revision, rich.copy.revision);
  assert.equal(baseline.pending, 0);
  await select(empty.path);
  await checkResult(empty.copy, { 自定义词书: 0, 历史词数: 0, 待巩固词数: 0, 学习计划字段: "未提供", 拼写记录字段: "未提供" });
  const [picker] = await Promise.all([page.waitForEvent("filechooser"), input.press("Enter")]);
  await picker.setFiles(rich.path);
  const expected = { 自定义词书: 1, 其中已归档: 1, 历史词数: 3, 学习天数: 2, 待巩固词数: 2, 导出时已到期: 3, 学习计划字段: "存在", 拼写记录字段: "存在" };
  await checkResult(rich.copy, expected);
  await fit(1280, 980, "check-export-1280");
  await fit(390, 844, "check-export-390", true);
  await fit(320, 680, "check-export-320", true);
  await input.focus();
  await page.keyboard.press("Tab");
  assert.ok(await clear.evaluate(el => el === document.activeElement));
  await page.keyboard.press("Enter");
  assert.equal(await summary.count(), 0);
  await select(rich.path);
  await summary.waitFor();
  const [cancel] = await Promise.all([page.waitForEvent("filechooser"), input.press("Enter")]);
  await cancel.setFiles([]);
  assert.equal(await summary.count(), 0);
  const [touch] = await Promise.all([page.waitForEvent("filechooser"), input.tap()]);
  await touch.setFiles(rich.path);
  await checkResult(rich.copy, expected);
  await clear.tap();
  assert.equal(await summary.count(), 0);
  console.log("PASS two real exports (empty and archived), keyboard and touch file choice/clear, 320/390/1280px");

  const local = structuredClone(rich.copy);
  local.progress.customBooks[0].name = marker;
  delete local.progress.wordCollection;
  delete local.progress.studyPlan;
  delete local.progress.spelling;
  await choose(local);
  await checkResult(local, { ...expected, 学习计划字段: "未提供", 拼写记录字段: "未提供" });
  const bad = async (file, message) => {
    await select(file);
    await alert(message);
    assert.equal(await summary.count(), 0);
    assert.ok(!(await page.locator("body").textContent()).includes(marker));
  };
  const missing = structuredClone(local);
  delete missing.progress.activeWordbook;
  await bad(jsonFile(missing), "必需的进度字段缺失");
  await bad(jsonFile({ ...local, schemaVersion: 99 }), "不支持此导出格式版本");
  await bad(jsonFile({ ...local, progress: { version: 99 } }), "不支持此进度版本");
  await bad(jsonFile({ ...local, progress: { ...local.progress, words: { allocate: "bad" } } }), "历史记录中有字段缺失");
  await bad({ ...jsonFile(local), buffer: Buffer.from(marker) }, "不是有效的 JSON");
  await fit(390, 844, "damaged-390");
  await bad({ ...jsonFile(local), buffer: Buffer.from([0xff]) }, "不是有效的 UTF-8");
  await bad({ ...jsonFile(local), buffer: Buffer.alloc(0) }, "文件为空");
  await page.evaluate(() => {
    const original = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = function () {
      if (this.size > 10 * 1024 * 1024) throw new Error("Oversized file was read");
      return original.call(this);
    };
  });
  await bad({ ...jsonFile(local), buffer: Buffer.alloc(10 * 1024 * 1024 + 1) }, "文件超过 10 MiB");
  const inconsistent = structuredClone(local);
  inconsistent.progress.words.allocate.correct = 7;
  inconsistent.progress.activity["2025-05-01"] = ["missing", "missing"];
  await choose(inconsistent);
  await summary.getByText("发现需要留意的计数差异").waitFor();
  assert.equal(await summary.getByRole("listitem").count(), 3);
  await fit(1280, 1050, "warning-1280");
  await page.evaluate(() => {
    const original = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = function () {
      File.prototype.arrayBuffer = original;
      return Promise.reject(new Error(this.name));
    };
  });
  await bad(jsonFile(local), "无法在本机读取此文件");
  await hold(local);
  await select(empty.path);
  await checkResult(empty.copy, { 历史词数: 0 });
  await release();
  await checkResult(empty.copy, { 历史词数: 0 });
  await hold(local);
  await clear.click();
  await release();
  assert.equal(await summary.count(), 0);
  assert.deepEqual(await snapshot(), baseline);
  console.log("PASS old fields, malformed, size, warning, out-of-order/cleared reads, full server/browser state unchanged at revision", baseline.revision);

  await choose(local);
  await summary.waitFor();
  await back();
  await hold(local);
  await back();
  await release();
  assert.equal(await summary.count(), 0);
  await choose(local);
  await summary.waitFor();
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })));
  await clear.waitFor({ state: "hidden" });
  assert.equal(await summary.count(), 0);
  console.log("PASS Next navigation/back with a result and with a read in flight, simulated pagehide");

  // One real answer queued by the study UI. A local file must neither flush nor overwrite it.
  await other.goto("/study/retain");
  await other.locator(".answer-option:visible").first().waitFor();
  await other.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
  await context.setOffline(true);
  // The original answer tries to sync once even when Chrome is offline. Start
  // the inspection interval only after that POST has actually failed.
  const uploadFailed = other.waitForEvent("requestfailed", req =>
    req.method() === "POST" && new URL(req.url()).pathname === "/api/progress");
  await other.locator(".answer-option:visible").first().click();
  await uploadFailed;
  await page.waitForFunction(() => Object.keys(localStorage).some(key => key.startsWith("lexi-pending-v1:")));
  await page.waitForFunction(() => !navigator.onLine);
  const offline = await snapshot();
  assert.equal(offline.pending, 1);
  assert.equal(offline.progress, baseline.progress);
  await choose(local);
  await checkResult(local, { 历史词数: 3 });
  await clear.click();
  assert.deepEqual(await snapshot(), offline);
  await context.setOffline(false);
  await page.waitForFunction(() => !Object.keys(localStorage).some(key => key.startsWith("lexi-pending-v1:")));
  assert.equal((await server()).revision, baseline.revision + 1);
  console.log("PASS one offline answer byte-identical through check, sync after reconnect only", baseline.revision, "->", baseline.revision + 1);

  await other.goto("/account");
  await choose(local);
  await summary.waitFor();
  await button(other, "退出登录").click();
  await alert("请先登录账号");
  assert.equal(await summary.count(), 0);
  await account(other, first, false);
  await input.waitFor();
  assert.equal(await summary.count(), 0);
  await hold(local);
  await button(other, "退出登录").click();
  await alert("请先登录账号");
  await account(other, second, true);
  await input.waitFor();
  await release();
  assert.equal(await summary.count(), 0);
  const next = await download(other);
  const otherBefore = await snapshot();
  await bad(rich.path, "不属于当前登录账号");
  assert.equal(await page.locator("main time").count(), 0);
  const onlineNotice = button(page, "知道了");
  if (await onlineNotice.isVisible()) await onlineNotice.click();
  await fit(390, 844, "mismatch-390");
  await select(next.path);
  await checkResult(next.copy, { 历史词数: 0 });
  assert.deepEqual(await snapshot(), otherBefore);
  await other.close();
  await expireSession();
  const relogin = await context.newPage();
  await account(relogin, second, false);
  await input.waitFor();
  await relogin.close();
  assert.equal(await summary.count(), 0);
  await hold(next.copy);
  await expireSession();
  await release();
  assert.equal(await summary.count(), 0);
  assert.equal(await clear.count(), 0);
  assert.equal(leaks, 0);
  assert.equal(errors, 0);
  assert.equal(downloads, 3);
  console.log("PASS two accounts, cross-tab logout/relogin, mismatch, real session revocation, late reads discarded");
  console.log("PASS no file markers in DOM/requests/console, no external traffic or runtime errors", browser.version());
} finally {
  await context.close();
  await browser.close();
}
