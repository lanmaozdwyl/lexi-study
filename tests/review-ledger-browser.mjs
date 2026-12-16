import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { buildLedgerHtml, reviewRoot } from "../scripts/build-review-ledger.mts";
import {
  FORMAT, PART_LABELS, SUMMARY_FORMAT, aggregateLedgers, createEmptyDraft,
  filterLedgerItems, formatCodeRanges, limits,
} from "../tools/review-ledger/core.js";
import { readLedgerMaterials } from "../tools/review-ledger/data.mts";

assert.equal(process.argv.length, 4);
assert.equal(process.argv[2], "--root");
const root = await reviewRoot(process.argv[3]);
const htmlFile = join(root, "review-ledger.html");
assert.equal(await readFile(htmlFile, "utf8"), await buildLedgerHtml(), "请用相同源码重新生成到全新空目录");

const url = pathToFileURL(htmlFile).href;
const proof = await mkdtemp(join(root, "browser-"));
console.log("Synthetic review fixtures only. Evidence:", proof);
const materials = await readLedgerMaterials();
const fullRange = "D01–D50 / S01–S50 / W01–W50";
const unexpected = [];
const samples = {};

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
assert.ok(process.env.LEXI_PWA_CHROME, "请设置 LEXI_PWA_CHROME");
const browser = await chromium.launch({
  executablePath: process.env.LEXI_PWA_CHROME,
  headless: true,
  args: ["--disable-gpu", "--window-size=1440,1050"],
});

async function openOffline(width) {
  const mobile = width < 500;
  const context = await browser.newContext({
    offline: true,
    acceptDownloads: true,
    hasTouch: mobile,
    isMobile: mobile,
    viewport: { width, height: mobile ? 844 : 980 },
  });
  context.setDefaultTimeout(8000);
  context.on("request", req => {
    if (req.url() !== url) unexpected.push(req.url());
  });
  context.on("serviceworker", worker => unexpected.push(worker.url()));
  const page = await context.newPage();
  page.on("pageerror", err => unexpected.push(err.message));
  page.on("console", msg => {
    if (msg.type() === "error") unexpected.push(msg.text());
  });
  page.on("websocket", socket => unexpected.push(socket.url()));
  await page.addInitScript(() => {
    window.printCalls = 0;
    window.print = () => { window.printCalls++; };
  });
  await page.goto(url);
  assert.equal(await page.evaluate(() => navigator.onLine), false);
  return { context, page, mobile };
}

async function checkLayout(page, label, width) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const result = await page.evaluate(() => {
    const docOverflow = document.documentElement.scrollWidth > innerWidth;
    const badNodes = [];
    for (const el of document.querySelectorAll("button, select, input, textarea, td, th")) {
      if (!el.getClientRects().length) continue;
      const rect = el.getBoundingClientRect();
      if (rect.left < -0.5 || rect.right > innerWidth + 1.5) {
        badNodes.push(el.tagName + "#" + el.id + ":" + Math.round(rect.left) + ".." + Math.round(rect.right));
      }
      if (el.matches("button, select, input") && rect.height < 44) {
        badNodes.push(el.tagName + "#" + el.id + ":h=" + Math.round(rect.height));
      }
    }
    return { docOverflow, badNodes };
  });
  assert.equal(result.docOverflow, false, `${label} horizontal overflow at ${width}`);
  assert.deepEqual(result.badNodes, [], `${label} bad node geometry at ${width}`);
}

async function checkStorage(page) {
  assert.equal(page.context().pages().length, 1);
  assert.deepEqual(await page.context().cookies(), []);
  assert.deepEqual(await page.context().serviceWorkers(), []);
  assert.deepEqual(
    await page.evaluate(async () => [
      localStorage.length,
      sessionStorage.length,
      (await indexedDB.databases()).length,
      (await caches.keys()).length,
    ]),
    [0, 0, 0, 0],
  );
}

async function downloadJson(page, selector, name) {
  const pending = page.waitForEvent("download");
  await page.locator(selector).press("Enter");
  const item = await pending;
  const path = join(proof, name);
  await item.saveAs(path);
  const text = await readFile(path, "utf8");
  return { filename: item.suggestedFilename(), path, text, value: JSON.parse(text) };
}

function buildSyntheticFixtures() {
  const r2 = createEmptyDraft(materials, "R2-synth");
  r2.entries.D05.context = { status: "revise", tags: ["双解歧义"], note: "合成夹具：D05 原句意见分歧" };
  r2.entries.S10.second = { status: "revise", tags: ["词义偏移"], note: "合成夹具：S10 二句偏离释义" };
  r2.entries.W34.context = { status: "revise", tags: ["难度偏高"], note: "合成夹具：W34 长句复核" };
  r2.entries.W34.choices = { status: "approved", tags: [], note: "" };

  // Same reviewerTag as r1 ("R1-synth"), different entries -> MUST NOT collapse identity.
  const r3 = createEmptyDraft(materials, "R1-synth");
  r3.entries.D05.context = { status: "approved", tags: [], note: "同标签另一记录" };
  r3.entries.W01.context = { status: "approved", tags: [], note: "" };

  return { r2, r3 };
}

async function recordPdf(page, name, modeLabel, summary, filtered) {
  const perPage = 3;
  const expectedPages = 1 + Math.ceil(filtered.length / perPage);
  const range = formatCodeRanges(filtered);
  await page.emulateMedia({ media: "print" });
  assert.equal(await page.locator(".controls").isVisible(), false);
  assert.equal(await page.locator("#print-sheets .sheet").count(), expectedPages);
  const pdf = await page.pdf({
    path: join(proof, name + ".pdf"),
    preferCSSPageSize: true,
    displayHeaderFooter: false,
  });
  assert.equal(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length, expectedPages, name);
  await page.emulateMedia({ media: "screen" });

  samples[name] = {
    modeLabel,
    range,
    perPage,
    stats: {
      reviewed: summary.totals.reviewed,
      partsTotal: summary.totals.partsTotal,
      approved: summary.totals.approved,
      revise: summary.totals.revise,
      uncertain: summary.totals.uncertain,
      pending: summary.totals.pending,
      conflictItems: summary.totals.conflictItems,
    },
    rows: filtered.map(item => ({
      code: item.code,
      word: item.word,
      title: item.title,
      unit: item.unit,
      conflict: summary.items[item.code].hasConflict,
    })),
  };
  console.log("PDF", name, expectedPages, "pages,", filtered.length, "items");
}

async function exercise(width) {
  const { context, page, mobile } = await openOffline(width);
  const activate = locator => mobile ? locator.tap() : locator.press("Enter");
  const shot = name => page.screenshot({ path: join(proof, `${width}-${name}.png`) });

  assert.equal(await page.locator("#count").textContent(), "150 题 · 51 页");
  assert.equal(await page.locator("#range").textContent(), fullRange);
  assert.equal(await page.locator("#filter-topic option").count(), 16);
  assert.equal(await page.locator("article.card").count(), 150);
  await checkLayout(page, "editor-initial", width);
  await shot("editor-start");

  // Missing reviewerTag blocks export and focuses input.
  await activate(page.locator("#export-draft"));
  assert.match(await page.locator("#editor-status").innerText(), /匿名审校标签/);
  assert.equal(await page.evaluate(() => document.activeElement?.id), "reviewer-tag");

  // Author D05 across all 3 parts and verify live progress + export + reset + re-import.
  await page.locator("#reviewer-tag").fill("R1-synth");
  await page.locator("#filter-code").fill("d5");
  assert.equal(await page.locator("article.card").count(), 1);
  assert.equal(await page.locator("#count").textContent(), "1 题 · 2 页");

  const card = page.locator("article.card").first();
  const partBoxes = card.locator(".part-card");
  assert.equal(await partBoxes.count(), 3);
  await activate(partBoxes.nth(0).locator('[data-status="approved"]'));
  await activate(partBoxes.nth(0).locator('[data-tag="线索不足"]'));
  await partBoxes.nth(0).locator(".custom-tag-row input").fill("复核-1");
  await activate(partBoxes.nth(0).locator(".custom-tag-row button"));
  await partBoxes.nth(0).locator("textarea").fill("原句清晰 <img src=x>");
  await activate(partBoxes.nth(1).locator('[data-status="revise"]'));
  await partBoxes.nth(1).locator("textarea").fill("第二例句线索偏弱");
  await activate(partBoxes.nth(2).locator('[data-status="uncertain"]'));

  assert.equal(await page.locator("img").count(), 0);
  assert.equal(await page.locator("#book-progress tbody tr").first().locator("td").nth(1).textContent(), "3 / 450");

  const exported1 = await downloadJson(page, "#export-draft", `r1-${width}.json`);
  assert.equal(exported1.filename, "review-ledger-R1-synth.json");
  assert.equal(exported1.value.format, FORMAT);
  assert.equal(exported1.value.schemaVersion, 1);
  assert.equal(exported1.value.materialsSha256, materials.materialsSha256);
  assert.deepEqual(exported1.value.entries.D05, {
    context: { status: "approved", tags: ["线索不足", "复核-1"], note: "原句清晰 <img src=x>" },
    second: { status: "revise", tags: [], note: "第二例句线索偏弱" },
    choices: { status: "uncertain", tags: [], note: "" },
  });

  await activate(page.locator("#clear-filters"));
  assert.equal(await page.locator("#count").textContent(), "150 题 · 51 页");

  if (!mobile) {
    await page.locator("#filter-book").selectOption("D");
    assert.equal(await page.locator("#count").textContent(), "50 题 · 18 页");
    const dItems = materials.items.filter(item => item.book === "D");
    const singleSummary = aggregateLedgers([exported1.value], materials);
    await recordPdf(page, "draft-single", "单份审校草稿", singleSummary, dItems);
    await activate(page.locator("#clear-filters"));
  }

  await activate(page.locator("#reset-draft"));
  assert.equal(await page.locator("#book-progress tbody tr").first().locator("td").nth(1).textContent(), "0 / 450");
  await page.locator("#draft-file").setInputFiles(exported1.path);
  await page.waitForFunction(() => /已载入单份匿名记录/.test(document.querySelector("#editor-status")?.textContent || ""));
  assert.equal(await page.locator("#reviewer-tag").inputValue(), "R1-synth");
  assert.equal(await page.locator("#book-progress tbody tr").first().locator("td").nth(1).textContent(), "3 / 450");
  await checkLayout(page, "editor-reimported", width);

  // Switch to Multi-file Summary mode.
  await activate(page.locator("#mode-summary"));
  assert.equal(await page.locator("#print").isDisabled(), true);
  assert.equal(await page.locator("#empty-state").isVisible(), true);
  await shot("summary-empty");

  const { r2, r3 } = buildSyntheticFixtures();
  const r2Path = join(proof, `r2-${width}.json`);
  const r3Path = join(proof, `r3-${width}.json`);
  const dupR1Path = join(proof, `dup-private-name-${width}.json`);
  await writeFile(r2Path, JSON.stringify(r2, null, 2));
  await writeFile(r3Path, JSON.stringify(r3, null, 2));
  const reorderedR1 = Object.fromEntries(Object.entries(exported1.value).reverse());
  await writeFile(dupR1Path, "\uFEFF" + JSON.stringify(reorderedR1));

  const synthFile = (name, payload) => ({
    name: `private-broken-${name}.json`,
    mimeType: "application/json",
    buffer: Buffer.isBuffer(payload) ? payload : Buffer.from(JSON.stringify(payload)),
  });
  const broken = [
    synthFile("json", Buffer.from("{bad")),
    synthFile("utf8", Buffer.from([0xff])),
    synthFile("empty", Buffer.alloc(0)),
    synthFile("oversized", Buffer.alloc(limits.each + 1)),
    synthFile("version", { ...r2, schemaVersion: 2 }),
    synthFile("materials", { ...r2, materialsSha256: "0".repeat(64) }),
    synthFile("dupkey", Buffer.from(JSON.stringify(r2).replace('"D05":', '"D05":null,"D05":'))),
    synthFile("summary-fmt", { ...r2, format: SUMMARY_FORMAT }),
  ];

  const chooserPromise = page.waitForEvent("filechooser");
  await activate(page.locator("#choose-batch"));
  const chooser = await chooserPromise;
  assert.equal(chooser.isMultiple(), true);
  await chooser.setFiles([
    synthFile("r1", exported1.value),
    synthFile("r2", r2),
    synthFile("r3", r3),
    { name: `dup-private-name-${width}.json`, mimeType: "application/json", buffer: Buffer.from("\uFEFF" + JSON.stringify(reorderedR1)) },
    ...broken,
  ]);
  await page.waitForFunction(() => /汇总完成/.test(document.querySelector("#batch-status")?.textContent || ""));

  assert.deepEqual(await page.locator("#batch-counts dd").allTextContents(), ["12", "3", "1", "8"]);
  assert.equal(await page.locator("#print").isDisabled(), false);
  assert.equal(await page.locator("#export-summary").isVisible(), true);
  assert.doesNotMatch(await page.locator("body").innerText(), /private-broken|dup-private|\.json/i);
  assert.equal(await page.locator("img").count(), 0);
  await checkLayout(page, "summary-loaded", width);
  await shot("summary-loaded");

  // Open 15-topic breakdown and verify layout at this viewport width.
  await page.locator("#topic-details summary").click();
  assert.equal(await page.locator("#topic-progress tbody tr").count(), 15);
  await checkLayout(page, "summary-topics-open", width);

  // Verify conflict detection: D05 has [approved, approved, revise] on context -> explicit conflict!
  await page.locator("#filter-conflict").selectOption("conflict");
  assert.deepEqual(await page.locator("article.card .number").allTextContents(), ["D05"]);
  assert.equal(await page.locator("article.card .badge.conflict").first().textContent(), "存在分歧");
  assert.match(await page.locator("article.card .part-card.is-conflict .vote-line").textContent() || "", /通过 2 · 需修订 1/);
  await shot("summary-conflict");

  const expectedBatchSummary = aggregateLedgers([exported1.value, r2, r3], materials);
  if (!mobile) {
    await recordPdf(page, "summary-conflict", "多份汇总", expectedBatchSummary, filterLedgerItems(materials, expectedBatchSummary, { conflict: "conflict" }));
  }

  await page.locator("#filter-conflict").selectOption("revise-or-conflict");
  assert.deepEqual(await page.locator("article.card .number").allTextContents(), ["D05", "S10", "W34"]);
  if (!mobile) {
    await recordPdf(page, "summary-revise-conflict", "多份汇总", expectedBatchSummary, filterLedgerItems(materials, expectedBatchSummary, { conflict: "revise-or-conflict" }));
  }

  await activate(page.locator("#clear-filters"));
  if (!mobile) {
    await recordPdf(page, "summary-all", "多份汇总", expectedBatchSummary, materials.items);
    await page.locator("#filter-book").selectOption("W");
    const wTopic = materials.items.find(item => item.code === "W31").unit;
    await page.locator("#filter-topic").selectOption(wTopic);
    const topicItems = filterLedgerItems(materials, expectedBatchSummary, { book: "W", topic: wTopic });
    await recordPdf(page, "summary-topic", "多份汇总", expectedBatchSummary, topicItems);
    await page.locator("#filter-code").fill("W51");
    await recordPdf(page, "summary-empty", "多份汇总", expectedBatchSummary, []);
    await activate(page.locator("#clear-filters"));
  }

  // Test summary JSON download.
  const sumDl = await downloadJson(page, "#export-summary", `summary-${width}.json`);
  assert.equal(sumDl.filename, "review-ledger-summary.json");
  assert.equal(sumDl.value.format, SUMMARY_FORMAT);
  assert.equal(sumDl.value.summary.totals.conflictItems, 1);

  // Test print button invocation.
  const beforePrints = await page.evaluate(() => window.printCalls);
  await activate(page.locator("#print"));
  assert.equal(await page.evaluate(() => window.printCalls), beforePrints + 1);

  // Test batch count & total byte limits before read.
  await page.locator("#batch-files").setInputFiles(Array(limits.files + 1).fill(synthFile("many", r2)));
  await page.waitForFunction(() => /超过 200 份上限/.test(document.querySelector("#batch-status")?.textContent || ""));
  await page.locator("#batch-files").setInputFiles(
    Array(Math.ceil(limits.total / limits.each) + 1).fill(synthFile("big", Buffer.alloc(limits.each))),
  );
  await page.waitForFunction(() => /超过 16 MiB 上限/.test(document.querySelector("#batch-status")?.textContent || ""));

  // Test late-read race: abort/clear while File.arrayBuffer is delayed.
  await page.evaluate(() => {
    const orig = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = function () {
      File.prototype.arrayBuffer = orig;
      return new Promise(resolve => {
        window.releaseRead = () => resolve(orig.call(this));
      });
    };
  });
  await page.locator("#batch-files").setInputFiles(exported1.path);
  await page.waitForFunction(() => !!window.releaseRead);
  await activate(page.locator("#clear-batch"));
  await page.evaluate(() => window.releaseRead());
  await page.waitForTimeout(100);
  assert.equal(await page.locator("#export-summary").isVisible(), false);
  assert.equal(await page.locator("#print").isDisabled(), true);

  // Reload resets all memory state cleanly.
  await page.reload();
  assert.equal(await page.locator("#mode-editor").getAttribute("aria-pressed"), "true");
  assert.equal(await page.locator("#reviewer-tag").inputValue(), "");
  assert.equal(await page.locator("#book-progress tbody tr").first().locator("td").nth(1).textContent(), "0 / 450");
  await checkStorage(page);
  await context.close();
  console.log(width, mobile ? "touch" : "keyboard", "passed: 150 items, export/import, merge/conflict, limits, late read, reload");
}

try {
  console.log("Chrome", browser.version(), "offline", url);
  for (const width of [320, 390, 1280]) await exercise(width);
  await writeFile(join(proof, "samples.json"), JSON.stringify(samples, null, 2), { flag: "wx", mode: 0o600 });
  assert.deepEqual(unexpected, []);
  void PART_LABELS;
} finally {
  await browser.close();
}
