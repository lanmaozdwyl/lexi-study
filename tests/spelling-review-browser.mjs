// Use a disposable production preview. See docs/parallel/spelling-review.md.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.protocol, "http:");
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(process.env.LEXI_DATA_DIR, /^\/tmp\/lexi-/);
assert.ok(origin.port && !["3000", "3404", "3462", "41932", "41941", "41945", "41961", "41962", "41965"].includes(origin.port));
const headers = { Origin: origin.origin };
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const errors = [];
const writes = [];
const draft = "unsaved-" + randomUUID();
const labels = ["最近一次拼错", "提示后纠正", "主动揭晓", "拼错后揭晓"];
const shots = process.env.LEXI_SPELLING_SHOTS;
const button = (tab, name) => tab.getByRole("button", { name, exact: true });
const synced = tab => tab.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
const refresh = tab => tab.evaluate(() => window.dispatchEvent(new Event("focus")));
const pending = tab => tab.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith("lexi-pending-v1:"))
  .map(key => JSON.parse(localStorage.getItem(key))).sort((a, b) => a.at.localeCompare(b.at)));

async function device() {
  const context = await browser.newContext({ baseURL: origin.origin, hasTouch: true, viewport: { width: 390, height: 844 } });
  context.setDefaultTimeout(9000);
  context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
  context.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== origin.origin || url.pathname.startsWith("/api/ai")) errors.push("unexpected request");
    if (request.url().includes(draft) || request.postData()?.includes(draft)) errors.push("raw draft sent");
    if (url.pathname === "/api/progress" && request.method() === "POST") writes.push(...request.postDataJSON().operations);
  });
  return context;
}

async function auth(context, action, credentials) {
  const response = await context.request.post("/api/account", {
    headers, data: { action, displayName: "拼写练习", ...credentials },
  });
  assert.equal(response.status(), 200);
  return response.json();
}

async function saved(context) {
  const response = await context.request.get("/api/progress");
  assert.equal(response.status(), 200);
  return response.json();
}

async function submit(context, accountId, operations) {
  const response = await context.request.post("/api/progress", { headers, data: { accountId, operations } });
  assert.equal(response.status(), 200);
  assert.deepEqual((await response.json()).acknowledged, operations.map(op => op.id));
}

async function verifyDownload(tab, expected) {
  await tab.goto("/account");
  await synced(tab);
  const download = tab.waitForEvent("download");
  await button(tab, "导出学习数据").click();
  const raw = await readFile(await (await download).path(), "utf8");
  assert.ok(!raw.includes(draft));
  const { schemaVersion, exportedAt, ...data } = JSON.parse(raw);
  assert.equal(schemaVersion, 1);
  assert.ok(Number.isFinite(Date.parse(exportedAt)));
  assert.deepEqual(data, expected);
  assert.deepEqual(await pending(tab), []);
}

async function layout(tab, region, name, widths = [320, 390, 1280]) {
  for (const width of widths) {
    await tab.setViewportSize({ width, height: 844 });
    await region.evaluate(node => node.scrollIntoView({ block: "center" }));
    await tab.evaluate(() => document.fonts.ready);
    const issues = await region.evaluate(node => {
      const problems = [];
      if (document.documentElement.scrollWidth > innerWidth) problems.push("page");
      for (const el of [node, ...node.querySelectorAll("button, input, select, blockquote, p")]) {
        if (el.tagName !== "SELECT" && el.scrollWidth > el.clientWidth + 1) problems.push(el.tagName);
        if (el.matches("button, select, input[type=number]") && el.getBoundingClientRect().height < 44) problems.push(el.innerText + " " + el.getBoundingClientRect().height + "px");
      }
      return problems;
    });
    if (shots) await tab.screenshot({ path: join(shots, name + "-" + width + ".png") });
    assert.deepEqual(issues, [], name + " at " + width);
  }
  await tab.setViewportSize({ width: 390, height: 844 });
}

const time = index => new Date(Date.UTC(2025, 5, 23, 12, 0, index)).toISOString();
const book = (name, csv) => {
  const result = previewWordbook(csv);
  assert.deepEqual(result.issues, []);
  return makeImportedBook(name, "拼写回归", result.words, time(0));
};
const workplace = book("职场沟通", await readFile(new URL("../public/wordbooks/workplace-50.csv", import.meta.url), "utf8"));
const header = "word,meaning,context,distractor1,distractor2,distractor3\n";
const studio = book("工作室接待", header + [
  "reception,接待处,The studio has a quiet reception area.,会议室,钟表,花园",
  "allocate,划拨,We allocate funds for the studio.,归还,减少,通知",
].join("\n"));
const empty = book("a".repeat(40), header + "maple,枫树,It is a maple tree.,山脉,花朵,石头");
function seed() {
  const attempt = (wordId, outcome, retry = false) => ({ type: "spelling-attempt", wordId, outcome, retry });
  return [
    ...[workplace, studio, empty].map(book => ({ type: "wordbook-import", book })),
    { type: "answer", wordId: "allocate", choiceIndex: 0 },
    { type: "answer", wordId: "retain", choiceIndex: 0 },
    { type: "study-plan", dailyGoal: 4, plan: { newLimit: 2, reviewLimit: 3, order: "review-first", strategy: "due" } },
    { type: "word-collection", wordId: "allocate", field: "favorite", value: true },
    { type: "spelling-attempt", enabled: true },
    attempt("allocate", "wrong"), attempt("resilient", "wrong"), attempt("resilient", "corrected"),
    attempt("glimpse", "shown"), attempt("deliberate", "wrong"), attempt("deliberate", "shownAfterWrong"),
    attempt("vivid", "correct"), attempt("retain", "shown"), attempt("retain", "wrong", true),
    attempt(workplace.wordIds[0], "wrong"), attempt(studio.wordIds[0], "shown"),
    attempt(studio.wordIds[1], "wrong"), attempt(studio.wordIds[1], "corrected"),
    { type: "spelling-attempt", enabled: false },
  ].map((item, i) => ({ ...item, id: randomUUID(), timezone: "UTC", at: time(i + 1) }));
}

try {
  const primary = await device();
  const observer = await device();
  const credentials = { username: "review_" + randomUUID().slice(0, 8), password: randomUUID() };
  const { account } = await auth(primary, "signup", credentials);
  await auth(observer, "login", credentials);
  await submit(primary, account.id, seed());
  const before = await saved(observer);
  assert.equal(before.progress.words.allocate.mistaken, true);
  assert.equal(before.progress.dailyGoal, 4);
  assert.equal(before.progress.spelling.enabled, false);
  const exportPage = await observer.newPage();
  await verifyDownload(exportPage, before);
  const page = await primary.newPage();
  await page.goto("/stats#spelling");
  await synced(page);
  const section = page.locator("#spelling:visible");
  const controls = section.getByRole("region", { name: "按最近拼写结果重练" });
  const group = index => controls.getByRole("button", { name: new RegExp("^" + labels[index]) });
  const books = controls.getByLabel("按词书筛选");
  const count = controls.getByLabel("本轮题量");
  const start = button(controls, "开始分组重练");
  const toggle = section.getByRole("switch", { name: "记录拼写结果" });
  const field = section.getByLabel("填写目标词");
  const back = button(section, "返回拼写记录");
  const reveal = button(section, "显示答案");
  const sentence = section.locator("blockquote");
  const expectGroups = async (sizes, recorded) => {
    for (const [i, value] of sizes.entries()) {
      assert.equal((await group(i).locator("strong").innerText()).replace(/\s/g, ""), value + "/" + recorded + "词");
    }
  };
  const answer = async value => {
    await field.fill(value);
    await field.press("Enter");
  };
  const begin = async (id, index) => {
    await books.selectOption(id);
    await group(index).tap();
    await start.tap();
    await field.waitFor();
    assert.ok(await field.evaluate(el => document.activeElement === el));
  };
  const finish = async () => {
    await button(section, "查看自测结果").click();
    await button(section, "结束自测").tap();
    await controls.waitFor();
  };

  await expectGroups([3, 2, 2, 1], 9);
  assert.equal(await toggle.isChecked(), false);
  await layout(page, controls, "groups");
  await books.selectOption("cet4");
  await expectGroups([2, 0, 1, 0], 3);
  await group(1).press("Space");
  await controls.getByText(/这一组暂时没有/).waitFor();
  assert.equal(await start.count(), 0);
  await layout(page, controls, "empty", [320]);
  await books.selectOption(empty.id);
  await controls.getByText(/这本词书还没有/).waitFor();
  await layout(page, controls, "long-title", [320]);
  await books.selectOption("daily");
  await group(0).press("Enter");
  for (const value of ["", "0", "101", "1.5"]) {
    await count.fill(value);
    assert.ok(await start.isDisabled());
    assert.equal(await count.getAttribute("aria-invalid"), "true");
  }
  await books.selectOption("cet4");
  await group(0).press("Enter");
  await count.fill("1");
  await controls.getByText(/可练 2 词，本轮 1 题/).waitFor();
  await count.press("Enter");
  await section.getByText("1 / 1", { exact: true }).waitFor();
  assert.match(await sentence.innerText(), /Short breaks/);
  await answer(draft);
  await answer("retain");
  await button(section, "查看自测结果").tap();
  await button(section, "结束自测").tap();
  await controls.waitFor();
  assert.equal(await books.inputValue(), "cet4");
  assert.equal(await count.inputValue(), "1");
  await button(section, "重练未独立拼对的 8 个词").tap();
  await section.getByText("1 / 8", { exact: true }).waitFor();
  await back.tap();
  await count.fill("100");
  await begin(workplace.id, 0);
  assert.match(await sentence.innerText(), /courier left a parcel/);
  await layout(page, section, "context");
  await button(section, "回到原句").tap();
  assert.match(await sentence.innerText(), /Visitors sign in/);
  await button(section, "换个语境").tap();
  await back.click();
  await begin(studio.id, 2);
  assert.match(await sentence.innerText(), /studio has a quiet/);
  assert.equal(await section.getByRole("button", { name: /原句|换个语境/ }).count(), 0);
  await primary.setOffline(true);
  await reveal.tap();
  await finish();
  await begin(studio.id, 1);
  assert.match(await sentence.innerText(), /funds for the studio/);
  await answer(draft);
  await reveal.tap();
  await finish();
  assert.deepEqual(await pending(page), []);
  await primary.setOffline(false);
  await synced(page);
  assert.equal(writes.length, 0);
  assert.deepEqual(await saved(observer), before);
  await verifyDownload(exportPage, before);
  console.log("Chrome", browser.version(), "Four groups, same spelling, book/version, quantity, keyboard, touch and opt-out passed.", before.revision);

  await toggle.tap();
  await synced(page);
  const enabled = await saved(observer);
  assert.equal(enabled.revision, before.revision + 1);
  assert.equal(enabled.progress.spelling.enabled, true);
  assert.deepEqual(enabled.progress.spelling.words, before.progress.spelling.words);
  assert.deepEqual(writes.map(op => [op.type, op.enabled]), [["spelling-attempt", true]]);
  await primary.setOffline(true);
  await count.fill("1");
  await begin("cet4", 0);
  await section.getByText("1 / 1", { exact: true }).waitFor();
  assert.match(await sentence.innerText(), /Short breaks/);
  await field.fill(draft);
  await button(section, "检查拼写").dblclick();
  await field.press("Enter");
  assert.ok(await toggle.isDisabled());
  assert.equal((await pending(page)).length, 1);
  await answer("retain");
  await button(section, "查看自测结果").tap();
  await button(section, "结束自测").tap();
  await controls.waitFor();
  await expectGroups([1, 1, 1, 0], 3);
  await begin("cet6", 3);
  await answer("deliberate");
  await finish();
  await begin("cet4", 1);
  await reveal.tap();
  await finish();
  await group(2).tap();
  await count.fill("2");
  await begin("cet4", 2);
  await answer("retain");
  await button(section, "下一个词").click();
  await answer("glimpse");
  await button(section, "查看自测结果").tap();
  await button(section, "结束自测").tap();
  await controls.waitFor();
  await begin("cet6", 1);
  await answer(draft);
  await back.tap();
  await expectGroups([1, 0, 0, 0], 3);
  await begin("cet4", 0);
  await answer(draft);
  await reveal.tap();
  await finish();
  await books.selectOption("");
  await expectGroups([2, 1, 1, 1], 9);
  await layout(page, controls, "queued", [390]);
  const queue = await pending(page);
  const expected = [
    ["retain", "wrong"], ["retain", "corrected"], ["deliberate", "correct"], ["retain", "shown"],
    ["retain", "correct"], ["glimpse", "correct"], ["resilient", "wrong"], ["allocate", "wrong"], ["allocate", "shownAfterWrong"],
  ];
  assert.deepEqual(queue.map(op => [op.wordId, op.outcome]), expected);
  for (const op of queue) {
    assert.equal(op.type, "spelling-attempt");
    assert.equal(op.retry, true);
    assert.deepEqual(Object.keys(op).sort(), ["at", "id", "outcome", "retry", "timezone", "type", "wordId"]);
  }
  assert.equal(await page.evaluate(value => JSON.stringify([localStorage, sessionStorage]).includes(value), draft), false);
  assert.deepEqual(await saved(observer), enabled);
  await verifyDownload(exportPage, enabled);
  assert.deepEqual(await pending(page), queue);
  await primary.setOffline(false);
  await synced(page);
  assert.deepEqual(await pending(page), []);
  const savedRetry = await saved(observer);
  assert.equal(savedRetry.revision, enabled.revision + expected.length);
  const expectedProgress = structuredClone(enabled.progress);
  for (const op of queue) {
    const word = expectedProgress.spelling.words[op.wordId];
    word.retry[op.outcome]++;
    word.lastAt = op.at;
    word.lastRetry = true;
    word.lastOutcome = op.outcome;
  }
  assert.deepEqual(savedRetry.progress, expectedProgress);
  assert.deepEqual({ ...savedRetry.progress, spelling: null }, { ...before.progress, spelling: null });
  assert.ok(writes.slice(1).every(op => op.type === "spelling-attempt" && op.retry && queue.some(item => item.id === op.id)));
  await verifyDownload(exportPage, savedRetry);
  await submit(primary, account.id, queue);
  assert.deepEqual(await saved(observer), savedRetry);
  console.log("Opt-in, double clicks, 9 offline retry events, all fields, replay, queue and downloads passed.",
    before.revision, enabled.revision, savedRetry.revision);

  const peer = await primary.newPage();
  await peer.goto("/wordbooks/" + studio.id);
  await synced(peer);
  await begin(studio.id, 1);
  await field.fill(draft);
  await button(peer, "归档词书").click();
  await button(peer, "恢复词书").waitFor();
  await synced(peer);
  await section.getByText(/所选词书已归档或不可用/).waitFor();
  assert.equal(await field.count(), 0);
  assert.equal(await start.count(), 0);
  assert.equal(await books.inputValue(), studio.id);
  await expectGroups([0, 0, 0, 0], 0);
  await layout(page, controls, "archived", [390]);
  await section.getByText(/查看逐词结果/).tap();
  assert.equal(await section.locator("li").filter({ hasText: "已归档" }).count(), 2);
  await section.getByText(/查看逐词结果/).tap();
  await books.selectOption("");
  await expectGroups([2, 0, 0, 1], 7);
  await button(peer, "恢复词书").click();
  await synced(peer);
  await books.locator("option[value='" + studio.id + "']").waitFor({ state: "attached" });
  assert.equal(await field.count(), 0);
  await expectGroups([2, 1, 1, 1], 9);
  const restored = await saved(observer);
  assert.deepEqual(restored.progress.spelling, savedRetry.progress.spelling);
  assert.equal(restored.revision, savedRetry.revision + 2);
  await begin("cet6", 0);
  await field.fill(draft);
  await page.getByRole("link", { name: "首页", exact: true }).first().click();
  await page.waitForURL("**/app");
  await page.goBack();
  await controls.waitFor();
  assert.equal(await field.count(), 0);
  console.log("Cross-tab archive, exact scope, restore and navigation passed.");

  await peer.goto("/account");
  await synced(peer);
  await begin(studio.id, 2);
  await field.fill(draft);
  await page.route("**/api/account", route => route.abort());
  const revoke = await primary.request.delete("/api/account", { headers, data: {} });
  assert.equal(revoke.status(), 200);
  await refresh(peer);
  await section.getByText(/登录状态已变化/).waitFor();
  assert.doesNotMatch(await section.innerText(), /工作室|reception|逐词结果|累计首答/);
  assert.equal(await field.count(), 0);
  assert.equal(await toggle.count(), 0);
  assert.equal((await primary.request.get("/api/progress")).status(), 401);
  await page.unroute("**/api/account");
  await refresh(page);
  await page.getByText(/登录已过期/).first().waitFor();
  assert.equal(await field.count(), 0);
  await auth(primary, "login", credentials);
  await refresh(peer);
  await synced(peer);
  await refresh(page);
  await controls.waitFor();
  assert.equal(await books.inputValue(), "");
  assert.equal(await field.count(), 0);
  assert.deepEqual(await saved(primary), restored);

  await begin(studio.id, 2);
  await field.fill(draft);
  await button(peer, "退出登录").click();
  await peer.getByLabel("学习昵称").waitFor();
  await section.getByText(/还没有拼写记录/).waitFor();
  assert.equal(await field.count(), 0);
  assert.equal(await controls.getByRole("button", { name: /最近一次拼错/ }).count(), 1);
  assert.equal(await start.count(), 0);
  await controls.getByText(/还没有已保存的拼写结果/).waitFor();
  await auth(primary, "signup", { username: "fresh_" + randomUUID().slice(0, 8), password: randomUUID() });
  await refresh(peer);
  await synced(peer);
  await synced(page);
  await section.getByText(/还没有拼写记录/).waitFor();
  assert.equal(await toggle.isChecked(), false);
  await controls.getByText(/还没有已保存的拼写结果/).waitFor();
  await expectGroups([0, 0, 0, 0], 0);
  assert.equal(await field.count(), 0);
  assert.doesNotMatch(await section.innerText(), /工作室|reception|逐词结果/);
  const fresh = await saved(primary);
  assert.notEqual(fresh.account.id, account.id);
  assert.equal(fresh.revision, 0);
  assert.equal(fresh.progress.spelling, undefined);
  assert.deepEqual(await pending(page), []);
  assert.deepEqual(await saved(observer), restored);
  assert.deepEqual(errors, []);
  console.log("Access revoked in another tab, expiry, re-login, logout, fresh account and original isolated progress passed.");
} finally {
  await browser.close();
}
