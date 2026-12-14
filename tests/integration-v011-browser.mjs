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
assert.ok(origin.port && !["3000", "41932", "41945", "41961", "41965"].includes(origin.port));
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/tmp\/lexi-/);
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const shots = process.env.LEXI_INTEGRATION_SHOTS;
const headers = { Origin: origin.origin };
const draft = "draft-" + randomUUID();
let errors = 0, sentDraft = false, writes = 0;
async function device(width, height) {
  const context = await browser.newContext({ baseURL: origin.origin, viewport: { width, height }, hasTouch: true });
  context.setDefaultTimeout(12000);
  context.on("page", tab => tab.on("pageerror", () => errors++));
  context.on("request", request => {
    if (request.url().includes(draft) || request.postData()?.includes(draft)) sentDraft = true;
    if (request.method() !== "GET") writes++;
  });
  return context;
}
const phone = await device(320, 680);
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
const credentials = () => ({ username: "v11_" + randomUUID().slice(0, 8), password: randomUUID() });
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
  if (shots) await tab.screenshot({ path: join(shots, "v011-" + name + ".png"), animations: "disabled" });
}
try {
  const first = credentials();
  await auth(phone, "signup", first);
  await auth(desktop, "login", first);
  await page.goto("/app");
  await synced();
  await link("拼写记录与重练").tap();
  await main.getByText(/还没有已保存的拼写结果/).waitFor();
  await page.locator(".mobile-nav").getByText("首页").tap();
  await page.locator(".goal-control summary").tap();
  await page.getByLabel("每日新词上限").fill("1");
  await button("保存目标").tap();
  await synced();
  await link("试学职场沟通").tap();
  await button("加入并开始学习").tap();
  await page.locator(".answer-option:visible").filter({ hasText: "财务室" }).tap();
  await button("收藏 reception").tap();
  await button("模糊").tap();
  await button("查看本轮结果").tap();
  await synced();
  assert.equal(await link("查看拼写分组").getAttribute("href"), "/stats#spelling");
  await fit(page, "formal320");
  const formal = (await saved()).progress;
  const book = formal.customBooks[0];
  const id = book.wordIds[0];
  assert.equal(formal.studyPlan.newLimit, 1);
  assert.equal(formal.words[id].attempts, 1);
  assert.ok(formal.words[id].mistaken && formal.words[id].dueAt);
  assert.equal(formal.wordCollection[id].favorite.value, true);
  assert.equal(formal.wordCollection[id].familiarity.value, "unsure");

  await button("语境填空自测").tap();
  await page.getByRole("switch").check();
  const field = page.getByLabel("填写目标词");
  await field.fill(draft);
  await field.press("Enter");
  await button("显示答案").tap();
  await button("查看自测结果").tap();
  await synced();
  const before = await saved();
  assert.equal(before.progress.spelling.words[id].lastOutcome, "shownAfterWrong");
  await link("查看拼写记录与分组重练 →").tap();
  const controls = page.getByRole("region", { name: "按最近拼写结果重练" });
  await controls.getByLabel("按词书筛选").selectOption(book.id);
  await controls.getByRole("button", { name: /^拼错后揭晓/ }).tap();
  await controls.getByLabel("本轮题量").fill("1");
  await controls.scrollIntoViewIfNeeded();
  await fit(page, "groups320");
  await button("开始分组重练").press("Enter");
  await main.getByText(/The courier left a parcel/).first().waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await phone.setOffline(true);
  await page.locator(".sync-badge:visible").filter({ hasText: "已离线" }).waitFor();
  await field.fill("reception");
  await field.press("Enter");
  await button("查看自测结果").tap();
  await button("结束自测").tap();
  await controls.getByText(/最近一次都独立拼对了/).waitFor();
  const queue = await pending();
  assert.equal(queue.length, 1);
  const [op] = queue;
  assert.deepEqual([op.type, op.wordId, op.outcome, op.retry], ["spelling-attempt", id, "correct", true]);
  assert.deepEqual(Object.keys(op).sort(), ["at", "id", "outcome", "retry", "timezone", "type", "wordId"]);
  assert.equal(await page.evaluate(text => JSON.stringify([localStorage, sessionStorage]).includes(text), draft), false);
  assert.equal(hash(await saved()), hash(before));
  await fit(page, "offline390");
  await phone.setOffline(false);
  await synced();
  assert.deepEqual(await pending(), []);
  const after = await saved();
  assert.equal(after.revision, before.revision + 1);
  assert.equal(after.progress.spelling.words[id].retry.correct, 1);
  assert.equal(after.progress.spelling.words[id].lastRetry, true);
  const withoutSpelling = progress => {
    const copy = structuredClone(progress);
    delete copy.spelling;
    return hash(copy);
  };
  assert.equal(withoutSpelling(after.progress), withoutSpelling(formal));
  const duplicate = await desktop.request.post("/api/progress", {
    headers, data: { accountId: after.account.id, operations: queue },
  });
  assert.equal(duplicate.status(), 200);
  assert.deepEqual((await duplicate.json()).acknowledged, [op.id]);
  assert.equal(hash(await saved()), hash(after));
  console.log("PASS formal study, opt-in, retry offline, deduplication, no schedule or daily activity changes", before.revision, after.revision);

  await peer.goto("/reports");
  await synced(peer);
  await peer.getByRole("region", { name: "累计拼写" }).getByRole("link", { name: /分组重练/ }).press("Enter");
  await peer.getByText(/最近一次都独立拼对了/).waitFor();
  await peer.locator(".side-nav").getByText("学习首页").click();
  await peer.waitForURL("**/app");
  await peer.getByRole("main").getByRole("link", { name: "拼写记录与重练" }).waitFor();
  await peer.locator(".side-nav").getByRole("link", { name: "拼写重练" }).press("Enter");
  await peer.waitForURL("**/stats#spelling");
  await peer.getByText(/最近一次都独立拼对了/).waitFor();
  await fit(peer, "peer1280");
  await page.locator(".mobile-nav").getByText("统计").tap();
  await main.getByRole("link", { name: /拼写记录与分组重练/ }).tap();
  await controls.waitFor();
  await page.locator(".sync-badge:visible").tap();
  const file = page.waitForEvent("download");
  await button("导出学习数据").tap();
  const path = await (await file).path();
  const raw = await readFile(path, "utf8");
  assert.ok(!raw.includes(draft));
  const exported = JSON.parse(raw);
  assert.equal(exported.revision, after.revision);
  assert.equal(hash(exported.progress), hash(after.progress));
  const input = page.getByLabel("选择个人数据 JSON 文件");
  const summary = page.getByRole("region", { name: "文件结构可识别" });
  const open = () => link("检查本地导出文件").tap();
  await open();
  await input.waitFor();
  const count = writes;
  await input.setInputFiles(path);
  await summary.waitFor();
  assert.equal(await summary.locator("dt").filter({ hasText: "修订号" }).locator("+ dd").innerText(), String(after.revision));
  await fit(page, "file390");
  await link("返回账号页").tap();
  await open();
  await input.waitFor();
  assert.equal(await summary.count(), 0);
  assert.equal(await input.evaluate(el => el.files.length), 0);
  assert.equal(writes, count);
  assert.deepEqual(await pending(), []);
  assert.equal(hash(await saved(phone)), hash(after));
  await link("返回账号页").tap();
  await button("退出登录").tap();
  await page.getByLabel("学习昵称").waitFor();
  await auth(phone, "signup", credentials());
  await page.goto("/account/check-export");
  await synced();
  const fresh = await saved(phone);
  assert.notEqual(fresh.account.id, after.account.id);
  await input.setInputFiles(path);
  await main.getByRole("alert").filter({ hasText: "不属于当前登录账号" }).waitFor();
  assert.equal(await summary.count(), 0);
  assert.equal(hash(await saved(phone)), hash(fresh));
  assert.equal(hash(await saved()), hash(after));
  assert.equal(errors, 0);
  assert.equal(sentDraft, false);
  console.log("PASS desktop + mobile navigation, report, export read-only, navigation reset, second account, 320/390/1280, Chrome", browser.version());
} finally {
  await browser.close();
}
