// Run against an isolated production build. See docs/parallel/practice-recap.md.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.protocol, "http:");
assert.ok(origin.port && !["3000", "3404", "3462", "41932", "41945", "41961", "41965", "41985"].includes(origin.port));
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/tmp\/lexi-/);
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const shots = process.env.LEXI_PWA_SHOTS;
const headers = { Origin: origin.origin };
const errors = [];
const writes = [];
const credentials = () => ({ username: "recap_" + randomUUID().slice(0, 8), password: randomUUID() });
const button = (page, name) => page.getByRole("button", { name, exact: true });
const heading = (page, name) => page.getByRole("heading", { name, exact: true });
const synced = page => page.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
const choices = page => page.getByRole("group", { name: "答案选项" }).getByRole("button");
const mode = page => page.getByRole("combobox", { name: "重练题型" });
const retry = page => page.getByRole("button", { name: /^重练所选/ });
const row = (page, meaning) => page.getByRole("article").filter({ has: page.getByText(meaning, { exact: true }) });
const check = (page, meaning) => row(page, meaning).getByRole("checkbox");
const pending = page => page.evaluate(() => Object.entries(localStorage)
  .filter(([key]) => key.startsWith("lexi-pending-v1:")).sort());
const basic = "分配；分派", custom = "划拨经费", sail = "航行";
const meanings = new Map([[basic, "allocate"], [custom, "allocate"], [sail, "sail"]]);

function makeBook(name, ...rows) {
  const csv = ["word,meaning,context,distractor1,distractor2,distractor3", ...rows].join("\n");
  return makeImportedBook(name, "测试", previewWordbook(csv).words, new Date().toISOString());
}
const book = makeBook("航海练习", "allocate,划拨经费,We allocate funds.,甲,乙,丙", "sail,航行,We sail home.,甲,乙,丙");

async function profile(browser, user) {
  const context = await browser.newContext({ baseURL: origin.origin, hasTouch: true, viewport: { width: 390, height: 844 } });
  context.setDefaultTimeout(8000);
  context.on("page", tab => tab.on("pageerror", error => errors.push(error.message)));
  context.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== origin.origin) errors.push("external request");
    if (url.pathname === "/api/progress" && request.method() === "POST") writes.push(...request.postDataJSON().operations);
  });
  context.on("response", response => {
    if (response.status() >= 500) errors.push(new URL(response.url()).pathname);
  });
  const response = await context.request.post("/api/account", {
    headers, data: { action: "signup", displayName: "小舟", ...user },
  });
  assert.equal(response.status(), 200);
  return context.newPage();
}

// Check every account field and every progress field. Only the export timestamp varies.
async function snapshot(page) {
  const progress = await page.request.get("/api/progress");
  const download = await page.request.get("/api/account/export");
  assert.equal(progress.status(), 200);
  assert.equal(download.status(), 200);
  const saved = await progress.json();
  const { exportedAt, ...file } = await download.json();
  assert.ok(Number.isFinite(Date.parse(exportedAt)));
  const { id, username, displayName } = saved.account;
  assert.deepEqual(file, { ...saved, schemaVersion: 1, account: { id, username, displayName } });
  return saved;
}

async function submit(page, items) {
  const { account } = await snapshot(page);
  const operations = items.map(item => ({ ...item, id: randomUUID(), timezone: "UTC", at: new Date().toISOString() }));
  const result = await page.request.post("/api/progress", { headers, data: { accountId: account.id, operations } });
  assert.equal(result.status(), 200);
}

async function fit(page, name, width) {
  await page.setViewportSize({ width, height: width === 320 ? 720 : 860 });
  await page.evaluate(async () => {
    window.scrollTo(0, 0);
    await document.fonts.ready;
    await Promise.all(document.getAnimations().filter(a => a.effect.getTiming().iterations === 1).map(a => a.finished.catch(() => {})));
  });
  assert.deepEqual(await page.evaluate(() => [
    document.documentElement.scrollWidth > innerWidth,
    [...document.querySelectorAll("main button,main select,main article label")]
      .some(el => el.offsetWidth && el.offsetHeight < 44),
  ]), [false, false], name);
  if (shots) await page.screenshot({ path: join(shots, name + "-" + width + ".png"), animations: "disabled" });
}

async function start(page, path = "/practice", count = 1) {
  await page.goto(path);
  await synced(page);
  await page.getByRole("spinbutton").fill(String(count));
  await button(page, "开始练习").tap();
}

async function question(page, index, total, title = "看中文选英文") {
  await page.getByText(`第 ${index} / ${total} 题`, { exact: true }).waitFor();
  await heading(page, title).waitFor();
  assert.equal(await page.getByRole("progressbar").getAttribute("value"), String(index - 1));
  assert.ok(await choices(page).first().isEnabled());
  const labels = await choices(page).locator("b").allTextContents();
  assert.ok(labels.length >= 2 && labels.length <= 4);
  assert.equal(new Set(labels).size, labels.length);
  return labels;
}

async function reveal(page, last = true) {
  await button(page, "揭晓答案").tap();
  await button(page, last ? "查看结果" : "下一题").tap();
}

async function selected(page, number) {
  const tools = page.getByRole("region", { name: "自选重练" });
  await tools.getByText("已选 " + number + " 词", { exact: true }).waitFor();
  assert.equal(await retry(page).isDisabled(), number === 0);
  assert.equal(await button(page, "全部清空").isDisabled(), number === 0);
  if (!number) await tools.getByText(/请先勾选词条/).waitFor();
}

async function allOutcomes(page) {
  await start(page, "/practice", 3);
  for (let i = 1; i <= 3; i++) {
    const labels = await question(page, i, 3);
    const meaning = await page.getByRole("region", { name: "练习题" }).locator("p").first().innerText();
    const expected = meanings.get(meaning);
    assert.ok(expected && labels.includes(expected));
    if (meaning === custom) {
      await button(page, "揭晓答案").tap();
    } else if (meaning === basic) {
      await choices(page).nth(labels.findIndex(label => label !== expected)).dblclick();
      await heading(page, "答错了").waitFor();
    } else {
      await page.keyboard.press(String(labels.indexOf(expected) + 1));
      await heading(page, "答对了").waitFor();
    }
    await page.keyboard.press("Enter");
  }
  await heading(page, "本轮结果").waitFor();
  for (const name of ["重练错词", "重练揭晓词", "整轮重练", "重新选词"]) await button(page, name).waitFor();
  await selected(page, 0);
}

async function filters(page, peer) {
  await allOutcomes(page);
  await fit(page, "empty", 320);
  for (const [label, meaning] of [["答错", basic], ["已揭晓", custom], ["答对", sail]]) {
    await button(page, label + " 1").tap();
    assert.equal(await page.getByRole("article").count(), 1);
    await check(page, meaning).tap();
    assert.ok(await check(page, meaning).isChecked());
  }
  await selected(page, 3);
  await button(page, "全部清空").tap();
  await selected(page, 0);
  await button(page, "全部 3").tap();
  assert.equal(await page.getByRole("checkbox", { checked: true }).count(), 0);
  await check(page, basic).press("Space");
  assert.equal(await check(page, custom).isChecked(), false);
  await row(page, custom).getByRole("heading", { name: "allocate" }).tap();
  await selected(page, 2);
  await mode(page).selectOption("mixed");
  for (const width of [320, 390, 1280]) await fit(page, "mixed", width);
  await allOutcomes(peer);
  await check(peer, sail).tap();
  await selected(peer, 1);
  await selected(page, 2);
  assert.equal(await check(page, sail).isChecked(), false);
  console.log("Three outcome filters, clear hidden selections, same spelling, independent tabs and widths passed.");
}

async function offlineRetry(page, peer) {
  await page.context().setOffline(true);
  await retry(page).dblclick();
  await question(page, 1, 2);
  const first = await page.getByRole("region", { name: "练习题" }).locator("p").first().innerText();
  assert.ok([basic, custom].includes(first));
  await choices(page).filter({ hasText: "allocate" }).tap();
  await button(page, "下一题").tap();
  const labels = await question(page, 2, 2, "听发音选释义");
  const second = first === basic ? custom : basic;
  assert.ok(labels.includes(second) && !labels.includes(first));
  await page.getByText(/浏览器不支持语音朗读/).waitFor();
  assert.ok(await button(page, "朗读单词").isDisabled());
  await fit(page, "offline", 390);
  await button(page, "改用文字练习（本题及后续）").tap();
  await page.getByText(second, { exact: true }).waitFor();
  await reveal(page);
  await heading(page, "第 1 次重练结果").waitFor();
  await selected(page, 0);
  await button(page, "答错 0").tap();
  await page.getByText(/本轮没有答错的词条/).waitFor();
  await button(page, "查看全部").tap();
  assert.equal(await page.getByRole("checkbox").count(), 2);
  await check(page, custom).tap();
  await mode(page).selectOption("listen");
  await retry(page).tap();
  const single = await question(page, 1, 1, "听发音选释义");
  assert.ok(single.includes(custom) && !single.includes(basic));
  await button(page, "改用文字练习（本题及后续）").tap();
  await page.getByText(custom, { exact: true }).waitFor();
  await reveal(page);
  await selected(page, 0);
  await heading(page, "第 2 次重练结果").waitFor();
  assert.equal(await row(page, custom).getByRole("link").getAttribute("href"), "/words/" + book.wordIds[0]);
  await check(page, custom).tap();
  await retry(page).press("Enter");
  await question(page, 1, 1);
  await page.getByText(custom, { exact: true }).waitFor();
  await reveal(page);
  await selected(page, 0);
  await selected(peer, 1);
  assert.deepEqual(await pending(page), []);
  assert.deepEqual(await pending(peer), []);
  assert.deepEqual(writes, []);
  await page.context().setOffline(false);
  await synced(page);
  await synced(peer);
  console.log("Offline mixed, listen and text retries, no speech, repeated clicks, no queued changes passed.");
}

const browser = await chromium.launch({
  executablePath: process.env.LEXI_PWA_CHROME, headless: true, args: ["--disable-speech-api"],
});
try {
  console.log("Chrome", browser.version());
  const primary = credentials(), second = credentials();
  const page = await profile(browser, primary);
  const other = await profile(browser, second);
  const peer = await page.context().newPage();
  await submit(page, [
    { type: "wordbook-import", book },
    { type: "answer", wordId: "allocate", choiceIndex: 0 },
    { type: "study-plan", plan: { newLimit: 2, reviewLimit: 3, order: "review-first", strategy: "due" }, dailyGoal: 4 },
    { type: "spelling-attempt", enabled: true },
    { type: "spelling-attempt", wordId: "allocate", outcome: "correct", retry: false },
    ...["allocate", ...book.wordIds].map(wordId => ({ type: "word-collection", field: "favorite", wordId, value: true })),
  ]);
  const before = await snapshot(page);
  assert.ok(before.progress.words.allocate.dueAt);
  assert.equal(before.progress.spelling.words.allocate.first.correct, 1);
  const independent = await snapshot(other);
  assert.notEqual(independent.account.id, before.account.id);
  await filters(page, peer);
  await offlineRetry(page, peer);
  for (const tab of [page, peer]) {
    assert.deepEqual(await snapshot(tab), before);
    assert.deepEqual(await pending(tab), []);
  }
  assert.deepEqual(await snapshot(other), independent);
  assert.deepEqual(writes, []);
  console.log("Both account exports, revisions, full progress and queues unchanged.", before.revision, independent.revision);
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
