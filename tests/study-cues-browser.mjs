// Exercise the real local dictionary with a speech recorder in a fresh guest profile.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
try {
  const page = await browser.newPage({
    baseURL: origin.origin, viewport: { width: 320, height: 660 }, hasTouch: true,
    isMobile: true, serviceWorkers: "block", reducedMotion: "reduce",
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => {
    window.spoken = [];
    speechSynthesis.speak = utterance => {
      window.spoken.push(utterance.text);
      queueMicrotask(() => utterance.onend?.());
    };
    speechSynthesis.cancel = () => {};
    speechSynthesis.getVoices = () => [];
  });
  const button = name => page.getByRole("button", { name, exact: true });
  const audio = () => page.evaluate(() => window.spoken);
  const savedMode = () => page.evaluate(() => localStorage.getItem("lexi-study-exercise-mode-v1"));
  const options = page.locator(".answer-option");
  const positions = () => options.evaluateAll(nodes => nodes.map(node => {
    const { x, y } = node.getBoundingClientRect();
    return [x, y];
  }));
  async function open(word) {
    await page.goto("/study/dict-" + word);
    await page.locator(".question-card h1").waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.doesNotMatch(await page.locator(".question-card").innerText(), /English definition of|Word: /i);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  async function checkDetails() {
    await page.getByText("词义与用法", { exact: true }).tap();
    await button("朗读设置").tap();
    assert.equal(await button("朗读例句").count(), 0);
    assert.equal(await button("练习拼句").count(), 0);
    assert.equal(await page.getByRole("group", { name: "当前例句" }).count(), 0);
    assert.doesNotMatch(await page.locator(".question-card").innerText(), /English definition of|Word: |例句来自/);
  }

  // Keep testing the fallback on real dictionary entries outside the eight books.
  await open("medium-sized");
  const definition = await page.locator(".sentence-box p[lang=en]").innerText();
  assert.match(definition, /^intermediate in size/);
  await button("朗读释义").tap();
  await page.keyboard.press("s");
  assert.deepEqual(await audio(), [definition, definition]);
  const before = await positions();
  assert.equal(before.length, 4);
  await button("不认识").tap();
  await page.locator(".feedback-review").waitFor();
  assert.deepEqual(await positions(), before);
  await checkDetails();

  await open("self-image");
  assert.equal(await page.locator(".sentence-box").count(), 0);
  await page.keyboard.press("s");
  assert.deepEqual(await audio(), []);
  await button("不认识").tap();
  await checkDetails();

  for (const [slug, headword] of [["account-for", "account for"], ["uptodate", "up to date"],
    ["reservior", "reservoir"], ["ice-cream", "ice cream"]]) {
    await open(slug);
    assert.equal(await page.locator(".question-card h1").innerText(), headword);
    assert.equal(await page.locator(".sentence-box mark").innerText(), headword);
    assert.ok(await page.locator(".sentence-box p[lang=en] button").count() > 0);
  }

  await page.evaluate(() => {
    localStorage.setItem("lexi-study-exercise-mode-v1", "cloze");
    localStorage.setItem("lexi-auto-speak-v1", "1");
  });
  for (const word of ["self-image", "medium-sized"]) {
    await open(word);
    await options.nth(3).waitFor();
    assert.equal(await button("学习设置").innerText(), "看中选英");
    assert.equal(await page.locator(".cloze-sentence, .sentence-box").count(), 0);
    assert.equal(await button("朗读当前单词").count(), 0);
    await page.keyboard.press("r");
    await page.keyboard.press("s");
    assert.deepEqual(await audio(), [], "the answer must stay silent until reveal");
    await button("学习设置").tap();
    await page.getByRole("radio", { name: "例句填空", checked: true }).waitFor();
    await button("关闭学习设置").tap();
    await page.locator("dialog[open]").waitFor({ state: "hidden" });
    await options.filter({ hasText: word }).first().tap();
    await page.locator(".feedback-good").waitFor();
    assert.equal(await savedMode(), "cloze");
  }
  // mm now appears as a stand-alone unit symbol in the reviewed sentence.
  for (const word of ["international", "sitting-room", "three-dimensional", "uptodate", "mm"]) {
    await open(word);
    await page.getByRole("img", { name: "填空处" }).first().waitFor();
    assert.equal(await button("学习设置").innerText(), "例句填空");
    const target = word === "uptodate" ? "up to date" : word;
    const prompt = await page.locator(".cloze-sentence").innerText();
    assert.ok(!prompt.toLowerCase().includes(target));
    if (word === "mm") {
      assert.match(prompt, /the symbol/);
      await options.getByText("mm", { exact: true }).tap();
      await page.locator(".feedback-good").waitFor();
      assert.match(await page.locator(".sentence-box").innerText(), /the symbol mm stands for millimetre/);
    }
  }

  await page.evaluate(() => {
    localStorage.setItem("lexi-study-exercise-mode-v1", "spell");
    localStorage.removeItem("lexi-auto-speak-v1");
  });
  await open("conga");
  const field = page.getByRole("textbox", { name: "输入目标英文单词" });
  await field.waitFor();
  assert.doesNotMatch(await page.locator(".question-card").innerText(), /conga/i);
  await field.fill("conga");
  await field.press("Enter");
  await button("朗读释义").waitFor();
  assert.match(await page.locator(".sentence-box").innerText(), /dancing the conga/i);

  await open("x-ray");
  await field.waitFor();
  assert.doesNotMatch(await page.locator(".question-card").innerText(), /x-rays?/i);
  await field.fill("x-ray");
  await field.press("Enter");
  await page.locator(".feedback-good").waitFor();
  const original = "The dentist showed me an X-ray of my jaw.";
  assert.ok((await page.locator(".sentence-box").innerText()).includes(original));
  await page.getByText("词义与用法", { exact: true }).tap();
  const group = page.getByRole("group", { name: "当前例句" });
  await group.getByText("词舟编写 · 学习例句", { exact: true }).waitFor();
  assert.match(await group.innerText(), /牙医给我看了/);
  assert.doesNotMatch(await group.innerText(), /Tatoeba|undefined/);
  await button("练习拼句").waitFor();
  await button("打开伴学小人「小舟」提问").tap();
  await button("句中词义").tap();
  await page.getByRole("dialog", { name: "词舟伴学小人问答" }).getByText(/在「an X-ray」中，X-ray 指「X光片」/).waitFor();

  await page.goto("/words/dict-x-ray");
  await page.getByText("词舟编写 · 学习例句", { exact: true }).waitFor();
  const definitionToggle = page.getByText("查阅词典释义", { exact: true });
  const dictionary = page.locator("details").getByText(/a medical image showing bones or teeth inside the body/);
  await definitionToggle.waitFor();
  assert.equal(await dictionary.isVisible(), false);
  await definitionToggle.tap();
  await dictionary.waitFor();
  assert.equal(await page.locator("a[href*='tatoeba.org']").count(), 0);
  assert.doesNotMatch(await page.locator("main").innerText(), /undefined|taking x-rays/i);
  assert.deepEqual(errors, []);
  console.log("PASS dictionary fallback, spoken content, cloze, authored sentence, companion, attribution and detail");
} finally {
  await browser.close();
}
