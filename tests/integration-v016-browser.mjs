// Exercise 0.16.0 capabilities across accounts, viewports, compat modes, and offline sync.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.protocol, "http:");
assert.ok(Number(origin.port) > 42115);
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/tmp\/lexi-/);
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const shots = process.env.LEXI_INTEGRATION_SHOTS;
if (shots) await mkdir(shots, { recursive: true });
const headers = { Origin: origin.origin };
const phone = await browser.newContext({ baseURL: origin.origin, viewport: { width: 320, height: 740 }, hasTouch: true });
const peer = await browser.newContext({ baseURL: origin.origin });
const legacyContext = await browser.newContext({ baseURL: origin.origin, viewport: { width: 320, height: 680 }, hasTouch: true, isMobile: true });
await legacyContext.addInitScript(() => {
  try {
    if (typeof AbortSignal !== "undefined" && AbortSignal) {
      Object.defineProperty(AbortSignal, "timeout", { value: undefined, configurable: true, writable: true });
    }
  } catch {}
  try {
    Object.defineProperty(globalThis, "structuredClone", { value: undefined, configurable: true, writable: true });
  } catch {}
});
phone.setDefaultTimeout(12000);
legacyContext.setDefaultTimeout(12000);
let writes = 0;
const errors = [];
phone.on("page", tab => tab.on("pageerror", error => errors.push(error.message)));
phone.on("request", req => { if (req.method() !== "GET") writes++; });
legacyContext.on("page", tab => tab.on("pageerror", error => errors.push(error.message)));

const page = await phone.newPage();
const main = page.getByRole("main");
const button = (name, target = page) => target.getByRole("button", { name, exact: true });
const synced = (tab = page) => tab.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
const pending = () => page.evaluate(() => Object.entries(localStorage)
  .filter(([key]) => key.startsWith("lexi-pending-v1:")).map(([, value]) => JSON.parse(value)));
const credentials = () => ({ username: "v16_" + randomUUID().slice(0, 8), password: randomUUID() });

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
async function fit(label, element, target = page) {
  if (element) await element.evaluate(el => el.scrollIntoView({ block: "start" }));
  await target.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  assert.ok(await target.evaluate(() => document.documentElement.scrollWidth <= innerWidth), label);
  if (shots) await target.screenshot({ path: join(shots, "v016-" + label + ".png"), animations: "disabled" });
}
async function assertModernCompatEmpty(target, routeLabel) {
  const host = await target.evaluate(() => {
    const el = document.querySelector("#lexi-browser-compat-host");
    const rect = el ? el.getBoundingClientRect() : null;
    return { exists: Boolean(el), children: el ? el.children.length : -1, height: rect ? rect.height : -1 };
  });
  assert.equal(host.exists, true, routeLabel + " missing compat host");
  assert.equal(host.children, 0, routeLabel + " unexpected compat alert");
  assert.equal(host.height, 0, routeLabel + " compat host height != 0");
}
async function dispatchInstallPrompt(target) {
  return target.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    Object.defineProperty(event, "prompt", { value: async () => {} });
    Object.defineProperty(event, "userChoice", { value: Promise.resolve({ outcome: "dismissed", platform: "web" }) });
    window.dispatchEvent(event);
  });
}

try {
  // 1. Legacy browser compatibility probe in simulated pre-ES2020 context
  const legacyPage = await legacyContext.newPage();
  await legacyPage.goto("/app", { waitUntil: "domcontentloaded" });
  const compatAlert = legacyPage.locator('#lexi-browser-compat-host aside[role="alert"][aria-label="浏览器兼容提示"]');
  await compatAlert.waitFor({ state: "visible" });
  const dismissBox = await button("暂时关闭", compatAlert).boundingBox();
  assert.ok(dismissBox && dismissBox.width >= 44 && dismissBox.height >= 44);
  await fit("compat-legacy320", compatAlert, legacyPage);
  await legacyPage.setViewportSize({ width: 1280, height: 900 });
  await fit("compat-legacy1280", compatAlert, legacyPage);
  await button("暂时关闭", compatAlert).press("Enter");
  await compatAlert.waitFor({ state: "detached" });
  await legacyContext.close();
  console.log("PASS simulated old browser compat alert rendered pre-hydration and dismissed cleanly");

  // 2. Modern browser + account setup + compact mobile install banner
  const user = credentials();
  const { account } = await post(phone, "/api/account", { action: "signup", displayName: "舟启", ...user });
  await post(peer, "/api/account", { action: "login", ...user });
  const due = new Date(Date.now() - 3600000);
  await post(peer, "/api/progress", {
    accountId: account.id,
    operations: [{
      type: "answer", id: randomUUID(), wordId: "allocate", choiceIndex: 0,
      at: due.toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    }],
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/app");
  await synced();
  await page.locator(".app-footer").getByText("体验版 " + createRequire(import.meta.url)("../package.json").version, { exact: true }).waitFor();
  await assertModernCompatEmpty(page, "modern /app");

  await dispatchInstallPrompt(page);
  const installBanner = page.locator('aside[aria-label="安装、网络与版本提示"]');
  await installBanner.getByText("将词舟添加到设备", { exact: true }).waitFor();
  const bannerHeight = await installBanner.evaluate(el => el.getBoundingClientRect().height);
  const descVisible = await installBanner.locator("p").evaluate(el => getComputedStyle(el).display !== "none");
  assert.equal(descVisible, false);
  assert.ok(bannerHeight <= 76, "390px install banner height " + bannerHeight);
  await fit("install-app390", installBanner);

  await page.goto("/study");
  await main.locator(".answer-option:visible").first().waitFor();
  await dispatchInstallPrompt(page);
  await installBanner.getByText("将词舟添加到设备", { exact: true }).waitFor();
  await fit("install-study390", installBanner);
  await button("暂不安装", installBanner).tap();
  await installBanner.waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => sessionStorage.getItem("lexi-install-dismissed-v1")), "1");
  await page.reload();
  await main.locator(".answer-option:visible").first().waitFor();
  await dispatchInstallPrompt(page);
  await page.waitForTimeout(150);
  assert.equal(await installBanner.count(), 0);
  console.log("PASS 0.16.0 version, modern zero compat DOM, compact 390px install banner & sessionStorage dismiss");

  // 3. Import custom book (with homograph allocate) + second custom book (archived) & check /stats mastery
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/wordbooks/import");
  await main.getByLabel("选择 CSV 或 TSV 词表").setInputFiles({
    name: "harbor.csv", mimeType: "text/csv", buffer: Buffer.from([
      "word,meaning,context,unit,distractor1,distractor2,distractor3",
      "allocate,划拨资金,We allocate funds for the harbor each spring.,港口建设,抬高水位,缩减航线,修理码头",
      "sail,启航,We sail at sunrise.,船上生活,散步,潜水,出发前检查",
    ].join("\n")),
  });
  await main.getByLabel("词书名称").fill("港口英语");
  await main.getByLabel("内容来源").fill("自编例句");
  await main.getByRole("checkbox").check();
  await main.locator(".import-submit").tap();
  await main.getByText("已加入我的词书", { exact: true }).waitFor();
  await synced();

  await page.goto("/wordbooks/import");
  await main.getByLabel("选择 CSV 或 TSV 词表").setInputFiles({
    name: "hidden-book.csv", mimeType: "text/csv", buffer: Buffer.from([
      "word,meaning,context,unit,distractor1,distractor2,distractor3",
      "anchor,锚泊,Ships anchor outside the reef.,航运,起飞,滑行,倒车",
      "beacon,航标,The beacon flashes at night.,航运,票据,货物,乘客",
    ].join("\n")),
  });
  await main.getByLabel("词书名称").fill("已归档航运");
  await main.getByLabel("内容来源").fill("测试归档");
  await main.getByRole("checkbox").check();
  await main.locator(".import-submit").tap();
  await main.getByText("已加入我的词书", { exact: true }).waitFor();
  await synced();

  const imported = await saved();
  const harbor = imported.progress.customBooks.find(b => b.name === "港口英语");
  const archivedBook = imported.progress.customBooks.find(b => b.name === "已归档航运");
  assert.ok(harbor && archivedBook);
  const [id] = harbor.wordIds;

  await page.goto("/wordbooks/" + archivedBook.id);
  await button("归档词书").tap();
  await button("恢复词书").waitFor();
  await synced();

  await page.goto("/study/" + id);
  await main.locator(".answer-option:visible").getByText("修理码头", { exact: true }).tap();
  await synced();
  const beforeOffline = await saved();
  assert.equal(beforeOffline.progress.words[id].mistaken, true);

  await page.goto("/stats");
  await assertModernCompatEmpty(page, "modern /stats");
  const writeBeforeMastery = writes;
  const harborSection = main.getByRole("region", { name: "港口英语", exact: true });
  await harborSection.waitFor();
  assert.equal(await main.getByText("已归档航运").count(), 0);
  await button("掌握度明细 · 港口英语").tap();
  await harborSection.getByLabel("港口英语掌握度概览").waitFor();
  await harborSection.getByText(/跨书共用说明：本书词条均按独立词条 ID 统计/).waitFor();
  await harborSection.locator(`a[href="/words/${id}"]`).waitFor();
  assert.equal(await harborSection.locator('a[href="/words/allocate"]').count(), 0);
  assert.equal(writes, writeBeforeMastery);
  assert.deepEqual(await saved(), beforeOffline);
  await fit("stats-mastery320", harborSection);
  console.log("PASS /stats mastery expansion: homograph separated by ID, archived book excluded, zero writes");

  // 4. Offline answer + favorite updates mastery live and persists exactly once on reconnect
  await page.setViewportSize({ width: 390, height: 844 });
  const studyTab = await phone.newPage();
  await studyTab.goto("/study/allocate");
  await studyTab.locator(".answer-option:visible").first().waitFor();
  await synced(studyTab);
  await phone.setOffline(true);
  await studyTab.locator(".answer-option:visible").getByText("分配；拨给", { exact: true }).tap();
  await studyTab.getByText("本题已记录").waitFor();
  await studyTab.getByRole("button", { name: "收藏 allocate", exact: true }).tap();
  const queue = await pending();
  assert.deepEqual(queue.map(op => op.type).sort(), ["answer", "word-collection"]);
  assert.equal(new Set(queue.map(op => op.id)).size, 2);
  assert.deepEqual(await saved(), beforeOffline);
  await main.getByRole("region", { name: "日常核心", exact: true }).getByText("到期 0 词").waitFor();
  await fit("offline390", harborSection);
  await studyTab.close();

  await phone.setOffline(false);
  await page.waitForFunction(() => !Object.keys(localStorage).some(k => k.startsWith("lexi-pending-v1:")));
  await synced();
  const after = await saved();
  assert.equal(after.revision, beforeOffline.revision + 2);
  assert.equal(after.progress.words.allocate.mistaken, false);
  assert.equal(after.progress.wordCollection.allocate.favorite.value, true);
  assert.deepEqual(after.progress.words[id], beforeOffline.progress.words[id]);
  const replay = await post(peer, "/api/progress", { accountId: account.id, operations: queue });
  assert.deepEqual(replay.acknowledged, queue.map(op => op.id));
  assert.deepEqual(await saved(), after);

  // 5. Desktop screenshots, export verification, dual-tab logout and new account isolation
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/app");
  await synced();
  await assertModernCompatEmpty(page, "modern desktop /app");
  await fit("home1280");
  await page.goto("/stats");
  const desktopHarbor = main.getByRole("region", { name: "港口英语", exact: true });
  await button("掌握度明细 · 港口英语").press("Enter");
  await desktopHarbor.getByLabel("港口英语掌握度概览").waitFor();
  await fit("mastery1280", desktopHarbor);

  const other = await phone.newPage();
  await other.goto("/account");
  const event = other.waitForEvent("download");
  await other.getByRole("button", { name: "导出学习数据" }).click();
  const { exportedAt, ...download } = JSON.parse(await readFile(await (await event).path(), "utf8"));
  assert.ok(Number.isFinite(Date.parse(exportedAt)));
  assert.deepEqual(download, after);
  await other.getByRole("button", { name: "退出登录" }).click();
  await other.getByLabel("学习昵称").waitFor();
  await desktopHarbor.waitFor({ state: "detached" });
  await post(phone, "/api/account", { action: "signup", displayName: "舟次", ...credentials() });
  await page.reload();
  await synced();
  await page.goto("/wordbooks/" + harbor.id);
  await main.getByText("暂时找不到这本词书").waitFor();
  await page.goto("/stats");
  assert.doesNotMatch(await main.innerText(), /港口英语|已归档航运/);
  assert.equal((await saved(phone)).revision, 0);
  assert.deepEqual(await saved(), after);
  assert.deepEqual(errors, []);
  console.log("PASS download, dual-tab logout, account switch isolation and 8 screenshots");
} finally {
  await browser.close();
}
