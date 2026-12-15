// Use an isolated production server, synthetic accounts and an empty screenshot directory.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { demoWords } from "../lib/study-data.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.equal(origin.protocol, "http:");
assert.equal(origin.hostname, "127.0.0.1");
assert.ok(origin.port && ![3000, 3404, 3462, 41932, 41945, 41961, 41965, 41985, 41991, 41992, 41995,
  42031, 42032, 42033, 42034, 42035].includes(Number(origin.port)));
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/tmp\/lexi-/);
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const shots = process.env.LEXI_PWA_SHOTS;
const headers = { Origin: origin.origin };
const credentials = () => ({ username: "mf_" + randomUUID().slice(0, 8), password: randomUUID() });
const same = (actual, expected, message) => assert.ok(isDeepStrictEqual(actual, expected), message);
const button = (page, name) => page.getByRole("button", { name, exact: true });
const link = (page, name) => page.getByRole("link", { name, exact: true });
const panel = page => page.getByRole("region", { name: "筛选待巩固词" });
const book = page => panel(page).getByRole("combobox", { name: "词书" });
const rating = page => panel(page).getByRole("combobox", { name: "熟悉程度" });
const clear = page => button(page, "清除筛选");
const cards = page => page.getByRole("article");
const synced = page => page.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
const pending = page => page.evaluate(() => Object.entries(localStorage)
  .filter(([key]) => key.startsWith("lexi-pending-v1:")).sort().map(([, value]) => JSON.parse(value)));
const writes = [];
const errors = [];

const rows = Array.from({ length: 24 }, (_, i) => {
  const word = "harbor" + String.fromCharCode(97 + i);
  return word + ",海港" + (i + 1) + ",We call at " + word + " in May.";
});
const preview = previewWordbook(["word,meaning,context,distractor1,distractor2,distractor3",
  ...["allocate,划拨经费,They allocate funds every year.", ...rows].map(row => row + ",甲,乙,丙"),
].join("\n"));
assert.equal(preview.issues.length, 0);
const custom = makeImportedBook("航运与港口练习册 · 海运实务与物流规划", "合成测试", preview.words, new Date().toISOString());
const [other] = custom.wordIds;
const words = [...demoWords, ...custom.words];
const wrong = wordId => ({
  type: "answer", wordId, choiceIndex: (words.find(word => word.id === wordId).answerIndex + 1) % 4,
});
const mark = (wordId, value) => ({ type: "word-collection", wordId, field: "familiarity", value });
const seed = [
  { type: "wordbook-import", book: custom },
  { type: "study-plan", plan: { newLimit: 2, reviewLimit: 3, order: "review-first", strategy: "due" }, dailyGoal: 7 },
  ...["allocate", "vivid", "retain", ...custom.wordIds].map(wrong),
  mark("allocate", "unsure"), mark("vivid", "unmarked"), mark("retain", "unknown"), mark(other, "known"),
];

async function profile(browser, user, items) {
  const context = await browser.newContext({ baseURL: origin.origin, hasTouch: true, viewport: { width: 390, height: 844 } });
  context.setDefaultTimeout(10000);
  context.on("page", page => {
    page.on("pageerror", () => errors.push("page error"));
    page.on("console", event => {
      if ([custom.name, custom.id, other, "划拨经费"].some(text => event.text().includes(text))) errors.push("private log");
    });
  });
  context.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== origin.origin) errors.push("unexpected origin");
    if (request.method() !== "GET") {
      if (url.pathname === "/api/progress") writes.push(...request.postDataJSON().operations);
      else if (url.pathname !== "/api/account") errors.push("unexpected mutation");
    }
  });
  const auth = await context.request.post("/api/account", { headers, data: { action: "signup", displayName: "行舟", ...user } });
  assert.equal(auth.status(), 200);
  const { account } = await auth.json();
  const operations = items.map(item => ({ ...item, id: randomUUID(), timezone: "UTC", at: new Date().toISOString() }));
  const result = await context.request.post("/api/progress", { headers, data: { accountId: account.id, operations } });
  assert.equal(result.status(), 200);
  return context.newPage();
}

async function snapshot(page, download = false) {
  const saved = await page.request.get("/api/progress");
  assert.equal(saved.status(), 200);
  const state = await saved.json();
  let file;
  if (download) {
    const tab = await page.context().newPage();
    await tab.goto("/account");
    await synced(tab);
    const event = tab.waitForEvent("download");
    await button(tab, "导出学习数据").tap();
    file = JSON.parse(await readFile(await (await event).path(), "utf8"));
    await tab.close();
  } else {
    const response = await page.request.get("/api/account/export");
    assert.equal(response.status(), 200);
    file = await response.json();
  }
  const { exportedAt, ...rest } = file;
  assert.ok(Number.isFinite(Date.parse(exportedAt)));
  same(rest, { ...state, schemaVersion: 1 }, "entire export including revision, schedule, goals and activity");
  assert.equal((await pending(page)).length, 0);
  return state;
}

async function fit(page, name, width) {
  await page.setViewportSize({ width, height: width === 320 ? 740 : 900 });
  await page.evaluate(async () => {
    window.scrollTo(0, 0);
    await document.fonts.ready;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + " overflow");
  assert.ok(await page.locator(".mistake-page :is(select, button, a):visible").evaluateAll(items =>
    items.length > 0 && items.every(el => el.offsetHeight >= 44 && el.offsetWidth >= 44)), name + " target size");
  if (shots) await page.screenshot({ path: join(shots, name + "-" + width + ".png"), animations: "disabled" });
}

async function open(page) {
  await page.goto("/mistakes");
  await synced(page);
  await panel(page).waitFor();
}

async function count(page, hits, total = 28, visible = Math.min(12, hits)) {
  await panel(page).getByRole("status").filter({ hasText: "命中 " + hits + " 个 / 共 " + total + " 个待巩固" }).waitFor();
  assert.equal(await cards(page).count(), visible);
  assert.equal(page.url(), origin.origin + "/mistakes");
}

async function defaults(page, total = 28) {
  await count(page, total, total);
  assert.equal(await book(page).inputValue(), "");
  assert.equal(await rating(page).inputValue(), "");
  assert.ok(await clear(page).isDisabled());
}

// Only observe an already loaded page, apart from explicit actions and account refreshes.
async function readOnly(page, label, run) {
  await page.waitForLoadState("networkidle");
  const events = [];
  const request = event => events.push(event.method() + " " + new URL(event.url()).pathname.split("/")[1]);
  const log = () => events.push("console");
  const local = () => page.evaluate(() => [
    ...[localStorage, sessionStorage].map(store => Object.entries(store).sort()), history.length,
  ]);
  const before = await local();
  await page.evaluate(() => {
    window.mutations = 0;
    for (const key of ["setItem", "removeItem", "clear"]) {
      const original = Storage.prototype[key];
      Storage.prototype[key] = function (...args) {
        window.mutations++;
        return original.apply(this, args);
      };
    }
  });
  page.on("request", request);
  page.on("console", log);
  await run();
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  page.off("request", request);
  page.off("console", log);
  assert.deepEqual(events, [], label);
  assert.equal(await page.evaluate(() => window.mutations), 0);
  same(await local(), before, label + " storage, pending queue and history");
  console.log("PASS", label, "zero requests, console events and storage writes");
}

async function browse(page) {
  await defaults(page);
  const before = await snapshot(page, true);
  await synced(page);
  await fit(page, "overview", 1280);
  await readOnly(page, "selectors and batches", async () => {
    assert.equal(await cards(page).getByRole("heading", { name: "allocate" }).count(), 2);
    await book(page).focus();
    await book(page).selectOption("daily");
    await count(page, 3);
    await page.keyboard.press("Tab");
    assert.ok(await rating(page).evaluate(el => el === document.activeElement));
    await rating(page).selectOption("unmarked");
    await count(page, 1);
    await cards(page).getByRole("heading", { name: "vivid" }).waitFor();
    await rating(page).selectOption("known");
    await count(page, 0);
    await page.getByRole("heading", { name: "没有符合条件的待巩固词" }).waitFor();
    await fit(page, "empty", 320);
    await clear(page).press("Enter");
    assert.ok(await book(page).evaluate(el => el === document.activeElement));
    for (const [id, hits] of [["cet4", 2], ["graduate", 1], ["daily", 3]]) {
      await book(page).selectOption(id);
      await count(page, hits);
      assert.equal(await cards(page).getByRole("heading", { name: "allocate" }).count(), 1);
    }
    await rating(page).selectOption("unknown");
    await count(page, 1);
    await cards(page).getByRole("heading", { name: "retain" }).waitFor();
    await book(page).selectOption(custom.id);
    await rating(page).selectOption("known");
    await count(page, 1);
    assert.equal(await link(cards(page), "再练一次").getAttribute("href"), "/study/" + other);
    for (const width of [320, 390, 1280]) await fit(page, "filtered", width);
    await rating(page).selectOption("unmarked");
    await count(page, 24);
    await clear(page).tap();
    await defaults(page);
    await button(page, "再显示 12 个").press("Enter");
    await count(page, 28, 28, 24);
    assert.ok(await cards(page).nth(12).evaluate(el => document.activeElement === el));
    await page.keyboard.press("Tab");
    assert.ok(await cards(page).nth(12).getByRole("button").evaluate(el => document.activeElement === el));
    await button(page, "再显示 4 个").tap();
    await count(page, 28, 28, 28);
    assert.ok(await cards(page).nth(24).evaluate(el => document.activeElement === el));
    const links = await cards(page).getByRole("link").evaluateAll(items => items.map(el => el.getAttribute("href")));
    same(links, ["allocate", "vivid", "retain", ...custom.wordIds].map(id => "/study/" + id), "ordered IDs across batches");
    await book(page).selectOption(custom.id);
    await count(page, 25);
  });
  await page.reload();
  await synced(page);
  await defaults(page);
  await rating(page).selectOption("unsure");
  await count(page, 1);
  await link(page.getByRole("main"), "生词本").tap();
  await page.waitForURL("**/collection");
  await page.getByLabel("按词书筛选").waitFor();
  await page.goBack();
  await page.waitForURL("**/mistakes");
  await defaults(page);
  same(await snapshot(page, true), before, "filters, reload, Activity navigation and downloads");
  assert.equal(writes.length, 0);
  console.log("PASS widths, touch, keyboard, IDs, focus, reload, history, two downloads, revision", before.revision);
  return before;
}

const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
try {
  console.log("Chrome", browser.version());
  const primary = credentials();
  const page = await profile(browser, primary, seed);
  await open(page);
  await browse(page);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
