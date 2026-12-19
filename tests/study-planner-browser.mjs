// Run against a dedicated production build and a disposable server only.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.ok(origin.port && !["3000", "3404", "3462", "3847", "41932", "41941", "41942", "41943"].includes(origin.port));
assert.ok(process.env.LEXI_DATA_DIR?.startsWith("/tmp/lexi-"));
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const errors = [];
const device = async width => {
  const context = await browser.newContext({ baseURL: origin.origin, hasTouch: true, viewport: { width, height: 844 } });
  context.setDefaultTimeout(8000);
  context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
  return context;
};
const button = (page, name) => page.getByRole("button", { name, exact: true });
const link = (page, name) => page.getByRole("link", { name, exact: true });
const sizes = [320, 390, 1280];
async function checkLayout(page, area) {
  for (const width of sizes) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), area + " overflows at " + width);
    if (area === "stats") await page.locator("#spelling").evaluate(el => el.scrollIntoView({ block: "start" }));
    if (process.env.LEXI_PLANNER_SHOTS) await page.screenshot({ path: join(process.env.LEXI_PLANNER_SHOTS, area + "-" + width + ".png") });
  }
  await page.setViewportSize({ width: 390, height: 844 });
}
async function configure(page, { goal, fresh, review, order, strategy }, inspect = false) {
  await page.locator(".goal-control:visible summary").tap();
  const form = page.getByRole("form", { name: "学习计划设置" });
  if (inspect) {
    await checkLayout(page, "settings");
    await page.setViewportSize({ width: 320, height: 690 });
  }
  await form.getByRole("spinbutton").fill(String(goal));
  await form.getByLabel("每日新词上限").fill(String(fresh));
  await form.getByLabel("每轮复习量").fill(String(review));
  await form.getByLabel("出题顺序").selectOption(order);
  await form.getByLabel("复习排序").selectOption(strategy);
  await button(page, "保存目标").tap();
  await form.waitFor({ state: "hidden" });
  if (inspect) await page.setViewportSize({ width: 390, height: 844 });
}
async function revealPlan(page) {
  const summary = page.locator("main details > summary").filter({ hasText: "下一轮计划与" });
  await summary.waitFor();
  if (!(await summary.evaluate(el => el.parentElement.open))) await summary.tap();
}
async function checkQueue(page, expected) {
  await revealPlan(page);
  const plan = page.getByLabel("下一轮计划");
  const summary = plan.getByText(/按出题顺序查看/);
  await summary.waitFor();
  if (!(await summary.evaluate(el => el.parentElement.open))) await summary.tap();
  assert.deepEqual(await plan.locator("ol").first().locator("li").evaluateAll(rows => rows.map(row => row.firstChild.textContent.trim())), expected);
  await link(page, "按计划开始").tap();
  await page.locator(".word-display:visible h1").waitFor();
  assert.equal(await page.locator(".word-display:visible h1").innerText(), expected[0]);
  assert.equal(await page.locator(".study-progress-row:visible span").last().innerText(), "1 / " + expected.length);
}
const payload = async context => {
  const response = await context.request.get("/api/progress");
  assert.equal(response.status(), 200);
  return response.json();
};
const synced = async page => {
  await page.waitForFunction(() => !Object.keys(localStorage).some(key => key.startsWith("lexi-pending-v1:")));
};
const options = { goal: 2, fresh: 1, review: 1, order: "review-first", strategy: "due" };

try {
  console.log("Chrome", browser.version());
  const guest = await device(390);
  const page = await guest.newPage();
  await page.goto("/app");
  await page.locator(".goal-control summary").waitFor();
  // Prepare an old guest snapshot without either optional field. Real checks
  // below launch the session through the dashboard for each saved plan.
  await page.evaluate(() => {
    const date = min => new Date(Date.now() - 60_000 * min).toISOString();
    const record = (min, mistaken) => ({
      stage: mistaken ? 0 : 1, attempts: 4, correct: mistaken ? 3 : 4, mistaken,
      dueAt: date(min), lastAnsweredAt: date(min + 1440),
    });
    localStorage.setItem("lexi-study-progress-v2", JSON.stringify({
      version: 2, activeWordbook: "official-cet4", dailyGoal: 6, activity: { "2025-11-01": ["dict-wave", "dict-adult", "dict-sailor"] },
      words: { "dict-wave": record(35, false), "dict-adult": record(10, true), "dict-sailor": record(5, false) },
    }));
  });
  await page.reload();
  await configure(page, options, true);
  await checkQueue(page, ["wave", "movement"]);
  await link(page, "退出本轮").tap();
  await configure(page, { ...options, strategy: "priority" });
  await checkQueue(page, ["adult", "movement"]);
  await link(page, "退出本轮").click();
  await configure(page, { ...options, order: "new-first", strategy: "priority" });
  await revealPlan(page);
  await page.getByText(/比较跨书复习顺序/).click();
  await checkLayout(page, "plan");
  await checkQueue(page, ["movement", "adult"]);
  await page.getByRole("button", {name: /太简单/}).tap();
  await button(page, "下一题").click();
  await page.getByRole("heading", { name: "adult", exact: true }).waitFor();
  await link(page, "退出本轮").tap();
  await revealPlan(page);
  await page.getByText(/全部词书已到期 3 词，本轮未排入 2 词/).waitFor();
  await page.goto("/study?mode=review-all");
  await page.getByRole("heading", { name: "adult", exact: true }).waitFor();
  await page.getByRole("button", {name: /太简单/}).tap();
  await button(page, "查看本轮结果").click();
  await button(page, "跨书下一轮 1 词 →").click();
  await page.getByRole("heading", { name: "wave", exact: true }).waitFor();
  await page.goto("/app");
  await page.locator(".goal-control summary").tap();
  await button(page, "恢复默认").tap();
  const restored = await page.evaluate(() => JSON.parse(localStorage.getItem("lexi-study-progress-v2")));
  assert.equal(restored.dailyGoal, 15);
  assert.equal(restored.studyPlan.reviewLimit, null);
  assert.equal(restored.studyPlan.newLimit, null);
  assert.equal(restored.studyPlan.strategy, "due");
  assert.equal(restored.studyPlan.order, "review-first");
  await configure(page, { ...options, fresh: 0 });
  await page.evaluate(() => {
    const key = "lexi-study-progress-v2";
    const p = JSON.parse(localStorage.getItem(key));
    p.activeWordbook = "official-zk";
    localStorage.setItem(key, JSON.stringify(p));
  });
  await page.reload();
  await revealPlan(page);
  await page.getByLabel("下一轮计划").getByText("跨书复习", { exact: true }).waitFor();
  await link(page, "开始跨书复习").click();
  await page.getByRole("heading", { name: "wave", exact: true }).waitFor();
  await guest.close();
  console.log("Guest actual queues, priority, mixed order, backlog, next batch and default restore passed.");

  const one = await device(390);
  const two = await device(1280);
  const credentials = { username: "plan_" + randomUUID().slice(0, 8), password: randomUUID() };
  const register = async (context, action, fields) => {
    const response = await context.request.post("/api/account", { headers: { Origin: origin.origin }, data: { action, displayName: "临时练习", ...fields } });
    assert.equal(response.status(), 200);
  };
  await register(one, "signup", credentials);
  await register(two, "login", credentials);
  const a = await one.newPage();
  const b = await two.newPage();
  const secret = "unsaved-" + randomUUID();
  const transmitted = [];
  a.on("request", request => {
    if (request.url().endsWith("/api/progress") && request.method() === "POST") transmitted.push(request.postData());
  });
  await a.goto("/app");
  await a.getByText("已同步", { exact: true }).first().waitFor();
  await configure(a, { ...options, goal: 3, fresh: 3 });
  await synced(a);
  const saved = await payload(two);
  assert.equal(saved.progress.studyPlan.newLimit, 3);
  assert.equal(saved.progress.dailyGoal, 3);
  await checkQueue(a, ["movement", "wave", "adult"]);
  for (let i = 0; i < 3; i++) {
    await a.getByRole("button", {name: /太简单/}).tap();
    await button(a, i === 2 ? "查看本轮结果" : "下一题").click();
  }
  await button(a, "语境填空自测").click();
  await synced(a);
  const baseline = (await payload(two)).progress;
  assert.equal(baseline.spelling, undefined);
  const toggle = a.getByRole("switch", { name: "记录拼写结果" });
  assert.equal(await toggle.isChecked(), false);
  await checkLayout(a, "recall");
  await one.setOffline(true);
  await toggle.tap();
  const input = a.getByLabel("填写目标词");
  await input.fill(secret);
  await input.press("Enter");
  await a.getByText(/首字母是 m/).waitFor();
  await input.press("Enter");
  await input.fill("Movement");
  await input.press("Enter");
  await button(a, "下一个词").tap();
  await button(a, "显示答案").tap();
  await button(a, "下一个词").tap();
  await input.fill("adult");
  await input.press("Enter");
  await button(a, "查看自测结果").click();
  await a.getByText("独立拼对 1 词 · 提示后拼对 1 词 · 揭晓 1 词").waitFor();
  await button(a, "重练未拼对的词").tap();
  await input.fill("movement");
  await input.press("Enter");
  await button(a, "下一个词").click();
  await button(a, "显示答案").tap();
  await button(a, "查看自测结果").click();
  const pending = await a.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("lexi-pending-v1:")).map(k => JSON.parse(localStorage[k])));
  assert.equal(pending.length, 7);
  assert.ok(pending.every(op => op.type === "spelling-attempt"));
  assert.equal(await a.evaluate(text => JSON.stringify(localStorage).includes(text), secret), false);
  assert.deepEqual((await payload(two)).progress, baseline);
  await one.setOffline(false);
  await synced(a);
  const after = (await payload(two)).progress;
  const { spelling, ...rest } = after;
  assert.deepEqual(rest, baseline);
  assert.equal(spelling.words["dict-movement"].first.wrong, 1);
  assert.equal(spelling.words["dict-movement"].first.corrected, 1);
  assert.equal(spelling.words["dict-wave"].first.shown, 1);
  assert.equal(spelling.words["dict-adult"].first.correct, 1);
  assert.equal(spelling.words["dict-movement"].retry.correct, 1);
  assert.equal(spelling.words["dict-wave"].retry.shown, 1);
  assert.ok(transmitted.every(body => !body.includes(secret)));
  await b.goto("/stats#spelling");
  await b.getByText("累计首答正确率", { exact: false }).filter({ hasText: "50%" }).first().waitFor();
  await b.getByText(/查看逐词结果/).click();
  await b.locator("#spelling").scrollIntoViewIfNeeded();
  await checkLayout(b, "stats");
  await button(b, "重练未独立拼对的 1 个词").tap();
  const again = b.getByLabel("填写目标词");
  await again.fill("wave");
  await again.press("Enter");
  await button(b, "查看自测结果").click();
  await button(b, "返回拼写记录").click();
  await synced(b);
  const corrected = (await payload(one)).progress;
  assert.equal(corrected.spelling.words["dict-wave"].retry.correct, 1);
  assert.deepEqual(corrected.words, baseline.words);
  assert.equal(await b.getByRole("button", { name: /重练未独立/ }).count(), 0);
  await b.getByRole("switch", { name: "记录拼写结果" }).tap();
  await synced(b);
  const final = (await payload(one)).progress;
  assert.deepEqual(final.spelling.words, corrected.spelling.words);
  assert.equal(final.spelling.enabled, false);
  await b.goto("/account");
  const download = b.waitForEvent("download");
  await button(b, "导出学习数据").click();
  const json = await readFile(await (await download).path(), "utf8");
  assert.ok(!json.includes(secret));
  assert.deepEqual(JSON.parse(json).progress, final);
  await button(b, "退出登录").click();
  await b.getByLabel("学习昵称").waitFor();
  await register(two, "signup", { username: "other_" + randomUUID().slice(0, 8), password: randomUUID() });
  await b.goto("/stats");
  await b.getByText(/还没有拼写记录/).waitFor();
  assert.equal(await b.getByRole("switch").isChecked(), false);
  const separate = await payload(two);
  assert.equal(separate.progress.studyPlan, undefined);
  assert.equal(separate.progress.spelling, undefined);
  assert.deepEqual((await payload(one)).progress, final);
  assert.deepEqual(errors, []);
  console.log("Opt-in, repeated wrong answers, correction, reveal, retry, offline replay, two devices, export, switch and 320/390/1280 layouts passed.");
} finally {
  await browser.close();
}
