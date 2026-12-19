import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const rawOrigin = process.env.LEXI_APP_ORIGIN;
assert.ok(rawOrigin, "LEXI_APP_ORIGIN is required");
const origin = new URL(rawOrigin);
const readOnlyPublic = process.env.LEXI_PUBLIC_READONLY === "1";
assert.ok(readOnlyPublic || origin.hostname === "127.0.0.1");

const chromePath =
  process.env.LEXI_PWA_CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const shotsDir = process.env.LEXI_SHOTS_DIR || "";
if (shotsDir) mkdirSync(shotsDir, { recursive: true });

const errors = [];
const badRequests = [];

function stubApis() {
  try {
    window.__lexiPrintCount = 0;
    window.__lexiCopied = "";
    window.print = () => {
      window.__lexiPrintCount += 1;
    };
    const clipboardStub = {
      writeText: async (text) => {
        window.__lexiCopied = String(text);
      },
    };
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: clipboardStub });

    const engine = new EventTarget();
    const voices = [
      { lang: "en-US", name: "Samantha", default: true, localService: true, voiceURI: "Samantha" },
    ];
    engine.getVoices = () => voices;
    engine.speak = (utterance) => {
      utterance?.onstart?.(new Event("start"));
      window.setTimeout(() => utterance?.onend?.(new Event("end")), 20);
    };
    engine.cancel = () => {};
    engine.pause = () => {};
    engine.resume = () => {};
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: engine });
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      configurable: true,
      value: class FakeUtterance {
        constructor(text) {
          this.text = text;
          this.lang = "";
          this.rate = 1;
          this.voice = null;
          this.onstart = null;
          this.onend = null;
          this.onerror = null;
        }
      },
    });
  } catch {
    // Ignore read-only environments
  }
}

async function saveShot(page, name) {
  if (!shotsDir) return;
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(160);
  await page.screenshot({ path: join(shotsDir, name), fullPage: true });
}

async function assertNoOverflow(page, label) {
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 840 });
    await page.waitForTimeout(80);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    assert.ok(overflow <= 1, `${label}: horizontal overflow ${overflow}px at width ${width}`);
  }
  await page.setViewportSize({ width: 1280, height: 840 });
}

function attachListeners(page) {
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
  });
  page.on("response", (res) => {
    if (res.status() >= 500) badRequests.push(`${res.status()} ${res.url()}`);
  });
}

const browser = await chromium.launch({ executablePath: chromePath, headless: true });

try {
  // Context 1: /collection notes hub, export modal, dictation, untouched progress
  const ctx = await browser.newContext({
    baseURL: origin.origin,
    viewport: { width: 1280, height: 840 },
    acceptDownloads: true,
    serviceWorkers: "block",
  });
  ctx.setDefaultTimeout(readOnlyPublic ? 44_000 : 15_000);
  await ctx.addInitScript(stubApis);

  const page = await ctx.newPage();
  attachListeners(page);

  await page.goto("/collection", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "生词本" }).waitFor();
  await page.getByRole("button", { name: /^全部词条/ }).click();
  await page.locator("article").first().waitFor();

  const beforeProgress = await page.evaluate(() => localStorage.getItem("lexi-study-progress-v2"));
  const firstMeta = await page.locator("article").first().evaluate((article) => {
    const link = article.querySelector('a[href^="/words/"]');
    const href = link?.getAttribute("href") || "";
    const match = href.match(/^\/words\/([^?]+)/);
    const word = article.querySelector("h2")?.textContent?.trim() || "";
    return { wordId: match ? match[1] : "", word, href };
  });
  assert.ok(firstMeta.wordId && firstMeta.word, `Could not detect starter word on /collection: ${JSON.stringify(firstMeta)}`);

  const uniqueNote = "独特助记口诀-词舟星夜";
  await page.evaluate(
    ({ id, note }) => {
      localStorage.setItem("lexi-word-notes-v1:guest", JSON.stringify({ [id]: note }));
    },
    { id: firstMeta.wordId, note: uniqueNote },
  );
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "生词本" }).waitFor();

  // Switch to 我的笔记 tab & search note content
  const notesTab = page.getByRole("button", { name: /^我的笔记/ });
  await notesTab.waitFor();
  await notesTab.click();
  assert.equal(await notesTab.getAttribute("aria-pressed"), "true");
  await page.getByText(uniqueNote).first().waitFor();
  await page.getByRole("searchbox", { name: "搜索生词本" }).fill("词舟星夜");
  assert.equal(await page.locator("article").count(), 1);
  assert.equal(await page.locator("article h2").first().innerText(), firstMeta.word);
  await saveShot(page, "m17-collection-notes-light.png");

  // Clear search, switch to 全部词条, open Export / Study Sheet modal
  await page.getByRole("button", { name: "清除筛选" }).click();
  await page.getByRole("button", { name: /^全部词条/ }).click();
  await page.locator("article").first().waitFor();

  // Verify >=44x44 controls inside 筛选结果练习 across 320/390/1280
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 840 });
    await page.waitForTimeout(80);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 1, `/collection overflow ${overflow}px at ${width}`);
    const badControls = await page
      .getByRole("region", { name: "筛选结果练习" })
      .locator("button,select")
      .evaluateAll((els) =>
        els
          .map((el) => ({ text: el.textContent?.trim() || el.getAttribute("aria-label") || "", h: el.offsetHeight, w: el.offsetWidth }))
          .filter((c) => c.h < 44 || c.w < 44),
      );
    assert.deepEqual(badControls, [], `Controls < 44px at ${width}: ${JSON.stringify(badControls)}`);
  }
  await page.setViewportSize({ width: 1280, height: 840 });

  // Open Export / Study Sheet modal
  await page.getByRole("button", { name: "导出 / 默写纸" }).click();
  const dialog = page.locator('dialog[open][data-lexi-print-sheet="true"]');
  await dialog.waitFor();

  // Download Anki TSV
  const [ankiDownload] = await Promise.all([
    page.waitForEvent("download"),
    dialog.getByRole("button", { name: "导出 Anki (.tsv)" }).click(),
  ]);
  assert.match(ankiDownload.suggestedFilename(), /^cizhou-collection-\d{4}-\d{2}-\d{2}\.tsv$/);
  const ankiText = await readFile(await ankiDownload.path(), "utf8");
  assert.ok(ankiText.startsWith("#separator:tab\n#html:false\n#columns:Front\tBack\tTags\n"));
  assert.ok(ankiText.includes(`助记：${uniqueNote}`));

  // Download CSV
  const [csvDownload] = await Promise.all([
    page.waitForEvent("download"),
    dialog.getByRole("button", { name: "导出 CSV (.csv)" }).click(),
  ]);
  assert.match(csvDownload.suggestedFilename(), /^cizhou-collection-\d{4}-\d{2}-\d{2}\.csv$/);
  const csvText = await readFile(await csvDownload.path(), "utf8");
  assert.ok(csvText.startsWith("\uFEFFword,phonetic,partOfSpeech,meaning,context,explanation\n"));
  assert.ok(csvText.includes(uniqueNote));

  // Verify 3 study sheet modes (bilingual -> hide-meaning -> hide-word)
  const preview = dialog.getByLabel("默写纸预览");
  const firstPreviewMeaning = await preview.locator("article").first().locator("p").first().innerText();
  assert.ok(firstPreviewMeaning.length > 0);
  await saveShot(page, "m17-export-sheet-light.png");

  await dialog.getByRole("button", { name: "遮盖释义默写" }).click();
  assert.equal(await preview.locator("article").first().locator('[aria-label="待填写中文释义"]').count(), 1);
  assert.ok(!(await preview.locator("article").first().innerText()).includes(firstPreviewMeaning));

  await dialog.getByRole("button", { name: "看中写英默写" }).click();
  assert.equal(await preview.locator("article").first().locator('[aria-label="待填写英文单词"]').count(), 1);
  assert.ok(!(await preview.locator("article").first().innerText()).toLowerCase().includes(firstMeta.word.toLowerCase()));

  // Copy & print
  await dialog.getByRole("button", { name: "复制词表" }).click();
  await dialog.getByText(/已复制 \d+ 个词/).waitFor();
  const copied = await page.evaluate(() => window.__lexiCopied);
  assert.ok(copied.startsWith("1. ________ — "));

  await dialog.getByRole("button", { name: "打印默写纸" }).click();
  assert.equal(await page.evaluate(() => window.__lexiPrintCount), 1);

  // Dark mode screenshot & computed background check
  await dialog.getByRole("button", { name: "双语对照" }).click();
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await page.waitForTimeout(350);
  const darkItemBg = await preview.locator("article").first().evaluate((el) => getComputedStyle(el).backgroundColor);
  assert.match(darkItemBg, /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  const [, dr, dg, db] = darkItemBg.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/).map(Number);
  assert.ok(dr < 60 && dg < 60 && db < 60, `Expected dark preview card bg, got ${darkItemBg}`);
  await saveShot(page, "m17-export-sheet-dark.png");
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));

  // Close with Escape
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector("dialog[open]"));

  // Open SentenceDictation if present on /collection
  const dictateBtn = page.getByRole("region", { name: "筛选结果练习" }).getByRole("button", { name: "逐句听写" });
  if ((await dictateBtn.count()) > 0) {
    await dictateBtn.click();
    await page.locator("dialog[open]").waitFor();
    await page.locator("dialog[open]").getByRole("button", { name: /关闭|退出/ }).first().click();
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
  }

  // Formal progress untouched in context 1
  const afterProgress = await page.evaluate(() => localStorage.getItem("lexi-study-progress-v2"));
  assert.equal(afterProgress, beforeProgress, "M17 /collection flows must not mutate lexi-study-progress-v2");
  await ctx.close();

  // Context 2: /mistakes note strip + export modal + overflow
  const ctx2 = await browser.newContext({
    baseURL: origin.origin,
    viewport: { width: 1280, height: 840 },
    serviceWorkers: "block",
  });
  ctx2.setDefaultTimeout(readOnlyPublic ? 44_000 : 15_000);
  await ctx2.addInitScript(stubApis);
  const page2 = await ctx2.newPage();
  attachListeners(page2);

  await page2.goto("/collection", { waitUntil: "domcontentloaded" });
  await page2.getByRole("button", { name: /^全部词条/ }).click();
  await page2.locator("article").first().waitFor();
  const mistakeNote = "错词助记-再看一遍";
  await page2.evaluate(
    ({ id, note }) => {
      const now = new Date().toISOString();
      const raw = localStorage.getItem("lexi-study-progress-v2");
      const progress = raw ? JSON.parse(raw) : { version: 2, activeWordbook: "official-cet4", dailyGoal: 20, words: {}, activity: {}, customWordbooks: [] };
      progress.words = progress.words || {};
      progress.words[id] = {
        attempts: 1,
        correct: 0,
        stage: 0,
        dueAt: now,
        lastAnsweredAt: now,
        mistaken: true,
      };
      localStorage.setItem("lexi-study-progress-v2", JSON.stringify(progress));
      localStorage.setItem("lexi-word-notes-v1:guest", JSON.stringify({ [id]: note }));
    },
    { id: firstMeta.wordId, note: mistakeNote },
  );

  await page2.goto("/mistakes", { waitUntil: "domcontentloaded" });
  await page2.getByRole("heading", { name: "错题本" }).waitFor();
  await page2.getByText(mistakeNote).first().waitFor();
  await page2.getByRole("button", { name: "导出 / 默写纸" }).click();
  await page2.locator('dialog[open][data-lexi-print-sheet="true"]').waitFor();
  await page2.keyboard.press("Escape");
  await page2.waitForFunction(() => !document.querySelector("dialog[open]"));
  await assertNoOverflow(page2, "/mistakes (with note & export)");
  await ctx2.close();

  assert.deepEqual(errors, [], `Browser errors: ${errors.join("; ")}`);
  assert.deepEqual(badRequests, [], `5xx responses: ${badRequests.join("; ")}`);
  console.log("PASS m17-notes-export-browser");
} finally {
  await browser.close();
}
