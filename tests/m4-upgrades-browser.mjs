import assert from "node:assert/strict";
import { lightThemeState } from "./fixtures/light-theme.mjs";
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

async function checkResponsive(page, path, widths = [320, 390, 1280], waitUntil = "load") {
  const prev = page.viewportSize() || { width: 1280, height: 850 };
  await page.goto(path, { waitUntil });
  await page.waitForTimeout(350);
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
    storageState: lightThemeState(origin.origin),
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

  // 1. Global Dark Mode Toggle + Persistence + Responsive Checks
  await page.goto("/app", { waitUntil: waitMode });
  const themeBtn = page.getByRole("button", { name: "切换深浅色主题" });
  await themeBtn.waitFor();
  await themeBtn.click();
  await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "dark");
  await page.reload({ waitUntil: waitMode });
  assert.equal(
    await page.evaluate(() => document.documentElement.getAttribute("data-theme")),
    "dark",
    "dark theme preference must persist across reloads",
  );
  await shot(page, "m4-dark-app");

  for (const path of ["/app", "/study", "/wordbooks", "/wordbooks/import?mode=text", "/stats", "/vocab-test"]) {
    await checkResponsive(page, path, [320, 390, 1280], waitMode);
  }

  // Toggle back to light theme
  await page.goto("/app", { waitUntil: waitMode });
  await page.getByRole("button", { name: "切换深浅色主题" }).click();
  await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "light");

  // 2. Word Detail Enrichment (/words/dict-international): Morphology + Personal Note + Audio Source Toggle
  await page.goto("/words/dict-international", { waitUntil: waitMode });
  await page.getByRole("heading", { name: "international", exact: true }).waitFor();
  await page.getByRole("heading", { name: "词根词缀助记" }).waitFor();
  const noteArea = page.getByLabel("我的助记笔记");
  const testNote = "inter(在...之间) + nation(国家) + al -> 国际的";
  await noteArea.fill(testNote);
  await page.getByRole("button", { name: "保存笔记" }).click();
  await page.getByText("已保存", { exact: true }).waitFor();
  await page.reload({ waitUntil: waitMode });
  assert.equal(
    await page.getByLabel("我的助记笔记").inputValue(),
    testNote,
    "Personal mnemonic note should persist across reload",
  );

  const sourceGroup = page.getByRole("group", { name: "发音来源" });
  await sourceGroup.getByRole("button", { name: "在线人声" }).click();
  await sourceGroup.getByRole("button", { name: "在线人声" }).waitFor();
  assert.equal(
    await page.evaluate(() => localStorage.getItem("lexi-audio-source-v1")),
    "online",
  );
  await sourceGroup.getByRole("button", { name: "本机离线" }).click();
  assert.equal(
    await page.evaluate(() => localStorage.getItem("lexi-audio-source-v1")),
    "local",
  );
  await shot(page, "m4-word-detail-enrichment");

  // 3. Study Room: 5 Exercise Modes + Same-Session Wrong Re-queue + Study Enrichment
  await page.goto("/study", { waitUntil: waitMode });
  await page.getByRole("button", { name: "学习设置", exact: true }).click();
  const modeGroup = page.getByRole("radiogroup", { name: "练习题型" });
  await modeGroup.waitFor();
  for (const label of ["看句选义", "例句填空", "看中选英", "听音辨义", "极速刷词"]) {
    await modeGroup.getByRole("radio", { name: label }).waitFor();
  }
  const requeueBox = page.getByRole("checkbox", { name: "错词本轮重测" });
  assert.equal(await requeueBox.isChecked(), true, "requeue toggle should default to checked");

  // Preview Cloze mode
  await modeGroup.getByRole("radio", { name: "例句填空" }).click();
  await page.getByRole("heading", { name: "选择填入空缺处的英文单词：" }).waitFor();
  await page.locator(".answer-option:visible").nth(3).waitFor();

  // Preview Zh-to-En mode
  await page.getByRole("button", { name: "学习设置", exact: true }).click();
  await modeGroup.getByRole("radio", { name: "看中选英" }).click();
  await page.getByRole("heading", { name: "选择最匹配的英文单词：" }).waitFor();
  await page.locator(".answer-option:visible").nth(3).waitFor();

  // Preview Listen mode
  await page.getByRole("button", { name: "学习设置", exact: true }).click();
  await modeGroup.getByRole("radio", { name: "听音辨义" }).click();
  await page.getByRole("heading", { name: "听读音，选择最匹配的中文释义：" }).waitFor();
  const listenButton = page.getByRole("button", { name: "朗读当前单词", exact: true });
  assert.match(await listenButton.innerText(), /朗读发音/);
  assert.equal(await listenButton.getAttribute("aria-keyshortcuts"), "R");
  assert.match(await page.getByRole("button", { name: "学习设置", exact: true }).innerText(), /听音辨义/);

  // Switch to Flash mode & answer wrong ("不认识") to trigger same-session re-queue + reveal enrichment
  await page.getByRole("button", { name: "学习设置", exact: true }).click();
  await modeGroup.getByRole("radio", { name: "极速刷词" }).click();
  await page.getByRole("heading", { name: "回忆这个词的含义，快速评估掌握度：" }).waitFor();
  const card1Word = (await page.locator("main h1").first().innerText()).trim();
  const initialProgressCounter = await page.locator(".study-progress-row span").last().innerText();
  const initialTotal = Number(initialProgressCounter.split("/")[1]?.trim() || 0);
  await page.getByRole("button", { name: /不认识/ }).click();
  await page.getByText(/10 分钟后再复习/).waitFor();
  await page.getByText("词义与用法", { exact: true }).click();
  await page.getByRole("region", { name: "词根助记与学习笔记" }).waitFor();

  const updatedCounter = await page.locator(".study-progress-row span").last().innerText();
  const updatedTotal = Number(updatedCounter.split("/")[1]?.trim() || 0);
  assert.equal(updatedTotal, initialTotal + 1, "Missed word should re-queue into the current session");
  await shot(page, "m4-study-flash-requeued");

  // Switch back to context mode and advance until we hit the re-queued retry card
  await page.getByRole("button", { name: "下一题" }).click();
  await page.getByRole("button", { name: "学习设置", exact: true }).click();
  await modeGroup.getByRole("radio", { name: "看句选义" }).click();

  let sawRetryCard = false;
  for (let step = 0; step < 5; step++) {
    const isRetry = await page.locator(".retry-badge").isVisible().catch(() => false);
    if (isRetry) {
      sawRetryCard = true;
      const retryWord = (await page.locator("main h1").first().innerText()).trim();
      assert.equal(retryWord, card1Word, "Retry card should present the missed word");
      const original = await page.evaluate(() => localStorage.getItem("lexi-study-progress-v2"));
      await page.getByRole("button", { name: /太简单/ }).click();
      await page.getByText("已自评熟悉，复习时间不变", { exact: true }).waitFor();
      assert.equal(await page.evaluate(() => localStorage.getItem("lexi-study-progress-v2")), original);
      break;
    }
    await page.getByRole("button", { name: /太简单/ }).click();
    await page.getByRole("button", { name: /下一题|查看本轮结果/ }).click();
  }
  assert.equal(sawRetryCard, true, "Expected to encounter re-queued retry card within 3-4 steps");

  // Verify retrying in session did NOT double-count attempts for card1Word
  const studyRecordCount = await page.evaluate((target) => {
    const saved = JSON.parse(localStorage.getItem("lexi-study-progress-v2") || "{}");
    const matchingKey = Object.keys(saved.words || {}).find((id) => id === `dict-${target.toLowerCase()}` || id.includes(target.toLowerCase()));
    return matchingKey ? saved.words[matchingKey].attempts : -1;
  }, card1Word);
  assert.equal(studyRecordCount, 1, "Session retry must not inflate recorded attempts");

  // 4. Smart Text / Article Importer (?mode=text)
  await page.goto("/wordbooks/import?mode=text", { waitUntil: waitMode });
  const textTab = page.getByRole("tab", { name: /粘贴文章/ });
  await textTab.waitFor();
  assert.equal(await textTab.getAttribute("aria-selected"), "true");
  await page.getByLabel("粘贴英文文章或单词列表").waitFor();
  await page.getByRole("button", { name: "填入外刊段落示例" }).click();
  await page.getByRole("button", { name: "智能识别词条" }).click();
  await page.getByText(/识别到 \d+ 个词条/).waitFor();
  await page.getByLabel("词书名称").fill("M4测试阅读本");
  await page.getByRole("checkbox", { name: /我确认有权使用这些词条/ }).check();
  await page.getByRole("button", { name: "生成词书并设为当前" }).click();
  await page.getByRole("heading", { name: "你的词汇，准备好开始了。" }).waitFor();
  await shot(page, "m4-smart-import-success");
  await page.getByRole("button", { name: "开始学习" }).click();
  await page.waitForURL("**/study");
  await page.getByText("M4测试阅读本").first().waitFor();

  // 5. Vocab Test Blind-Spot List + Bulk Favorite + PNG Poster + History Persistence
  await page.goto("/vocab-test", { waitUntil: waitMode });
  await page.getByRole("button", { name: "开始测试" }).click();
  for (let step = 0; step < 30; step++) {
    const done = page.getByRole("heading", { name: /你的预估词汇量约为 .* 词/ });
    if (await done.isVisible()) break;
    if (step % 2 === 0) {
      await page.getByRole("button", { name: /不认识这个词/ }).click();
    } else {
      await page.locator('[class*="optionBtn"]').first().click();
    }
    await page.waitForTimeout(25);
  }
  await page.getByRole("heading", { name: /你的预估词汇量约为 .* 词/ }).waitFor();
  const blindSpotSection = page.getByRole("region", { name: "本次盲区词清单" });
  await blindSpotSection.waitFor();
  await blindSpotSection.getByRole("button", { name: /一键全部收藏到生词本/ }).click();
  await blindSpotSection.getByRole("button", { name: /已全部收藏到生词本/ }).waitFor();

  await page.getByRole("button", { name: "生成战绩海报" }).click();
  const vocabPoster = page.getByRole("img", { name: "词汇量战绩海报预览" });
  await vocabPoster.waitFor();
  const posterSrc = await vocabPoster.getAttribute("src");
  assert.ok(posterSrc?.startsWith("data:image/png;base64,"), "Vocab test poster should be PNG data URL");
  await shot(page, "m4-vocab-test-poster");

  await page.reload({ waitUntil: waitMode });
  await page.getByRole("region", { name: "最近自测记录" }).waitFor();

  // 6. 52-Week Heatmap + Daily Check-in Card (/stats)
  await page.goto("/stats", { waitUntil: waitMode });
  await page.getByRole("heading", { name: "年度学习热力图" }).waitFor();
  const heatmapGrid = page.getByRole("group", { name: "近 52 周每日学习热力图" });
  await heatmapGrid.waitFor();
  const heatmapCells = heatmapGrid.locator('button:not([disabled])');
  assert.ok((await heatmapCells.count()) >= 360, "Expected 52-week heatmap cells");
  await heatmapCells.first().click();
  await page.getByRole("button", { name: "生成今日打卡卡" }).click();
  const checkinImg = page.getByRole("img", { name: "今日打卡分享卡预览" });
  await checkinImg.waitFor();
  const checkinSrc = await checkinImg.getAttribute("src");
  assert.ok(checkinSrc?.startsWith("data:image/png;base64,"), "Check-in poster should be PNG data URL");
  await shot(page, "m4-stats-heatmap");

  assert.deepEqual(errors, [], `Unexpected page errors: ${errors.join("; ")}`);
  assert.deepEqual(failedRequests, [], `Unexpected 5xx responses: ${failedRequests.join("; ")}`);
  console.log("PASS m4-upgrades-browser.mjs", { origin: origin.origin });
} finally {
  await browser.close();
}
