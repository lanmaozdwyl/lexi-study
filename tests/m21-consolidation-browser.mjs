// Fresh local guest only. Verifies normal-mode 3-stage consolidation & Clizhou editorial deep-study folio (IME-safe slots, day/night overflow, archive, BYOK).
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
  const review = page.locator('dl[aria-label="逐词回顾"]');
  assert.match(await review.locator("div").filter({ hasText: "巩固通过" }).innerText(), /movement/);
  assert.match(await review.locator("div").filter({ hasText: "自评熟悉" }).innerText(), /wave/);
  await page.getByText("更多练习与记录", { exact: true }).click();
  await page.getByText(/首答记录含 1 词自评/).waitFor();
  assert.deepEqual(await page.locator(".finish-stats strong").allTextContents(), ["2", "2", "100%"]);
  assert.match(await page.getByRole("region", { name: "本轮结果" }).innerText(), /巩固答对 2 题 · 完成全部巩固 1 词/);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("lexi-study-progress-v2")));
  assert.equal(saved.words["dict-movement"].attempts, 1, "consolidation must not double-count SRS attempts");
  assert.equal(saved.words["dict-wave"].attempts, 1);

  // Verify cycling consolidation toggle inside Study Settings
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

  // 2. Check 深潜研习 editorial folio on mobile 390px (light & dark) for zero overflow
  await page.goto("/study/dict-patch?track=ai", { waitUntil: "domcontentloaded" });
  await page.locator('[data-ai-course-room="true"]').waitFor();
  await page.getByRole("heading", { name: "patch", exact: true }).waitFor();
  for (const theme of ["light", "dark"]) {
    await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
    const overflow390 = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    assert.equal(overflow390, true, `390px ${theme} theme should have no horizontal overflow`);
  }

  // Desktop 1280px light/dark overflow + full 3-step folio journey
  await page.setViewportSize({ width: 1280, height: 860 });
  for (const theme of ["light", "dark"]) {
    await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
    const overflow1280 = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    assert.equal(overflow1280, true, `1280px ${theme} theme should have no horizontal overflow`);
  }
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));

  const kpFooter = page.getByRole("region", { name: "本词领航批注" });
  await kpFooter.waitFor();
  assert.match(await kpFooter.innerText(), /patched together/);

  // Stage 1 (识义): wrong translation -> ochre/green diff -> retry ("重新推敲") -> pass
  const zhInput = page.getByRole("textbox", { name: "输入中文译文" });
  await zhInput.fill("在午夜，这个团队因航班延误暂时推迟了规划的行程");
  await page.getByRole("button", { name: "提交中文译文" }).click();
  await page.getByRole("button", { name: /重新推敲/ }).waitFor();
  await page.getByRole("button", { name: /重新推敲/ }).click();

  await zhInput.fill("午夜时分，团队为延误的航班临时拼凑了一份时间表。");
  await page.getByRole("button", { name: "提交中文译文" }).click();
  await page.getByRole("button", { name: "继续对答" }).click();

  // Stage 2 (对答): situational dialogue via button click ("露营同伴" + "Let's patch it with spare fabric.")
  assert.match(await kpFooter.innerText(), /with 短语/);
  await page.getByText(/露营同伴 对你说/).waitFor();
  await page.getByRole("button", { name: /Let's patch it with spare fabric\./ }).click();
  await page.getByRole("button", { name: "进入横线成句" }).click();

  // Stage 3 (成句): ruled manuscript slots + IME composition anti-jump verification!
  await page.getByRole("heading", { name: "她正在给裤子缝补丁。" }).waitFor();
  const targetWords = ["She", "is", "patching", "a", "hole", "in", "her", "pants"];
  const slotInputs = page.locator('[aria-label="逐词填空输入框"] input');
  assert.equal(await slotInputs.count(), targetWords.length);

  // Regression (deep-study focus race): entering 成句 schedules a deferred auto-focus
  // on slot 0. The old bare 40ms timer could fire late under load and steal focus
  // from an in-flight composition, breaking the compositionend assertion below.
  // It must stay IME-aware and cancelable.
  const stageFocusRace = await page.evaluate(async () => {
    const el = document.querySelectorAll('[aria-label="逐词填空输入框"] input')[2];
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    el.focus();
    el.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    setValue.call(el, "pa t");
    el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertCompositionText", data: "pa t", isComposing: true }));
    await new Promise((resolve) => setTimeout(resolve, 160));
    const heldFocus = document.activeElement === el;
    setValue.call(el, "");
    el.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "" }));
    return heldFocus;
  });
  assert.equal(stageFocusRace, true, "deferred stage auto-focus must NOT steal focus during IME composition");
  await page.waitForTimeout(140);

  // Fill slot 0 ("She") + explicit Spacebar -> advances cleanly to slot 1
  await slotInputs.nth(0).focus();
  await page.keyboard.type("She ");
  assert.equal(await slotInputs.nth(0).inputValue(), "She");
  assert.equal(
    await slotInputs.nth(1).evaluate((el) => document.activeElement === el),
    true,
    "Explicit Spacebar at end of non-empty word should advance to next slot",
  );
  await slotInputs.nth(1).fill("is");

  // IME anti-jump check on slot 2 ("patching"):
  // Simulate Chinese Pinyin composition inserting internal syllable space "pa t" with isComposing=true.
  await slotInputs.nth(2).focus();
  const imeCheck = await slotInputs.nth(2).evaluate((el) => {
    const setNativeValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    el.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    setNativeValue.call(el, "pa t");
    el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertCompositionText", data: "pa t", isComposing: true }));
    return {
      stillOnSlot2: document.activeElement === el,
      rawValue: el.value,
    };
  });
  assert.equal(imeCheck.stillOnSlot2, true, "IME composition with internal space must NOT jump to next slot");
  assert.equal(await slotInputs.nth(3).inputValue(), "", "Next slot must remain untouched during IME composition");

  // Commit composition with "patching" -> focus stays on slot 2 and cleaned value is "patching"
  const commitCheck = await slotInputs.nth(2).evaluate((el) => {
    const setNativeValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setNativeValue.call(el, "patching");
    el.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "patching" }));
    return {
      stillOnSlot2: document.activeElement === el,
      val: el.value,
    };
  });
  assert.equal(commitCheck.stillOnSlot2, true, "compositionend commit must NOT jump focus");
  assert.equal(commitCheck.val, "patching");

  // Wait past the 100ms compositionend guard window before testing regular Spacebar rules
  await page.waitForTimeout(140);

  // Empty slot Spacebar must NOT jump focus
  await slotInputs.nth(3).focus();
  await page.keyboard.press(" ");
  assert.equal(
    await slotInputs.nth(3).evaluate((el) => document.activeElement === el),
    true,
    "Pressing Space on an empty slot must NOT jump to next slot",
  );

  // Non-empty slot ("a") + Spacebar at end MUST advance to slot 4 ("hole")
  await page.keyboard.type("a ");
  assert.equal(await slotInputs.nth(3).inputValue(), "a");
  assert.equal(
    await slotInputs.nth(4).evaluate((el) => document.activeElement === el),
    true,
    "Pressing Space after typing 'a' should advance to slot 4",
  );

  for (let i = 4; i < targetWords.length; i++) {
    await slotInputs.nth(i).fill(targetWords[i]);
  }
  await page.getByRole("button", { name: "核对成句" }).click();
  await page.getByText("本词研习完成").waitFor();

  // Verify independent 航行手札, 5 abilities & 错题锚点 captured Stage 1 error
  await page.getByRole("button", { name: "打开航行手札" }).click();
  const archiveDialog = page.getByRole("dialog", { name: "深潜研习航行手札" });
  await archiveDialog.waitFor();
  assert.match(await archiveDialog.innerText(), /句子翻译/);
  await archiveDialog.getByRole("tab", { name: /词义手札/ }).click();
  assert.match(await archiveDialog.innerText(), /patch/);
  await archiveDialog.getByRole("tab", { name: /错题锚点/ }).click();
  assert.match(await archiveDialog.innerText(), /暂时推迟了/);
  await archiveDialog.getByRole("button", { name: "关闭航行手札" }).click();

  // 3. Verify BYOK real-time AI grading inside 深潜研习 on /study/dict-tell?track=ai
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
  await page.getByRole("button", { name: /接入 AI/ }).click();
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
  console.log("PASS M21 normal consolidation + editorial deep-study folio (IME-safe slots, 390/1280 light/dark, archive, mistakes & BYOK)");
} finally {
  await ctx.close();
  await browser.close();
}
