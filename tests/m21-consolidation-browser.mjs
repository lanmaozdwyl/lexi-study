// Fresh local guest only. Verifies normal-mode 3-stage consolidation & ClingAI-style single-focus multi-step AI lesson.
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

  // 1. Seed a compact 2-word session (movement, wave) in Normal Mode with default consolidation ("deep": 3 stages)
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

  // Verify cycling consolidation toggle & switching to AI 小课 inside Study Settings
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

  // 2. Switch to ClingAI-style single-focus multi-step AI 小课 on /study/dict-patch?track=ai
  await page.setViewportSize({ width: 1200, height: 860 });
  await page.goto("/study/dict-patch?track=ai", { waitUntil: "domcontentloaded" });
  await page.locator('[data-ai-course-room="true"]').waitFor();
  await page.getByRole("heading", { name: "patch", exact: true }).waitFor();

  const kpBanner = page.getByRole("region", { name: "本词知识点" });
  await kpBanner.waitFor();
  assert.match(await kpBanner.innerText(), /patched together/);

  // Stage 1: en-to-zh wrong translation -> red/green diff -> retry -> green pass
  const zhInput = page.getByRole("textbox", { name: "输入中文译文" });
  await zhInput.fill("在午夜，这个团队因航班延误暂时推迟了规划的行程");
  await page.getByRole("button", { name: "提交中文译文" }).click();
  await page.getByRole("button", { name: /重新尝试/ }).waitFor();
  await page.getByRole("button", { name: /重新尝试/ }).click();

  await zhInput.fill("午夜时分，团队为延误的航班临时拼凑了一份时间表。");
  await page.getByRole("button", { name: "提交中文译文" }).click();
  await page.getByRole("button", { name: "进入下一关（情景回应）" }).click();

  // Stage 2: situational dialogue ("露营同伴" + "Let's patch it with spare fabric.")
  assert.match(await kpBanner.innerText(), /with 短语/);
  await page.getByText(/露营同伴 对你说/).waitFor();
  await page.getByRole("button", { name: /Let's patch it with spare fabric\./ }).click();
  await page.getByRole("button", { name: "进入下一关（补全英文句子）" }).click();

  // Stage 3: word-by-word inline slot fill ("She is patching a hole in her pants.")
  await page.getByRole("heading", { name: "她正在给裤子缝补丁。" }).waitFor();
  const targetWords = ["She", "is", "patching", "a", "hole", "in", "her", "pants"];
  const slotInputs = page.locator('[aria-label="逐词填空输入框"] input');
  assert.equal(await slotInputs.count(), targetWords.length);

  // Verify Spacebar advances focus from slot 0 to slot 1
  await slotInputs.nth(0).focus();
  await page.keyboard.type("She ");
  assert.equal(await slotInputs.nth(0).inputValue(), "She");
  assert.equal(
    await slotInputs.nth(1).evaluate((el) => document.activeElement === el),
    true,
    "Spacebar should jump focus to the next word slot",
  );
  for (let i = 1; i < targetWords.length; i++) {
    await slotInputs.nth(i).fill(targetWords[i]);
  }
  await page.getByRole("button", { name: "检查并完成" }).click();
  await page.getByRole("heading", { name: /patch 本轮完成/ }).waitFor();

  // Verify independent AI archive, 5 abilities & mistake book captured the Stage 1 error
  await page.getByRole("button", { name: "查看单词档案与错题本" }).click();
  const archiveDialog = page.getByRole("dialog", { name: "AI 小课学习档案" });
  await archiveDialog.waitFor();
  assert.match(await archiveDialog.innerText(), /句子翻译/);
  await archiveDialog.getByRole("tab", { name: /单词档案/ }).click();
  assert.match(await archiveDialog.innerText(), /patch/);
  await archiveDialog.getByRole("tab", { name: /AI 错题本/ }).click();
  assert.match(await archiveDialog.innerText(), /暂时推迟了/);
  await archiveDialog.getByRole("button", { name: "关闭学习档案" }).click();

  // 3. Verify BYOK real-time AI grading inside AI 小课 on /study/dict-tell?track=ai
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
                errorTypes: [],
                explanation: "非常准确，已精准译出 tell A from B 表示『分辨』的熟词生义。",
                referenceTranslation: "你能凭触感分辨出天然丝绸和人造纤维吗？",
                suggestions: [],
              }),
            },
          },
        ],
      }),
    });
  });

  await page.goto("/study/dict-tell?track=ai", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "tell", exact: true }).waitFor();
  await page.getByRole("button", { name: /接入 DeepSeek/ }).click();
  const modal = page.getByRole("dialog", { name: "配置 AI 批改模型" });
  await modal.waitFor();
  await modal.getByRole("button", { name: "自定义 / 本地模型" }).click();
  await modal.getByPlaceholder("sk-...").fill("ollama-local-test");
  await modal.getByRole("button", { name: "保存并启用" }).click();
  await modal.waitFor({ state: "hidden" });

  await page.getByRole("textbox", { name: "输入中文译文" }).fill("你能靠摸来分辨真丝和人造纤维吗？");
  await page.getByRole("button", { name: "提交中文译文" }).click();
  await page.getByText(/精准译出 tell A from B/).waitFor();

  // Verify switching back to normal mode works cleanly
  await page.getByRole("button", { name: "普通模式" }).click();
  await card.getByRole("heading", { name: "tell", exact: true }).waitFor();

  assert.deepEqual(errors, []);
  console.log("PASS M21 normal consolidation + ClingAI single-focus multi-step AI lesson, archive, mistakes & BYOK grading");
} finally {
  await ctx.close();
  await browser.close();
}
