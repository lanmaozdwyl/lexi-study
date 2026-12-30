// Local production preview only. Exercise the original M20 acceptance sequence.
import assert from "node:assert/strict";
import { cet4 as cet4Count, formattedCount } from "./fixtures/deck-counts.mjs";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const context = await browser.newContext({
  baseURL: origin.origin, viewport: { width: 390, height: 844 },
  hasTouch: true, isMobile: true, serviceWorkers: "block",
});
const page = await context.newPage();
// Test the spelling passed to synthesis without requiring a system voice.
await page.addInitScript(() => {
  localStorage.setItem("lexi-study-consolidation-v1", "off");
  window.speechSynthesis.speak = utterance => {
    window.lastWordSpoken = utterance.text;
    utterance.onend?.();
  };
});
page.setDefaultTimeout(9000);
const errors = [];
page.on("pageerror", e => errors.push(e.message));
page.on("response", r => { if (r.status() >= 500) errors.push(r.status() + " " + new URL(r.url()).pathname); });
const output = process.env.LEXI_SHOTS_DIR;
const progressKey = "lexi-study-progress-v2";
const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), progressKey);
const go = path => page.goto(path, { waitUntil: "domcontentloaded" });
const card = page.locator(".question-card:visible");
const button = name => page.getByRole("button", { name, exact: true });
const link = (root, name) => root.getByRole("link", { name, exact: true });
const studio = page.getByRole("region", { name: "学习主看板" });
const detail = page.getByRole("region", { name: "词书概况" });
const shelf = name => page.locator(".library-card").filter({ has: page.getByRole("heading", { name, exact: true }) });
const title = name => card.getByRole("heading", { level: 1, name, exact: true });
const next = () => button("下一题").tap();

async function shot(label) {
  if (!output) return;
  await mkdir(output, { recursive: true });
  await page.screenshot({ path: join(output, "m201-" + label + ".png"), animations: "disabled" });
}

async function dimensions() {
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
}
async function checkPolish() {
  await title("Polish").waitFor();
  assert.match(await card.innerText(), /speak a little Polish/);
  assert.match(await card.innerText(), /pəʊlɪʃ/);
  assert.match(await card.innerText(), /名词/);
  await button("朗读 Polish").tap();
  assert.equal(await page.evaluate(() => window.lastWordSpoken), "Polish");
  const correct = card.locator(".answer-option").filter({ hasText: "波兰语" });
  assert.equal(await correct.count(), 1);
  assert.doesNotMatch(await correct.innerText(), /上光剂|擦亮/);
  await correct.tap();
  await card.locator(".feedback-good").waitFor();
  await card.getByText(/我会一点儿波兰语/).waitFor();
  await dimensions();
}

try {
  await go("/app");
  await studio.getByText(`0 / ${formattedCount(cet4Count)} 词`, { exact: true }).waitFor();
  await link(studio, "开始学习").tap();
  const expected = ["movement", "wave", "adult", "sailor", "figure", "emerge", "Polish", "commit",
    "ministry", "instrument", "angle", "admire", "calm", "option", "indeed"];
  for (const [index, word] of expected.entries()) {
    await title(word).waitFor();
    if (word === "Polish") {
      await checkPolish();
      await shot("polish");
    } else {
      if (word === "adult" || word === "calm") assert.match(await card.innerText(), /形容词/);
      await button("太简单").tap();
    }
    if (index < expected.length - 1) await next();
  }
  await button("查看本轮结果").tap();
  await page.getByRole("region", { name: "本轮结果" }).waitFor();
  assert.deepEqual(await page.locator(".finish-stats strong").allTextContents(), ["15", "15", "100%"]);
  const original = await read();
  assert.equal(Object.keys(original.words).length, 15);
  assert.equal(original.words["dict-polish"].attempts, 1);
  await link(page, "返回学习首页").tap();
  await studio.getByText(`15 / ${formattedCount(cet4Count)} 词`, { exact: true }).waitFor();
  await studio.getByText("<1%", { exact: true }).waitFor();
  await page.waitForFunction(() => {
    const el = document.querySelector(".dashboard-page article .progress-track > span");
    return el && el.getBoundingClientRect().width >= 2.99;
  });
  await shot("home");
  await button("切换词书").tap();
  const drawer = page.getByRole("dialog", { name: "切换词书" });
  await drawer.getByRole("button", { name: /大学英语四级.*已学 <1%/ }).waitFor();
  assert.equal(await link(drawer, "再学 5 个新词").getAttribute("href"), "/study?mode=extra");
  await button("关闭切换词书").tap();
  await drawer.waitFor({ state: "hidden" });

  // A refresh after reaching the goal can fetch the index before the book.
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  const bookUrl = "**/catalog/books/official-cet4.json";
  await page.route(bookUrl, async route => { await hold; await route.continue(); });
  try {
    await go("/app");
    await studio.getByText(`15 / ${formattedCount(cet4Count)} 词`, { exact: true }).waitFor();
    assert.equal(await link(studio, "再学 5 个新词").getAttribute("href"), "/study?mode=extra");
  } finally {
    release();
    await page.unrouteAll({ behavior: "wait" });
  }
  await page.locator(".focus-word").waitFor({ state: "attached" });
  await go("/wordbooks");
  const cet4 = shelf("大学英语四级");
  await cet4.getByText("已学 15 · <1%", { exact: true }).waitFor();
  await link(cet4, "大学英语四级").tap();
  await detail.getByText("<1%", { exact: true }).waitFor();
  assert.equal(await link(detail, "再学 5 个新词").getAttribute("href"), "/study?mode=extra");
  await link(detail, "再学 5 个新词").tap();
  await card.waitFor();
  await page.getByText(/新词加练 · 大学英语四级/).waitFor();

  // A cold shelf should not need the full book to choose the right route.
  for (const [query, name, id] of [["雅思", "雅思核心词汇", "official-ielts"], ["GRE", "GRE 进阶词汇", "official-gre"]]) {
    if (query === "GRE") await page.setViewportSize({ width: 320, height: 660 });
    await go("/wordbooks");
    await page.getByRole("searchbox", { name: "搜索词书" }).fill(query);
    const start = link(shelf(name), "再学 5 个新词");
    await start.waitFor();
    await dimensions();
    await shot("shelf-" + id);
    assert.equal(await start.getAttribute("href"), "/study?mode=extra");
    await start.tap();
    await card.waitFor();
    await page.getByText("新词加练 · " + name, { exact: true }).waitFor();
    if (query === "雅思") await title("raid").waitFor();
    assert.equal((await read()).activeWordbook, id);
    assert.deepEqual((await read()).words, original.words);
    await shot("start-" + id);
  }
  // The same word also needs the correct sense without any preloaded book.
  await page.setViewportSize({ width: 390, height: 844 });
  await go("/study/dict-polish");
  await checkPolish();
  await shot("polish-direct");
  const graded = await read();
  await card.getByText("词义与用法", { exact: true }).tap();
  await card.getByRole("button", { name: /换一条例句/ }).tap();
  await card.locator(".word-meta").getByText("形容词 · 波兰的").waitFor();
  await card.getByText("原题作答", { exact: true }).waitFor();
  assert.match(await card.locator(".answer-correct").innerText(), /波兰语/);
  await button("打开伴学小人「小舟」提问").tap();
  const tutor = page.getByRole("dialog", { name: "词舟伴学小人问答" });
  await tutor.getByText(/当前词汇.*Polish.*波兰的/).waitFor();
  await button("关闭问答弹窗").tap();
  await tutor.waitFor({ state: "hidden" });
  assert.deepEqual(await read(), graded);

  await button("更多工具，查词、主题和账号").tap();
  const search = page.getByRole("searchbox", { name: "搜索词汇" });
  await search.waitFor();
  await button("切换深浅色主题").waitFor();
  await link(page, "登录 / 注册").waitFor();
  for (const [query, word, ipa, meaning] of [
    ["polish", "polish", "pɒlɪʃ", "擦亮"],
    ["Polish", "Polish", "pəʊlɪʃ", "波兰语"],
    ["波兰语", "Polish", "pəʊlɪʃ", "波兰语"],
  ]) {
    await search.fill(query);
    const row = page.getByRole("option").filter({ has: page.getByText(word, { exact: true }) }).first();
    await row.waitFor();
    const text = await row.innerText();
    assert.ok(text.includes(ipa) && text.includes(meaning), text);
    assert.equal(await row.locator("strong").innerText(), word);
    if (query === "波兰语") await row.locator("strong").tap();
  }
  // The live part of speech is in the headword, above the full dictionary readings.
  const entry = page.getByRole("article", { name: "单词详情", exact: true });
  await entry.getByRole("heading", { name: "区分大小写和读音" }).waitFor();
  await entry.getByText("名词", { exact: true }).waitFor();
  assert.match(await entry.innerText(), /polish.*pɒlɪʃ.*擦亮/);
  await dimensions();
  await shot("polish-detail");
  await button("下一条例句").tap();
  await entry.getByText("形容词", { exact: true }).waitFor();

  // Quotas and due reviews take precedence over an extra round.
  await page.evaluate(([key, p]) => {
    p.studyPlan = { newLimit: 15, reviewLimit: null, order: "review-first", strategy: "due", updatedAt: new Date().toISOString() };
    localStorage.setItem(key, JSON.stringify(p));
  }, [progressKey, original]);
  await go("/wordbooks");
  assert.equal(await link(cet4, "查看学习安排").getAttribute("href"), "/stats");
  await page.evaluate(key => {
    const p = JSON.parse(localStorage.getItem(key));
    p.words["dict-adult"].dueAt = new Date(Date.now() - 60_000).toISOString();
    localStorage.setItem(key, JSON.stringify(p));
  }, progressKey);
  await go("/wordbooks");
  await cet4.getByText("已学 15 · <1%", { exact: true }).waitFor();
  await link(cet4, "开始学习").tap();
  await title("adult").waitFor();
  assert.equal(new URL(page.url()).search, "");
  assert.deepEqual(errors, []);
  console.log("PASS M20.1 default 15, context and speech input, exact and reverse lookup, visible progress, cold book switching, quota and due precedence");
} catch (error) {
  await shot("flow-failure");
  console.error((await page.locator("body").innerText()).slice(0, 470));
  throw error;
} finally { await browser.close(); }
