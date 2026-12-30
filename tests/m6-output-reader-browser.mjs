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
  // Native utterances reject a mock voice before speak() can observe it.
  const voice = { lang: "en-US", name: "Samantha", default: true, localService: true, voiceURI: "Samantha" };
  window.__lexiSpokenTexts = [];
  Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class {
    constructor(text) { this.text = text; }
  } });
  Object.defineProperty(window, "speechSynthesis", { value: {
    getVoices: () => [voice],
    speak(utterance) {
      window.__lexiSpokenTexts.push(utterance.text);
      utterance.onstart?.();
      window.setTimeout(() => utterance.onend?.(), 25);
    },
    cancel() {}, addEventListener() {}, removeEventListener() {},
  } });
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
  const storageState = lightThemeState(origin.origin);
  if (!readOnlyPublic) {
    storageState.origins[0].localStorage.push({
      name: "lexi-study-progress-v2",
      value: JSON.stringify({ version: 2, dailyGoal: 10, activeWordbook: "official-cet4", words: {}, activity: {} }),
    });
  }
  const context = await browser.newContext({
    baseURL: origin.origin,
    storageState,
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
  // PART 1 (P1): Study Room Output Loop (/study)
  // ==========================================================
  await page.goto("/study", { waitUntil: waitMode });
  await page.getByRole("button", { name: "学习设置", exact: true }).click();
  const modeGroup = page.getByRole("radiogroup", { name: "练习题型" });
  await modeGroup.waitFor();
  for (const label of ["看句选义", "例句填空", "看中选英", "听音辨义", "极速刷词", "拼写填空"]) {
    await modeGroup.getByRole("radio", { name: label }).waitFor();
  }

  // Test retention target quick toggle cycling & persistence
  const retentionBtn = page.getByRole("button", { name: "切换目标记忆率" });
  await retentionBtn.waitFor();
  assert.match(await retentionBtn.innerText(), /90%/);
  await retentionBtn.click();
  assert.match(await retentionBtn.innerText(), /95%/);
  assert.equal(await page.evaluate(() => localStorage.getItem("lexi-retention-target-v1")), "intensive");
  await retentionBtn.click();
  assert.match(await retentionBtn.innerText(), /85%/);
  await retentionBtn.click();
  assert.match(await retentionBtn.innerText(), /90%/);

  await page.getByRole("button", { name: "关闭学习设置" }).click();

  // Test one-click example sentence speech synthesis
  const sentenceSpeakBtn = page.getByRole("button", { name: "朗读例句" });
  await sentenceSpeakBtn.waitFor();
  await sentenceSpeakBtn.click();
  const spokenCount = await page.evaluate(() => (window.__lexiSpokenTexts || []).length);
  assert.ok(spokenCount >= 1, "Expected sentence speech synthesis to be invoked");

  // Switch to 6th mode: 拼写填空
  await page.getByRole("button", { name: "学习设置", exact: true }).click();
  await modeGroup.getByRole("radio", { name: "拼写填空" }).click();
  const spellInput = page.getByLabel("输入目标英文单词");
  await spellInput.waitFor();
  await page.getByRole("button", { name: "检查拼写" }).waitFor();
  await page.getByRole("button", { name: "提示一个字母" }).click();
  await page.getByRole("button", { name: "不会，看答案" }).waitFor();

  await shot(page, "m6-study-spell-light");
  await assertNoOverflow(page, "/study (spell light)", [320, 390, 1280]);

  if (!readOnlyPublic) {
    // Verify 1st wrong guess shows retry notice without resolving card, then reveal via button
    await spellInput.fill("wrongguessxyz");
    await page.getByRole("button", { name: "检查拼写" }).click();
    await page.getByText(/拼写还有偏差/).waitFor();
    await page.getByRole("button", { name: "不会，看答案" }).click();
    await page.locator(".feedback-box").waitFor();
    await page.getByRole("button", { name: "下一题" }).click();

    // Only independent answers should light up the streak, even with a pending retry.
    for (const word of ["wave", "adult"]) {
      await spellInput.fill(word);
      await spellInput.press("Enter");
      await page.locator(".feedback-good").waitFor();
      await page.getByRole("button", { name: "下一题" }).click();
    }
    await page.getByText("连对 2", { exact: true }).waitFor();

    await page.getByRole("button", { name: "学习设置", exact: true }).click();
    await modeGroup.getByRole("radio", { name: "看句选义" }).click();
    await page.getByRole("button", { name: /太简单/ }).click();
    await page.getByRole("button", { name: "下一题" }).click();
    await page.getByRole("button", { name: /太简单/ }).click();
    await page.getByRole("button", { name: "下一题" }).click();
    await page.getByRole("button", { name: /太简单/ }).waitFor();
    assert.equal(await page.getByText(/^连对 /).count(), 0);
  }

  // ==========================================================
  // PART 2 (P2): Immersive Article Reader (/read)
  // ==========================================================
  await page.goto("/read", { waitUntil: waitMode });
  await page.getByRole("heading", { name: "沉浸阅读" }).waitFor();
  await page.getByText("预估熟悉度").waitFor();
  // Wait for client dictionary analysis to finish (numeric familiarity percentage appears)
  await page.getByText(/去重实词 \d+ 个/).waitFor();

  // Switch to another curated passage
  const renewBtn = page.getByRole("button", { name: /Balancing a Renewable Power Grid/ });
  await renewBtn.waitFor();
  await renewBtn.click();
  await page.getByRole("heading", { name: "Balancing a Renewable Power Grid" }).waitFor();
  await page.getByText(/去重实词 \d+ 个/).waitFor();

  // Click a word token inside the passage to open Word Inspector
  await page.getByRole("button", { name: "resilient", exact: true }).first().click();
  const inspector = page.getByRole("complementary", { name: "阅读查词卡片" });
  await inspector.getByRole("heading", { name: "resilient" }).waitFor();
  await inspector.getByRole("button", { name: "朗读单词" }).waitFor();
  await inspector.getByRole("button", { name: "朗读所在句" }).waitFor();

  // Test highlight filter buttons
  const filterGroup = page.getByRole("group", { name: "词汇高亮模式" });
  for (const label of ["聚焦生词", "当前词书", "纯净阅读", "全部标注"]) {
    await filterGroup.getByRole("button", { name: label, exact: true }).click();
  }

  // Test Read-Aloud full passage button
  const readAllBtn = page.getByRole("button", { name: "朗读整篇短文" });
  await readAllBtn.click();
  await page.waitForTimeout(60);
  if ((await readAllBtn.getAttribute("aria-pressed")) === "true") {
    await readAllBtn.click();
  }

  await shot(page, "m6-read-light");
  await assertNoOverflow(page, "/read (light)", [320, 390, 1280]);

  // Verify dark mode on /read has zero overflow as well
  await page.getByRole("button", { name: "切换深浅色主题" }).click();
  await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "dark");
  await shot(page, "m6-read-dark");
  await assertNoOverflow(page, "/read (dark)", [320, 390, 1280]);
  await page.getByRole("button", { name: "切换深浅色主题" }).click();
  await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "light");

  // Switch to custom pasted article tab and analyze
  await page.getByRole("tab", { name: "粘贴自定义文章" }).click();
  await page.getByLabel("文章标题（可选）").fill("M6 Reader Validation");
  await page.getByLabel("粘贴英文文章或阅读材料").fill(
    "Modern cities must allocate resources wisely to build resilient infrastructure. When teams collaborate on a sustainable strategy, practical innovation thrives." +
    (readOnlyPublic ? "" : " The farmer keeps two sows. We have sown the seeds. They alloyed copper with tin. She rewound the tape. He tore the paper."),
  );
  await page.getByRole("button", { name: "解析并开始阅读" }).click();
  await page.getByRole("heading", { name: "M6 Reader Validation" }).waitFor();
  await page.getByText(/已选 \d+ 个词/).waitFor();

  // Generate custom wordbook from extracted reader words -> jumps to /study
  if (!readOnlyPublic) {
    // Open the ambiguous plural first so the full lemma is already cached
    // when selecting the unambiguous participle in the next sentence.
    const inspect = async (token, word) => {
      await page.getByRole("button", { name: token, exact: true }).first().click();
      await inspector.getByRole("heading", { name: word, exact: true }).waitFor();
      await inspector.getByText(token + " → " + word, { exact: false }).first().waitFor();
    };
    await inspect("sows", "sow");
    await inspector.getByText(/母猪/).waitFor();
    await inspect("sown", "sow");
    const sow = await inspector.innerText();
    assert.ok(sow.includes("/səʊ/") && sow.includes("播种") && !/母猪|saʊ|female pig/.test(sow), sow);
    await inspector.getByRole("button", { name: "朗读单词" }).click();
    await page.waitForFunction(() => window.__lexiSpokenTexts.at(-1) === "sew");
    await inspector.getByRole("button", { name: "朗读所在句" }).click();
    await page.waitForFunction(() => window.__lexiSpokenTexts.at(-1)?.includes("sown the seeds"));
    await inspect("alloyed", "alloy");
    await inspector.getByText("动词", { exact: true }).waitFor();
    await inspector.getByText(/to combine a metal/).waitFor();
    assert.doesNotMatch(await inspector.innerText(), /ˈælɔɪ/);
    await inspect("rewound", "rewind");
    await inspector.getByText(/to move a recording back/).waitFor();
    assert.match(await inspector.innerText(), /ˌriːˈwaɪnd/);
    await inspector.getByRole("button", { name: "朗读单词" }).click();
    await page.waitForFunction(() => window.__lexiSpokenTexts.at(-1) === "rewind");
    await inspector.getByRole("button", { name: "朗读所在句" }).click();
    await page.waitForFunction(() => window.__lexiSpokenTexts.at(-1)?.includes("She rewound the tape"));
    await inspect("tore", "tear");
    await inspector.getByText(/to pull something apart/).waitFor();
    assert.doesNotMatch(await inspector.innerText(), /眼泪|tɪə/);
    await inspector.getByRole("button", { name: "朗读单词" }).click();
    await page.waitForFunction(() => window.__lexiSpokenTexts.at(-1) === "tare");
    await inspector.getByRole("button", { name: "朗读所在句" }).click();
    await page.waitForFunction(() => window.__lexiSpokenTexts.at(-1)?.includes("He tore the paper"));
    await inspect("sows", "sow");
    assert.match(await inspector.innerText(), /母猪/);
    await page.getByRole("button", { name: "将已选词生成专属词书并开练" }).click();
    await page.waitForURL("**/study");
    await page.getByText(/阅读 · M6 Reader/).first().waitFor();
    await assertNoOverflow(page, "/study (from reader)", [320, 390, 1280]);
  }

  assert.deepEqual(errors, [], `Unexpected page errors: ${errors.join("; ")}`);
  assert.deepEqual(failedRequests, [], `Unexpected 5xx responses: ${failedRequests.join("; ")}`);
  console.log("PASS m6-output-reader-browser");
} finally {
  await browser.close();
}
