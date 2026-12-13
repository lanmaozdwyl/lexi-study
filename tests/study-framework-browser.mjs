// Use an isolated, disposable local server. See docs/parallel/study-framework.md.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.ok(origin.port && !["3000", "3404", "3462", "3847"].includes(origin.port));
assert.ok(process.env.LEXI_DATA_DIR?.startsWith("/tmp/lexi-"));
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const context = await browser.newContext({ baseURL: origin.origin, viewport: { width: 390, height: 844 }, hasTouch: true });
context.setDefaultTimeout(10000);
const page = await context.newPage();
const errors = [];
page.on("pageerror", error => errors.push(error.message));
const search = page.getByRole("searchbox", { name: "搜索我的词汇" });
async function fit(width) {
  await page.setViewportSize({ width, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), page.url() + " " + width);
}
try {
  await page.goto("/app");
  await page.getByText("今日目标", { exact: true }).first().waitFor();
  for (const width of [320, 390, 1366]) {
    await fit(width);
    await search.fill("alloc");
    await page.locator(".search-result").first().waitFor();
    await search.press("Escape");
    assert.equal(await page.locator(".search-result").count(), 0);
  }
  await page.keyboard.press("Control+k");
  assert.equal(await search.evaluate(input => input === document.activeElement), true);
  await search.fill("allocate");
  await search.press("Enter");
  await page.waitForURL("**/study/allocate");
  await page.getByText("单词练习", { exact: true }).first().waitFor();
  await fit(320);
  await search.fill("resilient");
  await page.locator(".search-result").tap();
  await page.waitForURL("**/study/resilient");
  await page.getByRole("navigation", { name: "移动端导航" }).getByText("词书", { exact: true }).tap();
  await page.getByRole("heading", { name: "我的词书", exact: true }).waitFor();
  await fit(320);
  assert.equal(await search.inputValue(), "");
  assert.equal(await page.locator(".app-frame:visible").count(), 1);
  const link = name => page.getByRole("link", { name, exact: true });
  const button = name => page.getByRole("button", { name, exact: true });
  const nav = name => page.getByRole("navigation", { name: "移动端导航" }).getByText(name, { exact: true });
  await nav("统计").tap();
  await page.getByRole("heading", { name: "学习统计" }).waitFor();
  await button("近 30 天").click();
  assert.equal(await page.getByRole("group", { name: "选择日期查看当天练过的词" }).getByRole("button").count(), 30);
  for (const width of [320, 390, 768, 1024, 1366, 390]) await fit(width);
  await nav("首页").tap();
  await page.locator(".goal-control summary").click();
  await page.getByRole("spinbutton").fill("1");
  await button("保存目标").click();
  await link("开始今天的学习").click();
  await page.getByRole("heading", { name: "allocate", exact: true }).waitFor();
  await page.locator(".answer-option:visible").nth(1).click();
  await button("查看本轮结果").click();
  await page.locator(".finish-actions").getByText("学习统计").click();
  await page.getByText(/全部历史共答对 1 \/ 1 次/).waitFor();
  await link("再学 5 个新词").click();
  await page.getByRole("heading", { name: "resilient", exact: true }).waitFor();
  await page.locator(".answer-option:visible").nth(1).click();
  await button("下一题").click();
  await nav("统计").tap();
  await page.getByText(/全部历史共答对 1 \/ 2 次/).waitFor();
  await link("再学 5 个新词").click();
  await page.getByRole("heading", { name: "glimpse", exact: true }).waitFor();
  await page.getByText("第 1 题", { exact: true }).waitFor({ timeout: 2500 });
  console.log("Goal, answer, history, extra round and re-entry passed.");

  // Advance the isolated guest's review times without waiting ten minutes.
  await page.evaluate(() => {
    const key = "lexi-study-progress-v2";
    const p = JSON.parse(localStorage.getItem(key));
    p.activeWordbook = "cet4";
    p.words.resilient.dueAt = new Date(Date.now() - 20000).toISOString();
    p.words.allocate.dueAt = new Date(Date.now() - 10000).toISOString();
    localStorage.setItem(key, JSON.stringify(p));
  });
  await page.goto("/stats");
  await link("跨词书复习").click();
  await page.getByRole("heading", { name: "resilient", exact: true }).waitFor();
  await page.locator(".answer-option:visible").first().click();
  await button("下一题").click();
  await page.getByRole("heading", { name: "allocate", exact: true }).waitFor();
  await page.locator(".answer-option:visible").nth(1).click();
  await button("查看本轮结果").click();
  await page.locator(".finish-actions").getByText("学习统计").click();
  await page.getByText(/全部历史共答对 3 \/ 4 次/).waitFor();
  assert.equal(await link("跨词书复习").count(), 0);
  const guest = await page.evaluate(() => JSON.parse(localStorage.getItem("lexi-study-progress-v2")));
  assert.equal(guest.activeWordbook, "cet4");
  assert.equal(guest.dailyGoal, 1);
  assert.equal(guest.words.resilient.mistaken, false);
  console.log("Cross-book due order, deduplication and unchanged current book passed.");
  assert.deepEqual(errors, []);
  console.log("Shared workspace, mobile search, keyboard navigation and narrow layouts passed.");
} finally {
  await browser.close();
}
