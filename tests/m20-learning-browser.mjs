// Use a fresh local guest profile. The fixtures never touch a real user or service.
import assert from "node:assert/strict";
import { cet4 as cet4Count, formattedCount, ielts } from "./fixtures/deck-counts.mjs";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const shots = process.env.LEXI_SHOTS_DIR;
if (shots) await mkdir(shots, { recursive: true });
const context = await browser.newContext({
  baseURL: origin.origin,
  serviceWorkers: "block",
  hasTouch: true,
  viewport: { width: 390, height: 844 },
});
const page = await context.newPage();
const errors = [];
page.setDefaultTimeout(10_000);
page.on("pageerror", e => errors.push(e.message));
page.on("response", r => { if (r.status() >= 500) errors.push(r.status() + " " + new URL(r.url()).pathname); });
const button = name => page.getByRole("button", { name, exact: typeof name === "string" });
const main = page.getByRole("main");
const card = main.locator(".question-card");
const options = card.locator(".answer-option");
const feedback = card.locator(".feedback-box");
const word = name => card.getByRole("heading", { name, exact: true }).waitFor();
const progressKey = "lexi-study-progress-v2";
const deckKey = "lexi-study-deck-v1";
const read = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
const go = path => page.goto(path, { waitUntil: "domcontentloaded" });

async function reset(goal, path = "/study") {
  await page.evaluate(([p, d, dailyGoal]) => {
    localStorage.setItem(p, JSON.stringify({
      version: 2, dailyGoal, activeWordbook: "official-cet4", activity: {}, words: {},
    }));
    localStorage.setItem("lexi-study-consolidation-v1", "off");
    localStorage.removeItem(d);
  }, [progressKey, deckKey, goal]);
  await go(path);
}

async function capture(name) {
  if (shots) await page.screenshot({ path: join(shots, "m20-" + name + ".png"), animations: "disabled" });
}

async function firstScreen(locator, label) {
  await locator.waitFor();
  const rect = await locator.evaluate(el => {
    const b = el.getBoundingClientRect();
    const nav = document.querySelector(".mobile-nav")?.getBoundingClientRect();
    const center = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    return { top: b.top, bottom: b.bottom, limit: nav?.height ? nav.top : innerHeight,
      reachable: el.contains(center), fits: document.documentElement.scrollWidth <= innerWidth + 1 };
  });
  assert.ok(rect.top >= 0 && rect.bottom <= rect.limit + 1 && rect.fits && rect.reachable,
    label + " " + JSON.stringify(rect));
  return Math.round(rect.bottom);
}

async function preview(expected) {
  await main.getByText("下一轮计划与今日一词", { exact: true }).tap();
  const plan = main.getByLabel("下一轮计划");
  await plan.getByText(/按出题顺序查看/).tap();
  const list = await plan.locator("ol").first().locator("li").evaluateAll(rows => rows.map(r => r.firstChild.textContent.trim()));
  assert.equal(list.length, expected);
  assert.equal(await main.locator(".focus-word").innerText(), list[0]);
  return list;
}

try {
  await go("/app");
  await reset(2, "/app");
  const studio = main.getByRole("region", { name: "学习主看板" });
  const start = studio.locator("a.button-primary");
  await studio.getByText(`0 / ${formattedCount(cet4Count)} 词`, { exact: true }).waitFor();
  await main.locator(".focus-word").waitFor({ state: "attached" });
  const mobile = page.getByRole("navigation", { name: "移动端导航" });
  assert.equal(await mobile.getByRole("link").count(), 5);
  await firstScreen(start, "start");
  const cover = studio.locator("[data-book-id]").first();
  assert.ok(await cover.evaluate(el => {
    const b = el.getBoundingClientRect(), slot = el.closest("a").getBoundingClientRect();
    return b.left >= slot.left && b.top >= slot.top && b.right <= slot.right && b.bottom <= slot.bottom;
  }), "animated cover must fit its link and stay clear of the buttons");
  await capture("home-390");
  const tab = name => studio.getByRole("tab", { name, exact: true });
  await tab("学习节奏").press("ArrowRight");
  await studio.getByRole("tabpanel", { name: "记忆曲线" }).waitFor();
  await tab("记忆曲线").press("Home");
  const rhythm = studio.getByRole("img", { name: /近 14 天学习量/ });
  await rhythm.focus();
  await rhythm.press("ArrowRight");
  await studio.getByText("今天稍后", { exact: true }).waitFor();
  await rhythm.press("Escape");
  assert.deepEqual(await preview(2), ["movement", "wave"]);
  await start.tap();
  await word("movement");
  assert.equal(await options.count(), 4);
  for (const [width, height] of [[1280, 800], [320, 660], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForFunction(() => !document.querySelector(".question-card").getAnimations().some(a => a.playState === "running"));
    const last = await firstScreen(options.last(), "option D at " + width);
    await firstScreen(button("移出计划"), "exclude at " + width);
    console.log("option D bottom", width, last);
    await capture("study-" + width);
  }
  await options.nth(1).tap();
  await card.locator(".feedback-good").waitFor();
  await firstScreen(button("下一题"), "next");
  await firstScreen(card.getByText("词义与用法", { exact: true }), "details");
  await capture("feedback-390");
  await button("下一题").tap();
  await word("wave");
  const beforeRemove = await read(progressKey);
  await button("移出计划").tap();
  const dialog = page.getByRole("dialog", { name: "移出学习计划？" });
  await dialog.waitFor();
  assert.match(await dialog.innerText(), /wave/);
  await page.keyboard.press("e");
  await page.keyboard.press("1");
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await word("wave");
  assert.deepEqual(await read(progressKey), beforeRemove);
  assert.equal(await feedback.count(), 0);
  await button("移出计划").tap();
  await button("确认移出").tap();
  const score = main.locator(".finish-stats strong");
  await main.getByText("更多练习与记录", { exact: true }).tap();
  await score.first().waitFor();
  assert.deepEqual(await score.allTextContents(), ["1", "1", "100%"]);
  assert.equal((await read(progressKey)).words["dict-movement"].attempts, 1);
  assert.equal((await read(progressKey)).words["dict-wave"], undefined);
  await button("撤销移出").tap();
  await word("wave");
  assert.equal(await feedback.count(), 0);
  await button(/太简单/).tap();
  await button("查看本轮结果").tap();
  await main.getByText("更多练习与记录", { exact: true }).tap();
  await score.first().waitFor();
  assert.deepEqual(await score.allTextContents(), ["2", "2", "100%"]);

  // Once the daily goal is met, switching books must not preview the unfiltered list.
  await go("/app");
  await button("切换词书").tap();
  await button(/雅思核心词汇/).tap();
  // The reviewed figurative sense of wave is retained in IELTS. Its record
  // follows the learner across books, while movement is not on this syllabus.
  await studio.getByText(`1 / ${formattedCount(ielts)} 词`, { exact: true }).waitFor();
  await start.filter({ hasText: "再学 5 个新词" }).waitFor();
  assert.equal(await start.getAttribute("href"), "/study?mode=extra");
  const next = await preview(5);
  assert.equal(next[0], "raid");
  await start.tap();
  await word(next[0]);
  await button("移出计划").tap();
  await button("确认移出").tap();
  await word(next[1]);
  await button(/太简单/).tap();
  await feedback.waitFor();
  await button("撤销移出").tap();
  await word(next[0]);
  assert.equal(await feedback.count(), 0, "restored card must have an independent answer");
  assert.ok(await options.first().isEnabled());
  await button(/太简单/).tap();
  await button("下一题").tap();
  await word(next[2]);
  const afterUndo = await read(progressKey);
  for (const id of ["movement", "wave", next[0], next[1]]) {
    assert.equal(afterUndo.words["dict-" + id]?.attempts, 1, id);
  }

  await reset(1);
  await word("movement");
  // On a short, scrolled phone the confirmation can land under the fingertip.
  await page.setViewportSize({ width: 320, height: 506 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const move = button("移出计划");
  const point = await move.evaluate(el => {
    const box = el.getBoundingClientRect();
    window.scrollBy({ top: box.top + box.height / 2 - (innerHeight - 76), behavior: "instant" });
    const r = el.getBoundingClientRect();
    return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2 + 8)];
  });
  await page.touchscreen.tap(...point);
  await dialog.waitFor();
  await page.touchscreen.tap(point[0] - 2, point[1] + 2);
  if (await dialog.isVisible()) await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await word("movement");
  assert.deepEqual((await read(deckKey))?.excludedWordIds ?? [], []);
  assert.deepEqual((await read(progressKey)).words, {});
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 390, height: 844 });
  await move.tap();
  await button("确认移出").tap();
  await main.getByText("本轮没有待答的词", { exact: true }).waitFor();
  assert.deepEqual((await read(progressKey)).words, {});
  await button("撤销移出").tap();
  await word("movement");
  assert.equal(await feedback.count(), 0);
  assert.deepEqual((await read(deckKey)).excludedWordIds, []);

  // Removed due words stay out of the calendar. Restoring one book leaves other IDs alone.
  await page.evaluate(([p, d]) => {
    const before = JSON.parse(localStorage.getItem(p));
    const time = min => new Date(Date.now() - min * 60_000).toISOString();
    before.words["dict-movement"] = { attempts: 1, correct: 0, stage: 0, dueAt: time(30), lastAnsweredAt: time(40), mistaken: true };
    localStorage.setItem(p, JSON.stringify(before));
    localStorage.setItem(d, JSON.stringify({ excludedWordIds: ["dict-movement", "dict-corps"] }));
  }, [progressKey, deckKey]);
  const original = await read(progressKey);
  await go("/app");
  await studio.getByText(`0 / ${formattedCount(cet4Count - 1)} 词`, { exact: true }).waitFor();
  const due = studio.locator(".stat-card").filter({ hasText: "待复习" });
  await due.getByText("查看日历 →").waitFor();
  await go("/wordbooks");
  const choose = button("设为当前词书").first();
  await main.getByText(/已移出 1 词/).first().waitFor();
  await firstScreen(choose, "choose");
  await capture("books-390");
  const cet4 = main.locator(".library-card").filter({ hasText: "大学英语四级" });
  await cet4.getByRole("link", { name: /查看词表与单元/ }).tap();
  const detail = main.getByRole("region", { name: "词书概况" });
  await main.getByText(/本书已移出 1 词/).waitFor();
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: width === 320 ? 660 : 844 });
    await page.evaluate(() => window.scrollTo(0, 0));
    const clear = await detail.evaluate(el => {
      const cover = el.querySelector("[data-book-id]").getBoundingClientRect();
      const heading = el.querySelector(".detail-heading").getBoundingClientRect();
      const actions = el.querySelector(".detail-actions").getBoundingClientRect();
      return cover.right < heading.left && (cover.bottom < actions.top || cover.right < actions.left);
    });
    assert.ok(clear, "detail cover overlapping title or buttons at " + width);
    await firstScreen(detail.getByRole("link", { name: "继续学习" }), "open book at " + width);
    if (width === 390) await capture("detail-390");
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await main.getByText(/本书已移出 1 词/).tap();
  await button("恢复本书全部移出词").tap();
  await main.getByText(/本书已移出/).waitFor({ state: "hidden" });
  assert.deepEqual((await read(deckKey)).excludedWordIds, ["dict-corps"]);
  assert.deepEqual(await read(progressKey), original);
  await go("/app");
  await due.getByText("去复习 →").waitFor();
  await due.getByRole("link").tap();
  await word("movement");
  await go("/tools");
  await main.getByRole("link", { name: "易混词辨析" }).waitFor();
  assert.equal(await mobile.locator('[aria-current="page"]').innerText(), "工具");
  await capture("tools-390");
  assert.deepEqual(errors, []);
  console.log("PASS M20 queues, visibility, scoring, undo, scoped restore, due count and navigation");
} finally {
  await browser.close();
}
