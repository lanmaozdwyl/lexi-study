// A fresh guest and a disposable account on a loopback preview with an isolated database.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.protocol, "http:");
assert.ok(Number(origin.port) > 42105);
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR || ""), /^\/tmp\/lexi-/);
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const errors = [];
async function createPage() {
  const context = await browser.newContext({
    baseURL: origin.origin, timezoneId: "America/Los_Angeles", serviceWorkers: "block",
    viewport: { width: 360, height: 710 }, hasTouch: true, isMobile: true,
  });
  context.setDefaultTimeout(8500);
  await context.route("**/*", r => new URL(r.request().url()).origin === origin.origin ? r.continue() : r.abort());
  context.on("weberror", error => errors.push(error.error().message));
  context.on("response", r => { if (r.status() >= 500) errors.push(r.status() + " " + new URL(r.url()).pathname); });
  return context.newPage();
}

async function guestRound(page) {
  const button = name => page.getByRole("button", { name, exact: true });
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem("lexi-study-progress-v2")));
  const theme = () => page.locator("html").getAttribute("data-theme");
  // Accelerate the clock, leaving the actual UI and scoring in charge of 15 first answers, a retry and two consolidation cards.
  const start = await page.evaluate(() => new Date().setHours(17, 46, 0, 0));
  const instant = step => new Date(start + step * 25 * 60000 / 18);
  const time = step => page.clock.setFixedTime(instant(step));
  await time(0);
  await page.goto("/app");
  await page.locator(".goal-control summary").tap();
  const plan = page.getByRole("form", { name: "学习计划设置" });
  await plan.waitFor();
  for (const [width, height] of [[740, 360], [568, 320], [360, 710]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const box = await plan.boundingBox();
    const nav = await page.locator(".mobile-nav").boundingBox();
    assert.ok(box && nav && box.y + box.height <= nav.y, "Study plan must leave the bottom bar accessible");
    await button("保存目标").tap({ trial: true });
    await page.locator('.mobile-nav a[href="/study"]').tap({ trial: true });
  }
  await page.locator(".goal-control summary").tap();
  await plan.waitFor({ state: "hidden" });
  console.log("PASS study plan and bottom navigation after rotating a small phone");
  await page.getByRole("link", { name: "开始学习", exact: true }).tap();
  const card = page.locator(".question-card:visible");
  const title = card.locator("h1");
  const words = new Set();
  // The default three-stage plan inserts a fresh cloze for each word not rated easy.
  const cloze = new Map([[6, "wave"], [8, "movement"]]);
  for (let i = 1; i <= 18; i++) {
    const word = await title.innerText();
    if (i === 4) {
      assert.equal(word, "movement");
      await page.getByText("本轮重测", { exact: true }).waitFor();
    } else if (cloze.has(i)) {
      assert.equal(word, "补全例句");
      await page.getByText("巩固 2/3 · 换句填空", { exact: true }).waitFor();
      await card.locator(".answer-option").filter({ hasText: cloze.get(i) }).waitFor();
    } else assert.ok(word && !words.has(word));
    if (!cloze.has(i)) words.add(word);
    const choices = card.locator(".answer-option");
    await choices.first().waitFor();
    const labels = await choices.allTextContents();
    await time(i);
    if (i === 11) {
      await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
      assert.equal(await theme(), "light");
      assert.equal(await title.innerText(), word);
      assert.deepEqual(await choices.allTextContents(), labels);
    }
    if (i === 1) {
      assert.equal(word, "movement");
      await choices.filter({ hasNotText: "社会运动" }).first().tap();
      await card.locator(".feedback-review").waitFor();
    } else if (i === 4) {
      await choices.filter({ hasText: "社会运动" }).tap();
      await card.locator(".feedback-good").waitFor();
    } else if (i === 2) {
      await page.setViewportSize({ width: 740, height: 270 });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const navBox = await page.locator(".mobile-nav").boundingBox();
      const quickBox = await button("太简单").boundingBox();
      assert.ok(navBox && quickBox && quickBox.y + quickBox.height <= navBox.y + 1, "Quick ratings must stay above bottom nav at 740x270 landscape");
      await button("太简单").tap({ trial: true });
      await page.setViewportSize({ width: 360, height: 710 });
      await choices.filter({ hasText: "一阵，一股" }).tap();
      await card.locator(".feedback-good").waitFor();
    } else {
      await button("太简单").tap();
      if (cloze.has(i)) {
        assert.match(await card.locator(".feedback-good").innerText(), /不重复计入首答与复习时间/);
      }
    }
    if (i === 2) {
      const stats = await page.context().newPage();
      await stats.goto("/stats");
      const resume = stats.getByRole("link", { name: "继续学习", exact: true });
      await resume.waitFor();
      assert.equal(await resume.getAttribute("href"), "/study");
      await stats.getByText("2 / 15", { exact: true }).waitFor();
      await stats.close();
    }
    if (i < 18) {
      await button("下一题").tap();
      await page.waitForFunction(last => {
        const current = document.querySelector(".question-card h1")?.innerText;
        return current && current !== last;
      }, word);
      if (i === 11) await page.locator('html[data-theme="dark"]').waitFor();
    }
  }
  assert.equal(words.size, 15);
  await button("查看本轮结果").tap();
  await page.getByRole("region", { name: "本轮结果" }).waitFor();
  const progress = await read();
  assert.equal(Object.keys(progress.words).length, 15);
  assert.ok(Object.values(progress.words).every(w => w.attempts === 1));
  assert.equal(await theme(), "dark");
  console.log("PASS simulated 25 minutes across dusk, 15 words plus one retry and two consolidation cards, no double recording");

  await page.goto("/stats");
  await button("近 30 天").tap();
  const history = page.getByRole("group", { name: "选择日期查看当天练过的词" });
  assert.equal(await history.getByRole("button").count(), 30);
  await history.getByRole("button", { name: /练习 15 词/ }).tap();
  await button("近 7 天").tap();
  assert.equal(await history.getByRole("button").count(), 7);
  await page.getByRole("link", { name: "复习日历与到期明细" }).tap();
  await page.getByRole("button", { name: /查看到期明细/ }).tap();
  await page.locator("#due-details").waitFor();
  const days = page.getByRole("group", { name: "未来到期日期" }).getByRole("button");
  assert.equal(await days.count(), 7);
  await days.nth(1).tap();
  assert.equal(await days.nth(1).getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: /掌握度明细.*大学英语四级/ }).tap();
  await page.getByRole("button", { name: /收起明细.*大学英语四级/ }).tap();
  await page.getByRole("link", { name: /学习报告.*两周对照/ }).tap();
  const today = page.getByRole("button", { name: /练过 15 词，上周同日/ });
  await today.waitFor();
  await button("上一周").tap();
  await today.waitFor({ state: "hidden" });
  await button("今天").tap();
  await today.waitFor();
  await page.getByRole("heading", { name: "每日回顾" }).waitFor();
  console.log("PASS guest history, calendar, mastery and weekly recap");

  await page.goto("/words/dict-movement");
  const next = button("下一条例句");
  await next.waitFor();
  const detail = page.getByRole("article", { name: "单词详情" });
  assert.match(await detail.innerText(), /student/);
  await next.tap();
  assert.match(await detail.innerText(), /civil/);
  await button("展开全部例句").tap();
  await button("朗读第 2 句").waitFor();
  await button("仅看当前例句").tap();
  assert.match(await detail.innerText(), /civil/);
  await button("上一条例句").tap();
  await button("朗读例句").waitFor();
  await button("收藏 movement").tap();
  await button("取消收藏 movement").waitFor();
  await page.goto("/collection");
  const entry = page.getByRole("article", { name: "movement", exact: true });
  await entry.waitFor();
  const input = page.getByRole("searchbox", { name: "搜索生词本" });
  await input.fill("doesnotmatch");
  await entry.waitFor({ state: "hidden" });
  await input.fill("move");
  await entry.waitFor();
  await button("取消收藏 movement").tap();
  await entry.waitFor({ state: "hidden" });
  await button("撤销").tap();
  await entry.waitFor();
  await page.goto("/mistakes");
  await page.getByText("movement", { exact: true }).first().waitFor();
  const filters = page.getByRole("region", { name: "筛选待巩固词" });
  await filters.getByLabel("词书").selectOption({ label: "大学英语四级" });
  await button("清除筛选").tap();
  assert.equal(await filters.getByLabel("词书").inputValue(), "");
  assert.deepEqual((await read()).words, progress.words);
  const dir = process.env.LEXI_SHOTS_DIR;
  if (dir) {
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, "guest.json"), JSON.stringify(await read()));
  }
  console.log("PASS real examples, collection search, undo, mistake filter and preserved progress");
}

async function account(page) {
  await page.goto("/account");
  const button = name => page.getByRole("button", { name, exact: true });
  await button("已有账号").tap();
  await button("登录并同步").waitFor();
  await button("创建账号").tap();
  await page.getByLabel("学习昵称").fill("小舟试学");
  await page.locator('input[name="username"]').fill("qa_" + randomUUID().slice(0, 8));
  await page.locator('input[name="password"]').fill(randomUUID());
  await button("创建账号并开始同步").tap();
  await button("退出登录").waitFor();
  await page.locator("#password-title").waitFor();
  const saved = page.waitForEvent("download");
  await button("导出学习数据").tap();
  const download = await saved;
  assert.equal(await download.failure(), null);
  assert.match(download.suggestedFilename(), /\.json$/);
  await download.delete();
  await button("退出登录").tap();
  await page.locator("form.auth-form").waitFor();
  await page.getByRole("link", { name: "离线管理", exact: true }).tap();
  await page.locator("#offline").waitFor();
  assert.equal(new URL(page.url()).hash, "#offline");
  console.log("PASS isolated account form, signup, export, sign-out and offline settings");
}

try {
  await guestRound(await createPage());
  await account(await createPage());
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
