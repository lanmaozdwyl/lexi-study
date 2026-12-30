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
assert.ok(origin.port && !["3000", "41932", "41945", "41961", "41965", "41985", "41991", "41992", "41993", "41994", "41995", "42031", "42032", "42033", "42034", "42035", "42101", "42102", "42103", "42104"].includes(origin.port));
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
const toolsLink = name => tools.getByRole("link", { name, exact: true });
const synced = (tab = page) => tab.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
const pending = () => page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith("lexi-pending-v1:"))
  .map(key => JSON.parse(localStorage.getItem(key))));
const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const credentials = () => ({ username: "v14_" + randomUUID().slice(0, 8), password: randomUUID() });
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
  if (shots) await tab.screenshot({ path: join(shots, "v014-" + name + ".png"), animations: "disabled" });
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
  return data;
}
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
  // Same local weekday as today, so the previous week is comparable even on Monday.
  const today = new Date();
  const last = new Date(today);
  last.setDate(today.getDate() - 7);
  last.setHours(9, 0, 0, 0);
  const op = (type, when, fields) => ({
    type, id: randomUUID(), at: when.toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...fields,
  });
  const operations = [
    op("answer", last, { wordId: "allocate", choiceIndex: 2 }),
    op("answer", new Date(+last + 60000), { wordId: "retain", choiceIndex: 1 }),
    op("answer", today, { wordId: "resilient", choiceIndex: 0 }),
    op("word-collection", today, { wordId: "allocate", field: "familiarity", value: "unsure" }),
    op("study-plan", today, { plan: { reviewLimit: 1, newLimit: null, strategy: "due", order: "review-first" } }),
  ];
  const response = await phone.request.post("/api/progress", { headers, data: { accountId, operations } });
  assert.equal(response.status(), 200);
  assert.deepEqual((await response.json()).acknowledged, operations.map(op => op.id));
}
const filters = main.getByRole("region", { name: "筛选待巩固词" });
const book = filters.getByRole("combobox", { name: "词书" });
const rating = filters.getByRole("combobox", { name: "熟悉程度" });
const calendar = main.getByRole("region", { name: "复习日历", exact: true });
const list = main.getByRole("region", { name: "同形词与来源词书" });
const mobile = page.locator(".mobile-nav");
async function results(hits, total) {
  await filters.getByRole("status").filter({ hasText: "命中 " + hits + " 个 / 共 " + total + " 个待巩固" }).waitFor();
  assert.equal(await main.locator(".mistake-card").count(), hits);
}
async function due(current, later) {
  const toggle = calendar.locator('[aria-controls="due-details"]');
  await toggle.waitFor();
  if (await toggle.getAttribute("aria-expanded") === "false") await toggle.tap();
  for (const [name, ids] of [["本轮优先", current], ["后续批次", later]]) {
    const section = calendar.getByRole("region", { name, exact: true });
    await section.getByRole("heading").locator("span").filter({ hasText: new RegExp("^" + ids.length + " 词$") }).waitFor();
    assert.deepEqual(await section.getByRole("link").evaluateAll(nodes => nodes.map(a => a.getAttribute("href"))),
      ids.map(id => "/words/" + id));
  }
  assert.equal(await calendar.getByRole("group", { name: "未来到期日期" }).getByRole("button").count(), 7);
}
async function upload() {
  await main.getByLabel("选择 CSV 或 TSV 词表").setInputFiles({
    name: "harbor.csv", mimeType: "text/csv", buffer: Buffer.from([
      "word,meaning,context,distractor1,distractor2,distractor3",
      "allocate,划拨资金,We allocate funds for the harbor each spring.,抬高水位,缩减航线,修理码头",
    ].join("\n")),
  });
  await button("查看已有同形词").tap();
  assert.equal(await main.locator("form.import-main").getAttribute("data-unsaved-draft"), "true");
  await list.getByText(/日常核心/).waitFor();
  assert.equal(await list.locator("article").count(), 1);
  assert.match(await list.innerText(), /划拨资金/);
  assert.match(await list.innerText(), /分配/);
}
try {
  const user = credentials();
  await auth(phone, "signup", user);
  await auth(desktop, "login", user);
  await seed((await saved()).account.id);
  await peer.goto("/");
  const steps = peer.getByRole("navigation", { name: "选词与复习" });
  assert.deepEqual(await steps.locator("a").evaluateAll(nodes => nodes.map(a => a.getAttribute("href"))),
    ["/wordbooks/import", "/mistakes", "/stats#review"]);
  await steps.getByRole("link").first().press("Enter");
  await peer.getByLabel("选择 CSV 或 TSV 词表").waitFor();
  await peer.locator(".side-nav a[href='/mistakes']").press("Enter");
  await peer.getByRole("region", { name: "筛选待巩固词" }).waitFor();
  await peer.locator(".side-nav a[href='/stats']").press("Enter");
  await peer.locator('[aria-controls="due-details"]:visible').press("Enter");
  await peer.locator("#due-details time").waitFor();
  await peer.goto("/app");
  await synced(peer);
  await peer.locator(".app-footer").getByText("体验版 " + createRequire(import.meta.url)("../package.json").version, { exact: true }).waitFor();
  await fit(peer, "home1280");
  assert.ok(await peer.locator(".profile-card").evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
  await peer.locator(".study-shortcuts a[href='/stats#review']").press("Enter");
  await peer.waitForURL("**/stats#review");
  await peer.waitForFunction(() => {
    const rect = document.querySelector("#review")?.getBoundingClientRect();
    return rect && rect.top >= 0 && rect.top < innerHeight / 2;
  });
  await peer.locator(".side-nav a[href='/wordbooks/import']").press("Enter");
  await peer.getByLabel("选择 CSV 或 TSV 词表").waitFor();
  assert.equal(await peer.locator(".side-nav [aria-current]").innerText(), "导入预览");

  await page.goto("/app");
  await synced();
  const initial = await saved();
  const start = await download();
  assert.equal(start.revision, 5);
  await mobile.getByText("首页", { exact: true }).tap();
  await page.locator(".study-shortcuts a[href='/wordbooks/import']").tap();
  const draft = main.locator("form.import-main");
  await draft.waitFor();
  assert.equal(await draft.getAttribute("data-unsaved-draft"), null);
  await main.getByLabel("词书名称").fill("手写草稿");
  assert.equal(await draft.getAttribute("data-unsaved-draft"), "true");
  await main.getByLabel("词书名称").fill("");
  assert.equal(await draft.getAttribute("data-unsaved-draft"), null);
  const mark = writes;
  await upload();
  await button("取消选择").tap();
  assert.equal(await draft.getAttribute("data-unsaved-draft"), null);
  await upload();
  await list.scrollIntoViewIfNeeded();
  await fit(page, "import320");
  await page.setViewportSize({ width: 390, height: 844 });
  await fit(page, "import390");
  assert.deepEqual(await saved(), initial);
  assert.deepEqual(await pending(), []);
  assert.equal(writes, mark);
  await main.getByLabel("词书名称").fill("港口英语");
  await main.getByLabel("内容来源").fill("自编例句");
  await main.getByRole("checkbox").check();
  await main.locator(".import-submit").tap();
  await main.getByText("已加入我的词书", { exact: true }).waitFor();
  await synced();
  assert.equal(await draft.count(), 0);
  const imported = await saved();
  assert.equal(imported.revision, 6);
  assert.deepEqual(imported.progress.words, initial.progress.words);
  const [custom] = imported.progress.customBooks;
  const [otherId] = custom.wordIds;
  assert.notEqual(otherId, "allocate");
  assert.equal(imported.progress.activeWordbook, custom.id);
  await page.goto("/study/" + otherId);
  await main.locator(".answer-option:visible").getByText("修理码头", { exact: true }).tap();
  await button("查看本轮结果").tap();
  await main.locator(".finish-actions:visible").waitFor();
  await synced();
  const before = await saved();
  assert.equal(before.revision, 7);
  assert.equal(before.progress.words[otherId].mistaken, true);
  assert.deepEqual(before.progress.words.allocate, initial.progress.words.allocate);
  await main.getByRole("link", { name: "筛选错题", exact: true }).tap();
  await results(3, 3);
  assert.equal(await main.getByRole("heading", { name: "allocate", exact: true }).count(), 2);
  const readOnly = writes;
  await book.selectOption(custom.id);
  await rating.selectOption("unmarked");
  await results(1, 3);
  assert.equal(await main.locator(".mistake-card a").getAttribute("href"), "/study/" + otherId);
  await book.selectOption("cet4");
  await rating.selectOption("unsure");
  await results(1, 3);
  assert.equal(await main.locator(".mistake-card a").getAttribute("href"), "/study/allocate");
  await filters.scrollIntoViewIfNeeded();
  await fit(page, "mistakes390");
  await mobile.getByText("统计", { exact: true }).tap();
  await due(["allocate"], ["retain"]);
  await calendar.locator("#due-details").scrollIntoViewIfNeeded();
  await fit(page, "due390");
  assert.equal(writes, readOnly);
  assert.deepEqual(await saved(), before);
  assert.deepEqual(await pending(), []);
  console.log("PASS real import and error, two separate homographs, book and rating, exact ordered batch. Revisions 5, 6, 7.");

  const study = await phone.newPage();
  const href = await calendar.getByRole("link", { name: "跨词书复习" }).getAttribute("href");
  assert.equal(href, "/study?mode=review-all");
  await study.goto(href);
  await study.getByRole("heading", { name: "allocate", exact: true }).waitFor();
  await synced(study);
  await phone.setOffline(true);
  await study.locator(".answer-option:visible").getByText("分配；拨给", { exact: true }).tap();
  await study.getByText("本题已记录").waitFor();
  await study.getByRole("button", { name: "收藏 allocate", exact: true }).tap();
  await due(["retain"], []);
  const queue = await pending();
  assert.deepEqual(queue.map(op => op.type).sort(), ["answer", "word-collection"]);
  assert.ok(queue.every(op => op.wordId === "allocate"));
  assert.equal(new Set(queue.map(op => op.id)).size, 2);
  await calendar.locator("#due-details").scrollIntoViewIfNeeded();
  await fit(page, "offline390");
  assert.deepEqual(await saved(), before);
  await study.close();
  await phone.setOffline(false);
  await page.waitForFunction(() => !Object.keys(localStorage).some(k => k.startsWith("lexi-pending-v1:")));
  await synced();
  const after = await saved();
  assert.equal(after.revision, 9);
  assert.equal(after.progress.words.allocate.mistaken, false);
  assert.equal(after.progress.words.allocate.attempts, 2);
  assert.equal(after.progress.wordCollection.allocate.favorite.value, true);
  assert.deepEqual(after.progress.words[otherId], before.progress.words[otherId]);
  assert.deepEqual(after.progress.words.retain, before.progress.words.retain);
  assert.equal(after.progress.activeWordbook, custom.id);
  const replay = await desktop.request.post("/api/progress", { headers, data: { accountId: after.account.id, operations: queue } });
  assert.equal(replay.status(), 200);
  assert.deepEqual((await replay.json()).acknowledged, queue.map(op => op.id));
  assert.deepEqual(await saved(), after);
  await button("更多").tap();
  await toolsLink("错题复习").tap();
  await results(2, 2);
  assert.equal(await book.inputValue(), "");
  assert.equal(await rating.inputValue(), "");
  assert.equal(await main.locator('a[href="/study/allocate"]').count(), 0);
  await button("更多").tap();
  await toolsLink("学习报告").tap();
  await groups({ 两周都练过: ["allocate"], 只在前周: ["retain"], 只在本周: ["resilient", otherId] });
  await report.scrollIntoViewIfNeeded();
  await fit(page, "weeks390");
  const end = await download();
  assert.equal(downloads, 2);
  assert.equal(end.revision, 9);
  assert.deepEqual(end.progress, after.progress);
  console.log("PASS offline formal review, favorite, immediate batch update, +2 once, replay, weekly IDs and actual downloads.");

  await page.goto("/wordbooks/import");
  await upload();
  await peer.reload();
  await synced(peer);
  const tab = await phone.newPage();
  await tab.goto("/account");
  await tab.getByRole("button", { name: "退出登录" }).click();
  await tab.getByLabel("学习昵称").waitFor();
  await list.waitFor({ state: "detached" });
  await auth(phone, "signup", credentials());
  await page.goto("/mistakes");
  await synced();
  const fresh = await saved(phone);
  assert.notEqual(fresh.account.id, after.account.id);
  assert.equal(fresh.revision, 0);
  await results(0, 0);
  assert.doesNotMatch(await main.innerText(), /港口英语|allocate/);
  await page.goto("/stats");
  await due([], []);
  await calendar.scrollIntoViewIfNeeded();
  await fit(page, "switched390");
  await page.goto("/reports");
  await groups({ 两周都练过: [], 只在前周: [], 只在本周: [] });
  await page.goto("/wordbooks#offline");
  await button("待同步明细").tap();
  await status("本机待同步 0 条");
  assert.deepEqual(await pending(), []);
  assert.deepEqual(await saved(phone), fresh);
  assert.deepEqual(await saved(), after);
  assert.equal(errors, 0);
  console.log("PASS account switch cleared active preview, filters, calendar, weekly report and pending state.");
} finally {
  await browser.close();
}
