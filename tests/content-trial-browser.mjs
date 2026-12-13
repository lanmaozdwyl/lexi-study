import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { buildTrialDataset, writeTrial } from "../scripts/build-content-trial.mts";
import { createPlan } from "../tools/content-trial/core.js";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const chrome = process.env.LEXI_PWA_CHROME;
assert.ok(chrome, "请设置 LEXI_PWA_CHROME 指向本机 Chrome");
const root = await mkdtemp(join(tmpdir(), "lexi-content-trial."));
const url = pathToFileURL(await writeTrial(root)).href;
const data = await buildTrialDataset();
const shotsArg = process.argv.indexOf("--shots");
const shots = shotsArg >= 0 ? resolve(process.argv[shotsArg + 1]) : join(root, "screenshots");
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ["--disable-gpu"] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 }, hasTouch: true, offline: true,
  acceptDownloads: true, colorScheme: "light",
});
const errors = [];
const requests = [];
context.on("request", request => requests.push(request.url()));
const page = await context.newPage();
page.on("pageerror", error => errors.push(error.message));
page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
context.setDefaultTimeout(12_000);
const button = name => page.getByRole("button", { name, exact: true });
const options = page.locator("[data-choice]");
const blind = async () => {
  const body = await page.locator("body").textContent();
  assert.doesNotMatch(body, /D05|D09|D13|D16|D30|D36|D38|D43|D49|S23|S41|原题|建议稿|正确答案|目标义|揭晓结果与理由/u);
  assert.ok(data.pairs.every(pair => !body.includes(pair.reason) && !body.includes(pair.original.draft.explanation)
    && !body.includes(pair.proposed.draft.explanation)));
  assert.equal(await page.locator("#export, .answer, .results, [data-version], [data-correct]").count(), 0);
};
async function screenshotState(label) {
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.mouse.move(1, 1);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const layout = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }));
    assert.ok(layout.scrollWidth <= layout.width, label + " horizontal overflow " + JSON.stringify(layout));
    await page.screenshot({ path: join(shots, label + "-" + width + ".png"), fullPage: true });
  }
  await page.setViewportSize({ width: 390, height: 844 });
}

async function start(seed) {
  await page.getByLabel("随机种子").fill(String(seed));
  await button("开始试做").click();
  await page.getByRole("heading", { name: "空白处可以填什么？" }).waitFor();
}

async function openOptions(item) {
  assert.equal(await page.locator("blockquote").textContent(), item.masked);
  assert.equal(await page.locator("mark, [data-choice]").count(), 0);
  await blind();
  await button("查看单词和选项").tap();
  assert.equal(await page.locator("blockquote").textContent(), item.draft.context);
  assert.equal((await page.locator("mark").textContent()).toLowerCase(), item.draft.word);
  const shown = await options.evaluateAll(items => items.map(el =>
    [...el.childNodes].find(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim()).textContent.trim()));
  assert.deepEqual(shown, item.options);
  assert.deepEqual(await options.evaluateAll(items => items.map(el => el.getAttribute("aria-pressed"))),
    ["false", "false", "false", "false"]);
  await blind();
}

async function exportJSON() {
  const pending = page.waitForEvent("download");
  await button("导出匿名 JSON").click();
  const download = await pending;
  const file = JSON.parse(await readFile(await download.path(), "utf8"));
  assert.equal(file.mode, "demo");
  assert.equal(file.materialsSha256, data.materialsSha256);
  assert.equal(file.format, "lexi-content-trial-results");
  assert.equal(file.schemaVersion, 1);
  assert.equal(file.responses.length, 22);
  assert.doesNotMatch(JSON.stringify(file), /account|username|cookie|token|email|deviceId|timestamp|file:\/\//iu);
  return file;
}

async function clearTrial() {
  await button(/清空重来|清空并重新开始/).click();
  await button("确认清空").click();
  await page.getByRole("heading", { name: "一句话，几种理解？" }).waitFor();
  assert.equal(await page.getByLabel("演示测试").isChecked(), true);
  assert.equal(await page.locator("#export, textarea, .results").count(), 0);
  assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0]);
}

// Keep all exported fixtures and screenshots explicitly marked as demo data.
async function partialRun() {
  await page.getByLabel("随机种子").fill("4294967296");
  await button("开始试做").click();
  assert.equal(await page.locator("#seed:invalid").count(), 1);
  await button("换一组").tap();
  assert.equal(await page.locator("#seed:valid").count(), 1);
  await page.getByLabel("人工意见").check();
  await start(42);
  assert.match(await page.locator(".kicker").innerText(), /人工意见/);
  await button("提前结束").tap();
  assert.equal(await button("揭晓结果与理由").isDisabled(), true);
  await clearTrial();

  const plan = createPlan(42, data);
  await start(42);
  await openOptions(plan[0]);
  await button("下一题").click();
  assert.match(await page.locator("#message").textContent(), /请选择词义/);
  await button("无法判断").tap();
  await page.getByLabel("简短意见").fill("演示 <b>123</b> 线索不足");
  await button("下一题").tap();
  await button("跳过").tap();
  await button("提前结束").tap();
  await button("回到漏答题").tap();
  assert.equal(await page.locator("progress").getAttribute("value"), "2");
  await button("上一题").tap();
  assert.equal(await page.getByLabel("简短意见").inputValue(), "演示 <b>123</b> 线索不足");
  assert.equal(await button("无法判断").getAttribute("aria-pressed"), "true");
  await button("提前结束").tap();
  await button("揭晓结果与理由").tap();
  const partial = await exportJSON();
  assert.deepEqual(partial.counts, { single: 0, double: 0, uncertain: 1, skipped: 1, unanswered: 20 });
  assert.deepEqual(partial.responses.slice(0, 3).map(r => r.status), ["cannot-judge", "skipped", "unanswered"]);
  assert.ok(partial.responses.every(r => r.targetIncluded === null && !r.selectedAnswers.length));
  assert.match(await page.locator(".results").textContent(), /<b>123<\/b>/);
  assert.equal(JSON.stringify(partial).includes("线索不足"), false);
  await clearTrial();
}

async function fullRun() {
  const seed = 43;
  const plan = createPlan(seed, data);
  await page.getByLabel("随机种子").fill(String(seed));
  await page.locator("h1").click();
  await screenshotState("start");
  await start(seed);
  await screenshotState("cloze");
  const first = plan[0];
  const clue = "演示 · thick / grew cold";
  const opinion = "演示 · 双选记录";
  await page.getByLabel("你的补法").fill("blanket / towel");
  for (const [i, item] of plan.entries()) {
    const width = [390, 320, 1280][i % 3];
    await page.setViewportSize({ width, height: width === 320 ? 650 : 844 });
    assert.equal(await page.locator("progress").getAttribute("value"), String(i + 1));
    await openOptions(item);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (i === 0) {
      await screenshotState("question");
      await page.keyboard.press("1");
      await page.keyboard.press("4");
      await page.getByLabel("语境线索").fill(clue);
      await page.getByLabel("简短意见").fill(opinion);
      await page.getByLabel("简短意见").press("1");
      await page.getByLabel("简短意见").press("Backspace");
      await page.locator("h1").click();
      await screenshotState("double");
      await page.keyboard.press("3");
      assert.match(await page.locator("#message").textContent(), /最多选两项/);
      await button("清空重来").tap();
      await page.keyboard.press("1");
      await button("保留记录").tap();
      assert.equal(await page.locator("[data-choice][aria-pressed=true]").count(), 2);
      assert.equal(await page.getByLabel("简短意见").inputValue(), opinion);
      await button("下一题").tap();
    } else if (i % 2) {
      await options.nth(i % 4).tap();
      await button(i === 21 ? "核对进度" : "下一题").tap();
    } else {
      await page.keyboard.press(String(1 + i % 4));
      await page.keyboard.press("Enter");
    }
  }
  assert.equal(await page.locator("h1").textContent(), "揭晓前，核对进度");
  assert.equal(await page.locator("#recover, #export, .results").count(), 0);
  await button("揭晓结果与理由").tap();
  assert.equal(await page.locator(".results article").count(), 22);
  const summaries = await page.locator(".results summary").allTextContents();
  assert.deepEqual(summaries.map(text => text.slice(0, 3)), data.pairs.map(p => p.code));
  for (const [i, pair] of data.pairs.entries()) {
    const details = page.locator(".results details").nth(i);
    assert.ok((await details.locator(".reason").textContent()).includes(pair.reason));
    for (const [j, version] of ["original", "proposed"].entries()) {
      const article = details.locator("article").nth(j);
      assert.equal(await article.locator("p[lang=en]").textContent(), pair[version].draft.context);
      assert.ok((await article.locator(".answer").textContent()).includes(pair[version].draft.explanation));
    }
  }
  await screenshotState("results");
  const bare = await exportJSON();
  assert.equal(bare.seed, seed);
  assert.equal(bare.includeNotes, false);
  assert.deepEqual(bare.counts, { single: 21, double: 1, uncertain: 0, skipped: 0, unanswered: 0 });
  for (const [i, r] of bare.responses.entries()) {
    const item = plan[i];
    const selectedAnswers = i === 0 ? [first.options[0], first.options[3]] : [item.options[i % 4]];
    assert.deepEqual(r, {
      order: i + 1, code: item.code, version: item.version, round: item.round, options: item.options,
      status: "answered", selectedAnswers, targetIncluded: selectedAnswers.includes(item.draft.meaning),
    });
  }
  await page.getByRole("checkbox", { name: /附上补法、线索和意见/ }).check();
  const withNotes = await exportJSON();
  assert.equal(withNotes.includeNotes, true);
  assert.deepEqual(withNotes.responses[0], { ...bare.responses[0], guess: "blanket / towel", clue, opinion });
  assert.ok(withNotes.responses.slice(1).every(r => !r.guess && !r.clue && !r.opinion));
  await clearTrial();
  await start(seed);
  assert.equal(await page.getByLabel("你的补法").inputValue(), "");
  await openOptions(first);
  assert.equal(await page.getByLabel("简短意见").inputValue(), "");
  await clearTrial();
  await start(44);
  const other = createPlan(44, data)[0];
  assert.notEqual(other.code, first.code);
  await openOptions(other);
  await page.reload();
  await page.getByRole("heading", { name: "一句话，几种理解？" }).waitFor();
}

try {
  await page.goto(url);
  await page.getByRole("heading", { name: "一句话，几种理解？" }).waitFor();
  assert.equal(await page.evaluate(() => navigator.onLine), false);
  await blind();
  await partialRun();
  await fullRun();
  assert.equal(context.pages().length, 1);
  assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0]);
  assert.deepEqual(requests.filter(request => request !== url), []);
  assert.deepEqual(errors, []);
  console.log("Offline content-trial passed in Chrome", browser.version(), "at 320/390/1280px.");
  console.log("22 exact prompts and shuffled options, paired seeds, keyboard/touch, partial/complete, reveal, 3 downloads, reset and zero external requests.");
  console.log("HTML:", root, "Screenshots:", shots);
} finally {
  await browser.close();
}
