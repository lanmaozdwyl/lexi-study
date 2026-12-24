// Fresh local guest only. Verifies default ClingWord-inspired 3-stage consolidation & inline bilingual collocations.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const ctx = await browser.newContext({
  baseURL: origin.origin,
  serviceWorkers: "block",
  viewport: { width: 390, height: 844 },
});
const errors = [];
try {
  const page = await ctx.newPage();
  page.setDefaultTimeout(10_000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 500) errors.push(`${r.status()} ${new URL(r.url()).pathname}`);
  });

  // Seed a compact 2-word session (movement, wave) with default consolidation ("deep": 3 stages)
  await page.addInitScript(() => {
    localStorage.setItem(
      "lexi-study-progress-v2",
      JSON.stringify({
        version: 2,
        dailyGoal: 2,
        activeWordbook: "official-cet4",
        activity: {},
        words: {},
      }),
    );
  });

  const card = page.locator(".question-card:visible");
  const btn = (name) => page.getByRole("button", { name, exact: true });

  await page.goto("/study", { waitUntil: "domcontentloaded" });
  await card.getByRole("heading", { name: "movement", exact: true }).waitFor();

  // Stage 1: recognize "movement" -> inline bilingual collocations appear immediately even on correct answer!
  await card.locator(".answer-option").filter({ hasText: "社会运动" }).click();
  await card.locator(".feedback-good").waitFor();
  assert.match(await card.locator(".feedback-good").innerText(), /稍后换句巩固/);
  const collocRegion = card.getByRole("region", { name: "常见搭配" });
  await collocRegion.waitFor();
  assert.match(await collocRegion.innerText(), /student movement/);

  // Next card: "wave" -> click "太简单" to skip consolidation for already-known word
  await btn("下一题").click();
  await card.getByRole("heading", { name: "wave", exact: true }).waitFor();
  await page.getByRole("button", { name: /太简单/ }).click();
  await card.locator(".feedback-good").waitFor();
  assert.doesNotMatch(await card.locator(".feedback-good").innerText(), /稍后换句巩固/);

  // Stage 2: "movement" automatically reappears in cloze mode with a fresh sentence!
  await btn("下一题").click();
  await page.getByText(/巩固 2\/3 · 换句填空/).waitFor();
  await card.getByRole("heading", { name: "补全例句", exact: true }).waitFor();
  await card.locator(".answer-option").filter({ has: page.locator(".answer-text", { hasText: /^movement$/ }) }).click();
  await card.locator(".feedback-good").waitFor();
  assert.match(await card.locator(".feedback-good").innerText(), /巩固通过 · 稍后拼写输出/);

  // Stage 3: "movement" escalates to active spelling production!
  await btn("下一题").click();
  await page.getByText(/巩固 3\/3 · 拼写输出/).waitFor();
  const input = page.getByRole("textbox", { name: "输入目标英文单词" });
  await input.waitFor();
  await input.fill("movement");
  await input.press("Enter");
  await card.locator(".feedback-good").waitFor();
  assert.match(await card.locator(".feedback-good").innerText(), /本词多阶巩固完成/);

  // Round completes with clean SRS counts (2 words, 1 attempt each, plus consolidation note)
  await btn("查看本轮结果").click();
  await page.getByRole("region", { name: "本轮结果" }).waitFor();
  assert.deepEqual(await page.locator(".finish-stats strong").allTextContents(), ["2", "2", "100%"]);
  assert.match(await page.getByRole("region", { name: "本轮结果" }).innerText(), /多阶巩固通过 2 次（深化巩固 1 词）/);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("lexi-study-progress-v2")));
  assert.equal(saved.words["dict-movement"].attempts, 1, "consolidation must not double-count SRS attempts");
  assert.equal(saved.words["dict-wave"].attempts, 1);

  // Also verify cycling the consolidation toggle in Study Settings
  await page.goto("/study?mode=extra", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "学习设置" }).click();
  const toggle = page.getByRole("button", { name: "切换巩固模式" });
  await toggle.waitFor();
  assert.match(await toggle.innerText(), /三阶巩固/);
  await toggle.click();
  assert.match(await toggle.innerText(), /二阶巩固/);
  await toggle.click();
  assert.match(await toggle.innerText(), /单轮/);
  assert.equal(await page.evaluate(() => localStorage.getItem("lexi-study-consolidation-v1")), "off");

  assert.deepEqual(errors, []);
  console.log("PASS M21 multi-stage consolidation (1->2->3), easy skip, inline bilingual collocations, and mode toggle");
} finally {
  await ctx.close();
  await browser.close();
}
