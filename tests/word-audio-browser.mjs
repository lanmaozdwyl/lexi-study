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
  // The former built-in cet4/allocate demo is now a dictionary entry in
  // the official high-school book. Search it by name regardless of order.
  await page.goto("/wordbooks/official-gk");
  await page.getByLabel("搜索本书词条").fill("allocate");
  await link(page, "单词详情").first().tap();
  await page.waitForURL("**/words/dict-allocate?from=official-gk");
  await heading(page, "allocate").waitFor();
  assert.equal(new URL(page.url()).pathname, "/words/dict-allocate");
  assert.equal(await link(page, "返回《高考核心词》").getAttribute("href"), "/wordbooks/official-gk");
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
    await link(page, "听音默写").click();
    await heading(page, "听音默写").waitFor();
    assert.equal(await speed(page).inputValue(), "1.2");
    await button(page, "朗读单词").tap();
    await page.getByText("单词朗读完成", { exact: true }).waitFor();
    await input(page).fill(" ALLOCATE ");
    await input(page).press("Enter");
    await page.getByText("拼写正确", { exact: true }).waitFor();
    assert.equal(await guestProgress(page), before);
    await button(page, "返回单词详情").click();
    await link(page, "返回《高考核心词》").waitFor();
    assert.equal(await speed(page).inputValue(), "1.2");
    console.log("Native sentence, stop, dictation and unchanged guest progress passed.");
    // A fresh navigation clears the previous completion message.
    for (const [label, locale] of [["美式", /^en[-_]US/i], ["英式", /^en[-_]GB/i]]) {
      if (!local.some(lang => locale.test(lang))) continue;
      for (const [word, index, ipa] of [
        ["delegate", 1, "/ˈdelɪɡət/"], ["delegate", 2, "/ˈdelɪɡeɪt/"],
        ["articulate", 1, "/ɑːˈtɪkjələt/"], ["articulate", 3, "/ɑːˈtɪkjəleɪt/"],
      ]) {
        await page.goto("/words/dict-" + word);
        await heading(page, word).waitFor();
        if (index > 1) await button(page, "第 " + index + " 条例句").tap();
        await page.getByText(ipa, { exact: true }).first().waitFor();
        await button(page, label).tap();
        await button(page, "朗读单词").tap();
        await page.getByText("单词朗读完成", { exact: true }).waitFor();
        console.log("Native", word, "completed", label, ipa, await page.getByText(/本机 · /).innerText());
      }
    }
    assert.equal(await guestProgress(page), before);
    await page.goto("/words/dict-allocate?from=official-gk");
    await heading(page, "allocate").waitFor();
  }
  await link(page, "单词练习").click();
  await page.waitForURL("**/study/dict-allocate");
  await page.locator(".answer-option:visible").filter({ hasNotText: /分配/ }).first().click();
  await page.locator(".answer-wrong").waitFor();
  await page.goto("/words/dict-allocate?from=official-gk");
  await page.getByText(/已练习 1 次，答对 0 次/).waitFor();
  await page.getByText("待巩固", { exact: true }).waitFor();
  await link(page, "返回《高考核心词》").click();
  await heading(page, "高考核心词").waitFor();
  await page.goto("/words/unknown");
  await heading(page, "这一页暂时找不到了。").waitFor();
  await page.goto("/words/custom-" + "0".repeat(64) + "-w1");
  await heading(page, "这个词条暂时不可用").waitFor();
  await context.close();
}

async function disabledSpeech() {
  const browser = await chromium.launch({ ...launch, args: ["--disable-speech-api"] });
  try {
    const context = await isolated(browser);
    const page = await context.newPage();
    await page.goto("/words/dict-allocate?from=official-gk");
    assert.equal(await page.evaluate(() => typeof speechSynthesis), "undefined");
    await page.getByText(/浏览器不支持语音朗读/).waitFor();
    assert.ok(await button(page, "朗读单词").isDisabled());
    await link(page, "听音默写").tap();
    await heading(page, "听音默写").waitFor();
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
  await page.goto("/words/dict-allocate?from=official-gk");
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
  assert.equal(calls[1][0], await page.locator("blockquote:visible p[lang=en]").innerText());
  assert.deepEqual(calls[2], calls[1]);
  assert.equal(await page.evaluate(() => speechSynthesis.cancels), 2);
  await button(page, "停止").tap();
  await page.evaluate(() => speechSynthesis.late());
  await page.getByText("已停止朗读", { exact: true }).waitFor();
  await button(page, "重播").tap();
  await page.evaluate(() => speechSynthesis.current.onerror());
  await page.getByText(/朗读失败/).waitFor();
  await button(page, "朗读单词").tap();
  await link(page, "返回《高考核心词》").tap();
  await heading(page, "高考核心词").waitFor();
  assert.equal(await page.evaluate(() => speechSynthesis.current), null);
  await page.goBack();
  await page.waitForURL("**/words/dict-allocate?from=official-gk");
  await link(page, "听音默写").waitFor();
  assert.equal((await played(page)).length, 5);
  await fit(page, "detail");
  await link(page, "听音默写").press("Enter");
  await heading(page, "听音默写").waitFor();
  assert.ok(await input(page).isDisabled());
  assert.doesNotMatch(page.url(), /allocate/);
  assert.doesNotMatch(await page.locator("main").innerText(), /allocate|分配|committee of experts/);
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
  assert.doesNotMatch(await page.locator("main").innerText(), /allocate|分配|committee of experts/);
  await button(page, "朗读单词").press("Space");
  await finish(page);
  await input(page).fill("Allocate");
  await input(page).press("Enter");
  await page.getByText("拼写正确", { exact: true }).waitFor();
  assert.equal(await guestProgress(page), null);
  await page.reload();
  await heading(page, "听音默写").waitFor();
  assert.equal(await input(page).inputValue(), "");
  assert.ok(await input(page).isDisabled());
  assert.doesNotMatch(await page.locator("main").innerText(), /allocate|分配|committee of experts/);
  await page.goto("/words/listen/official-gk?item=99999");
  await heading(page, "这个词条暂时不可用").waitFor();
  await context.close();
  console.log("Simulated late/local/missing voices, rapid replay, stale events, errors, exit, touch and keyboard passed.");
}

async function signup(page) {
  await page.goto("/account");
  await button(page, "创建账号").click();
  await page.getByLabel("学习昵称").fill("听写测试");
  await page.getByRole("textbox", { name: "用户名", exact: true }).fill("audio_" + randomUUID().slice(0, 8));
  await page.getByLabel("密码", { exact: true }).fill(randomUUID());
  await page.getByRole("checkbox").uncheck();
  await button(page, "创建账号并开始同步").click();
  await button(page, "导出学习数据").waitFor();
}

async function accountWorkflow(browser) {
  const context = await isolated(browser, true);
  const page = await context.newPage();
  await signup(page);
  const progress = async () => {
    const response = await context.request.get("/api/progress");
    assert.equal(response.status(), 200);
    return (await response.json()).progress;
  };
  const longWord = "abcdefghij".repeat(8);
  const csv = [
    "word,meaning,context,distractor1,distractor2,distractor3",
    longWord + ",长词测试,Please spell " + longWord + ".,一,二,三",
    "I'm here,我在这里,I'm here to help.,一,二,三",
  ].join("\n");
  await page.goto("/wordbooks/import");
  await page.getByLabel("选择 CSV 或 TSV 词表").setInputFiles({
    name: "word-audio.csv", mimeType: "text/csv", buffer: Buffer.from(csv),
  });
  await page.getByText(/2 个词全部通过格式校验/).waitFor();
  await page.getByLabel("词书名称").fill("听写测试词书");
  await page.getByLabel("内容来源").fill("原创测试");
  await page.getByRole("checkbox").check();
  await button(page, "生成词书并设为当前").click();
  await link(page, "查看词书").waitFor();
  await page.getByText("已同步", { exact: true }).first().waitFor();
  const { customBooks } = await progress();
  const book = customBooks[0];
  assert.equal(book.words[0].word.length, 80);
  await page.goto("/wordbooks/" + book.id);
  await heading(page, book.name).waitFor();
  const detailLinks = link(page, "单词详情");
  assert.equal(await detailLinks.count(), 2);
  await detailLinks.first().tap();
  await page.waitForURL("**/words/" + book.wordIds[0] + "?from=" + book.id);
  await link(page, "听音默写").waitFor();
  await languages(page, "en-GB");
  await fit(page, "long-word");
  const before = await progress();
  await button(page, "朗读单词").tap();
  assert.deepEqual(await played(page), [[longWord, "en-GB", 1]]);
  await link(page, "听音默写").tap();
  await heading(page, "听音默写").waitFor();
  assert.equal(await page.evaluate(() => speechSynthesis.current), null);
  await button(page, "朗读单词").tap();
  await finish(page);
  await input(page).fill(longWord);
  await input(page).press("Enter");
  await page.getByText("拼写正确", { exact: true }).waitFor();
  await fit(page, "long-answer");
  await button(page, "返回单词详情").tap();
  await link(page, "返回《听写测试词书》").tap();
  await page.waitForURL("**/wordbooks/" + book.id);
  await detailLinks.last().tap();
  await page.waitForURL("**/words/" + book.wordIds[1] + "?from=" + book.id);
  await button(page, "朗读例句").tap();
  assert.deepEqual((await played(page)).at(-1), ["I'm here to help.", "en-GB", 1]);
  await link(page, "听音默写").tap();
  await heading(page, "听音默写").waitFor();
  await button(page, "朗读单词").tap();
  await finish(page);
  await input(page).fill("  I’M   HERE  ");
  await button(page, "核对拼写").tap();
  await page.getByText("拼写正确", { exact: true }).waitFor();
  await button(page, "再听写一次").tap();
  await button(page, "看答案").tap();
  assert.deepEqual(await progress(), before);
  console.log("Temporary account import, long word, curly apostrophe and unchanged server progress passed.");

  // Use a real second tab for archive/restore, sign-out and switching accounts.
  const other = await context.newPage();
  await other.goto("/wordbooks/" + book.id);
  await button(other, "归档词书").waitFor();
  await button(page, "朗读单词").click();
  await button(other, "归档词书").click();
  await button(other, "恢复词书").waitFor();
  assert.equal(await link(other, "单词详情").count(), 0);
  const unavailable = heading(page, "这个词条暂时不可用");
  await unavailable.waitFor();
  assert.equal(await page.evaluate(() => speechSynthesis.current), null);
  assert.doesNotMatch(await page.locator("main").innerText(), /听写测试词书|I'm here|我在这里/);
  await button(other, "恢复词书").click();
  await heading(page, "听音默写").waitFor();
  assert.ok(await input(page).isDisabled());
  await other.goto("/account");
  await button(other, "退出登录").waitFor();
  await button(page, "朗读单词").click();
  await finish(page);
  await input(page).fill("discard this draft");
  await button(page, "重播").click();
  await button(other, "退出登录").click();
  await button(other, "创建账号").waitFor();
  await unavailable.waitFor();
  assert.equal(await page.evaluate(() => speechSynthesis.current), null);
  assert.equal(await input(page).count(), 0);
  await signup(other);
  await page.getByText("已同步", { exact: true }).first().waitFor();
  await unavailable.waitFor();
  assert.doesNotMatch(await page.locator("main").innerText(), /听写测试词书|I'm here|我在这里/);
  assert.equal((await progress()).customBooks?.length ?? 0, 0);
  await page.reload();
  await unavailable.waitFor();
  await context.close();
  console.log("Cross-tab archive, restore, sign-out and second-account isolation passed.");
}

console.log("Testing Chrome on", origin.origin);
await disabledSpeech();
const browser = await chromium.launch(launch);
try {
  console.log("Browser", browser.version());
  await nativeSpeech(browser);
  await controlledSpeech(browser);
  await accountWorkflow(browser);
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
