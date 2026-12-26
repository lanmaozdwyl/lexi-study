import assert from "node:assert/strict";
import { lightThemeState } from "./fixtures/light-theme.mjs";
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

function stubSpeechAndMedia() {
  try {
    const engine = new EventTarget();
    const spoken = [];
    window.__lexiDictationSpoken = spoken;
    const voices = [
      { lang: "en-US", name: "Samantha", default: true, localService: true, voiceURI: "Samantha" },
      { lang: "en-GB", name: "Daniel", default: false, localService: true, voiceURI: "Daniel" },
      { lang: "zh-CN", name: "Tingting", default: false, localService: true, voiceURI: "Tingting" },
    ];
    engine.getVoices = () => voices;
    engine.speak = (utterance) => {
      utterance?.onstart?.(new Event("start"));
      if (utterance && typeof utterance.text === "string") {
        spoken.push({ text: utterance.text, rate: Number(utterance.rate || 1) });
      }
      window.setTimeout(() => {
        utterance?.onend?.(new Event("end"));
      }, 25);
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

async function shot(page, name) {
  if (!shotsDir) return;
  await page.screenshot({ path: join(shotsDir, `${name}.png`), animations: "disabled", fullPage: true });
}

async function assertResponsiveAndButtons(page, label, widths = [320, 390, 1280], inDialog = false) {
  const prev = page.viewportSize() || { width: 1280, height: 860 };
  for (const width of widths) {
    await page.setViewportSize({ width, height: 860 });
    await page.waitForTimeout(120);
    const metrics = await page.evaluate(({ checkDialog, vpWidth }) => {
      const overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
      const root = checkDialog ? document.querySelector("dialog[open]") : document.body;
      const tooSmall = [];
      if (root && vpWidth <= 480) {
        for (const btn of root.querySelectorAll("button")) {
          const rect = btn.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0 && rect.height < 43.5) {
            tooSmall.push({ text: (btn.textContent || "").trim(), h: Math.round(rect.height) });
          }
        }
      }
      return { overflow, tooSmall };
    }, { checkDialog: inDialog, vpWidth: width });
    assert.equal(metrics.overflow, false, `${label} horizontal overflow at ${width}px`);
    assert.deepEqual(metrics.tooSmall, [], `${label} mobile button <44px at ${width}px: ${JSON.stringify(metrics.tooSmall)}`);
  }
  await page.setViewportSize(prev);
}

const browser = await chromium.launch({ executablePath: chromePath, headless: true });

try {
  const context = await browser.newContext({
    baseURL: origin.origin,
    storageState: lightThemeState(origin.origin),
    viewport: { width: 1280, height: 860 },
    serviceWorkers: "block",
  });
  context.setDefaultTimeout(readOnlyPublic ? 44000 : 20000);
  const waitMode = process.env.LEXI_WAIT_MODE || "load";
  await context.addInitScript(stubSpeechAndMedia);

  const page = await context.newPage();
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("request", (req) => {
    const url = new URL(req.url());
    if (url.origin !== origin.origin) {
      badRequests.push(`external ${req.method()} ${url.href}`);
    } else if (req.method() !== "GET" && req.method() !== "HEAD") {
      badRequests.push(`write ${req.method()} ${url.pathname}`);
    }
  });
  page.on("response", (res) => {
    const url = new URL(res.url());
    if (url.origin === origin.origin && res.status() >= 500) {
      badRequests.push(`${res.status()} ${url.pathname}`);
    }
  });

  // ==========================================================
  // PART A: /listen Book Load Retry & True Blind Listening Privacy
  // ==========================================================
  let failOnce = true;
  await page.route("**/catalog/books/official-cet4.json", async (route) => {
    if (failOnce) {
      failOnce = false;
      await route.abort("failed");
      return;
    }
    await route.continue();
  });

  await page.goto("/listen", { waitUntil: waitMode });
  await page.getByRole("heading", { name: "这本词书暂时没有加载成功" }).waitFor();
  const reloadBtn = page.getByRole("button", { name: "重新加载词书" });
  await reloadBtn.click();
  await page.unroute("**/catalog/books/official-cet4.json");

  const stage = page.getByRole("region", { name: "当前播报词条" });
  await stage.waitFor();
  const firstWord = (await stage.locator("h2").innerText()).trim();
  assert.ok(firstWord.length > 0 && firstWord !== "听一听，这是哪个词？");

  // Toggle Blind Mode ON -> word spelling, phonetic, details link, queue word, MediaSession metadata must stay hidden
  const blindBtn = page.getByRole("button", { name: "盲听模式" });
  await blindBtn.click();
  assert.equal(await blindBtn.getAttribute("aria-pressed"), "true");
  await stage.getByRole("heading", { name: "听一听，这是哪个词？" }).waitFor();
  assert.equal(await stage.getByRole("link", { name: "单词详情" }).count(), 0);
  const favLabel = await stage.getByRole("button", { name: /收藏/ }).getAttribute("aria-label");
  assert.ok(favLabel && favLabel.includes("当前词") && !favLabel.includes(firstWord));

  const queueToggle = page.getByRole("button", { name: /播放队列/ });
  if ((await queueToggle.getAttribute("aria-expanded")) === "false") {
    await queueToggle.click();
  }
  const queueRegion = page.getByRole("region", { name: "播放队列" });
  await queueRegion.getByText("第 1 词").waitFor();
  const queueText = await queueRegion.innerText();
  assert.ok(queueText.includes("第 1 词") && queueText.includes("盲听中"));
  assert.equal(queueText.includes(firstWord), false, `Queue must not leak ${firstWord} in blind mode`);

  const mediaTitle = await page.evaluate(() => navigator.mediaSession?.metadata?.title ?? "");
  assert.equal(mediaTitle.includes(firstWord), false, `MediaMetadata must not leak ${firstWord} in blind mode`);

  await shot(page, "m15-listen-blind");
  await assertResponsiveAndButtons(page, "/listen (blind)", [320, 390, 1280]);

  await stage.getByRole("button", { name: "轻触偷看" }).click();
  await stage.getByRole("heading", { name: firstWord, exact: true }).waitFor();
  await stage.getByRole("button", { name: "重新遮盖" }).click();
  await stage.getByRole("heading", { name: "听一听，这是哪个词？" }).waitFor();
  await blindBtn.click();
  await stage.getByRole("heading", { name: firstWord, exact: true }).waitFor();

  // ==========================================================
  // PART B: 逐句听写 Full 5-Sentence Drill + Targeted Retry
  // ==========================================================
  const beforeProgress = await page.evaluate(() => localStorage.getItem("lexi-study-progress-v2"));
  await page.getByRole("button", { name: "逐句听写" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  await dialog.getByText("1 / 5", { exact: true }).waitFor();

  const checkBtn = dialog.getByRole("button", { name: "核对听写" });
  assert.equal(await checkBtn.isDisabled(), true, "Submit must stay disabled before playing audio");

  const playAndGetSpoken = async (slow = false) => {
    const prevLen = await page.evaluate(() => window.__lexiDictationSpoken.length);
    await dialog.getByRole("button", { name: slow ? "慢速播放" : "原速播放" }).click();
    await page.waitForFunction((n) => window.__lexiDictationSpoken.length > n, prevLen);
    return page.evaluate(() => window.__lexiDictationSpoken.at(-1));
  };

  // Card 1: normal + slow rate playback, then missed input producing 漏写 / 写错 / 多写 diff
  const spoken1 = await playAndGetSpoken(false);
  assert.equal(spoken1.rate, 1);
  const spoken1Slow = await playAndGetSpoken(true);
  assert.ok(Math.abs(spoken1Slow.rate - 0.72) < 0.01);
  assert.equal(spoken1Slow.text, spoken1.text);

  const rawWords1 = spoken1.text.replace(/[.,?!;:"“”'’()]/g, " ").trim().split(/\s+/);
  assert.ok(rawWords1.length >= 4, `Expected >= 4 tokens, got ${spoken1.text}`);
  const wrongInput = [rawWords1[0], "wrongtoken", ...rawWords1.slice(3), "extra"].join(" ");
  await dialog.getByLabel("输入听到的英文").fill(wrongInput);
  await checkBtn.click();
  await dialog.getByRole("heading", { name: "需要重听" }).waitFor();
  await dialog.getByText(/对照你的听写/).waitFor();
  await dialog.getByText("漏写", { exact: true }).first().waitFor();
  await dialog.getByText("写错", { exact: true }).first().waitFor();
  await dialog.getByText("多写", { exact: true }).first().waitFor();

  await shot(page, "m15-dictation-diff");
  await assertResponsiveAndButtons(page, "dictation card 1 diff", [320, 390, 1280], true);
  await dialog.getByRole("button", { name: "继续下一句" }).click();

  // Card 2: assisted via hint
  await dialog.getByText("2 / 5", { exact: true }).waitFor();
  const spoken2 = await playAndGetSpoken(false);
  await dialog.getByRole("button", { name: "给我提示" }).click();
  await dialog.getByText(/首词是/).waitFor();
  await dialog.getByLabel("输入听到的英文").fill(spoken2.text);
  await dialog.getByRole("button", { name: "核对听写" }).click();
  await dialog.getByRole("heading", { name: "提示后听对" }).waitFor();
  await dialog.getByRole("button", { name: "继续下一句" }).click();

  // Card 3: independent via Enter key, mixed case & stripped end punctuation
  await dialog.getByText("3 / 5", { exact: true }).waitFor();
  const spoken3 = await playAndGetSpoken(false);
  const input3 = dialog.getByLabel("输入听到的英文");
  await input3.fill(spoken3.text.toUpperCase().replace(/[.?!]/g, ""));
  await page.waitForFunction(() =>
    [...document.querySelectorAll("dialog[open] button")].some(
      (btn) => btn.textContent?.includes("核对听写") && !btn.disabled,
    ),
  );
  await input3.press("Enter");
  await dialog.getByRole("heading", { name: "独立听对" }).waitFor();
  await dialog.getByRole("button", { name: "继续下一句" }).click();

  // Card 4: revealed
  await dialog.getByText("4 / 5", { exact: true }).waitFor();
  await dialog.getByRole("button", { name: "查看原句" }).click();
  await dialog.getByRole("heading", { name: "看过原句" }).waitFor();
  await dialog.getByText("参考原句", { exact: true }).waitFor();
  await dialog.getByRole("button", { name: "继续下一句" }).click();

  // Card 5: independent -> finish
  await dialog.getByText("5 / 5", { exact: true }).waitFor();
  const spoken5 = await playAndGetSpoken(false);
  await dialog.getByLabel("输入听到的英文").fill(spoken5.text);
  await dialog.getByRole("button", { name: "核对听写" }).click();
  await dialog.getByRole("heading", { name: "独立听对" }).waitFor();
  await dialog.getByRole("button", { name: "查看听写结果" }).click();

  // Summary & Targeted Retry
  await dialog.getByRole("heading", { name: "独立听对 2 / 5 句" }).waitFor();
  await dialog.getByText("提示后听对 1 句，建议再听 3 句。", { exact: true }).waitFor();
  await dialog.getByRole("button", { name: "只重听这 3 句" }).click();
  await dialog.getByText("1 / 3", { exact: true }).waitFor();
  await dialog.getByRole("button", { name: "退出听写" }).click();

  // Dark mode capture & overflow verification on Sentence Dictation
  assert.equal(await page.locator("html").getAttribute("data-theme"), "light");
  await page.getByRole("button", { name: "切换深浅色主题" }).click();
  await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "dark");
  await page.getByRole("button", { name: "逐句听写" }).click();
  await dialog.waitFor();
  await shot(page, "m15-dictation-dark");
  await assertResponsiveAndButtons(page, "dictation dark dialog", [320, 390, 1280], true);
  await dialog.getByRole("button", { name: "退出听写" }).click();
  await page.getByRole("button", { name: "切换深浅色主题" }).click();
  await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "light");

  // Progress untouched
  assert.equal(await page.evaluate(() => localStorage.getItem("lexi-study-progress-v2")), beforeProgress);

  // Also verify compact entry point on /words/dict-international
  await page.goto("/words/dict-international", { waitUntil: waitMode });
  await page.getByRole("heading", { name: "international", exact: true }).waitFor();
  await page.getByRole("button", { name: "逐句听写" }).click();
  await dialog.waitFor();
  await dialog.getByRole("button", { name: "退出听写" }).click();

  assert.deepEqual(errors, [], `Unexpected pageerror(s): ${errors.join(" | ")}`);
  assert.deepEqual(badRequests, [], `Unexpected failed/external/write requests: ${badRequests.join(" | ")}`);
  console.log("PASS m15-sentence-dictation-browser");
} finally {
  await browser.close();
}
