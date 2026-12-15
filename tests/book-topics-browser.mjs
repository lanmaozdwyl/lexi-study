// Run on an isolated Next build with a temporary database and synthetic accounts.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { exportWordbookCsv } from "../lib/book-management.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.protocol, "http:");
assert.ok(Number(origin.port) > 42105);
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/tmp\/lexi-/);
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const context = await browser.newContext({ baseURL: origin.origin, hasTouch: true });
context.setDefaultTimeout(9000);
const shots = process.env.LEXI_PWA_SHOTS;
const headers = { Origin: origin.origin };
const user = () => ({ username: "bt_" + randomUUID().slice(0, 8), password: randomUUID() });
const errors = [];
let writes = 0;
context.on("page", tab => tab.on("pageerror", error => errors.push(error.message)));
context.on("request", req => { if (req.method() !== "GET") writes++; });
const page = await context.newPage();
const peer = await context.newPage();
const main = page.getByRole("main");
const region = main.getByRole("region", { name: "词条与例句" });
const select = region.getByLabel("按主题筛选");
const query = region.getByLabel("搜索本书词条");
const btn = (name, tab = page) => tab.getByRole("button", { name, exact: true });
const cards = region.locator("article");
const synced = tab => tab.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
const pending = () => page.evaluate(() => Object.entries(localStorage).filter(([key]) => key.startsWith("lexi-pending-v1:")).sort());
const open = async id => {
  await page.goto("/wordbooks/" + id);
  await select.waitFor();
  assert.equal(await select.inputValue(), "");
  assert.equal(await query.inputValue(), "");
};
async function fit(width, label) {
  await page.setViewportSize({ width, height: 820 });
  await region.evaluate(el => el.scrollIntoView({ block: "start" }));
  await page.evaluate(() => document.fonts.ready);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (shots) await page.screenshot({ path: join(shots, label + ".png"), animations: "disabled" });
}
async function count(match, total, shown = Math.min(match, 20)) {
  await region.getByText("匹配 " + match + " / 全书 " + total + " 词", { exact: true }).waitFor();
  assert.equal(await cards.count(), shown);
}
async function snapshot() {
  const state = await (await context.request.get("/api/progress")).json();
  const { exportedAt, ...file } = await (await context.request.get("/api/account/export")).json();
  assert.ok(Number.isFinite(Date.parse(exportedAt)));
  assert.deepEqual(file, { ...state, schemaVersion: 1 });
  assert.deepEqual(await pending(), []);
  return state;
}
async function csv(book) {
  const event = page.waitForEvent("download");
  await btn("导出词表").tap();
  const file = await readFile(await (await event).path(), "utf8");
  assert.equal(file, exportWordbookCsv(book));
  assert.equal(previewWordbook(file).words.length, 100);
}
async function login(credentials) {
  await peer.goto("/account");
  await btn("已有账号", peer).click();
  await peer.getByLabel("用户名", { exact: true }).fill(credentials.username);
  await peer.getByLabel("密码", { exact: true }).fill(credentials.password);
  await btn("登录并同步", peer).click();
  await btn("退出登录", peer).waitFor();
  await synced(page);
}
try {
  const primary = user();
  const result = await context.request.post("/api/account", { headers, data: { action: "signup", displayName: "舟", ...primary } });
  assert.equal(result.status(), 200);
  const { account } = await result.json();
  const large = "中文主题".repeat(10);
  const rows = Array.from({ length: 100 }, (_, i) => {
    const word = i ? "word" + String.fromCharCode(97 + Math.floor(i / 26), 97 + i % 26) : "allocate";
    return [word, "词义" + i, "I read " + word + " today.", i < 60 ? "日常" : i < 99 ? large : ""].join("\t");
  });
  const tsv = ["单词\t释义\t例句\t主题", ...rows].join("\n");
  const books = [];
  for (const name of ["daily-life", "study-campus", "workplace", "max"]) {
    const text = name === "max" ? tsv : await readFile("public/wordbooks/" + name + "-50.csv", "utf8");
    const preview = previewWordbook(text, name === "max" ? "tsv" : "csv");
    assert.deepEqual(preview.issues, []);
    books.push(makeImportedBook(name, "原创", preview.words, new Date().toISOString()));
  }
  const custom = books.at(-1);
  const when = new Date(Date.now() - 3600000).toISOString();
  const operations = [...books.map(book => ({ type: "wordbook-import", book })),
    { type: "answer", wordId: custom.wordIds[0], choiceIndex: 1 },
    { type: "answer", wordId: "allocate", choiceIndex: 1 },
  ].map(op => ({ ...op, at: when, timezone: "UTC", id: randomUUID() }));
  const posted = await context.request.post("/api/progress", { headers, data: { accountId: account.id, operations } });
  assert.equal(posted.status(), 200);
  assert.equal((await posted.json()).acknowledged.length, operations.length);
  await open("daily");
  await synced(page);
  const before = await snapshot();
  const initial = writes;
  for (const id of ["daily", "cet4"]) {
    await open(id);
    await select.focus();
    await select.selectOption("u:学习与工作");
    await select.press("Tab");
    assert.equal(await btn("全部").evaluate(el => el === document.activeElement), true);
    assert.equal(await select.inputValue(), "u:学习与工作");
    await btn("已学").press("Enter");
    await count(1, id === "daily" ? 8 : 4);
    assert.equal(await cards.locator("h3").innerText(), "allocate");
    assert.equal(await cards.locator("a").first().getAttribute("href"), "/words/allocate?from=" + id);
  }
  for (const book of books.slice(0,3)) {
    await open(book.id);
    for (const unit of new Set(book.words.map(w => w.unit))) {
      await select.selectOption("u:" + unit);
      const expected = book.words.filter(w => w.unit === unit);
      await count(expected.length, 50);
      assert.deepEqual(await cards.locator("h3").allInnerTexts(), expected.slice(0,20).map(w => w.word));
    }
  }
  await open(custom.id);
  await csv(custom);
  await btn("再显示 20 个词").tap();
  await count(100, 100, 40);
  await select.selectOption("u:日常");
  await count(60, 100);
  await btn("再显示 20 个词").tap();
  await count(60, 100, 40);
  await query.fill("词义");
  await count(60, 100);
  await btn("再显示 20 个词").tap();
  await btn("未学").tap();
  await count(59, 100);
  await query.fill("ALLOCATE");
  await count(0,100);
  await main.getByText("没有找到匹配词条").waitFor();
  await fit(390, "empty");
  for (const title of ["待巩固", "到期复习"]) {
    await btn(title).tap();
    await count(1, 100);
    assert.equal(await cards.locator("a").last().getAttribute("href"), "/study/" + custom.wordIds[0]);
  }
  await csv(custom);
  assert.equal(page.url(), origin.origin + "/wordbooks/" + custom.id);
  await fit(1280, "due");
  await btn("清除筛选").press("Enter");
  assert.ok(await query.evaluate(el => el === document.activeElement));
  await count(100, 100);
  await select.selectOption("u:" + large);
  await count(39, 100);
  await fit(320, "long");
  await select.selectOption("u:我的词汇");
  await count(1, 100);
  await main.getByRole("link", { name: "返回我的词书" }).tap();
  await page.waitForURL("**/wordbooks");
  await page.goBack();
  await count(100, 100);
  assert.equal(await select.inputValue(), "");
  assert.equal(writes, initial);
  assert.deepEqual(await snapshot(), before);
  console.log("PASS all CSV topics, TSV 100, shared vs distinct IDs, empty and long labels, status, keyboard, touch, export and navigation");

  await context.setOffline(true);
  await main.locator(".rename-book summary").tap();
  await main.getByLabel("词书名称").fill("港口词汇");
  await btn("保存名称").tap();
  await main.getByRole("heading", { name: "港口词汇" }).waitFor();
  const queue = await pending();
  assert.equal(queue.length, 1);
  await select.selectOption("u:日常");
  await count(60, 100);
  await csv(custom);
  assert.deepEqual(await pending(), queue);
  await context.setOffline(false);
  await synced(page);
  const renamed = await snapshot();
  assert.equal(renamed.revision, before.revision + 1);
  assert.deepEqual(renamed.progress.words, before.progress.words);
  await btn("归档词书").tap();
  await btn("恢复词书").waitFor();
  assert.equal(await cards.locator("a").count(), 0);
  assert.equal(await main.getByRole("link", { name: "本书专项练习" }).count(), 0);
  await csv(custom);
  await synced(page);
  await btn("恢复词书").tap();
  await btn("归档词书").waitFor();
  await synced(page);
  const restored = await snapshot();
  assert.equal(restored.revision, before.revision + 3);
  assert.deepEqual(restored.progress.words, before.progress.words);
  console.log("PASS offline pending rename, upload once, archive, restore, schedules");

  await query.fill("allocate");
  assert.equal((await context.request.delete("/api/account", { headers, data: {} })).status(), 200);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await main.getByRole("heading", { name: "请重新登录" }).waitFor();
  assert.equal(await region.count(), 0);
  await login(primary);
  await count(100, 100);
  assert.deepEqual(await snapshot(), restored);
  await query.fill("allocate");
  await btn("退出登录", peer).tap();
  await main.getByRole("heading", { name: "暂时找不到这本词书" }).waitFor();
  await open("daily");
  await query.fill("allocate");
  const secondary = user();
  const other = await browser.newContext({ baseURL: origin.origin });
  assert.equal((await other.request.post("/api/account", { headers, data: { action: "signup", displayName: "舟二", ...secondary } })).status(), 200);
  await login(secondary);
  await count(8, 8);
  assert.equal(await query.inputValue(), "");
  const empty = await snapshot();
  assert.equal(empty.revision, 0);
  assert.equal(await main.getByText("港口词汇").count(), 0);
  assert.deepEqual(errors, []);
  console.log("PASS expired account, re-login, two tabs and account isolation");
} finally {
  await browser.close();
}
