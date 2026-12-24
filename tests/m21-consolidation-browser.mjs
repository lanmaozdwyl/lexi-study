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
  // Verify polysemy ("pupil" -> 瞳孔; "tell" -> 分辨) + ClingWord-style "AI 小课" mode & BYOK sentence grading
  await page.getByRole("dialog", { name: "学习设置" }).getByRole("button", { name: "AI 小课" }).click();
  assert.equal(await page.evaluate(() => localStorage.getItem("lexi-study-track-v1")), "ai");
  await page.getByRole("button", { name: "关闭学习设置" }).click();

  await page.goto("/study/dict-pupil", { waitUntil: "domcontentloaded" });
  await card.getByRole("heading", { name: "pupil", exact: true }).waitFor();
  await card.locator(".answer-option").filter({ hasText: /学生/ }).first().click();
  await card.locator(".feedback-good").waitFor();
  const polyRegion = card.getByRole("region", { name: "多义拓展与造句入口" });
  await polyRegion.waitFor();
  assert.match(await polyRegion.innerText(), /瞳孔/);

  // Step 3: Chinese-to-English active production (offline reference grading first)
  const lessonRegion = card.getByRole("region", { name: "中译英与造句练习" });
  await lessonRegion.waitFor();
  const box = lessonRegion.getByRole("textbox", { name: "输入英文译句或造句" });
  await box.fill("Every pupil in our school planted a tree today.");
  await lessonRegion.getByRole("button", { name: "提交批改（离线参考）" }).click();
  await lessonRegion.getByText(/离线参考批改 · \d+ 分/).waitFor();

  // Configure BYOK AI right inside /study modal and verify real-time AI grading flow (via local intercepted mock)
  await page.route("http://127.0.0.1:11434/v1/chat/completions", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                passed: true,
                score: 95,
                issues: [],
                explanation: "句式地道，目标词 tell 作『分辨』搭配 tell ... apart 非常自然。",
                naturalRewrites: ["Can you tell the two twins apart from behind?"],
                collocationTips: ["tell A from B（分辨 A 和 B）"],
              }),
            },
          },
        ],
      }),
    });
  });

  await page.goto("/study/dict-tell", { waitUntil: "domcontentloaded" });
  await card.getByRole("heading", { name: "tell", exact: true }).waitFor();
  await card.locator(".answer-option").filter({ hasText: /告诉/ }).first().click();
  await card.locator(".feedback-good").waitFor();
  assert.match(await card.getByRole("region", { name: "多义拓展与造句入口" }).innerText(), /分辨|辨别/);

  await card.getByRole("button", { name: "接入 AI 模型实时批改" }).click();
  const modal = page.getByRole("dialog", { name: "配置 AI 批改模型" });
  await modal.waitFor();
  await modal.getByRole("button", { name: "自定义 / 本地模型" }).click();
  await modal.getByPlaceholder("sk-...").fill("ollama-local-test");
  await modal.getByRole("button", { name: "保存并启用" }).click();
  await modal.waitFor({ state: "hidden" });

  const tellBox = card.getByRole("textbox", { name: "输入英文译句或造句" });
  await tellBox.fill("Can you tell the two twins apart?");
  await card.getByRole("button", { name: "AI 批改句子" }).click();
  await card.getByText("AI 实时批改 · 95 分").waitFor();
  assert.match(await card.getByRole("region", { name: "中译英与造句练习" }).innerText(), /句式地道/);

  assert.deepEqual(errors, []);
  console.log("PASS M21 multi-stage consolidation, polysemy (pupil/tell), dual-track AI lesson, and BYOK grading");
} finally {
  await ctx.close();
  await browser.close();
}
