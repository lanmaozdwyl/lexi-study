import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { mkdtemp } from "node:fs/promises";
import { writeTrial } from "../scripts/build-content-trial.mts";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const chrome = process.env.LEXI_PWA_CHROME;
assert.ok(chrome, "请设置 LEXI_PWA_CHROME 指向本机 Chrome");
const root = await mkdtemp(join(tmpdir(), "lexi-content-trial."));
const htmlPath = await writeTrial(root);
const shotsArg = process.argv.indexOf("--shots");
const shots = shotsArg >= 0 ? resolve(process.argv[shotsArg + 1]) : join(root, "screenshots");
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ["--disable-gpu"] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 }, hasTouch: true, offline: true,
  acceptDownloads: true, colorScheme: "light",
});
const errors = [];
const externalRequests = [];
const page = await context.newPage();
page.on("pageerror", error => errors.push(error.message));
page.on("request", request => {
  if (!request.url().startsWith("file:")) externalRequests.push(request.url());
});
context.on("request", request => {
  if (!request.url().startsWith("file:")) externalRequests.push(request.url());
});
context.setDefaultTimeout(12_000);
await page.goto(pathToFileURL(htmlPath).href);
await page.getByRole("heading", { name: "一句话，几种理解？" }).waitFor();
assert.equal(context.pages().length, 1);
assert.ok(await context.pages()[0].evaluate(() => navigator.onLine === false));
assert.ok(await page.evaluate(() => !localStorage.length && !sessionStorage.length));

async function screenshotState(label) {
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const layout = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }));
    assert.ok(layout.scrollWidth <= layout.width, `${label} horizontal overflow at ${width}: ${JSON.stringify(layout)}`);
    await page.screenshot({ path: join(shots, `${label}-${width}.png`), fullPage: true });
  }
  await page.setViewportSize({ width: 390, height: 844 });
}

await screenshotState("start");
const visibleBefore = await page.locator("body").innerText();
assert.doesNotMatch(visibleBefore, /D05|D09|D13|D16|D30|D36|D38|D43|D49|S23|S41|原题|建议稿|正确答案|目标释义/u);
await page.getByLabel("人工意见（自行选择）").check();
await page.getByRole("button", { name: "开始试做" }).click();
await page.getByRole("heading", { name: "空白处可以填什么？" }).waitFor();
await screenshotState("cloze");
const sentence = await page.locator("blockquote").textContent();
assert.match(sentence, /______+/u);
assert.doesNotMatch(await page.locator("body").innerText(), /D05|D09|原题|建议稿|正确答案/u);
await page.getByLabel("你的补法").fill("blanket / towel");
await page.getByRole("button", { name: /查看单词和选项/u }).click();
const word = await page.locator("mark").textContent();
assert.ok(word);
assert.equal(await page.locator("blockquote").textContent(), sentence.replace("______", word));
await screenshotState("question");
await page.getByRole("button", { name: "1" }).first().focus();
await page.keyboard.press("2");
await page.keyboard.press("3");
await page.keyboard.press("4");
assert.equal(await page.locator("[data-choice][aria-pressed=true]").count(), 2);
await page.getByLabel("语境线索").fill("tap and rinse");
await page.getByLabel("简短意见").fill("第二项也可能解释句子");
await page.getByRole("button", { name: /下一题/u }).tap();
await page.getByRole("heading", { name: "空白处可以填什么？" }).waitFor();
await page.getByRole("button", { name: /查看单词和选项/u }).click();
const gate = await page.getByRole("button", { name: /下一题/u }).count();
assert.equal(gate, 1);
await page.getByRole("button", { name: /下一题/u }).click();
assert.match(await page.locator("#message").textContent(), /请选择词义/u);
await page.getByRole("button", { name: "无法判断" }).tap();
assert.equal(await page.getByRole("button", { name: "无法判断" }).getAttribute("aria-pressed"), "true");
await page.getByLabel("简短意见").fill("线索不足");
await page.getByRole("button", { name: "下一题" }).tap();
await page.getByRole("button", { name: "跳过" }).tap();
await page.getByRole("button", { name: "提前结束" }).tap();
await page.getByRole("heading", { name: "揭晓前，核对进度" }).waitFor();
assert.match(await page.locator("body").innerText(), /双解|无法判断|跳过/u);
await page.getByRole("button", { name: "回到漏答题" }).click();
await page.getByRole("button", { name: /查看单词和选项/u }).click();
await page.locator("[data-choice]").nth(0).tap();
await page.getByRole("button", { name: "上一题" }).click();
await page.getByLabel("简短意见").waitFor();
assert.equal(await page.getByLabel("简短意见").inputValue(), "线索不足");
await page.getByRole("button", { name: "下一题" }).click();
let keptSkipped = false;
for (let attempts = 0; attempts < 24; attempts += 1) {
  const heading = await page.locator("h1").textContent();
  if (heading === "揭晓前，核对进度") break;
  const position = Number(await page.locator("progress").getAttribute("value"));
  if (position === 5 && !keptSkipped) {
    await page.getByRole("button", { name: "跳过" }).click();
    keptSkipped = true;
    continue;
  }
  if (position === 22) {
    await page.getByRole("button", { name: "提前结束" }).click();
    break;
  }
  if (await page.getByRole("button", { name: /查看单词和选项/u }).count()) {
    await page.getByRole("button", { name: /查看单词和选项/u }).click();
  }
  const options = page.locator("[data-choice]");
  if (await options.count() && !await options.locator("[aria-pressed=true]").count()) await options.nth(0).click();
  const next = page.getByRole("button", { name: /下一题|核对进度/u });
  await next.click();
  if (await page.locator("h1").textContent() === "揭晓前，核对进度") break;
}
assert.equal(await page.locator("h1").textContent(), "揭晓前，核对进度", "浏览器流程应在约 24 次操作内到达揭晓确认");
await page.getByRole("button", { name: "揭晓结果与理由" }).click();
await page.getByRole("heading", { name: "逐题对照" }).waitFor();
assert.equal(await page.locator(".results details").count(), 11);
assert.equal(await page.locator(".results article").count(), 22);
const summaries = await page.locator(".results summary").allTextContents();
assert.deepEqual(summaries.map(text => text.slice(0, 3)), ["D05", "D09", "D13", "D16", "D30", "D36", "D38", "D43", "D49", "S23", "S41"]);
await screenshotState("results");

await page.getByRole("checkbox", { name: /附上补法、线索和意见/u }).check();
const downloadPromise = page.waitForEvent("download");
await page.getByRole("button", { name: "导出匿名 JSON" }).click();
const download = await downloadPromise;
const exportPath = await download.path();
assert.ok(exportPath);
const exported = JSON.parse(await readFile(exportPath, "utf8"));
assert.equal(exported.mode, "review");
assert.equal(exported.responses.length, 22);
assert.ok(["original", "proposed"].includes(exported.responses[0].version));
assert.equal(new Set(exported.responses.map(response => response.version)).size, 2);
assert.ok(exported.responses.some(response => response.status === "cannot-judge"));
assert.ok(exported.responses.some(response => response.status === "skipped"));
assert.equal(exported.responses[0].opinion, "第二项也可能解释句子");
assert.doesNotMatch(JSON.stringify(exported), /accountId|username|cookie|token|email|deviceId/iu);
await page.getByRole("button", { name: "清空并重新开始" }).click();
await page.getByRole("heading", { name: "清空本次记录？" }).waitFor();
await page.getByRole("button", { name: "确认清空" }).click();
await page.getByRole("heading", { name: "一句话，几种理解？" }).waitFor();
assert.equal(await page.locator("body").innerText().then(text => /第二项也可能解释句子/u.test(text)), false);
assert.deepEqual(externalRequests, []);
assert.deepEqual(errors, []);
console.log(`Offline content-trial browser passed in Chrome ${browser.version()}.`);
console.log(`Isolated material and screenshots: ${root}`);
console.log("Verified 320, 390 and 1280px, touch, keyboard, skip, incomplete answer, two responses, reveal, export read-back, clear/restart and zero external requests.");
await context.close();
await browser.close();
