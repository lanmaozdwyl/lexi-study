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

async function assertNoOverflow(page, path, widths = [320, 390, 1280]) {
  const prev = page.viewportSize() || { width: 1280, height: 850 };
  for (const width of widths) {
    await page.setViewportSize({ width, height: 850 });
    await page.waitForTimeout(160);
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

  // 1. Landing page: header ThemeToggle, interactive HeroSandbox, 6 Bento cards, light & dark responsive check
  await page.goto("/", { waitUntil: waitMode });
  const landingThemeBtn = page.locator(".landing-header").getByRole("button", { name: "切换深浅色主题" });
  await landingThemeBtn.waitFor();

  const sandbox = page.getByTestId("hero-sandbox");
  await sandbox.waitFor();
  await sandbox.getByRole("button", { name: "allocate", exact: true }).click();
  await sandbox.locator("strong[lang='en']", { hasText: "allocate" }).waitFor();
  await sandbox.getByRole("button", { name: "committee" }).click();
  await sandbox.getByRole("note").getByText("委员会").waitFor();
  await sandbox.getByRole("button", { name: /分配，划拨/ }).click();
  await sandbox.getByText("回答正确 · 已匹配语境词义").waitFor();

  const bento = page.getByTestId("bento-showcase");
  await bento.waitFor();
  const bentoStats = await bento.evaluate((node) => {
    const items = [...node.querySelectorAll("article")];
    return items.map((item) => ({
      opacity: Number.parseFloat(getComputedStyle(item).opacity),
      height: item.getBoundingClientRect().height,
    }));
  });
  assert.equal(bentoStats.length, 6, "Bento showcase should render 6 feature cards");
  for (const card of bentoStats) {
    assert.ok(card.opacity > 0.9, `Expected Bento card visible opacity, got ${card.opacity}`);
    assert.ok(card.height > 80, `Expected Bento card rendered height, got ${card.height}`);
  }

  await assertNoOverflow(page, "/", [320, 390, 1280]);

  // Verify touch target heights on mobile landing header
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  const mobileThemeHeight = await landingThemeBtn.evaluate((el) => el.getBoundingClientRect().height);
  assert.ok(mobileThemeHeight >= 43.5, `Landing mobile ThemeToggle height too small: ${mobileThemeHeight}`);

  // Toggle dark mode from landing header and verify zero overflow too
  await page.setViewportSize({ width: 1280, height: 850 });
  await landingThemeBtn.click();
  await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "dark");
  await assertNoOverflow(page, "/ (dark)", [320, 390, 1280]);
  await shot(page, "m5-landing-dark");
  await landingThemeBtn.click();
  await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "light");
  await shot(page, "m5-landing-light");

  // 2. Study Room: upgraded typography, Focus Mode toggle + route cleanup, Sound FX toggle, feedback
  await page.goto("/study", { waitUntil: waitMode });
  await page.locator(".question-card").waitFor();

  const typography = await page.evaluate(() => {
    const option = document.querySelector(".answer-option");
    const button = document.querySelector(".button");
    return {
      optionFont: option ? Number.parseFloat(getComputedStyle(option).fontSize) : 0,
      buttonFont: button ? Number.parseFloat(getComputedStyle(button).fontSize) : 0,
    };
  });
  assert.ok(typography.optionFont >= 13, `Expected .answer-option fontSize >= 13px, got ${typography.optionFont}`);
  if (typography.buttonFont > 0) {
    assert.ok(typography.buttonFont >= 12.5, `Expected .button fontSize >= 12.5px, got ${typography.buttonFont}`);
  }

  const focusBtn = page.getByRole("button", { name: "切换专注模式" });
  await focusBtn.waitFor();
  await focusBtn.click();
  await page.waitForFunction(() => document.documentElement.dataset.focusMode === "true");
  const sidebarHiddenInFocus = await page.evaluate(
    () => getComputedStyle(document.querySelector(".sidebar")).display === "none",
  );
  assert.equal(sidebarHiddenInFocus, true, "Sidebar must be hidden when Focus Mode is active");
  await assertNoOverflow(page, "/study (focus)", [320, 390, 1280]);

  await focusBtn.click();
  await page.waitForFunction(() => !document.documentElement.dataset.focusMode);
  const sidebarVisibleAfterExit = await page.evaluate(
    () => getComputedStyle(document.querySelector(".sidebar")).display !== "none",
  );
  assert.equal(sidebarVisibleAfterExit, true, "Sidebar must reappear on desktop when Focus Mode exits");

  // Test Sound FX toggle persistence
  await page.getByRole("button", { name: "学习设置", exact: true }).click();
  const soundBtn = page.getByRole("button", { name: "切换答题音效" });
  await soundBtn.waitFor();
  assert.equal(await soundBtn.getAttribute("aria-pressed"), "true");
  await soundBtn.click();
  assert.equal(await soundBtn.getAttribute("aria-pressed"), "false");
  assert.equal(
    await page.evaluate(() => localStorage.getItem("lexi-sound-fx-v1")),
    "0",
    "Sound FX preference should persist off state",
  );
  await soundBtn.click();
  assert.equal(await soundBtn.getAttribute("aria-pressed"), "true");

  await page.getByRole("button", { name: "关闭学习设置" }).click();

  // Activate Focus Mode via F shortcut, then navigate away to /app and confirm cleanup
  await page.locator(".question-card h1").click();
  await page.keyboard.press("f");
  await page.waitForFunction(() => document.documentElement.dataset.focusMode === "true");
  await page.locator(".study-top .back-link").click();
  await page.waitForURL("**/app");
  await page.waitForFunction(() => !document.documentElement.dataset.focusMode);

  // Check /study answer feedback flow on non-readonly local server
  if (!readOnlyPublic) {
    await page.goto("/study", { waitUntil: waitMode });
    await page.locator(".answer-option").first().click();
    await page.locator(".feedback-box").waitFor();
    await assertNoOverflow(page, "/study (resolved)", [320, 390, 1280]);
  }

  // 3. Dashboard /app animated KPIs & Vocab Test transitions
  await page.goto("/app", { waitUntil: waitMode });
  // The same four figures can appear as cards or beside their actions.
  const dashboard = page.getByRole("region", { name: "学习主看板" });
  await dashboard.waitFor();
  const stats = await dashboard.innerText();
  assert.match(stats, /今日(?:目标(?:已完成)?|已学)\s*\d+\s*\/\s*\d+/);
  assert.match(stats, /待复习\s*[\d,]+\s*词/);
  assert.match(stats, /连续(?:打卡)?\s*\d+\s*天/);
  assert.match(stats, /累计已学\s*[\d,]+\s*词/);
  await assertNoOverflow(page, "/app", [320, 390, 1280]);

  await page.goto("/vocab-test", { waitUntil: waitMode });
  await page.getByRole("button", { name: /开始测试/ }).click();
  await page.getByText("第 1 / 30 题").waitFor();
  await page.locator("section[aria-label='词汇量自适应测试进行中'] button").nth(1).click();
  await page.getByText("第 2 / 30 题").waitFor();
  await assertNoOverflow(page, "/vocab-test", [320, 390, 1280]);

  assert.deepEqual(errors, [], `Unexpected page errors: ${errors.join("; ")}`);
  assert.deepEqual(failedRequests, [], `Unexpected 5xx responses: ${failedRequests.join("; ")}`);
  console.log("PASS m5-ui-motion-browser");
} finally {
  await browser.close();
}
