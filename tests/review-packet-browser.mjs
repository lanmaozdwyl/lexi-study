// Offline Chrome. All review records in this test are synthetic fixtures.
import assert from "node:assert/strict";
import { mkdtemp, readFile, realpath } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { buildHtml, buildTrialDataset } from "../scripts/build-content-trial.mts";
import { buildSummaryHtml } from "../scripts/build-trial-summary.mts";
import { buildPacketHtml } from "../scripts/build-review-packet.mts";
import { blankResponse, createPlan, resultFile } from "../tools/content-trial/core.js";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
assert.ok(process.env.LEXI_PWA_CHROME);
assert.deepEqual(process.argv.slice(2).filter((_, i) => i % 2 === 0), ["--root", "--trial", "--summary"]);
const root = await realpath(process.argv[3]);
const trial = await realpath(process.argv[5]);
const summary = await realpath(process.argv[7]);
assert.match(root, /^\/(?:private\/)?tmp\/lexi-review-packet\.[\w-]+$/);
assert.match(trial, /^\/(?:private\/)?tmp\/lexi-content-trial\.[\w-]+$/);
assert.match(summary, /^\/(?:private\/)?tmp\/lexi-trial-summary\.[\w-]+$/);
const packetFile = join(root, "review-packet.html");
const trialFile = join(trial, "content-trial.html");
const summaryFile = join(summary, "trial-summary.html");
for (const [file, build] of [[packetFile, buildPacketHtml], [trialFile, buildHtml], [summaryFile, buildSummaryHtml]]) {
  assert.ok(await readFile(file, "utf8") === await build(), "Regenerate from the same source " + file);
}
const proof = await mkdtemp(join(root, "browser-"));
console.log("Demo and synthetic test evidence only", proof);
const materials = await buildTrialDataset();
const codes = materials.pairs.map(p => p.code);
const marker = "private-synthetic-<img src=x>";
const browser = await chromium.launch({
  executablePath: process.env.LEXI_PWA_CHROME, headless: true,
  args: ["--disable-gpu", "--window-size=1440,1000"],
});
const unexpected = [];
const downloads = [];

async function open(file, width = 390) {
  const url = pathToFileURL(file).href;
  const context = await browser.newContext({
    offline: true, hasTouch: true, acceptDownloads: true, viewport: { width, height: 760 },
  });
  context.setDefaultTimeout(8_000);
  context.on("request", req => { if (req.url() !== url) unexpected.push(req.url()); });
  const page = await context.newPage();
  page.on("pageerror", err => unexpected.push(err.message));
  page.on("console", msg => { if (file === packetFile || msg.type() === "error") unexpected.push(msg.text()); });
  page.on("websocket", socket => unexpected.push(socket.url()));
  page.on("download", item => downloads.push(item.suggestedFilename()));
  await page.goto(url);
  assert.equal(await page.evaluate(() => navigator.onLine), false);
  return page;
}

async function checkLocal(page) {
  assert.deepEqual(await page.context().cookies(), []);
  assert.equal(page.context().pages().length, 1);
  assert.deepEqual(page.context().serviceWorkers(), []);
  assert.deepEqual(await page.evaluate(async () => [
    localStorage.length, sessionStorage.length, (await indexedDB.databases()).length,
    (await caches.keys()).length, !!navigator.serviceWorker?.controller,
  ]), [0, 0, 0, 0, false]);
  assert.deepEqual(unexpected, []);
}

async function save(page, id, name) {
  const pending = page.waitForEvent("download");
  await page.locator(id).press("Enter");
  const item = await pending;
  const file = join(proof, name + ".json");
  await item.saveAs(file);
  const text = await readFile(file, "utf8");
  return { file, text, value: JSON.parse(text) };
}

const fixture = (value, name = "private-synthetic") => ({
  name: name + ".json", mimeType: "application/json",
  buffer: Buffer.isBuffer(value) ? value : Buffer.from(JSON.stringify(value)),
});

async function demoExport() {
  const page = await open(trialFile);
  await page.getByLabel("随机种子").fill("42");
  await page.locator("#setup button[type=submit]").tap();
  await page.locator("#guess").fill(marker);
  await page.locator("#next").tap();
  await page.keyboard.press("1");
  await page.keyboard.press("2");
  await page.locator("#next").tap();
  await page.locator("#skip").tap();
  await page.locator("#finish").tap();
  await page.locator("#reveal").tap();
  await page.locator("#notes").check();
  const result = await save(page, "#export", "demo-partial");
  assert.equal(result.value.mode, "demo");
  assert.ok(result.text.includes(marker));
  assert.deepEqual(result.value.counts, { single: 0, double: 1, uncertain: 0, skipped: 1, unanswered: 20 });
  await checkLocal(page);
  await page.context().close();
  return result;
}

function syntheticReview(seed, partial, id) {
  const plan = createPlan(seed, materials);
  const responses = plan.map(({ options, draft }, index) => {
    const correct = options.indexOf(draft.meaning);
    const other = (correct + 1) % 4;
    const selected = !partial ? [correct] : index === 0 ? [other, (correct + 2) % 4] :
      index === 1 ? [correct, other] : index === 2 ? [other] : [];
    const status = selected.length ? "answered" : index === 3 ? "cannot-judge" :
      index === 4 ? "skipped" : "unanswered";
    return { ...blankResponse(), status, selected, opinion: marker + id };
  });
  return fixture(resultFile({ plan, responses, seed, mode: "review", materialsSha256: materials.materialsSha256 }, true));
}

async function summaries(demo) {
  const page = await open(summaryFile);
  async function aggregate(files, name) {
    await page.locator("#files").setInputFiles(files);
    await page.locator("#download").waitFor();
    const result = await save(page, "#download", name);
    assert.equal(downloads.at(-1), "trial-summary.json");
    assert.doesNotMatch(result.text, /private|synthetic|seed|opinion|guess|responses|account/i);
    return result;
  }
  const empty = await aggregate([demo.file], "summary-demo-only");
  const partial = syntheticReview(42, true, 0);
  const mixed = await aggregate([fixture(demo.value), partial, partial, syntheticReview(43, false, 1),
    fixture(Buffer.from("{"))], "summary-synthetic-mixed");
  assert.deepEqual(mixed.value.files, { selected: 5, included: 3, duplicates: 1, rejected: 1 });
  assert.deepEqual(mixed.value.review.totals, {
    planned: 44, selected: 25, single: 23, double: 2, singleHit: 22, doubleHit: 1,
    miss: 2, uncertain: 1, skipped: 1, unanswered: 17,
  });
  const large = await aggregate(Array.from({ length: 200 }, (_, i) =>
    syntheticReview(42, false, i)), "summary-synthetic-200");
  assert.equal(large.value.review.included, 200);
  assert.equal(large.value.demo.included, 0);
  await checkLocal(page);
  await page.context().close();
  return { empty, mixed, large };
}

async function pick(page, file, keyboard = false) {
  const pending = page.waitForEvent("filechooser");
  const choose = page.locator("#choose");
  if (keyboard) await choose.press("Enter");
  else await choose.tap();
  const dialog = await pending;
  assert.equal(dialog.isMultiple(), false);
  await dialog.setFiles(file);
  await page.waitForFunction(() => {
    const status = document.querySelector("#status").textContent;
    return status && !status.includes("正在");
  });
  assert.equal(await page.locator("#file").inputValue(), "");
  assert.doesNotMatch(await page.locator("body").innerText(), /private|synthetic|\.json|<img|胜出|赢家|获胜/i);
  assert.equal(await page.locator("img, textarea, [contenteditable]").count(), 0);
}

async function shot(page, name, top = "header") {
  const width = page.viewportSize().width;
  await page.locator(top).first().evaluate(el => el.scrollIntoView({ block: "start" }));
  await page.mouse.move(0, 0);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
    [...document.querySelectorAll("button, td, th")].filter(el => el.getClientRects().length).every(el => {
      const rect = el.getBoundingClientRect();
      return rect.left >= 0 && rect.right <= innerWidth + 1 && el.scrollWidth <= el.clientWidth + 1 &&
        (!el.matches("button") || rect.height >= 44);
    })), name + " layout at " + width);
  await page.screenshot({ path: join(proof, name + "-" + width + ".png") });
}

async function verifyTables(page, report) {
  const { included, complete, partial, items } = report.review;
  assert.equal(await page.locator("#sample").innerText(), "自选审阅 " + included + " 份　完整 " + complete + " 份 · 部分 " + partial + " 份");
  assert.equal(await page.locator("#demo").innerText(), "演示组 " + report.demo.included + " 份，未计入清单");
  assert.equal(await page.locator("#empty").isVisible(), !included);
  assert.deepEqual(await page.locator("#jump button").allTextContents(), codes);
  assert.deepEqual(await page.locator("article .lines p").allTextContents(), Array(11).fill(["人工判断", "纸面备注"]).flat());
  const tables = await page.locator("article table").evaluateAll(nodes => nodes.map(table => [
    table.caption.textContent, [...table.tHead.rows[0].cells].map(c => c.textContent),
    [...table.tBodies[0].rows].map(row => [...row.cells].map(c => c.textContent)),
  ]));
  const ratio = (n, d) => d ? n + " / " + d : "—";
  const cols = value => [
    value.planned ? String(value.planned) : "缺样本", String(value.selected), ratio(value.double, value.selected),
    ratio(value.miss, value.selected), ratio(value.uncertain, value.planned), ratio(value.skipped, value.planned),
    ratio(value.unanswered, value.planned), ratio(value.singleHit, value.single), ratio(value.doubleHit, value.double),
  ];
  const labels = ["计划题次", "已选题次", "双选", "未命中", "无法判断", "跳过", "未作答", "单选命中", "双选含目标"];
  assert.deepEqual(tables, codes.flatMap(code => ["first", "second"].map(round => {
    const a = cols(items[code].original[round]);
    const b = cols(items[code].proposed[round]);
    return [code + (round === "first" ? " · 首轮" : " · 复见"), ["统计项", "原题", "修订稿"],
      labels.map((label, i) => [label, a[i], b[i]])];
  })));
  await checkLocal(page);
}

async function printCheck(page, name) {
  await page.emulateMedia({ media: "print" });
  assert.equal(await page.locator("button:visible, input:visible, footer:visible").count(), 0);
  assert.equal(await page.locator("article:visible").count(), 11);
  assert.ok(await page.locator("article").evaluateAll(nodes => nodes.every(node => {
    const [first, second] = node.querySelectorAll("table");
    const left = first.getBoundingClientRect();
    const right = second.getBoundingClientRect();
    return getComputedStyle(node).breakInside === "avoid" && left.top === right.top && left.right <= right.left &&
      [...node.querySelectorAll(".lines p")].every(line => line.offsetHeight >= 40);
  })));
  const pdf = await page.pdf({ path: join(proof, name + ".pdf"), preferCSSPageSize: true, displayHeaderFooter: false });
  assert.equal(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length, 6);
  await page.emulateMedia({ media: "screen" });
}

async function cleared(page) {
  assert.equal(await page.locator("#results").isVisible(), false);
  assert.equal(await page.locator("#print").isVisible(), false);
  assert.equal(await page.locator("article, table, #jump button").count(), 0);
  assert.deepEqual(await page.locator("#sample, #demo").allTextContents(), ["", ""]);
  assert.equal(await page.locator("#file").inputValue(), "");
}

async function delayedReads(page, mixed, empty) {
  for (const action of ["clear", "replace", "pagehide", "late-error"]) {
    await page.evaluate(() => {
      const original = File.prototype.arrayBuffer;
      File.prototype.arrayBuffer = function () {
        File.prototype.arrayBuffer = original;
        return new Promise((resolve, reject) => {
          window.finishRead = async fail => {
            if (fail) reject(new Error("private-synthetic"));
            else resolve(await original.call(this));
          };
        });
      };
    });
    await page.locator("#file").setInputFiles(mixed.file);
    await page.waitForFunction(() => window.finishRead && document.querySelector("#status").textContent.includes("正在"));
    await cleared(page);
    if (action === "clear") await page.locator("#clear").press("Enter");
    else if (action === "pagehide") await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide")));
    else await pick(page, empty.file);
    await page.evaluate(async fail => {
      await window.finishRead(fail);
      delete window.finishRead;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, action === "late-error");
    if (action === "replace" || action === "late-error") await verifyTables(page, empty.value);
    else await cleared(page);
  }
}

async function rejections(page, mixed, demo) {
  const report = mixed.value;
  const missing = structuredClone(report);
  delete missing.review.items.S41;
  const badCount = structuredClone(report);
  badCount.demo.items.D05.original.second.unanswered++;
  const duplicate = Buffer.from(mixed.text.replace('"D05":', '"D05":null,"D05":'));
  const failures = [
    [demo.file, /格式/], [fixture({ account: { username: marker }, progress: {}, revision: 0, schemaVersion: 1 }), /格式/],
    [fixture(Buffer.from("{")), /解析/], [fixture(Buffer.from([0xff])), /UTF-8/], [fixture(Buffer.alloc(0)), /没有可用/],
    [fixture(Buffer.alloc(128 * 1024 + 1)), /超过/], [fixture({ ...report, schemaVersion: 2 }), /第 1 版/],
    [fixture({ ...report, materialsSha256: "0".repeat(64) }), /摘要/], [fixture(missing), /格式/],
    [fixture(badCount), /计数/], [fixture(duplicate), /格式/], [fixture({ ...report, extra: marker }), /格式/],
  ];
  for (const [file, message] of failures) {
    await pick(page, file);
    assert.match(await page.locator("#status").innerText(), message);
    await cleared(page);
  }
  await shot(page, "synthetic-rejected");
  await page.locator("#clear").tap();
  assert.match(await page.locator("#status").innerText(), /已清空/);
}

async function exercise(width, demo, { empty, mixed, large }) {
  const page = await open(packetFile, width);
  await cleared(page);
  await shot(page, "start");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.id), "choose");
  await pick(page, empty.file, true);
  await verifyTables(page, empty.value);
  assert.equal(await page.locator("article td strong").count(), 44);
  await shot(page, "demo-only", ".overview");
  if (width === 1280) await printCheck(page, "demo-only");
  await pick(page, mixed.file);
  await verifyTables(page, mixed.value);
  await shot(page, "synthetic-summary", ".overview");
  await page.locator("#jump button").last().press("Space");
  assert.ok(await page.evaluate(() => document.activeElement.textContent.startsWith("S41")));
  await page.locator("article button").last().press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "S41");
  await page.locator("#jump button").first().tap();
  await shot(page, "synthetic-first", "article");
  if (width < 1280) await shot(page, "synthetic-second", "article table:last-child");
  await page.evaluate(() => { window.print = () => { window.printInvoked = true; }; });
  await page.locator("#print").press("Enter");
  assert.ok(await page.evaluate(() => window.printInvoked));
  if (width === 1280) await printCheck(page, "synthetic-mixed");
  await page.locator("#clear").tap();
  await cleared(page);
  assert.equal(await page.evaluate(() => document.activeElement.id), "choose");
  await pick(page, large.file);
  await verifyTables(page, large.value);
  await shot(page, "synthetic-200", "article");
  if (width === 1280) await printCheck(page, "synthetic-200");
  await rejections(page, mixed, demo);
  await delayedReads(page, mixed, empty);
  await page.reload();
  await cleared(page);
  await checkLocal(page);
  assert.equal(downloads.length, 4);
  await page.context().close();
}

try {
  const demo = await demoExport();
  const reports = await summaries(demo);
  for (const width of [320, 390, 1280]) await exercise(width, demo, reports);
  assert.deepEqual(unexpected, []);
  console.log("Offline Chrome", browser.version(), "passed 320/390/1280, touch and keyboard. No external requests, errors or page storage.");
  console.log("1 real demo export, 3 real summaries including synthetic reviews, all 11 pairs × 4 cells × 9 rows, duplicate and 12 rejection cases.");
  console.log("Clear, replacement, pagehide, late errors, reload, no checklist download. Three A4 print jobs of 6 pages each.");
} finally {
  await browser.close();
}
