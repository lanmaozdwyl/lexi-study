// Run against a dedicated loopback production build with disposable accounts.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.equal(origin.protocol, "http:");
assert.equal(origin.hostname, "127.0.0.1");
assert.ok(origin.port && !["3000", "3404", "3462", "41932", "41945", "41961", "41965", "41985"].includes(origin.port));
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/tmp\/lexi-/);
const shots = process.env.LEXI_EXPORT_COMPARE_SHOTS;
if (shots) await mkdir(shots, { recursive: true });
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const context = await browser.newContext({
  baseURL: origin.origin, viewport: { width: 1280, height: 960 }, acceptDownloads: true, hasTouch: true,
});
context.setDefaultTimeout(12000);
const marker = "FILE_ONLY_" + randomUUID();
const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
let leaks = 0, errors = 0, downloads = 0, exportsRequested = 0, writes = 0, otherRequests = 0;
context.on("page", tab => {
  tab.on("pageerror", () => errors++);
  tab.on("console", message => {
    if (message.text().includes(marker)) leaks++;
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource:")) errors++;
  });
  tab.on("download", () => downloads++);
});
context.on("request", request => {
  const url = new URL(request.url());
  if (url.origin !== origin.origin || request.url().includes(marker) ||
      JSON.stringify(request.headers()).includes(marker) || request.postDataBuffer()?.includes(marker)) leaks++;
  if (url.pathname === "/api/account/export") exportsRequested++;
  if (request.method() !== "GET") writes++;
  // Existing account sync polls on focus and every 30 seconds.
  if (url.pathname !== "/api/account") otherRequests++;
});
context.on("response", response => { if (response.status() >= 500) errors++; });

const page = await context.newPage();
const main = page.getByRole("main");
const button = (name, tab = page) => tab.getByRole("button", { name, exact: true });
const link = name => main.getByRole("link", { name, exact: true });
const synced = tab => tab.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
const alert = message => main.getByRole("alert").filter({ hasText: message }).waitFor();
const single = page.getByLabel("选择个人数据 JSON 文件");
const compare = button("对照两份文件");
const clear = button("清除对照");
const swap = button("交换左右");
const left = page.getByLabel("选择左侧 JSON 文件");
const right = page.getByLabel("选择右侧 JSON 文件");
const result = main.getByRole("region", { name: "两份文件对照" });
const json = value => ({ name: marker + ".json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(value)) });
const credentials = () => ({ username: "pair_" + randomUUID().slice(0, 8), password: randomUUID() });
const first = credentials();
const second = credentials();

async function signIn(tab, user, create = true) {
  await tab.goto("/account");
  if (create) {
    await tab.getByLabel("学习昵称").fill("对照试用");
    await tab.getByRole("checkbox").uncheck();
  } else await button("已有账号", tab).click();
  await tab.getByLabel("用户名", { exact: true }).fill(user.username);
  await tab.getByLabel("密码", { exact: true }).fill(user.password);
  await button(create ? "创建账号并开始同步" : "登录并同步", tab).click();
  await tab.getByLabel("密码", { exact: true }).waitFor({ state: "hidden" });
  await button("退出登录", tab).waitFor();
  await synced(tab);
}

async function server() {
  const response = await context.request.get("/api/progress");
  assert.equal(response.status(), 200);
  return response.json();
}

async function download(tab) {
  const [file] = await Promise.all([tab.waitForEvent("download"), button("导出学习数据", tab).click()]);
  const path = await file.path();
  const data = JSON.parse(await readFile(path, "utf8"));
  const saved = await server();
  assert.equal(data.revision, saved.revision);
  assert.equal(hash(data.progress), hash(saved.progress));
  assert.equal(hash(data.account), hash(saved.account));
  return { path, data };
}

async function learn() {
  await page.goto("/app");
  await synced(page);
  await page.locator(".goal-control summary").click();
  await page.getByLabel("每日新词上限").fill("1");
  await button("保存目标").click();
  await synced(page);
  await link("试学职场沟通").click();
  await button("加入并开始学习").click();
  await page.locator(".answer-option:visible").filter({ hasText: "财务室" }).click();
  await button("查看本轮结果").click();
  await button("语境填空自测").click();
  await page.getByRole("switch").check();
  await synced(page);
  const book = (await server()).progress.customBooks[0];
  await page.goto("/wordbooks/" + book.id);
  await button("归档词书").click();
  await button("恢复词书").waitFor();
  await synced(page);
  await page.goto("/account");
  await synced(page);
}

// Only digests enter assertions. Keep file text, user data and credentials out of logs.
async function snapshot() {
  const saved = await server();
  const state = await context.storageState({ indexedDB: true });
  const memory = await page.evaluate(async () => {
    const entries = storage => Object.keys(storage).sort().map(key => [key, storage.getItem(key)]);
    const cacheKeys = [];
    for (const name of (await caches.keys()).sort()) {
      const cache = await caches.open(name);
      cacheKeys.push([name, (await cache.keys()).map(key => key.url).sort()]);
    }
    const local = entries(localStorage);
    return { local, session: entries(sessionStorage), cacheKeys,
      queue: local.filter(([key]) => key.startsWith("lexi-pending-v1:")) };
  });
  assert.ok(!JSON.stringify([memory, state, saved]).includes(marker));
  return {
    revision: saved.revision, progress: hash(saved.progress), account: hash(saved.account),
    storage: hash([memory, state]), queue: hash(memory.queue), pending: memory.queue.length,
    exportsRequested, downloads, writes, otherRequests, leaks, errors,
  };
}

async function absent() {
  assert.equal(await result.count(), 0);
  assert.equal(await main.locator("time, table, dd").count(), 0);
  assert.ok(!(await main.textContent()).includes(marker));
}

async function select(input, file, action) {
  if (action) {
    const [picker] = await Promise.all([page.waitForEvent("filechooser"), action()]);
    await picker.setFiles(file);
  } else await input.setInputFiles(file);
  assert.equal(await input.evaluate(el => el.files.length), 0);
}

async function open() {
  await single.waitFor();
  await absent();
  await compare.press("Enter");
  await left.waitFor();
  assert.equal(await single.count(), 0);
  assert.equal(await clear.count(), 0);
  await absent();
}

async function check(a, b) {
  await result.waitFor();
  assert.deepEqual(await result.locator("time").evaluateAll(times => times.map(t => t.dateTime)), [a.exportedAt, b.exportedAt]);
  const span = Date.parse(b.exportedAt) - Date.parse(a.exportedAt);
  const interval = await result.locator("p strong").innerText();
  if (!span) assert.equal(interval, "0 秒");
  else assert.ok(interval.startsWith(span > 0 ? "+" : "-"));
  const counts = file => {
    const { customBooks = [], bookMetadata = {}, words, activity } = file.progress;
    return [file.revision, customBooks.length, customBooks.filter(book => bookMetadata[book.id]?.archived).length,
      Object.keys(words).length, Object.values(words).filter(word => word.mistaken).length,
      Object.values(activity).filter(ids => ids.length).length];
  };
  const lhs = counts(a), rhs = counts(b);
  const labels = ["修订号", "自定义词书", "其中已归档", "历史词数", "待巩固词数", "学习天数"];
  const expected = labels.map((label, i) => [label, String(lhs[i]), String(rhs[i]),
    (rhs[i] > lhs[i] ? "+" : "") + (rhs[i] - lhs[i])]);
  for (const [label, field] of [["学习计划", "studyPlan"], ["拼写记录", "spelling"]]) {
    const x = Object.hasOwn(a.progress, field), y = Object.hasOwn(b.progress, field);
    expected.push([label, x ? "已提供" : "未提供", y ? "已提供" : "未提供", x === y ? "无变化" : x ? "仅左侧" : "仅右侧"]);
  }
  assert.deepEqual(await result.locator("tbody tr").evaluateAll(rows =>
    rows.map(row => Array.from(row.cells, cell => cell.textContent))), expected);
  const text = await result.textContent();
  assert.ok(![marker, first.username, second.username, "reception", "到期词数"].some(value => text.includes(value)));
}

async function fit(width, height, name) {
  await page.setViewportSize({ width, height });
  await page.evaluate(async () => {
    await document.fonts.ready;
    scrollTo(0, 0);
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Overflow " + width);
  for (const control of [compare, left, right, swap, clear]) {
    if (await control.isVisible()) assert.ok((await control.boundingBox()).height >= 44, "Touch target " + width);
  }
  if (shots) {
    const capture = suffix => page.screenshot({ path: join(shots, name + suffix + ".png"), animations: "disabled" });
    await capture("");
    if (await result.isVisible()) {
      // The fixed mobile bar obscures sections of a stitched full-page shot.
      await result.evaluate(el => el.scrollIntoView({ block: "start" }));
      await capture("-scrolled");
      if (width < 600) await page.setViewportSize({ width, height: 1024 });
      await result.evaluate(el => el.scrollIntoView({ block: "center" }));
      await result.screenshot({ path: join(shots, name + "-result.png"), animations: "disabled" });
      await page.setViewportSize({ width, height });
    }
  }
}

// Hold exactly one read. A second picker can still finish while the first waits.
async function hold(input, file) {
  await page.evaluate(() => {
    const original = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = function () {
      File.prototype.arrayBuffer = original;
      return new Promise(resolve => { window.finishRead = async () => resolve(await original.call(this)); });
    };
  });
  await select(input, file);
  await main.getByRole("status", { name: input === left ? "左侧文件状态" : "右侧文件状态" })
    .filter({ hasText: "正在检查…" }).waitFor();
  await absent();
}

async function release() {
  await page.evaluate(async () => {
    await window.finishRead();
    delete window.finishRead;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
}

async function bad(input, file, message) {
  await select(input, file);
  await alert(message);
  await absent();
}

async function back() {
  await link("返回账号页").click();
  await link("检查本地导出文件").waitFor();
  await page.goBack();
  await page.waitForURL("**/account/check-export");
  await open();
}

async function expire() {
  const response = await context.request.delete("/api/account", { data: {}, headers: { Origin: origin.origin } });
  assert.equal(response.status(), 200);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await alert("登录已过期");
  await absent();
  assert.equal(await compare.count(), 0);
}

try {
  await page.goto("/account/check-export");
  await alert("请先登录账号");
  assert.equal(await compare.count(), 0);
  await signIn(page, first);
  const before = await download(page);
  await learn();
  const after = await download(page);
  assert.ok(after.data.revision > before.data.revision);
  assert.equal(hash(before.data.account), hash(after.data.account));
  const progress = after.data.progress;
  assert.equal(Object.keys(progress.words).length, 1);
  assert.equal(progress.words[progress.customBooks[0].wordIds[0]].mistaken, true);
  assert.ok(progress.bookMetadata[progress.customBooks[0].id].archived && progress.studyPlan && progress.spelling);
  await link("检查本地导出文件").press("Enter");
  await single.waitFor();
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.active);
  assert.equal(await main.locator('input[type="file"]').count(), 1);
  assert.equal(exportsRequested, 2);
  await select(single, after.path);
  await main.getByRole("region", { name: "文件结构可识别" }).waitFor();
  await compare.press("Enter");
  await left.waitFor();
  await absent();
  assert.equal(await clear.count(), 0);
  await fit(390, 844, "choose-390");
  const baseline = await snapshot();
  assert.equal(baseline.pending, 0);
  assert.equal(baseline.revision, after.data.revision);
  await select(left, before.path, () => left.press("Enter"));
  await main.getByText("已通过检查").waitFor();
  await absent();
  await left.focus();
  await page.keyboard.press("Tab");
  assert.ok(await right.evaluate(el => el === document.activeElement));
  await select(right, after.path, () => right.tap());
  await check(before.data, after.data);
  await fit(1280, 1040, "pair-1280");
  await fit(390, 844, "pair-390");
  await fit(320, 680, "pair-320");
  await swap.tap();
  await check(after.data, before.data);
  await select(right, after.path);
  await check(after.data, after.data);
  await clear.press("Enter");
  await absent();
  await select(right, before.path);
  await absent();
  await select(left, after.path);
  await check(after.data, before.data);
  await select(left, [], () => left.press("Enter"));
  await absent();
  await select(left, after.path);
  await check(after.data, before.data);
  await select(right, [], () => right.tap());
  await absent();
  await clear.tap();
  console.log("PASS actual before/after downloads, signed reversal, same file, both picker orders, cancel, keyboard, touch, 320/390/1280",
    before.data.revision, "->", after.data.revision);

  const old = structuredClone(after.data);
  old.account.displayName = marker;
  old.progress.customBooks[0].name = marker;
  delete old.progress.studyPlan;
  delete old.progress.spelling;
  delete old.progress.wordCollection;
  await select(left, json(old));
  await select(right, after.path);
  await check(old, after.data);
  const broken = structuredClone(old);
  Object.values(broken.progress.words)[0].correct = 99;
  await page.evaluate(() => {
    const original = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = function () {
      if (this.size > 10 * 1024 * 1024) throw new Error("oversized file was read");
      return original.call(this);
    };
  });
  for (const input of [left, right]) {
    await bad(input, json(broken), "计数不一致");
    await bad(input, json({ ...old, account: { ...old.account, username: marker } }), "不属于当前登录账号");
    await bad(input, json({ ...old, schemaVersion: 9 }), "不支持此导出格式版本");
    await bad(input, json({ ...old, progress: { version: 1 } }), "不支持此进度版本");
    await bad(input, json({ ...old, progress: { ...old.progress, words: [] } }), "必需的进度字段");
    await bad(input, { ...json(old), buffer: Buffer.from(marker) }, "不是有效的 JSON");
    await bad(input, { ...json(old), buffer: Buffer.from([0xff]) }, "不是有效的 UTF-8");
    await bad(input, { ...json(old), buffer: Buffer.alloc(0) }, "文件为空");
    await bad(input, { ...json(old), buffer: Buffer.alloc(10 * 1024 * 1024 + 1) }, "文件超过 10 MiB");
    await page.evaluate(() => {
      const original = File.prototype.arrayBuffer;
      File.prototype.arrayBuffer = function () {
        File.prototype.arrayBuffer = original;
        return Promise.reject(new Error(this.name));
      };
    });
    await bad(input, json(old), "无法在本机读取");
    await select(input, after.path);
    await check(after.data, after.data);
  }
  await hold(left, json(old));
  await select(left, before.path);
  await check(before.data, after.data);
  await release();
  await check(before.data, after.data);
  await hold(right, after.path);
  await clear.click();
  await release();
  await absent();
  await hold(right, before.path);
  await select(left, after.path);
  await absent();
  await release();
  await check(after.data, before.data);
  await hold(left, json(old));
  await button("检查单份").click();
  await release();
  await open();
  assert.deepEqual(await snapshot(), baseline);
  console.log("PASS both sides validated, old fields, hidden bad input, parallel/late reads, identical browser and server state, revision", baseline.revision);

  await select(left, before.path);
  await select(right, after.path);
  await check(before.data, after.data);
  await back();
  await select(right, after.path);
  await hold(left, before.path);
  await back();
  await release();
  await absent();
  await select(left, before.path);
  await select(right, after.path);
  await check(before.data, after.data);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })));
  await open();
  console.log("PASS navigation/back, navigation during read, simulated pagehide");

  const other = await context.newPage();
  await other.goto("/study/retain");
  await other.locator(".answer-option:visible").first().waitFor();
  await synced(other);
  await context.setOffline(true);
  const failed = other.waitForEvent("requestfailed", request =>
    request.method() === "POST" && new URL(request.url()).pathname === "/api/progress");
  await other.locator(".answer-option:visible").first().click();
  await failed;
  await page.waitForFunction(() => !navigator.onLine && Object.keys(localStorage).some(k => k.startsWith("lexi-pending-v1:")));
  const offline = await snapshot();
  assert.equal(offline.pending, 1);
  assert.equal(offline.progress, baseline.progress);
  await select(left, before.path);
  await select(right, after.path);
  await check(before.data, after.data);
  await clear.tap();
  await absent();
  assert.deepEqual(await snapshot(), offline);
  await context.setOffline(false);
  await page.waitForFunction(() => !Object.keys(localStorage).some(k => k.startsWith("lexi-pending-v1:")));
  assert.equal((await server()).revision, baseline.revision + 1);
  console.log("PASS offline compare preserves one queued answer and complete progress, reconnect only", baseline.revision, "->", baseline.revision + 1);

  await other.goto("/account");
  await synced(other);
  await select(left, before.path);
  await select(right, after.path);
  await check(before.data, after.data);
  await button("退出登录", other).click();
  await alert("请先登录账号");
  await absent();
  await signIn(other, first, false);
  await open();
  await select(right, after.path);
  await hold(left, before.path);
  await button("退出登录", other).click();
  await alert("请先登录账号");
  await signIn(other, second);
  await open();
  await release();
  await absent();
  const next = await download(other);
  const switched = await snapshot();
  await select(right, next.path);
  await bad(left, after.path, "不属于当前登录账号");
  if (await button("知道了").isVisible()) await button("知道了").click();
  await fit(390, 844, "mismatch-390");
  await select(left, next.path);
  await check(next.data, next.data);
  await bad(right, before.path, "不属于当前登录账号");
  await select(right, next.path);
  await check(next.data, next.data);
  assert.deepEqual(await snapshot(), switched);
  await other.close();
  await expire();
  const login = await context.newPage();
  await signIn(login, second, false);
  await open();
  await login.close();
  await select(left, next.path);
  await hold(right, next.path);
  await expire();
  await release();
  await absent();
  assert.equal(downloads, 3);
  assert.equal(exportsRequested, 3);
  assert.equal(leaks, 0);
  assert.equal(errors, 0);
  console.log("PASS cross-tab sign-out, switch and session expiry including late reads, no uploads, extra exports, file markers or page errors", browser.version());
} finally {
  await context.close();
  await browser.close();
}
