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
  assert.deepEqual(errors, []);
  console.log("Shared workspace, mobile search, keyboard navigation and narrow layouts passed.");
} finally {
  await browser.close();
}
