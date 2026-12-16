// Exercise one account across the three screens and a second account on the same device.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.protocol, "http:");
assert.ok(Number(origin.port) > 42105);
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/tmp\/lexi-/);
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const shots = process.env.LEXI_INTEGRATION_SHOTS;
const headers = { Origin: origin.origin };
const phone = await browser.newContext({ baseURL: origin.origin, viewport: { width: 320, height: 740 }, hasTouch: true });
const peer = await browser.newContext({ baseURL: origin.origin });
phone.setDefaultTimeout(12000);
let writes = 0;
const errors = [];
phone.on("page", tab => tab.on("pageerror", error => errors.push(error.message)));
phone.on("request", req => { if (req.method() !== "GET") writes++; });
const page = await phone.newPage();
const main = page.getByRole("main");
const button = name => page.getByRole("button", { name, exact: true });
const region = name => main.getByRole("region", { name, exact: true });
const synced = (tab = page) => tab.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
const pending = () => page.evaluate(() => Object.entries(localStorage)
  .filter(([key]) => key.startsWith("lexi-pending-v1:")).map(([, value]) => JSON.parse(value)));
const credentials = () => ({ username: "v15_" + randomUUID().slice(0, 8), password: randomUUID() });
async function post(context, url, data) {
  const response = await context.request.post(url, { headers, data });
  assert.equal(response.status(), 200);
  return response.json();
}
async function saved(context = peer) {
  const response = await context.request.get("/api/account/export");
  assert.equal(response.status(), 200);
  const { exportedAt, ...snapshot } = await response.json();
  assert.ok(Number.isFinite(Date.parse(exportedAt)));
  return snapshot;
}
async function fit(label, element) {
  if (element) await element.evaluate(el => el.scrollIntoView({ block: "start" }));
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), label);
  if (shots) await page.screenshot({ path: join(shots, "v015-" + label + ".png"), animations: "disabled" });
}
try {
  const user = credentials();
  const { account } = await post(phone, "/api/account", { action: "signup", displayName: "小舟", ...user });
  await post(peer, "/api/account", { action: "login", ...user });
  const due = new Date(Date.now() - 3600000);
  await post(peer, "/api/progress", { accountId: account.id, operations: [{
    type: "answer", id: randomUUID(), wordId: "allocate", choiceIndex: 0,
    at: due.toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  }] });
  await page.goto("/app");
  await synced();
  await page.locator(".app-footer").getByText("体验版 " + createRequire(import.meta.url)("../package.json").version, { exact: true }).waitFor();
  await page.locator(".study-shortcuts a[href='/wordbooks/import']").tap();
  await main.getByLabel("选择 CSV 或 TSV 词表").setInputFiles({
    name: "harbor.csv", mimeType: "text/csv", buffer: Buffer.from([
      "word,meaning,context,unit,distractor1,distractor2,distractor3",
      "allocate,划拨资金,We allocate funds for the harbor each spring.,港口建设,抬高水位,缩减航线,修理码头",
      "sail,启航,We sail at sunrise.,船上生活,散步,潜水,出发前检查",
    ].join("\n")),
  });
  await button("查看已有同形词").tap();
  await region("同形词与来源词书").getByText(/日常核心/).waitFor();
  assert.equal(await main.locator("form.import-main").getAttribute("data-unsaved-draft"), "true");
  await fit("import320", region("同形词与来源词书"));
  await main.getByLabel("词书名称").fill("港口英语");
  await main.getByLabel("内容来源").fill("自编例句");
  await main.getByRole("checkbox").check();
  await main.locator(".import-submit").tap();
  await main.getByText("已加入我的词书", { exact: true }).waitFor();
  await synced();
  const imported = await saved();
  assert.equal(imported.revision, 2);
  const [book] = imported.progress.customBooks;
  const [id] = book.wordIds;
  await page.goto("/wordbooks/" + book.id);
  const vocab = region("词条与例句");
  await vocab.getByLabel("按主题筛选").selectOption({ label: "港口建设 · 1 词" });
  await button("未学").tap();
  await vocab.getByText("匹配 1 / 全书 2 词").waitFor();
  await fit("topics320", vocab);
  assert.deepEqual(await saved(), imported);
  await vocab.getByRole("link", { name: "单词练习" }).tap();
  await page.waitForURL("**/study/" + id);
  await main.locator(".answer-option:visible").getByText("修理码头", { exact: true }).tap();
  await button("查看本轮结果").tap();
  await synced();
  const before = await saved();
  assert.equal(before.revision, 3);
  assert.equal(before.progress.words[id].mistaken, true);
  await main.getByRole("link", { name: "筛选错题", exact: true }).tap();
  await page.setViewportSize({ width: 390, height: 844 });
  const start = writes;
  const select = region("筛选待巩固词").getByRole("combobox", { name: "词书" });
  await select.selectOption(book.id);
  const practice = region("筛选错题专项");
  await practice.getByLabel("练习题型").selectOption("text");
  await fit("mistakes390", region("筛选待巩固词"));
  await practice.getByRole("button", { name: "练习筛选结果", exact: true }).tap();
  await region("练习题").getByText("划拨资金", { exact: true }).waitFor();
  await region("练习题").getByText("allocate", { exact: true }).tap();
  await region("练习题").getByText("答对了", { exact: true }).waitFor();
  await fit("practice390", main);
  await button("查看结果").tap();
  await button("重新选词").tap();
  await select.waitFor();
  assert.equal(await select.inputValue(), book.id);
  assert.equal(await main.locator(".mistake-card").count(), 1);
  assert.deepEqual(await saved(), before);
  assert.deepEqual(await pending(), []);
  assert.equal(writes, start);
  console.log("PASS import preview, filtered book, formal error, optional practice without changes to progress or queue");
  await page.goto("/reports");
  await button("按词书回看").tap();
  const weekly = region("周报词书明细");
  await weekly.getByRole("button", { name: /港口英语/ }).tap();
  await weekly.locator('a[href="/words/' + id + '"]').waitFor();
  await fit("weekly390", weekly);
  await page.locator(".mobile-nav").getByText("统计", { exact: true }).tap();
  await main.locator('[aria-controls="due-details"]').tap();
  const calendar = main.locator("#due-details");
  await calendar.locator('a[href="/words/allocate"]').waitFor();
  assert.equal(await calendar.locator('a[href="/words/' + id + '"]').count(), 0);
  assert.deepEqual(await saved(), before);
  assert.equal(writes, start);
  const review = await phone.newPage();
  await review.goto("/study/allocate");
  await review.locator(".answer-option:visible").first().waitFor();
  await synced(review);
  await phone.setOffline(true);
  await review.locator(".answer-option:visible").getByText("分配；拨给", { exact: true }).tap();
  await review.getByText("本题已记录").waitFor();
  await review.getByRole("button", { name: "收藏 allocate", exact: true }).tap();
  await calendar.locator('a[href="/words/allocate"]').waitFor({ state: "detached" });
  const queue = await pending();
  assert.deepEqual(queue.map(op => op.type).sort(), ["answer", "word-collection"]);
  assert.equal(new Set(queue.map(op => op.id)).size, 2);
  assert.deepEqual(await saved(), before);
  await fit("offline390", calendar);
  await review.close();
  await phone.setOffline(false);
  await page.waitForFunction(() => !Object.keys(localStorage).some(k => k.startsWith("lexi-pending-v1:")));
  await synced();
  const after = await saved();
  assert.equal(after.revision, 5);
  assert.equal(after.progress.words.allocate.mistaken, false);
  assert.equal(after.progress.wordCollection.allocate.favorite.value, true);
  assert.deepEqual(after.progress.words[id], before.progress.words[id]);
  const replay = await post(peer, "/api/progress", { accountId: account.id, operations: queue });
  assert.deepEqual(replay.acknowledged, queue.map(op => op.id));
  assert.deepEqual(await saved(), after);
  console.log("PASS weekly book, due details, offline answer and favorite persisted once, distinct homograph unaffected");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/app");
  await synced();
  await fit("home1280");
  await page.locator(".study-shortcuts a[href='/reports']").press("Enter");
  await button("按词书回看").press("Enter");
  await weekly.getByRole("button", { name: /港口英语/ }).press("Enter");
  await fit("weekly1280", weekly);
  const other = await phone.newPage();
  await other.goto("/account");
  const event = other.waitForEvent("download");
  await other.getByRole("button", { name: "导出学习数据" }).click();
  const { exportedAt, ...download } = JSON.parse(await readFile(await (await event).path(), "utf8"));
  assert.ok(Number.isFinite(Date.parse(exportedAt)));
  assert.deepEqual(download, after);
  await other.getByRole("button", { name: "退出登录" }).click();
  await other.getByLabel("学习昵称").waitFor();
  await weekly.locator('a[href="/words/' + id + '"]').waitFor({ state: "detached" });
  await post(phone, "/api/account", { action: "signup", displayName: "舟二", ...credentials() });
  await page.reload();
  await synced();
  await page.goto("/wordbooks/" + book.id);
  await main.getByText("暂时找不到这本词书").waitFor();
  await page.goto("/mistakes");
  await main.getByText("这里暂时很清爽").waitFor();
  assert.doesNotMatch(await main.innerText(), /港口英语|allocate/);
  assert.equal((await saved(phone)).revision, 0);
  assert.deepEqual(await saved(), after);
  assert.deepEqual(errors, []);
  console.log("PASS downloaded file, dual-tab logout, new account empty, peer history retained");
} finally {
  await browser.close();
}
