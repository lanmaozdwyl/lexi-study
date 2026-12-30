import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const { chromium } = createRequire(import.meta.url)(
  process.env.LEXI_PWA_PLAYWRIGHT ||
    "/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright",
);

const rawOrigin = process.env.LEXI_APP_ORIGIN;
assert.ok(rawOrigin, "LEXI_APP_ORIGIN is required");
const origin = new URL(rawOrigin);
const readOnlyPublic = process.env.LEXI_PUBLIC_READONLY === "1";
if (!readOnlyPublic) {
  assert.equal(origin.hostname, "127.0.0.1");
}

const chromePath =
  process.env.LEXI_PWA_CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const shotsDir = process.env.LEXI_SHOTS_DIR || "";
if (shotsDir) {
  await mkdir(shotsDir, { recursive: true });
}

const errors = [];
const failedRequests = [];

function stubSpeechSynthesis() {
  if (!("speechSynthesis" in window)) return;
  try {
    const speak = (utterance) => {
      window.setTimeout(() => {
        if (utterance && typeof utterance.onend === "function") utterance.onend(new Event("end"));
      }, 20);
    };
    window.speechSynthesis.speak = speak;
    window.speechSynthesis.cancel = () => {};
    window.speechSynthesis.getVoices = () => [
      { lang: "en-US", name: "Samantha", default: true, localService: true, voiceURI: "Samantha" },
      { lang: "en-GB", name: "Daniel", default: false, localService: true, voiceURI: "Daniel" },
    ];
  } catch {
    // Ignore read-only environments
  }
}

async function shot(page, name) {
  if (!shotsDir) return;
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: join(shotsDir, `${name}.png`), animations: "disabled", fullPage: true });
}

async function checkResponsive(page, path, widths = [320, 390, 1280]) {
  const prev = page.viewportSize() || { width: 1280, height: 850 };
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(450);
  for (const width of widths) {
    await page.setViewportSize({ width, height: 850 });
    await page.waitForTimeout(150);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    assert.equal(overflow, false, `${path} horizontal overflow at width ${width}`);
  }
  await page.setViewportSize(prev);
}

const browser = await chromium.launch({ executablePath: chromePath, headless: true });

try {
  const context = await browser.newContext({
    baseURL: origin.origin,
    viewport: { width: 1280, height: 850 },
    serviceWorkers: "block",
  });
  context.setDefaultTimeout(readOnlyPublic ? 40000 : 20000);
  const waitMode = process.env.LEXI_WAIT_MODE || "load";
  await context.addInitScript(stubSpeechSynthesis);

  const page = await context.newPage();
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("response", (res) => {
    const u = new URL(res.url());
    if (u.origin === origin.origin && res.status() >= 500) {
      failedRequests.push(`${res.status()} ${u.pathname}`);
    }
  });

  // 1. P0-2 Staged 8 Official Wordbooks & Legacy Redirect
  await page.goto("/wordbooks", { waitUntil: waitMode });
  await page.getByRole("heading", { name: "精选阶段词书" }).waitFor();
  await page.getByText("8 本可用词书").waitFor();
  for (const stage of ["中学筑基", "大学考级", "考研深造", "出国留学"]) {
    await page.getByRole("heading", { name: stage }).waitFor();
  }
  const bookTitles = [
    "中考核心词",
    "高考核心词",
    "大学英语四级",
    "大学英语六级",
    "考研英语核心",
    "雅思核心词汇",
    "托福核心词汇",
    "GRE 进阶词汇",
  ];
  for (const title of bookTitles) {
    await page.getByRole("heading", { name: title }).waitFor();
  }
  for (const oldBook of ["生活高频", "校园学习", "办公协作"]) {
    assert.equal(await page.getByText(oldBook, { exact: true }).count(), 0, `legacy book ${oldBook} should be removed`);
  }
  await shot(page, "wordbooks-1280");

  // Switch active book to IELTS, verify persistence on reload, then restore CET-4
  const ieltsCard = page.locator("article", { has: page.getByRole("heading", { name: "雅思核心词汇" }) });
  await ieltsCard.getByRole("button", { name: "设为当前词书" }).click();
  await ieltsCard.getByRole("button", { name: "当前正在学" }).waitFor();
  await page.reload({ waitUntil: waitMode });
  await page.locator("article", { has: page.getByRole("heading", { name: "雅思核心词汇" }) })
    .getByRole("button", { name: "当前正在学" })
    .waitFor();

  const cet4Card = page.locator("article", { has: page.getByRole("heading", { name: "大学英语四级" }) });
  await cet4Card.getByRole("button", { name: "设为当前词书" }).click();
  await cet4Card.getByRole("button", { name: "当前正在学" }).waitFor();

  // Unit & word table detail page for official-cet4
  await cet4Card.getByRole("link", { name: /查看词表与单元/ }).click();
  await page.waitForURL("**/wordbooks/official-cet4");
  await page.getByRole("heading", { name: "大学英语四级" }).waitFor();
  await page.getByText("3,846").first().waitFor();

  // Legacy starter redirect card
  await page.goto("/wordbooks/starter/cet4", { waitUntil: waitMode });
  await page.getByRole("heading", { name: "精选词书已升级为分阶段千词大词书" }).waitFor();
  await page.getByRole("link", { name: /前往《大学英语四级》（3,846 词）/ }).click();
  await page.waitForURL("**/wordbooks/official-cet4");

  // 2. P0-1 Global Dictionary Search ("搜索词汇")
  const searchbox = page.getByRole("searchbox", { name: "搜索词汇" });
  await searchbox.click();

  // 2a. English prefix lookup
  await searchbox.fill("alloc");
  const listbox = page.getByRole("listbox", { name: "词汇搜索结果" });
  await listbox.waitFor();
  await listbox.getByText("allocate", { exact: true }).first().waitFor();

  // 2b. Inflected lemma lookup
  await searchbox.fill("studied");
  await listbox.waitFor();
  await listbox.locator("em").filter({ hasText: /studied\s*→\s*study/i }).first().waitFor();

  // 2c. Chinese reverse lookup
  await searchbox.fill("环境");
  await listbox.waitFor();
  await listbox.getByText("environment", { exact: true }).first().waitFor();

  // 2d. Typo fuzzy match
  await searchbox.fill("envrionment");
  await listbox.getByText("拼写相近推荐 · 未找到完全匹配词").waitFor();
  await listbox.getByText("environment", { exact: true }).first().waitFor();
  await shot(page, "search-fuzzy");

  // Navigate to word detail (/words/dict-*) and direct practice (/study/dict-*)
  await searchbox.fill("allocate");
  await listbox.waitFor();
  await listbox.locator('a[href^="/words/"]').filter({ has: page.locator("strong", { hasText: /^allocate$/i }) }).first().click();
  await page.waitForURL("**/words/dict-*");
  await page.getByRole("heading", { name: "allocate", exact: true }).waitFor();
  await shot(page, "word-detail-allocate");

  await page.getByRole("searchbox", { name: "搜索词汇" }).fill("allocate");
  await page.getByRole("listbox", { name: "词汇搜索结果" }).getByRole("link", { name: "练习 allocate" }).first().click();
  await page.waitForURL("**/study/dict-*");
  await page.getByRole("heading", { name: "allocate", exact: true }).waitFor();

  // 3. P0-3 Upgraded Study Experience (/study)
  await page.goto("/study", { waitUntil: waitMode });
  const heading = page.locator("main h1").first();
  await heading.waitFor();
  await page.locator(".answer-option:visible").first().waitFor();

  // Audio controls + accent toggle + auto-speak checkbox
  const audioBtn = page.locator(".study-audio-btn");
  await audioBtn.waitFor();
  assert.match(await audioBtn.innerText(), /朗读发音/);
  await page.getByRole("button", { name: "学习设置", exact: true }).click();
  const accentBtn = page.getByRole("button", { name: "切换英美发音" });
  const initialAccent = await accentBtn.innerText();
  await accentBtn.click();
  const toggledAccent = await accentBtn.innerText();
  assert.notEqual(toggledAccent, initialAccent, "accent button should toggle 美式/英式");
  await page.getByRole("checkbox", { name: /自动发音/ }).waitFor();
  await page.getByRole("button", { name: "关闭学习设置" }).click();
  await audioBtn.click();

  // Inline sentence word lookup + Escape dismiss
  await page.getByText("点词查义").waitFor();
  const currentWord = (await heading.innerText()).trim().toLowerCase();
  const clickedToken = await page.locator('.question-card p[lang="en"] button').evaluateAll((buttons, target) => {
    for (const btn of buttons) {
      const txt = (btn.textContent || "").trim().toLowerCase().replace(/[^a-z-]/g, "");
      if (txt.length >= 3 && txt !== target && !btn.disabled) {
        btn.click();
        return txt;
      }
    }
    return null;
  }, currentWord);
  assert.ok(clickedToken, "Expected at least one clickable non-target English token in study sentence");
  const lookupPopup = page.getByRole("region", { name: "句内查词结果" });
  await lookupPopup.waitFor();
  await lookupPopup.getByRole("button", { name: /朗读/ }).waitFor();
  await lookupPopup.getByRole("link", { name: /完整释义/ }).waitFor();
  await shot(page, "study-inline-lookup");
  await page.keyboard.press("Escape");
  await lookupPopup.waitFor({ state: "hidden" });

  // Adaptive "太简单" rating
  await page.getByRole("button", { name: /太简单/ }).click();
  await page.locator(".feedback-good").getByText("太简单，已延长复习间隔", { exact: true }).waitFor();
  await page.getByText(/下次复习：/).waitFor();
  await page.getByRole("button", { name: /下一题|完成这一轮/ }).click();

  // Adaptive "不认识" rating on second card
  await page.locator(".answer-option:visible").first().waitFor();
  await page.getByRole("button", { name: /不认识/ }).click();
  await page.getByText(/10 分钟后再复习/).waitFor();

  const storedProgress = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("lexi-study-progress-v2") || "{}"),
  );
  assert.ok(
    storedProgress.words && Object.keys(storedProgress.words).length >= 2,
    "Study answers should persist locally",
  );

  // 3b. Core workspace flows: /mistakes, /collection, /practice, /stats
  await page.goto("/mistakes", { waitUntil: waitMode });
  await page.locator(".mistake-card").first().waitFor();

  await page.goto("/collection", { waitUntil: waitMode });
  await page.getByRole("heading", { name: "生词本" }).waitFor();
  await page.getByRole("group", { name: "浏览范围" }).getByRole("button", { name: /全部词条/ }).click();
  const firstCard = page.locator("main article[aria-label]").first();
  await firstCard.waitFor();
  const collectedWord = await firstCard.getAttribute("aria-label");
  assert.ok(collectedWord, "Expected loaded official word card in /collection");
  await page.getByRole("button", { name: `收藏 ${collectedWord}`, exact: true }).click();
  await firstCard.getByRole("button", { name: "认识", exact: true }).click();
  await page.reload({ waitUntil: waitMode });
  await page.getByRole("heading", { name: "生词本" }).waitFor();
  await page.locator(`main article[aria-label="${collectedWord}"]`).waitFor();

  await page.goto("/practice", { waitUntil: waitMode });
  await page.getByRole("heading", { name: "专项练习" }).waitFor();
  await page.getByRole("button", { name: /全部词条\s*\d+/ }).click();
  await page.getByRole("spinbutton", { name: "自定义" }).fill("2");
  await page.getByRole("button", { name: "开始练习" }).click();
  await page.getByRole("heading", { name: "看中文选英文", exact: true }).waitFor();
  const practiceOptions = () => page.getByRole("group", { name: "答案选项" }).getByRole("button");
  await practiceOptions().first().click();
  await page.getByRole("button", { name: "下一题", exact: true }).click();
  await page.getByRole("heading", { name: "看中文选英文", exact: true }).waitFor();
  await practiceOptions().first().click();
  await page.getByRole("button", { name: "查看结果", exact: true }).click();
  await page.getByRole("heading", { name: "本轮结果", exact: true }).waitFor();

  await page.goto("/stats", { waitUntil: waitMode });
  await page.getByRole("heading", { name: "学习统计" }).waitFor();
  await page.getByText(/全部历史共答对 \d+ \/ [2-9]\d* 次/).waitFor();

  // 4. P1-5 2-Minute Adaptive Vocab Test (/vocab-test)
  await page.goto("/vocab-test", { waitUntil: waitMode });
  await page.getByRole("button", { name: "开始测试" }).click();

  for (let step = 0; step < 30; step++) {
    const resultHeading = page.getByRole("heading", { name: /你的预估词汇量约为 .* 词/ });
    if (await resultHeading.isVisible()) break;

    if (step === 0) {
      await page.keyboard.press("1");
    } else if (step === 1) {
      await page.keyboard.press("5");
    } else if (step % 3 === 2) {
      await page.getByRole("button", { name: /不认识这个词/ }).click();
    } else {
      await page.locator('[class*="optionBtn"]').first().click();
    }
    await page.waitForTimeout(30);
  }

  await page.getByRole("heading", { name: /你的预估词汇量约为 .* 词/ }).waitFor();
  await page.getByRole("heading", { name: "各阶段考纲参考覆盖度" }).waitFor();
  for (const title of bookTitles) {
    await page.getByText(title, { exact: true }).first().waitFor();
  }
  await shot(page, "vocab-test-result");

  await page.getByRole("button", { name: "设为当前词书并开始学习" }).click();
  await page.waitForURL("**/study");
  await page.locator("main h1").first().waitFor();

  // 5. Slimmed Nav & /account#offline & Responsive viewports
  await checkResponsive(page, "/app");
  await checkResponsive(page, "/wordbooks");
  await checkResponsive(page, "/study");
  await checkResponsive(page, "/vocab-test");
  await checkResponsive(page, "/account#offline");

  await page.locator('section#offline[aria-label="离线学习"]').waitFor();
  await page.getByText(/游客可以在已打开的页面练习/).waitFor();
  await shot(page, "account-offline");

  assert.deepEqual(errors, [], `Unexpected page errors: ${errors.join("; ")}`);
  assert.deepEqual(failedRequests, [], `Unexpected 5xx responses: ${failedRequests.join("; ")}`);
  console.log("PASS product-foundation-browser.mjs", { origin: origin.origin });
} finally {
  await browser.close();
}
