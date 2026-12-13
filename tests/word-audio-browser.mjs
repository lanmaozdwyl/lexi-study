// Only run against the disposable production server described in docs/parallel/word-audio.md.
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.ok(origin.port && !["3000", "3404", "3462", "3847", "41932"].includes(origin.port));
assert.ok(process.env.LEXI_DATA_DIR?.startsWith("/tmp/lexi-"));
const launch = { executablePath: process.env.LEXI_PWA_CHROME, headless: true };
const errors = [];
const button = (page, name) => page.getByRole("button", { name, exact: true });
const link = (page, name) => page.getByRole("link", { name, exact: true });
const heading = (page, name) => page.getByRole("heading", { name, exact: true });
const input = page => page.getByRole("textbox", { name: "听写拼写" });
const speed = page => page.getByRole("combobox", { name: "语速" });
const guestProgress = page => page.evaluate(() => localStorage.getItem("lexi-study-progress-v2"));

async function isolated(browser, withFakeVoices = false) {
  const context = await browser.newContext({
    baseURL: origin.origin, hasTouch: true, viewport: { width: 390, height: 844 },
  });
  context.setDefaultTimeout(10_000);
  context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
  context.on("request", request => {
    if (new URL(request.url()).origin !== origin.origin) errors.push("Unexpected external request");
  });
  if (withFakeVoices) await context.addInitScript(fakeVoices);
  return context;
}

async function fit(page, name, widths = [320, 390, 1280]) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      name + " overflows at " + width);
    if (process.env.WORD_AUDIO_TMP) {
      await page.screenshot({ path: process.env.WORD_AUDIO_TMP + "/" + name + "-" + width + ".png" });
    }
  }
}

// No stubs in this context. Wait for the page's actual Web Speech completion events.
async function nativeSpeech(browser) {
  const context = await isolated(browser);
  const page = await context.newPage();
  await page.goto("/wordbooks/cet4");
  await link(page, "单词详情").first().tap();
  await page.waitForURL("**/words/allocate?from=cet4");
  await heading(page, "allocate").waitFor();
  assert.equal(new URL(page.url()).pathname, "/words/allocate");
  assert.equal(await link(page, "返回《大学英语四级》").getAttribute("href"), "/wordbooks/cet4");
  const local = await page.evaluate(async () => {
    if (!window.speechSynthesis) return [];
    for (let attempt = 0; attempt < 15; attempt++) {
      const voices = speechSynthesis.getVoices().filter(v => v.localService && /^en(-|_|$)/i.test(v.lang));
      if (voices.length) return voices.map(v => v.lang);
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    return [];
  });
  if (!local.length) {
    await page.getByText(/未找到本机英语语音|浏览器不支持语音朗读/).waitFor();
    assert.ok(await button(page, "朗读单词").isDisabled());
    console.log("Native speech unavailable on this device. Playback requires independent verification.");
  } else {
    await page.getByText(/本机 · /).waitFor();
    const before = await guestProgress(page);
    for (const [label, locale] of [["美式", /^en[-_]US/i], ["英式", /^en[-_]GB/i]]) {
      if (!local.some(lang => locale.test(lang))) continue;
      await button(page, label).click();
      await button(page, "朗读单词").press("Enter");
      await page.getByText("单词朗读完成", { exact: true }).waitFor();
      console.log("Native word completed", label, await page.getByText(/本机 · /).innerText());
    }
    await speed(page).selectOption("1.2");
    await button(page, "朗读例句").tap();
    await page.getByText("例句朗读完成", { exact: true }).waitFor({ timeout: 15000 });
    await button(page, "重播").tap();
    await button(page, "停止").tap();
    await page.getByText("已停止朗读", { exact: true }).waitFor();
    await fit(page, "native");
    await button(page, "听音默写").click();
    assert.equal(await speed(page).inputValue(), "1.2");
    await button(page, "朗读单词").tap();
    await page.getByText("单词朗读完成", { exact: true }).waitFor();
    await input(page).fill(" ALLOCATE ");
    await input(page).press("Enter");
    await page.getByText("拼写正确", { exact: true }).waitFor();
    assert.equal(await guestProgress(page), before);
    await button(page, "返回单词详情").click();
    console.log("Native sentence, stop, dictation and unchanged guest progress passed.");
  }
  await link(page, "单词练习").click();
  await page.waitForURL("**/study/allocate");
  await page.locator(".answer-option:visible").first().click();
  await page.goto("/words/allocate?from=cet4");
  await page.getByText(/已练习 1 次，答对 0 次/).waitFor();
  await page.getByText("待巩固", { exact: true }).waitFor();
  await link(page, "返回《大学英语四级》").click();
  await heading(page, "大学英语四级").waitFor();
  await page.goto("/words/unknown");
  await heading(page, "这个词条暂时不可用").waitFor();
  await context.close();
}

async function disabledSpeech() {
  const browser = await chromium.launch({ ...launch, args: ["--disable-speech-api"] });
  try {
    const context = await isolated(browser);
    const page = await context.newPage();
    await page.goto("/words/allocate");
    assert.equal(await page.evaluate(() => typeof speechSynthesis), "undefined");
    await page.getByText(/浏览器不支持语音朗读/).waitFor();
    assert.ok(await button(page, "朗读单词").isDisabled());
    await button(page, "听音默写").tap();
    assert.ok(await input(page).isDisabled());
    await button(page, "看答案").tap();
    await page.getByText("参考答案", { exact: true }).waitFor();
    await fit(page, "unsupported", [320]);
    console.log("Chrome with speech API disabled showed fallback and manual reveal.");
  } finally { await browser.close(); }
}

// Deterministic timing and availability. Only this context replaces the engine.
function fakeVoices() {
  const engine = new EventTarget();
  engine.voices = [];
  engine.spoken = [];
  engine.cancels = 0;
  engine.getVoices = () => engine.voices;
  engine.setLanguages = (...langs) => {
    engine.voices = langs.map(lang => ({
      name: lang, lang, voiceURI: lang, localService: lang !== "en-US-remote",
    }));
    engine.dispatchEvent(new Event("voiceschanged"));
  };
  engine.speak = utterance => {
    if (!utterance.voice?.localService) throw new Error("Remote or unspecified voice");
    engine.spoken.push([utterance.text, utterance.voice.lang, utterance.rate]);
    engine.current = utterance;
    engine.late = utterance.onend;
    utterance.onstart();
  };
  engine.cancel = () => { engine.cancels++; engine.current = null; };
  Object.defineProperty(window, "speechSynthesis", { value: engine });
  Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class {
    constructor(text) { this.text = text; }
  } });
}
const languages = (page, ...langs) => page.evaluate(list => speechSynthesis.setLanguages(...list), langs);
const played = page => page.evaluate(() => speechSynthesis.spoken);
const finish = page => page.evaluate(() => speechSynthesis.current.onend());

async function controlledSpeech(browser) {
  const context = await isolated(browser, true);
  const page = await context.newPage();
  await page.goto("/words/allocate");
  await page.getByText(/未找到本机英语语音/).waitFor();
  await languages(page, "zh-CN", "en-US-remote");
  await button(page, "重新检测").click();
  assert.ok(await button(page, "朗读单词").isDisabled());
  await languages(page, "en-AU", "en-US-remote");
  await page.getByText(/本机缺少美式和英式语音.*en-AU/).waitFor();
  assert.ok(await button(page, "美式").isDisabled());
  await languages(page, "en-GB", "en-US-remote");
  await page.getByText(/本机缺少美式语音/).waitFor();
  assert.equal(await button(page, "英式").getAttribute("aria-pressed"), "true");
  await languages(page, "en-US", "en-GB");
  await button(page, "英式").tap();
  await speed(page).selectOption("0.8");
  assert.deepEqual(await played(page), []);
  await button(page, "朗读单词").tap();
  await button(page, "朗读例句").tap();
  await button(page, "重播").tap();
  const calls = await played(page);
  assert.equal(calls.length, 3);
  assert.deepEqual(calls[0], ["allocate", "en-GB", 0.8]);
  assert.equal(calls[1][0], await page.locator("blockquote:visible").innerText());
  assert.deepEqual(calls[2], calls[1]);
  assert.equal(await page.evaluate(() => speechSynthesis.cancels), 2);
  await button(page, "停止").tap();
  await page.evaluate(() => speechSynthesis.late());
  await page.getByText("已停止朗读", { exact: true }).waitFor();
  await button(page, "重播").tap();
  await page.evaluate(() => speechSynthesis.current.onerror());
  await page.getByText(/朗读失败/).waitFor();
  await button(page, "朗读单词").tap();
  await link(page, "返回《日常核心》").tap();
  await heading(page, "日常核心").waitFor();
  assert.equal(await page.evaluate(() => speechSynthesis.current), null);
  await page.goBack();
  await page.waitForURL("**/words/allocate");
  await button(page, "听音默写").waitFor();
  assert.equal((await played(page)).length, 5);
  await fit(page, "detail");
  await button(page, "听音默写").press("Enter");
  assert.ok(await input(page).isDisabled());
  assert.doesNotMatch(await page.locator("main").innerText(), /allocate|图书馆/);
  assert.equal(await button(page, "朗读例句").count(), 0);
  await button(page, "朗读单词").tap();
  await button(page, "停止").tap();
  assert.ok(await input(page).isDisabled());
  await button(page, "重播").tap();
  await finish(page);
  await fit(page, "dictation");
  await input(page).fill("allocat");
  await input(page).press("Enter");
  await page.getByText(/少了 1 个/).waitFor();
  await button(page, "给我提示").tap();
  await page.getByText(/首字母是 a，共 8 个字母/).waitFor();
  await fit(page, "feedback");
  await button(page, "看答案").tap();
  await page.getByText("参考答案", { exact: true }).waitFor();
  await button(page, "重播").tap();
  await button(page, "再听写一次").tap();
  assert.equal(await page.evaluate(() => speechSynthesis.current), null);
  assert.equal(await input(page).inputValue(), "");
  assert.ok(await input(page).isDisabled());
  assert.doesNotMatch(await page.locator("main").innerText(), /allocate|图书馆/);
  await button(page, "朗读单词").press("Space");
  await finish(page);
  await input(page).fill("Allocate");
  await input(page).press("Enter");
  await page.getByText("拼写正确", { exact: true }).waitFor();
  assert.equal(await guestProgress(page), null);
  await context.close();
  console.log("Simulated late/local/missing voices, rapid replay, stale events, errors, exit, touch and keyboard passed.");
}

console.log("Testing Chrome on", origin.origin);
await disabledSpeech();
const browser = await chromium.launch(launch);
try {
  console.log("Browser", browser.version());
  await nativeSpeech(browser);
  await controlledSpeech(browser);
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
