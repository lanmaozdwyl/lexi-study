import assert from "node:assert/strict";
import { lightThemeState } from "./fixtures/light-theme.mjs";
import { mkdir } from "node:fs/promises";
import { createServer } from "node:http";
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
  try {
    const engine = new EventTarget();
    const spoken = [];
    window.__lexiSpokenTexts = spoken;
    const voices = [
      { lang: "en-US", name: "Samantha", default: true, localService: true, voiceURI: "Samantha" },
      { lang: "en-GB", name: "Daniel", default: false, localService: true, voiceURI: "Daniel" },
      { lang: "zh-CN", name: "Tingting", default: false, localService: true, voiceURI: "Tingting" },
    ];
    engine.getVoices = () => voices;
    engine.speak = (utterance) => {
      if (utterance && typeof utterance.text === "string") {
        spoken.push(utterance.text);
      }
      window.setTimeout(() => {
        if (typeof utterance?.onstart === "function") utterance.onstart(new Event("start"));
        window.setTimeout(() => {
          if (typeof utterance?.onend === "function") utterance.onend(new Event("end"));
        }, 30);
      }, 10);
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
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: join(shotsDir, `${name}.png`), animations: "disabled", fullPage: true });
}

async function assertNoOverflow(page, path, widths = [320, 390, 1280]) {
  const prev = page.viewportSize() || { width: 1280, height: 850 };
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

async function startMockOpenAiServer() {
  const calls = [];
  const server = createServer((req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method === "POST" && req.url === "/v1/chat/completions") {
      let body = "";
      req.on("data", (chunk) => {
        body += chunk;
      });
      req.on("end", () => {
        const parsed = JSON.parse(body || "{}");
        const messages = Array.isArray(parsed.messages) ? parsed.messages : [];
        const sys = String(messages[0]?.content ?? "");
        const usr = String(messages[1]?.content ?? "");
        calls.push({ model: parsed.model, sys, usr });

        let content = "OK";
        if (sys.includes("naturalRewrites")) {
          content = JSON.stringify({
            passed: true,
            score: 92,
            issues: ["主语搭配可再紧凑些"],
            explanation: "句子结构完整，准确运用了目标词汇的表意场景。",
            naturalRewrites: [
              "International cooperation drives measurable climate progress.",
              "We reached an international consensus after careful review.",
            ],
            collocationTips: ["international community", "international law"],
          });
        } else if (sys.includes("referenceTranslation")) {
          content = JSON.stringify({
            passed: true,
            errorTypes: [],
            explanation: "准确还原了句意重点与自然中文语序。",
            referenceTranslation: "英语已成为一门广泛使用的国际语言。",
            suggestions: ["在正式文本中也可以译为“通用国际语言”。"],
          });
        } else if (sys.includes('"examples"')) {
          content = JSON.stringify({
            examples: [
              {
                en: "The international team shipped the release across three time zones.",
                zh: "这支跨国团队跨越三个时区顺利交付了版本。",
                note: "international team 为高频职场地道搭配。",
              },
              {
                en: "International standards keep aerospace components interchangeable.",
                zh: "国际标准确保航空零部件可以互换通用。",
                note: "句首定语修饰复数名词表达普遍规范。",
              },
            ],
          });
        }

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            id: "chatcmpl-m8-mock",
            choices: [{ index: 0, message: { role: "assistant", content } }],
          }),
        );
      });
      return;
    }

    res.writeHead(404);
    res.end("Not Found");
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  return {
    baseUrl: `http://127.0.0.1:${addr.port}/v1`,
    calls,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

const mockOpenAi = readOnlyPublic ? null : await startMockOpenAiServer();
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

  // ==========================================================
  // PART 1 (P3 Word Depth): /words/dict-international
  // ==========================================================
  await page.goto("/words/dict-international", { waitUntil: waitMode });
  await page.getByRole("heading", { name: "international", exact: true }).waitFor();

  // Verify zero unconfigured BYOK AI clutter on /words/*
  assert.equal(await page.getByRole("button", { name: "生成例句" }).count(), 0);
  assert.equal(await page.getByLabel("AI 场景例句").count(), 0);

  // Verify multiple examples switcher (1 / 4)
  await page.getByText("1 / 4").waitFor();
  await page.getByRole("button", { name: "下一条例句" }).click();
  await page.getByText("2 / 4").waitFor();
  await page.getByRole("button", { name: "展开全部例句" }).click();
  assert.equal(await page.locator("blockquote").count(), 4, "Expand all examples must show 4 blockquotes");
  await page.getByRole("button", { name: "仅看当前例句" }).click();
  await page.getByRole("button", { name: "第 1 条例句" }).click();
  await page.getByText("1 / 4").waitFor();

  // Verify clickable collocation pill triggers speech
  const collocationSection = page.getByRole("region", { name: "高频搭配" });
  await collocationSection.waitFor();
  const prevSpoken = await page.evaluate(() => window.__lexiSpokenTexts.length);
  await collocationSection.locator("button").first().click();
  await page.waitForFunction((n) => window.__lexiSpokenTexts.length > n, prevSpoken);

  // Capture desktop depth screenshot before navigating to word family member
  await shot(page, "m8-word-detail-depth");
  await assertNoOverflow(page, "/words/dict-international", [320, 390, 1280]);

  // Verify word-family chip navigates to related word detail page cleanly
  const familySection = page.getByRole("region", { name: "同词族词汇" });
  await familySection.waitFor();
  const firstFamilyHref = await familySection.locator("a").first().getAttribute("href");
  assert.ok(firstFamilyHref && firstFamilyHref.startsWith("/words/dict-"));
  await familySection.locator("a").first().click();
  await page.waitForURL((url) => url.pathname.startsWith("/words/dict-") && url.pathname !== "/words/dict-international");
  await page.getByRole("heading", { level: 1 }).waitFor();

  // ==========================================================
  // PART 2 (P3 Commuter Listen Studio): /listen
  // ==========================================================
  await page.goto("/listen", { waitUntil: waitMode });
  await page.getByRole("heading", { name: "磨耳朵自动连播" }).waitFor();
  await page.getByRole("region", { name: "当前播报词条" }).waitFor();

  const initialListenWord = (await page.locator("section[aria-label='当前播报词条'] h2").innerText()).trim();
  assert.ok(initialListenWord.length > 0, "Expected non-empty initial word on /listen");

  // Toggle Blind Mode & peek
  const blindBtn = page.getByRole("button", { name: "盲听模式" });
  await blindBtn.click();
  assert.equal(await blindBtn.getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: "轻触偷看" }).click();
  await page.getByRole("button", { name: "重新遮盖" }).click();
  await blindBtn.click();
  assert.equal(await blindBtn.getAttribute("aria-pressed"), "false");

  // Start playback and confirm speech synthesis receives output, then pause & step next
  const spokenBeforeListen = await page.evaluate(() => window.__lexiSpokenTexts.length);
  await page.getByRole("button", { name: "开始连播" }).click();
  await page.waitForFunction((n) => window.__lexiSpokenTexts.length > n, spokenBeforeListen);
  await page.getByRole("button", { name: "暂停连播" }).click();

  await page.getByRole("button", { name: "下一词" }).click();
  const nextListenWord = (await page.locator("section[aria-label='当前播报词条'] h2").innerText()).trim();
  assert.notEqual(nextListenWord, initialListenWord, "Next button on /listen must advance to the next word");

  // Test sleep timer button
  const sleep10Btn = page.getByRole("button", { name: "10 分钟", exact: true });
  await sleep10Btn.click();
  assert.equal(await sleep10Btn.getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: "不定时", exact: true }).click();

  await shot(page, "m8-listen-light");
  await assertNoOverflow(page, "/listen (light)", [320, 390, 1280]);

  // Verify mobile play control >= 44px on 390px
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(120);
  const playHeight = await page.getByRole("button", { name: "开始连播" }).evaluate((el) => el.getBoundingClientRect().height);
  assert.ok(playHeight >= 44, `/listen play button mobile height too small: ${playHeight}`);
  await page.setViewportSize({ width: 1280, height: 850 });

  // Dark mode screenshot & overflow check on /listen
  await page.getByRole("button", { name: "切换深浅色主题" }).click();
  await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "dark");
  await shot(page, "m8-listen-dark");
  await assertNoOverflow(page, "/listen (dark)", [320, 390, 1280]);
  await page.getByRole("button", { name: "切换深浅色主题" }).click();
  await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "light");

  // ==========================================================
  // PART 3 (P4 BYOK AI Coach): /ai-coach + /words/* integration
  // ==========================================================
  await page.goto("/ai-coach?word=dict-international", { waitUntil: waitMode });
  await page.getByRole("heading", { name: /用自己的 Key/ }).waitFor();
  await page.getByText("未配置 Key · 0 成本模式").waitFor();

  if (!readOnlyPublic && mockOpenAi) {
    // Configure BYOK pointing at loopback mock OpenAI server in localStorage so /words/* reads it cleanly
    await page.getByRole("button", { name: /自定义 \/ 本地模型/ }).click();
    await page.getByLabel("API Base URL").fill(mockOpenAi.baseUrl);
    await page.getByLabel("模型名称（Model）").fill("mock-gpt-m8");
    await page.getByLabel("API Key", { exact: true }).fill("sk-local-m8-test-key");
    await page.getByRole("button", { name: /记住在此设备/ }).click();

    await page.getByRole("button", { name: "测试连通" }).click();
    await page.getByText(/连通成功 · 模型 mock-gpt-m8/).waitFor();

    await page.getByRole("button", { name: "保存配置" }).click();
    await page.getByText("已接入 · mock-gpt-m8").waitFor();

    // Tab 1: Sentence Coaching
    await page.getByLabel(/你的英文造句/).fill("International cooperation drives climate progress.");
    await page.getByRole("button", { name: "获取 AI 批改" }).click();
    await page.getByText(/表达自然准确 · 92 分/).waitFor();

    // Tab 2: Translation Feedback
    await page.getByRole("tab", { name: "语境翻译点评" }).click();
    await page.getByLabel(/你的中文译文|你的英文译文/).fill("英语已经成为一门国际语言。");
    await page.getByRole("button", { name: "提交翻译点评" }).click();
    await page.getByText("核心含义准确").waitFor();

    // Tab 3: Scene Custom Examples + Write to Note
    await page.getByRole("tab", { name: "场景定制例句" }).click();
    await page.getByRole("button", { name: "职场邮件" }).click();
    await page.getByRole("button", { name: "生成场景例句" }).click();
    await page.getByText("这支跨国团队跨越三个时区顺利交付了版本。").waitFor();
    await page.getByRole("button", { name: "写入我的助记笔记" }).first().click();
    await page.getByRole("button", { name: "已写入助记笔记" }).waitFor();

    // Capture Light & Dark screenshots of configured /ai-coach
    await shot(page, "m8-ai-coach-light");
    await assertNoOverflow(page, "/ai-coach (light)", [320, 390, 1280]);

    await page.getByRole("button", { name: "切换深浅色主题" }).click();
    await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "dark");
    await shot(page, "m8-ai-coach-dark");
    await assertNoOverflow(page, "/ai-coach (dark)", [320, 390, 1280]);
    await page.getByRole("button", { name: "切换深浅色主题" }).click();
    await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "light");

    // Verify configured BYOK hook activates on /words/dict-international
    await page.goto("/words/dict-international", { waitUntil: waitMode });
    const inlineAiRegion = page.getByLabel("AI 场景例句");
    await inlineAiRegion.waitFor();
    await inlineAiRegion.getByRole("button", { name: "生成例句" }).click();
    await inlineAiRegion.getByText("这支跨国团队跨越三个时区顺利交付了版本。").waitFor();

    // Clear key on /ai-coach and confirm /words/dict-international hides AI clutter again
    await page.goto("/ai-coach", { waitUntil: waitMode });
    const settingsToggle = page.getByRole("button", { name: "API 设置" });
    if ((await settingsToggle.getAttribute("aria-expanded")) === "false") {
      await settingsToggle.click();
    }
    await page.getByRole("button", { name: "清除本机密钥" }).click();
    await page.getByText("未配置 Key · 0 成本模式").waitFor();

    await page.goto("/words/dict-international", { waitUntil: waitMode });
    assert.equal(await page.getByLabel("AI 场景例句").count(), 0, "Cleared BYOK key must hide AI panel on /words/*");
    assert.ok(mockOpenAi.calls.length >= 5, `Expected >= 5 browser-direct mock OpenAI calls, got ${mockOpenAi.calls.length}`);
  } else {
    // Public read-only mode check: unconfigured onboarding & responsive light/dark
    await shot(page, "m8-ai-coach-light");
    await assertNoOverflow(page, "/ai-coach (readonly light)", [320, 390, 1280]);
    await page.getByRole("button", { name: "切换深浅色主题" }).click();
    await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "dark");
    await shot(page, "m8-ai-coach-dark");
    await assertNoOverflow(page, "/ai-coach (readonly dark)", [320, 390, 1280]);
    await page.getByRole("button", { name: "切换深浅色主题" }).click();
    await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "light");
  }

  assert.deepEqual(errors, [], `Unexpected pageerror(s): ${errors.join(" | ")}`);
  assert.deepEqual(failedRequests, [], `Unexpected 5xx responses: ${failedRequests.join(" | ")}`);
  console.log("PASS m8-depth-listen-byok-browser");
} finally {
  await browser.close();
  if (mockOpenAi) await mockOpenAi.close();
}
