import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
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

function attachListeners(page) {
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
  });
  page.on("response", (res) => {
    if (res.status() >= 500) badRequests.push(`${res.status()} ${res.url()}`);
  });
}

function parseDay(caption) {
  const match = caption.match(/约第\s*([\d.]+)\s*天/);
  assert.ok(match, `Could not parse threshold day from caption: "${caption}"`);
  return Number(match[1]);
}

async function saveShot(page, name) {
  if (!shotsDir) return;
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(160);
  await page.screenshot({ path: join(shotsDir, name), fullPage: true });
}

const browser = await chromium.launch({ executablePath: chromePath, headless: true });

try {
  // Context 1: cold guest visitor on /stats
  const ctx1 = await browser.newContext({
    baseURL: origin.origin,
    viewport: { width: 1280, height: 840 },
    serviceWorkers: "block",
  });
  ctx1.setDefaultTimeout(readOnlyPublic ? 44_000 : 15_000);
  const page1 = await ctx1.newPage();
  attachListeners(page1);

  await page1.goto("/stats", { waitUntil: "domcontentloaded" });
  const memory = page1.locator("section#memory");
  await memory.waitFor();
  await memory.locator('svg[aria-label="30 天遗忘曲线预测图"]').waitFor();
  const initialCaption = await memory.locator('[role="status"]').innerText();
  assert.ok(initialCaption.includes("示例曲线"), `Expected sample curve caption, got: ${initialCaption}`);

  const beforeProgress = await page1.evaluate(() => localStorage.getItem("lexi-study-progress-v2"));

  const presets = memory.getByRole("group", { name: "目标记忆保持率" });
  await presets.getByRole("button", { name: "轻松 85%" }).click();
  assert.equal(await presets.getByRole("button", { name: "轻松 85%" }).getAttribute("aria-pressed"), "true");
  const d85 = parseDay(await memory.locator('[role="status"]').innerText());
  assert.equal(await page1.evaluate(() => localStorage.getItem("lexi-retention-target-v1")), "relaxed");

  await presets.getByRole("button", { name: "强化 95%" }).click();
  assert.equal(await presets.getByRole("button", { name: "强化 95%" }).getAttribute("aria-pressed"), "true");
  const d95 = parseDay(await memory.locator('[role="status"]').innerText());
  assert.equal(await page1.evaluate(() => localStorage.getItem("lexi-retention-target-v1")), "intensive");

  await presets.getByRole("button", { name: "标准 90%" }).click();
  assert.equal(await presets.getByRole("button", { name: "标准 90%" }).getAttribute("aria-pressed"), "true");
  const d90 = parseDay(await memory.locator('[role="status"]').innerText());
  assert.equal(await page1.evaluate(() => localStorage.getItem("lexi-retention-target-v1")), "standard");
  assert.ok(d95 < d90 && d90 < d85, `Expected threshold ordering d95(${d95}) < d90(${d90}) < d85(${d85})`);

  assert.equal(
    await page1.evaluate(() => localStorage.getItem("lexi-study-progress-v2")),
    beforeProgress,
    "Changing retention target must not mutate lexi-study-progress-v2",
  );
  await ctx1.close();

  // Context 2: seeded 4-tier words on /stats
  const ctx2 = await browser.newContext({
    baseURL: origin.origin,
    viewport: { width: 1280, height: 840 },
    serviceWorkers: "block",
  });
  ctx2.setDefaultTimeout(readOnlyPublic ? 44_000 : 15_000);
  const page2 = await ctx2.newPage();
  attachListeners(page2);

  await page2.goto("/collection", { waitUntil: "domcontentloaded" });
  await page2.getByRole("button", { name: /^全部词条/ }).click();
  await page2.locator("article").nth(3).waitFor();

  const sampleWords = await page2.locator("article").evaluateAll((articles) =>
    articles.slice(0, 4).map((article) => {
      const href = article.querySelector('a[href^="/words/"]')?.getAttribute("href") || "";
      const m = href.match(/^\/words\/([^?]+)/);
      return {
        id: m ? m[1] : "",
        word: article.querySelector("h2")?.textContent?.trim() || "",
      };
    }),
  );
  assert.equal(sampleWords.length, 4);
  assert.ok(sampleWords.every((w) => w.id && w.word));

  await page2.evaluate((words) => {
    const now = Date.now();
    const day = 86_400_000;
    const progress = {
      version: 2,
      activeWordbook: "official-cet4",
      dailyGoal: 15,
      activity: {},
      words: {
        [words[0].id]: {
          attempts: 2,
          correct: 0,
          stage: 0,
          dueAt: new Date(now - day).toISOString(),
          lastAnsweredAt: new Date(now - 2 * day).toISOString(),
          mistaken: true,
          stability: 1,
          difficulty: 7,
        },
        [words[1].id]: {
          attempts: 1,
          correct: 1,
          stage: 1,
          dueAt: new Date(now + 2 * day).toISOString(),
          lastAnsweredAt: new Date(now).toISOString(),
          mistaken: false,
          stability: 2,
          difficulty: 5,
        },
        [words[2].id]: {
          attempts: 3,
          correct: 3,
          stage: 3,
          dueAt: new Date(now + 8 * day).toISOString(),
          lastAnsweredAt: new Date(now).toISOString(),
          mistaken: false,
          stability: 8,
          difficulty: 4,
        },
        [words[3].id]: {
          attempts: 5,
          correct: 5,
          stage: 5,
          dueAt: new Date(now + 24 * day).toISOString(),
          lastAnsweredAt: new Date(now).toISOString(),
          mistaken: false,
          stability: 24,
          difficulty: 3,
        },
      },
    };
    localStorage.setItem("lexi-theme-v1", "light");
    localStorage.setItem("lexi-study-progress-v2", JSON.stringify(progress));
  }, sampleWords);

  await page2.goto("/stats", { waitUntil: "domcontentloaded" });
  const mem2 = page2.locator("section#memory");
  await mem2.waitFor();
  await mem2.getByRole("button", { name: /遗忘高危\s*1/ }).waitFor();
  await mem2.getByRole("button", { name: /初学强化\s*1/ }).waitFor();
  await mem2.getByRole("button", { name: /巩固加深\s*1/ }).waitFor();
  await mem2.getByRole("button", { name: /长期稳固\s*1/ }).waitFor();

  const tierGroup = mem2.getByRole("group", { name: "按记忆稳固度筛选词条" });
  const tierChecks = [
    ["遗忘高危", sampleWords[0]],
    ["初学强化", sampleWords[1]],
    ["巩固加深", sampleWords[2]],
    ["长期稳固", sampleWords[3]],
  ];
  for (const [label, item] of tierChecks) {
    await tierGroup.getByRole("button", { name: new RegExp(label) }).click();
    const link = mem2.locator(`a[href="/words/${item.id}"]`);
    await link.waitFor();
    assert.ok((await link.innerText()).includes(item.word));
  }

  await saveShot(page2, "m18-memory-health-light.png");

  // Dark mode + computed card bg check
  await page2.getByRole("button", { name: "切换深浅色主题" }).click();
  await page2.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "dark");
  await page2.waitForTimeout(350);
  const darkCardBg = await mem2.evaluate((el) => getComputedStyle(el).backgroundColor);
  assert.match(darkCardBg, /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  const [, dr, dg, db] = darkCardBg.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/).map(Number);
  assert.ok(dr < 60 && dg < 60 && db < 60, `Expected dark panel bg, got ${darkCardBg}`);
  await saveShot(page2, "m18-memory-health-dark.png");

  // Overflow checks across 320/390/1280 + >=44px mobile buttons at 390px
  for (const width of [320, 390, 1280]) {
    await page2.setViewportSize({ width, height: 840 });
    await page2.waitForTimeout(80);
    const overflow = await page2.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 1, `/stats overflow ${overflow}px at ${width}`);
  }
  await page2.setViewportSize({ width: 390, height: 840 });
  await page2.waitForTimeout(80);
  const smallBtns = await mem2.locator("button").evaluateAll((els) =>
    els
      .map((el) => ({ text: el.textContent?.trim() || "", h: Math.round(el.getBoundingClientRect().height) }))
      .filter((item) => item.h < 44),
  );
  assert.deepEqual(smallBtns, [], `Memory panel buttons < 44px at 390px: ${JSON.stringify(smallBtns)}`);

  await ctx2.close();
  assert.deepEqual(errors, [], `Browser errors: ${errors.join("; ")}`);
  assert.deepEqual(badRequests, [], `5xx responses: ${badRequests.join("; ")}`);
  console.log("PASS m18-memory-health-browser");
} finally {
  await browser.close();
}
