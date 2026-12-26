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

function stubSpeech() {
  try {
    const engine = new EventTarget();
    const spoken = [];
    window.__lexiReaderSpoken = spoken;
    const voices = [
      { lang: "en-US", name: "Samantha", default: true, localService: true, voiceURI: "Samantha" },
      { lang: "en-GB", name: "Daniel", default: false, localService: true, voiceURI: "Daniel" },
    ];
    engine.getVoices = () => voices;
    engine.speak = (utterance) => {
      utterance?.onstart?.(new Event("start"));
      if (utterance && typeof utterance.text === "string") {
        spoken.push({ text: utterance.text, rate: Number(utterance.rate || 1) });
      }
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

async function resolveBlankTruths(page, originalParagraphs) {
  // Replace each blank button in a cloned DOM tree to extract surrounding text context,
  // then match that exact slot against the original un-blanked prose.
  const blankContexts = await page.evaluate(() => {
    const paragraphs = [...document.querySelectorAll("article p")];
    return paragraphs.map((p, pIdx) => {
      const buttons = [...p.querySelectorAll('button[aria-label*="空，"]')];
      return buttons.map((btn) => {
        const clone = p.cloneNode(true);
        const cloneBtns = [...clone.querySelectorAll('button[aria-label*="空，"]')];
        const origIdx = buttons.indexOf(btn);
        const marker = "___TARGET_BLANK___";
        cloneBtns.forEach((cb, i) => {
          cb.replaceWith(document.createTextNode(i === origIdx ? marker : "___OTHER___"));
        });
        const text = clone.textContent || "";
        const mPos = text.indexOf(marker);
        return {
          pIdx,
          label: btn.getAttribute("aria-label") || "",
          textContent: btn.textContent || "",
          title: btn.getAttribute("title") || "",
          before: text.slice(Math.max(0, mPos - 28), mPos),
          after: text.slice(mPos + marker.length, mPos + marker.length + 28),
        };
      });
    }).flat();
  });

  return blankContexts.map((ctx) => {
    const orig = originalParagraphs[ctx.pIdx] || "";
    const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // Strip ___OTHER___ placeholders down to word-matchable wildcards
    const beforeClean = esc(ctx.before.split("___OTHER___").pop() || "");
    const afterClean = esc(ctx.after.split("___OTHER___")[0] || "");
    const re = new RegExp(`${beforeClean}([A-Za-z'’-]+)${afterClean}`);
    const match = orig.match(re);
    assert.ok(match, `Could not resolve original word for blank "${ctx.label}" (${ctx.before} _ ${ctx.after})`);
    return {
      ...ctx,
      truthLower: match[1].toLowerCase(),
      truthSurface: match[1],
    };
  });
}

async function waitAnalysisReady(page) {
  const clozeBtn = page.getByRole("button", { name: "语境挖空" });
  await clozeBtn.waitFor({ state: "visible" });
  await page.waitForFunction(() => {
    const btns = [...document.querySelectorAll("button")];
    const target = btns.find((b) => b.textContent?.trim() === "语境挖空");
    return Boolean(target && !target.disabled);
  }, { timeout: readOnlyPublic ? 40_000 : 20_000 });
}

const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
});

try {
  const ctx = await browser.newContext({
    baseURL: origin.origin,
    storageState: lightThemeState(origin.origin),
    viewport: { width: 1280, height: 840 },
    serviceWorkers: "block",
  });
  ctx.setDefaultTimeout(readOnlyPublic ? 44_000 : 15_000);
  await ctx.addInitScript(stubSpeech);

  const page = await ctx.newPage();
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push(`console.error: ${msg.text()}`);
    }
  });
  page.on("response", (res) => {
    if (res.status() >= 500) {
      badRequests.push(`${res.status()} ${res.url()}`);
    }
  });

  await page.goto("/read", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Green Corridors in Modern Cities" }).waitFor();
  await waitAnalysisReady(page);

  const beforeProgress = await page.evaluate(() => localStorage.getItem("lexi-study-progress-v2"));

  // 1. Test reading speed control (1× -> 1.15× -> 0.8×)
  const speedBtn = page.getByRole("button", { name: /朗读语速 .* 倍，点击切换/ });
  assert.equal((await speedBtn.innerText()).trim(), "1×");
  await speedBtn.click();
  assert.equal((await speedBtn.innerText()).trim(), "1.15×");
  await speedBtn.click();
  assert.equal((await speedBtn.innerText()).trim(), "0.8×");

  await page.locator("article p button").filter({ hasText: /^cities$/i }).first().click();
  await page.getByRole("heading", { name: "cities", exact: true }).waitFor();
  await page.getByRole("button", { name: "朗读所在句" }).click();
  await page.waitForFunction(() => (window.__lexiReaderSpoken?.length ?? 0) > 0);
  const lastRate = await page.evaluate(() => window.__lexiReaderSpoken.at(-1)?.rate);
  assert.ok(Math.abs(lastRate - 0.8) < 0.01, `Expected speech rate 0.8, got ${lastRate}`);

  // 2. Test Inspector confusables bridge + compact SentenceDictation on custom short sentence
  await page.getByRole("tab", { name: "粘贴自定义文章" }).click();
  await page.getByLabel("文章标题（可选）").fill("M16 Confusable Bridge");
  await page.getByLabel("粘贴英文文章或阅读材料").fill(
    "Noise can affect your quiet sleep every single night. Calm habits protect deep focus. Urban gardens bring fresh shade.",
  );
  await page.getByRole("button", { name: "解析并开始阅读" }).click();
  await page.getByRole("heading", { name: "M16 Confusable Bridge" }).waitFor();
  await waitAnalysisReady(page);

  await page.locator("article p button").filter({ hasText: /^affect$/i }).first().click();
  await page.getByRole("heading", { name: "affect", exact: true }).waitFor();
  const confLink = page.getByRole("link", { name: /辨析 affect \/ effect/ });
  await confLink.waitFor();
  assert.equal(await confLink.getAttribute("href"), "/confusables?word=affect");

  const dictationBtn = page.locator("aside").getByRole("button", { name: "逐句听写" });
  await dictationBtn.waitFor();
  await dictationBtn.click();
  const dialog = page.locator("dialog[open]");
  await dialog.waitFor();
  await dialog.getByRole("button", { name: /关闭|退出/ }).first().click();
  await page.waitForFunction(() => !document.querySelector("dialog[open]"));

  // 3. Switch back to curated article and run full interactive Cloze Mode
  await page.getByRole("tab", { name: "精选分级短文" }).click();
  await page.getByRole("heading", { name: "Green Corridors in Modern Cities" }).waitFor();
  await waitAnalysisReady(page);

  const originalParagraphs = await page.locator("article p").allInnerTexts();
  await page.getByRole("button", { name: "语境挖空" }).click();
  const clozeTray = page.getByRole("region", { name: "语境挖空精读" });
  await clozeTray.waitFor();

  // Full-text read aloud must be disabled while Cloze is active.
  assert.equal(await page.getByRole("button", { name: "朗读整篇短文" }).isDisabled(), true);

  const blankTruths = await resolveBlankTruths(page, originalParagraphs);
  assert.equal(blankTruths.length, 6, `Expected 6 blanks, found ${blankTruths.length}`);

  // Zero answer leak in unanswered blank button DOM/ARIA/title
  for (const b of blankTruths) {
    assert.ok(!b.textContent.toLowerCase().includes(b.truthLower), `Blank leaked text: ${b.textContent}`);
    assert.ok(!b.label.toLowerCase().includes(b.truthLower), `Blank leaked aria-label: ${b.label}`);
    assert.ok(!b.title.toLowerCase().includes(b.truthLower), `Blank leaked title: ${b.title}`);
    assert.match(b.textContent, /____/);
  }

  // Blank 1: use Chinese hint -> answer correctly -> assisted
  const hintBtn = clozeTray.getByRole("button", { name: /中文提示/ });
  await hintBtn.waitFor();
  await hintBtn.click();
  await clozeTray.getByText(/^提示：/).waitFor();
  await clozeTray.locator('[role="group"]').getByRole("button", { name: new RegExp(`^\\d?\\s*${blankTruths[0].truthLower}$`, "i") }).click();
  await clozeTray.getByText(new RegExp(`提示后答对 · ${blankTruths[0].truthSurface}`)).waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  await saveShot(page, "m16-read-cloze-light.png");
  await clozeTray.getByRole("button", { name: "下一空" }).last().click();

  // Blank 2: intentionally pick a wrong option -> missed feedback + sentence audio
  const blank2Choices = clozeTray.locator('[role="group"] button');
  const b2Count = await blank2Choices.count();
  assert.equal(b2Count, 4);
  let wrongBtnIdx = 0;
  for (let i = 0; i < b2Count; i++) {
    const label = (await blank2Choices.nth(i).locator("span").innerText()).trim().toLowerCase();
    if (label !== blankTruths[1].truthLower) {
      wrongBtnIdx = i;
      break;
    }
  }
  await blank2Choices.nth(wrongBtnIdx).click();
  await clozeTray.getByText(new RegExp(`选错：.*正确为 ${blankTruths[1].truthSurface}`)).waitFor();
  const spokenBefore = await page.evaluate(() => window.__lexiReaderSpoken.length);
  await clozeTray.getByRole("button", { name: "朗读所在句" }).click();
  await page.waitForFunction((prev) => window.__lexiReaderSpoken.length > prev, spokenBefore);
  await clozeTray.getByRole("button", { name: "下一空" }).last().click();

  // Blanks 3–5: click correct options independently
  for (let idx = 2; idx <= 4; idx++) {
    await clozeTray.locator('[role="group"]').getByRole("button", { name: new RegExp(`^\\d?\\s*${blankTruths[idx].truthLower}$`, "i") }).click();
    await clozeTray.getByText(new RegExp(`独立答对 · ${blankTruths[idx].truthSurface}`)).waitFor();
    await clozeTray.getByRole("button", { name: "下一空" }).last().click();
  }

  // Blank 6: answer independently using keyboard shortcut 1-4
  const blank6Choices = clozeTray.locator('[role="group"] button');
  let b6RightKey = "1";
  for (let i = 0; i < 4; i++) {
    const label = (await blank6Choices.nth(i).locator("span").innerText()).trim().toLowerCase();
    if (label === blankTruths[5].truthLower) {
      b6RightKey = String(i + 1);
      break;
    }
  }
  await page.keyboard.press(b6RightKey);

  // Round Summary must report exact counts: 4 independent, 1 assisted, 1 missed
  await clozeTray.getByText(/独立答对\s*4\s*\/\s*6/).waitFor();
  await clozeTray.getByText("提示后答对 1").waitFor();
  await clozeTray.getByText("答错 1").waitFor();
  const retryBtn = clozeTray.getByRole("button", { name: "只重测这 2 个薄弱空" });
  await retryBtn.waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  await saveShot(page, "m16-read-cloze-summary.png");

  // Targeted retry of the 2 weak blanks
  const weakSet = new Set([blankTruths[0].truthLower, blankTruths[1].truthLower]);
  await retryBtn.click();
  const retryTruths = await resolveBlankTruths(page, originalParagraphs);
  assert.equal(retryTruths.length, 2);
  for (const rt of retryTruths) {
    assert.ok(weakSet.has(rt.truthLower), `Unexpected retry word: ${rt.truthLower}`);
  }
  await clozeTray.locator('[role="group"]').getByRole("button", { name: new RegExp(`^\\d?\\s*${retryTruths[0].truthLower}$`, "i") }).click();
  await clozeTray.getByRole("button", { name: "下一空" }).last().click();
  await clozeTray.locator('[role="group"]').getByRole("button", { name: new RegExp(`^\\d?\\s*${retryTruths[1].truthLower}$`, "i") }).click();
  await clozeTray.getByText(/独立答对\s*2\s*\/\s*2/).waitFor();

  // Fresh round ("换一组新空")
  const firstSet = new Set(blankTruths.map((b) => b.truthLower));
  await clozeTray.getByRole("button", { name: "换一组新空" }).click();
  const freshTruths = await resolveBlankTruths(page, originalParagraphs);
  assert.equal(freshTruths.length, 6);
  const freshDiff = freshTruths.filter((b) => !firstSet.has(b.truthLower)).length;
  assert.ok(freshDiff > 0, "Expected fresh cloze round to introduce new blanks");

  // Dark mode + overflow checks (320 / 390 / 1280) + mobile button tap heights >= 44px
  await page.getByRole("button", { name: "切换深浅色主题" }).click();
  await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "dark");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(350);
  const darkChoiceBg = await clozeTray.locator('[role="group"] button').first().evaluate((el) => getComputedStyle(el).backgroundColor);
  assert.match(darkChoiceBg, /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  const [, dr, dg, db] = darkChoiceBg.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/).map(Number);
  assert.ok(dr < 60 && dg < 60 && db < 60, `Expected dark choice button background, got ${darkChoiceBg}`);
  await saveShot(page, "m16-read-cloze-dark.png");
  await assertNoOverflow(page, "/read (cloze dark)");

  await page.setViewportSize({ width: 390, height: 840 });
  await page.waitForTimeout(80);
  const smallButtons = await page.evaluate(() => {
    const els = [
      ...document.querySelectorAll('section[aria-label="语境挖空精读"] button'),
      ...document.querySelectorAll('section[aria-label="阅读标注与朗读控制"] button'),
    ];
    return els
      .map((el) => ({ text: el.textContent?.trim() || "", h: Math.round(el.getBoundingClientRect().height) }))
      .filter((item) => item.h < 44);
  });
  assert.deepEqual(smallButtons, [], `Buttons below 44px height at 390px: ${JSON.stringify(smallButtons)}`);
  await page.setViewportSize({ width: 1280, height: 840 });

  await page.getByRole("button", { name: "切换深浅色主题" }).click();
  await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "light");

  // 4. Switching to custom pasted text resets Cloze Mode cleanly and supports Cloze on custom article
  await page.getByRole("tab", { name: "粘贴自定义文章" }).click();
  await page.getByLabel("文章标题（可选）").fill("M16 Custom Cloze");
  await page.getByLabel("粘贴英文文章或阅读材料").fill(
    "Engineers build resilient grids across coastal cities. Modern batteries store surplus sunlight during bright afternoons. Sensors monitor voltage levels throughout stormy nights.",
  );
  await page.getByRole("button", { name: "解析并开始阅读" }).click();
  await page.getByRole("heading", { name: "M16 Custom Cloze" }).waitFor();
  assert.equal(await clozeTray.count(), 0, "Expected cloze mode to reset on new custom article");
  await waitAnalysisReady(page);
  await page.getByRole("button", { name: "语境挖空" }).click();
  await clozeTray.waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await clozeTray.count(), 0, "Expected Escape to exit cloze mode");

  // 5. Formal study progress untouched
  const afterProgress = await page.evaluate(() => localStorage.getItem("lexi-study-progress-v2"));
  assert.equal(afterProgress, beforeProgress, "Cloze practice must not mutate lexi-study-progress-v2");

  assert.deepEqual(errors, [], `Browser errors: ${errors.join("; ")}`);
  assert.deepEqual(badRequests, [], `5xx responses: ${badRequests.join("; ")}`);
  console.log("PASS m16-article-cloze-browser");
} finally {
  await browser.close();
}
