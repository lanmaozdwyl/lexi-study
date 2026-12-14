import assert from "node:assert/strict";
import { mkdtemp, readFile, realpath, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { buildHtml, buildTrialDataset } from "../scripts/build-content-trial.mts";
import { buildSummaryHtml } from "../scripts/build-trial-summary.mts";
import { createPlan } from "../tools/content-trial/core.js";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const chrome = process.env.LEXI_PWA_CHROME;
assert.ok(chrome, "请设置 LEXI_PWA_CHROME");
assert.deepEqual([process.argv[2], process.argv[4]], ["--root", "--trial"]);
const root = await realpath(process.argv[3]);
const old = await realpath(process.argv[5]);
assert.match(root, /^\/(?:private\/)?tmp\/lexi-trial-summary\.[\w-]+$/);
assert.match(old, /^\/(?:private\/)?tmp\/lexi-content-trial\.[\w-]+$/);
const summaryPath = join(root, "trial-summary.html");
const trialPath = join(old, "content-trial.html");
assert.equal(await readFile(summaryPath, "utf8") === await buildSummaryHtml(), true, "汇总工具与源码不匹配");
assert.equal(await readFile(trialPath, "utf8") === await buildHtml(), true, "旧工具与源码不匹配");
const proof = await mkdtemp(join(root, "browser-"));
console.log("Demo and explicitly synthetic fixtures only. Evidence:", proof);
const data = await buildTrialDataset();
const plan = createPlan(42, data);
const browser = await chromium.launch({
  executablePath: chrome, headless: true, args: ["--disable-gpu", "--window-size=1440,1000"],
});
const requests = [];
const errors = [];
const downloads = [];
const marker = "private-synthetic-<img src=x>";
async function openOffline(path) {
  const url = pathToFileURL(path).href;
  const context = await browser.newContext({
    offline: true, acceptDownloads: true, hasTouch: true, viewport: { width: 390, height: 844 },
  });
  context.setDefaultTimeout(8_000);
  context.on("request", req => { if (req.url() !== url) requests.push(req.url()); });
  const page = await context.newPage();
  page.on("download", download => downloads.push(download.suggestedFilename()));
  page.on("websocket", socket => requests.push(socket.url()));
  page.on("pageerror", err => errors.push(err.message));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
  await page.goto(url);
  assert.equal(await page.evaluate(() => navigator.onLine), false);
  return page;
}

async function storageCheck(page) {
  assert.equal(page.context().pages().length, 1);
  assert.deepEqual(await page.context().cookies(), []);
  assert.deepEqual(await page.evaluate(async () => [
    localStorage.length, sessionStorage.length, (await indexedDB.databases()).length, (await caches.keys()).length,
  ]), [0, 0, 0, 0]);
}

async function download(page, control, name) {
  const pending = page.waitForEvent("download");
  await page.locator(control).press("Enter");
  const item = await pending;
  const path = join(proof, name + ".json");
  await item.saveAs(path);
  const text = await readFile(path, "utf8");
  return { path, text, value: JSON.parse(text) };
}

// Exercise the original UI, including early reveal and the optional note fields.
// Both genuine exports have the SAME seed but different selections.
async function exportDemo(page, complete) {
  await page.getByLabel("随机种子").fill("42");
  await page.locator("#setup button[type=submit]").tap();
  if (complete) {
    for (const item of plan) {
      await page.locator("#next").tap();
      await page.keyboard.press(String(item.options.indexOf(item.draft.meaning) + 1));
      await page.keyboard.press("Enter");
    }
  } else {
    await page.locator("#guess").fill(marker);
    await page.locator("#next").tap();
    await page.keyboard.press("1");
    await page.keyboard.press("2");
    await page.locator("#opinion").fill("合成备注 " + marker);
    await page.locator("#next").tap();
    await page.locator("#next").tap();
    await page.keyboard.press("1");
    await page.keyboard.press("Enter");
    await page.locator("#next").tap();
    await page.locator("#unsure").tap();
    await page.locator("#next").tap();
    await page.locator("#skip").tap();
    await page.locator("#finish").tap();
  }
  await page.locator("#reveal").tap();
  if (!complete) await page.locator("#notes").check();
  const result = await download(page, "#export", complete ? "demo-complete" : "demo-partial");
  assert.equal(result.value.mode, "demo");
  assert.equal(result.value.seed, 42);
  assert.equal(result.text.includes(marker), !complete);
  assert.deepEqual(result.value.counts, complete
    ? { single: 22, double: 0, uncertain: 0, skipped: 0, unanswered: 0 }
    : { single: 1, double: 1, uncertain: 1, skipped: 1, unanswered: 18 });
  await page.locator("#clear").tap();
  await page.locator("#confirm").tap();
  return result;
}

async function screenshot(page, label, selector) {
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 860 });
    await page.mouse.move(1, 1);
    await page.locator(selector).evaluate(node => node.scrollIntoView({ block: "start" }));
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
      [...document.querySelectorAll("button, select, td, th")].filter(el => el.getClientRects().length).every(el => {
        const rect = el.getBoundingClientRect();
        return rect.left >= 0 && rect.right <= innerWidth + 1 &&
          (!el.matches("button, select") || rect.height >= 44);
      })), label + " layout at " + width);
    await page.screenshot({ path: join(proof, label + "-" + width + ".png") });
  }
  await page.setViewportSize({ width: 390, height: 844 });
}

async function pick(page, files, keyboard = false) {
  const pending = page.waitForEvent("filechooser");
  const choose = page.locator("#choose");
  if (keyboard) await choose.press("Enter");
  else await choose.tap();
  const chooser = await pending;
  assert.equal(chooser.isMultiple(), true);
  await chooser.setFiles(files);
  await page.waitForFunction(() => /汇总完成|没有可汇总|本批未读取|汇总失败/.test(document.querySelector("#status").textContent));
  assert.equal(await page.locator("#files").inputValue(), "");
}

async function verifySummary(page, full, partial) {
  const visibleCounts = () => page.locator("#files-count dd").allTextContents();
  const results = page.locator("#results");
  const control = page.locator("#download");
  await screenshot(page, "start", "header");
  assert.equal(await control.isVisible(), false);
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.id), "choose");
  const copy = join(proof, "synthetic-renamed-private.json");
  await writeFile(copy, partial.text);
  await pick(page, [full.path, partial.path, copy], true);
  assert.deepEqual(await visibleCounts(), ["3", "2", "1", "0"]);
  assert.equal(await page.locator("#demo").getAttribute("aria-pressed"), "true");
  assert.match(await page.locator("#sample").innerText(), /完整 1 份.*部分 1 份.*重复 1 份/);
  assert.doesNotMatch(await page.locator("body").innerText(), /private|\.json|<img|合成备注/i);
  assert.equal(await page.locator("img").count(), 0);
  assert.equal(downloads.length, 2);
  await screenshot(page, "demo-batch", "header");
  await screenshot(page, "demo-first", "#results");
  await screenshot(page, "demo-second", "#tables table:last-child");
  const scope = page.locator("#scope");
  // Use native select type-ahead. ArrowDown alone opens a menu on macOS.
  await scope.press("d");
  assert.equal(await scope.inputValue(), "D05");
  const table = page.locator("#tables table");
  const values = node => node.locator("tbody tr").evaluateAll(rows =>
    rows.map(row => [...row.querySelectorAll("td")].map(cell => cell.textContent)));
  assert.deepEqual(await values(table.first()), [
    ["0", "2"], ["0", "2"], ["—", "1 / 1"], ["—", "1 / 1"],
    ["—", "0 / 2"], ["—", "0 / 2"], ["—", "0 / 2"], ["—", "0 / 2"],
  ]);
  assert.deepEqual(await values(table.last()), [
    ["2", "0"], ["1", "0"], ["1 / 1", "—"], ["—", "—"],
    ["0 / 1", "—"], ["0 / 2", "—"], ["0 / 2", "—"], ["1 / 2", "—"],
  ]);
  await screenshot(page, "demo-D05", ".bar");
  for (const { code } of data.pairs) {
    await scope.selectOption(code);
    assert.deepEqual(await table.locator("caption").allTextContents(), [code + " · 首次展示", code + " · 第二次展示"]);
  }
  await page.locator("#review").tap();
  assert.equal(await page.locator("#comparison").isVisible(), false);
  assert.match(await page.locator("#sample").innerText(), /没有纳入/);
  await page.locator("#demo").press("Space");
  assert.equal(await scope.inputValue(), "S41");
  const summary = await download(page, "#download", "summary-demo");
  assert.equal(downloads.at(-1), "trial-summary.json");
  assert.doesNotMatch(summary.text, /private|\.json|合成备注|seed|opinion|guess|clue|account|device|responses|selectedAnswers/i);
  const report = summary.value;
  assert.equal(report.format, "lexi-trial-summary");
  assert.equal(report.materialsSha256, data.materialsSha256);
  assert.deepEqual(report.files, { selected: 3, included: 2, duplicates: 1, rejected: 0 });
  assert.deepEqual(report.demo.totals, {
    planned: 44, selected: 24, single: 23, double: 1, singleHit: 22, doubleHit: 1,
    miss: 1, uncertain: 1, skipped: 1, unanswered: 18,
  });
  assert.equal(report.demo.items.D05.proposed.first.doubleHit, 1);
  assert.equal(report.demo.items.D05.original.second.unanswered, 1);
  assert.equal(report.demo.items.D49.original.first.miss, 1);
  assert.equal(report.review.included, 0);
  await page.locator("#clear").tap();
  assert.equal(await results.isVisible(), false);
  assert.equal(await control.isVisible(), false);
  assert.equal(await table.count(), 0);
  assert.deepEqual(await visibleCounts(), []);
  assert.equal(await page.evaluate(() => document.activeElement.id), "choose");

  // All review records below are synthetic fixtures, NOT human feedback.
  const synthetic = (name, value) => ({
    name: "synthetic-" + name + ".json", mimeType: "application/json",
    buffer: Buffer.isBuffer(value) ? value : Buffer.from(JSON.stringify(value)),
  });
  const source = full.value;
  const review = synthetic("review", { ...source, mode: "review" });
  const broken = [
    synthetic("damaged", Buffer.from("{")), synthetic("version", { ...source, schemaVersion: 2 }),
    synthetic("utf8", Buffer.from([0xff])), synthetic("empty", Buffer.alloc(0)),
    synthetic("materials", { ...source, materialsSha256: "0".repeat(64) }),
    synthetic("missing", { ...source, responses: [] }), synthetic("large", Buffer.alloc(128 * 1024 + 1)),
    synthetic("summary", report),
  ];
  await pick(page, broken);
  assert.deepEqual(await visibleCounts(), ["8", "0", "0", "8"]);
  assert.equal(await control.isVisible(), false);
  assert.match(await page.locator("#issues").innerText(), /不兼容的材料摘要/);
  await screenshot(page, "rejections", ".actions");
  await pick(page, [review, synthetic("demo", partial.value), ...broken]);
  await page.locator("#review").tap();
  assert.match(await page.locator("#purpose").innerText(), /自行标记/);
  assert.equal(await scope.inputValue(), "");
  const mixed = await download(page, "#download", "summary-synthetic-mixed");
  assert.deepEqual(mixed.value.files, { selected: 10, included: 2, duplicates: 0, rejected: 8 });
  assert.deepEqual(mixed.value.issues, { json: 1, version: 1, encoding: 1, empty: 1, materials: 1, plan: 1, size: 1, format: 1 });
  assert.equal(mixed.value.review.totals.singleHit, 22);
  assert.equal(mixed.value.demo.totals.singleHit, 0);
  assert.equal(mixed.value.demo.totals.doubleHit, 1);
  assert.doesNotMatch(mixed.text, /synthetic|private|seed|opinion|device|filename/i);
  await pick(page, Array(201).fill(review));
  assert.match(await page.locator("#status").innerText(), /超过 200 份/);
  assert.equal(await results.isVisible(), false);
  await pick(page, Array(65).fill(synthetic("padding", Buffer.alloc(128 * 1024))));
  assert.match(await page.locator("#status").innerText(), /合计超过 8 MiB/);
  assert.equal(await control.isVisible(), false);
  await pick(page, [review]);
  assert.equal(await page.locator("#review").getAttribute("aria-pressed"), "true");
  await page.reload();
  assert.equal(await results.isVisible(), false);
  assert.equal(await control.isVisible(), false);
  assert.equal(await page.locator("#files").inputValue(), "");
  await storageCheck(page);
}

async function lateRead(page, path) {
  await page.evaluate(() => {
    const original = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = function () {
      File.prototype.arrayBuffer = original;
      return new Promise(resolve => { window.releaseRead = () => resolve(original.call(this)); });
    };
  });
  await page.locator("#files").setInputFiles(path);
  await page.waitForFunction(() => !!window.releaseRead);
  await page.locator("#clear").press("Enter");
  await page.evaluate(() => window.releaseRead());
  await page.waitForTimeout(120);
  assert.deepEqual(await page.locator("#files-count dd").allTextContents(), []);
  assert.equal(await page.locator("#download").isVisible(), false);
  assert.match(await page.locator("#status").innerText(), /已清空/);
}

try {
  const trial = await openOffline(trialPath);
  const full = await exportDemo(trial, true);
  const partial = await exportDemo(trial, false);
  await storageCheck(trial);
  await trial.context().close();
  const page = await openOffline(summaryPath);
  await verifySummary(page, full, partial);
  await lateRead(page, full.path);
  await storageCheck(page);
  assert.equal(downloads.length, 4);
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  console.log("Offline trial-summary passed in Chrome", browser.version(), "at 320/390/1280px, keyboard and touch.");
  console.log("2 real demo exports, 2 summary downloads, 11 pairs, 8 synthetic rejections, separate synthetic review, limits, clear, late read and reload.");
  console.log("Zero external requests, page errors, cookies, local/session storage, databases or caches.");
} finally {
  await browser.close();
}
