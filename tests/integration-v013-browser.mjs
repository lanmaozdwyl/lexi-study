// Two independent browser profiles, synthetic accounts and an isolated production preview.
import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.protocol, "http:");
assert.ok(origin.port && !["3000", "41932", "41945", "41961", "41965", "41985", "41991", "41992", "41993", "41994", "41995", "42031", "42032", "42033", "42034"].includes(origin.port));
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/tmp\/lexi-/);
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const shots = process.env.LEXI_INTEGRATION_SHOTS;
const headers = { Origin: origin.origin };
let errors = 0, writes = 0, downloads = 0;
async function device(width, height) {
  const context = await browser.newContext({ baseURL: origin.origin, viewport: { width, height }, hasTouch: true });
  context.setDefaultTimeout(12000);
  context.on("page", tab => tab.on("pageerror", () => errors++));
  context.on("request", request => {
    if (new URL(request.url()).pathname === "/api/account/export") downloads++;
    if (request.method() !== "GET") writes++;
  });
  return context;
}
const phone = await device(320, 720);
const desktop = await device(1280, 900);
const page = await phone.newPage();
const peer = await desktop.newPage();
const main = page.getByRole("main");
const button = name => page.getByRole("button", { name, exact: true });
const link = name => main.getByRole("link", { name, exact: true });
const synced = (tab = page) => tab.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
const pending = () => page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith("lexi-pending-v1:"))
  .map(key => JSON.parse(localStorage.getItem(key))));
const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const credentials = () => ({ username: "v13_" + randomUUID().slice(0, 8), password: randomUUID() });
async function auth(context, action, user) {
  const response = await context.request.post("/api/account", { headers, data: { action, ...user, displayName: "小舟" } });
  assert.equal(response.status(), 200);
}
async function saved(context = desktop) {
  const response = await context.request.get("/api/progress");
  assert.equal(response.status(), 200);
  return response.json();
}
async function fit(tab, name) {
  await tab.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  assert.ok(await tab.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name);
  if (shots) await tab.screenshot({ path: join(shots, "v013-" + name + ".png"), animations: "disabled" });
}
const account = () => page.locator(".sync-badge:visible").tap();
async function download() {
  await account();
  const event = page.waitForEvent("download");
  await button("导出学习数据").tap();
  const file = await (await event).path();
  const data = JSON.parse(await readFile(file, "utf8"));
  const state = await saved();
  assert.equal(data.schemaVersion, 1);
  assert.equal(data.progress.version, 2);
  assert.equal(data.account.id, state.account.id);
  assert.equal(data.revision, state.revision);
  assert.equal(hash(data.progress), hash(state.progress));
  return { file, data };
}
const compare = () => button("对照两份文件").tap();
const left = page.getByLabel("选择左侧 JSON 文件");
const right = page.getByLabel("选择右侧 JSON 文件");
const tools = page.getByRole("dialog", { name: "更多学习工具" });
const details = page.locator("#queue-details");
const status = text => details.getByText(text, { exact: true }).waitFor();
const report = page.getByRole("region", { name: "两周词条对照", exact: true });
async function groups(expected) {
  await button("对照两周词条").tap();
  await report.waitFor();
  for (const [title, ids] of Object.entries(expected)) {
    const group = report.getByRole("region", { name: title, exact: true });
    assert.equal(await group.getByRole("heading").locator("span").innerText(), ids.length + " 词");
    const links = await group.getByRole("link").evaluateAll(nodes => nodes.map(a => a.getAttribute("href")));
    assert.deepEqual(links.sort(), ids.map(id => "/words/" + id).sort());
  }
}
async function seed(accountId) {
  // Synthetic historical answers through the real sync API, in the same zone as the UI.
  const today = new Date();
  const last = new Date(today);
  last.setDate(today.getDate() - 7);
  const op = (type, wordId, at, fields) => ({
    type, id: randomUUID(), at: at.toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, wordId, ...fields,
  });
  const answer = (word, when) => op("answer", word, when, { choiceIndex: 1 });
  const operations = [
    answer("allocate", last), answer("retain", last), answer("allocate", today), answer("resilient", today),
    op("word-collection", "allocate", today, { field: "favorite", value: true }),
    op("word-collection", "allocate", today, { field: "familiarity", value: "unsure" }),
  ];
  const response = await phone.request.post("/api/progress", { headers, data: { accountId, operations } });
  assert.equal(response.status(), 200);
  assert.deepEqual((await response.json()).acknowledged, operations.map(op => op.id));
}
try {
  const user = credentials();
  await auth(phone, "signup", user);
  await auth(desktop, "login", user);
  await seed((await saved()).account.id);
  await peer.goto("/");
  const landing = peer.getByRole("navigation", { name: "更多练习与记录" });
  assert.deepEqual(await landing.locator("a").evaluateAll(nodes => nodes.map(a => a.getAttribute("href"))),
    ["/collection", "/reports", "/wordbooks#offline"]);
  await landing.getByText("筛选生词练习").press("Enter");
  await synced(peer);
  await peer.getByLabel("搜索生词本").waitFor();
  await peer.locator(".side-nav a[href='/reports']").press("Enter");
  await peer.getByRole("button", { name: "对照两周词条" }).press("Enter");
  await peer.getByRole("region", { name: "两周词条对照" }).waitFor();
  await peer.goto("/app");
  await synced(peer);
  const { version } = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  await peer.locator(".app-footer").getByText("体验版 " + version, { exact: true }).waitFor();
  await fit(peer, "home1280");
  await page.goto("/app");
  await synced();
  const before = await download();
  assert.equal(before.data.revision, 6);
  const initial = await saved();
  const baseline = writes;
  await page.locator(".mobile-nav").getByText("生词", { exact: true }).tap();
  const search = page.getByLabel("搜索生词本");
  await search.fill("allocate");
  const rating = page.getByLabel("按熟悉程度筛选");
  await rating.selectOption("unsure");
  await main.getByText("命中 1 个词条", { exact: true }).waitFor();
  await button("练习筛选结果").scrollIntoViewIfNeeded();
  await fit(page, "filter320");
  await page.setViewportSize({ width: 390, height: 844 });
  await fit(page, "filter390");
  await button("练习筛选结果").tap();
  const choices = page.getByRole("group", { name: "答案选项" }).getByRole("button");
  await choices.first().waitFor();
  const index = (await choices.locator("b").allTextContents()).indexOf("allocate");
  assert.ok(index >= 0);
  await page.keyboard.press(String(index + 1));
  await main.getByRole("heading", { name: "答对了" }).waitFor();
  await button("查看结果").tap();
  await button("重新选词").tap();
  assert.equal(await search.inputValue(), "allocate");
  assert.equal(await rating.inputValue(), "unsure");
  assert.equal(page.url(), origin.origin + "/collection");
  await button("更多").tap();
  await tools.getByRole("link", { name: "学习报告", exact: true }).tap();
  const previous = { 两周都练过: ["allocate"], 只在前周: ["retain"], 只在本周: ["resilient"] };
  await groups(previous);
  await report.scrollIntoViewIfNeeded();
  await fit(page, "weeks390");
  assert.deepEqual(await saved(), initial);
  assert.deepEqual(await pending(), []);
  assert.equal(writes, baseline);
  console.log("PASS filtered exercise, retained filters and three exact weekly sets. No writes.");

  await account();
  await link("查看待同步明细").tap();
  await button("待同步明细").tap();
  await status("本机待同步 0 条");
  const study = await phone.newPage();
  await study.goto("/study/glimpse");
  await synced(study);
  const choice = study.locator(".answer-option:visible").first();
  await choice.waitFor();
  await phone.setOffline(true);
  await choice.tap();
  await study.getByText("本题已记录").waitFor();
  await study.getByRole("button", { name: "收藏 glimpse", exact: true }).tap();
  await status("本机待同步 2 条 · 2 类操作");
  const queue = await pending();
  assert.deepEqual(queue.map(op => op.type).sort(), ["answer", "word-collection"]);
  assert.ok(queue.every(op => op.wordId === "glimpse"));
  assert.deepEqual(await details.locator("dt").allTextContents(), ["选择题作答", "收藏与自评"]);
  assert.deepEqual(await details.locator("dd").allTextContents(), ["1 条", "1 条"]);
  assert.doesNotMatch(await details.innerText(), /glimpse|allocate/);
  await details.scrollIntoViewIfNeeded();
  await fit(page, "queue390");
  assert.deepEqual(await pending(), queue);
  assert.deepEqual(await saved(), initial);
  await study.close();
  await phone.setOffline(false);
  await status("本机待同步 0 条");
  await synced();
  const after = await saved();
  assert.equal(after.revision, initial.revision + 2);
  assert.equal(after.progress.words.glimpse.attempts, 1);
  assert.equal(after.progress.wordCollection.glimpse.favorite.value, true);
  assert.deepEqual(after.progress.words.allocate, initial.progress.words.allocate);
  assert.deepEqual(await pending(), []);
  const replay = await desktop.request.post("/api/progress", { headers, data: { accountId: after.account.id, operations: queue } });
  assert.equal(replay.status(), 200);
  assert.equal((await replay.json()).revision, after.revision);
  assert.deepEqual(await saved(), after);
  await page.goto("/stats");
  await main.getByRole("link", { name: /学习报告.*两周对照/ }).tap();
  await groups({ ...previous, 只在本周: ["resilient", "glimpse"] });
  console.log("PASS real two-tab offline answer and bookmark, isolated counts, reconnect, replay and updated report.");

  const current = await download();
  assert.equal(downloads, 2);
  const mark = writes;
  await link("检查本地导出文件").tap();
  await compare();
  await left.setInputFiles(before.file);
  await right.setInputFiles(current.file);
  const table = main.getByRole("table", { name: "导出数据对照" });
  await table.waitFor();
  const rows = await table.locator("tbody tr").evaluateAll(list => list.map(row => Array.from(row.cells, c => c.textContent)));
  assert.deepEqual(rows[0], ["修订号", "6", "8", "+2"]);
  assert.deepEqual(rows[3], ["历史词数", "3", "4", "+1"]);
  await table.scrollIntoViewIfNeeded();
  await fit(page, "compare390");
  assert.equal(writes, mark);
  assert.deepEqual(await saved(phone), after);
  const other = await phone.newPage();
  await other.goto("/account");
  await other.getByRole("button", { name: "退出登录" }).click();
  await other.getByLabel("学习昵称").waitFor();
  await table.waitFor({ state: "detached" });
  await auth(phone, "signup", credentials());
  await page.goto("/account/check-export");
  await synced();
  const fresh = await saved(phone);
  assert.notEqual(after.account.id, fresh.account.id);
  await compare();
  await left.setInputFiles(before.file);
  await main.getByRole("alert").filter({ hasText: "不属于当前登录账号" }).waitFor();
  assert.equal(await main.locator("time, table, dd").count(), 0);
  await page.goto("/collection");
  assert.equal(await search.inputValue(), "");
  await main.getByText("命中 0 个词条", { exact: true }).waitFor();
  await page.goto("/reports");
  await groups({ 两周都练过: [], 只在前周: [], 只在本周: [] });
  await button("更多").tap();
  await tools.getByRole("link", { name: "离线准备", exact: true }).tap();
  await button("待同步明细").tap();
  await status("本机待同步 0 条");
  await details.scrollIntoViewIfNeeded();
  await fit(page, "switched390");
  assert.deepEqual(await saved(phone), fresh);
  assert.deepEqual(await saved(), after);
  assert.deepEqual(await pending(), []);
  assert.equal(errors, 0);
  console.log("PASS both downloads, +2 revision, +1 historical word, account change and rejection of prior file.");
} finally {
  await browser.close();
}
