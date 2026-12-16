import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { readDelimited } from "../lib/wordbook-import.ts";
import { buildPatchPreviewHtml, previewRoot } from "../scripts/build-content-patch-preview.mts";
import { buildTrialDataset } from "../scripts/build-content-trial.mts";
import {
  CSV_COLUMNS, PATCH_DRAFT_FORMAT, filterPreviewItems, formatCodeRanges, limits,
} from "../tools/content-patch-preview/core.js";
import { readPatchPreviewMaterials } from "../tools/content-patch-preview/data.mts";
import { createEmptyDraft, serializeLedger, summarizeLedgers } from "../tools/review-ledger/core.js";
import { readLedgerMaterials } from "../tools/review-ledger/data.mts";

assert.equal(process.argv.length, 4);
assert.equal(process.argv[2], "--root");
const root = await previewRoot(process.argv[3]);
const htmlFile = join(root, "content-patch-preview.html");
assert.equal(await readFile(htmlFile, "utf8"), await buildPatchPreviewHtml(), "请用相同源码重新生成到全新空目录");

const url = pathToFileURL(htmlFile).href;
const proof = await mkdtemp(join(root, "browser-"));
console.log("Synthetic preview fixtures only. Evidence:", proof);

const materials = await readPatchPreviewMaterials();
const ledgerMaterials = await readLedgerMaterials();
const trialMaterials = await buildTrialDataset();
const fullRange = "D01–D50 / S01–S50 / W01–W50";
const unexpected = [];

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
assert.ok(process.env.LEXI_PWA_CHROME, "请设置 LEXI_PWA_CHROME");
const browser = await chromium.launch({
  executablePath: process.env.LEXI_PWA_CHROME,
  headless: true,
  args: ["--disable-gpu", "--window-size=1440,1050"],
});

function makeBlob(text) {
  return new File([text], "synthetic.json", { type: "application/json" });
}

async function buildSyntheticLedgerSummary() {
  const r1 = createEmptyDraft(ledgerMaterials, "R1-synth");
  r1.entries.D05.context = { status: "approved", tags: ["清晰"], note: "原句可保留：场景清楚" };
  r1.entries.D05.second = { status: "revise", tags: ["词义偏移"], note: "二句待调\n测试标记 <img src=x>" };
  r1.entries.S23.choices = { status: "revise", tags: ["干扰项也成立"], note: "页码干扰项需收紧" };
  r1.entries.W10.context = { status: "uncertain", tags: [], note: "待核英美发音" };

  const r2 = createEmptyDraft(ledgerMaterials, "R2-synth");
  r2.entries.D05.context = { status: "revise", tags: ["双解歧义"], note: "合成夹具：意见分歧" };
  r2.entries.D05.second = { status: "revise", tags: ["词义偏移"], note: "二句也建议修订" };

  return await summarizeLedgers([
    makeBlob(serializeLedger(r1, ledgerMaterials)),
    makeBlob(serializeLedger(r2, ledgerMaterials)),
  ], ledgerMaterials);
}

function buildSyntheticTrialSummary() {
  const emptyCell = () => ({
    planned: 0, selected: 0, single: 0, double: 0, singleHit: 0,
    doubleHit: 0, miss: 0, uncertain: 0, skipped: 0, unanswered: 0,
  });
  const items = Object.fromEntries(trialMaterials.pairs.map((p, idx) => {
    const firstOrig = idx < 6 ? 1 : 0;
    const firstProp = 1 - firstOrig;
    const makeCell = planned => ({
      planned, selected: planned, single: planned, double: 0, singleHit: planned,
      doubleHit: 0, miss: 0, uncertain: 0, skipped: 0, unanswered: 0,
    });
    return [p.code, {
      original: { first: makeCell(firstOrig), second: makeCell(1 - firstOrig) },
      proposed: { first: makeCell(firstProp), second: makeCell(1 - firstProp) },
    }];
  }));
  return {
    format: "lexi-trial-summary",
    schemaVersion: 1,
    materialsSha256: trialMaterials.materialsSha256,
    files: { selected: 1, included: 1, duplicates: 0, rejected: 0 },
    issues: {},
    demo: {
      included: 0, duplicates: 0, complete: 0, partial: 0,
      totals: emptyCell(),
      byVersion: { original: { first: emptyCell(), second: emptyCell() }, proposed: { first: emptyCell(), second: emptyCell() } },
      items: Object.fromEntries(trialMaterials.pairs.map(p => [p.code, {
        original: { first: emptyCell(), second: emptyCell() },
        proposed: { first: emptyCell(), second: emptyCell() },
      }])),
    },
    review: {
      included: 1, duplicates: 0, complete: 1, partial: 0,
      totals: { planned: 22, selected: 22, single: 22, double: 0, singleHit: 22, doubleHit: 0, miss: 0, uncertain: 0, skipped: 0, unanswered: 0 },
      byVersion: {
        original: {
          first: { planned: 6, selected: 6, single: 6, double: 0, singleHit: 6, doubleHit: 0, miss: 0, uncertain: 0, skipped: 0, unanswered: 0 },
          second: { planned: 5, selected: 5, single: 5, double: 0, singleHit: 5, doubleHit: 0, miss: 0, uncertain: 0, skipped: 0, unanswered: 0 },
        },
        proposed: {
          first: { planned: 5, selected: 5, single: 5, double: 0, singleHit: 5, doubleHit: 0, miss: 0, uncertain: 0, skipped: 0, unanswered: 0 },
          second: { planned: 6, selected: 6, single: 6, double: 0, singleHit: 6, doubleHit: 0, miss: 0, uncertain: 0, skipped: 0, unanswered: 0 },
        },
      },
      items,
    },
  };
}

async function openOffline(width) {
  const mobile = width < 500;
  const context = await browser.newContext({
    offline: true,
    acceptDownloads: true,
    hasTouch: mobile,
    isMobile: mobile,
    viewport: { width, height: mobile ? 844 : 980 },
  });
  context.setDefaultTimeout(10_000);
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
      if (el.matches("button, select, input, textarea") && rect.height < 44) {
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

async function downloadFile(page, selector, name, mobile) {
  const pending = page.waitForEvent("download");
  if (mobile) await page.locator(selector).tap();
  else await page.locator(selector).press("Enter");
  const item = await pending;
  const path = join(proof, name);
  await item.saveAs(path);
  const text = await readFile(path, "utf8");
  return { filename: item.suggestedFilename(), path, text };
}

function verifyPdfGeometry(pdfFiles) {
  const pythonBin = process.env.LEXI_PDF_PYTHON ||
    "/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python";
  if (!existsSync(pythonBin)) {
    throw new Error("未找到 PDF 校验 Python 环境: " + pythonBin);
  }
  const pyScript = `
import json, logging, sys, unicodedata, re
import pdfplumber
logging.getLogger("pdfminer").setLevel(logging.ERROR)
def norm(t):
    return re.sub(r"\\s+", "", unicodedata.normalize("NFKC", t).translate(str.maketrans("⻅⻋⻓⻔⻚⻝⻢", "见车长门页食马")))
specs = json.loads(sys.argv[1])
report = []
for item in specs:
    with pdfplumber.open(item["path"]) as pdf:
        assert len(pdf.pages) == item["expectedPages"], (item["name"], len(pdf.pages), item["expectedPages"])
        margins = []
        for i, page in enumerate(pdf.pages):
            assert abs(page.width - 595) < 1 and abs(page.height - 842) < 1, (item["name"], i, page.width, page.height)
            objs = page.chars + page.curves + page.rects + page.lines
            bounds = [
                min(o["x0"] for o in objs),
                min(o["top"] for o in objs),
                page.width - max(o["x1"] for o in objs),
                page.height - max(o["bottom"] for o in objs),
            ]
            assert min(bounds) * 25.4 / 72 >= 12.0, (item["name"], i, [round(b * 25.4 / 72, 2) for b in bounds])
            margins.append(bounds)
            txt = norm(page.extract_text() or "")
            assert not re.search(r"导入审校汇总|清空全部草案|\\.json", txt), (item["name"], i, "UI leak")
            assert norm(f"第{i+1}/{item['expectedPages']}页") in txt, (item["name"], i, "page num missing")
            if i == 0:
                assert norm("词舟·内容修订补丁预览与草案清单") in txt, (item["name"], "title missing")
                assert norm(item["scopeText"]) in txt, (item["name"], "scope missing")
            else:
                assert norm("词舟·逐题原内容、候选差异与补丁草案明细") in txt, (item["name"], i, "detail title missing")
        mm = [round(min(axis) * 25.4 / 72, 2) for axis in zip(*margins)]
        report.append({"name": item["name"], "pages": len(pdf.pages), "minMarginsMm": mm})
print(json.dumps(report, ensure_ascii=False))
`;
  const out = execFileSync(pythonBin, ["-c", pyScript, JSON.stringify(pdfFiles)], { encoding: "utf8" });
  return JSON.parse(out.trim());
}

async function exercise(width, synthLedgerSummary, synthTrialSummary) {
  const { context, page, mobile } = await openOffline(width);
  const activate = locator => mobile ? locator.tap() : locator.press("Enter");
  const shot = name => page.screenshot({ path: join(proof, `${width}-${name}.png`) });

  assert.equal(await page.locator("#count").textContent(), "150 题 · 76 页");
  assert.equal(await page.locator("#range").textContent(), fullRange);
  assert.equal(await page.locator("article.card").count(), 150);
  await checkLayout(page, "initial", width);
  await shot("start");

  // Reject invalid/mismatched review-ledger-summary files before valid import.
  const synthFile = (name, payload) => ({
    name: `private-bad-${name}.json`,
    mimeType: "application/json",
    buffer: Buffer.isBuffer(payload) ? payload : Buffer.from(JSON.stringify(payload)),
  });
  for (const [label, payload, pattern] of [
    ["wrong-hash", { ...synthLedgerSummary, materialsSha256: "0".repeat(64) }, /摘要不匹配/],
    ["wrong-six-hash", { ...synthLedgerSummary, materialsSha256: materials.materialsSha256 }, /摘要不匹配/],
    ["bad-json", Buffer.from("{bad"), /JSON 语法损坏/],
    ["bad-utf8", Buffer.from([0xff]), /UTF-8/],
    ["dup-key", Buffer.from(JSON.stringify(synthLedgerSummary).replace('"D05":', '"D05":null,"D05":')), /防重键/],
  ]) {
    await page.locator("#ledger-summary-file").setInputFiles(synthFile(label, payload));
    await page.waitForFunction(() => /载入失败/.test(document.querySelector("#ledger-summary-status")?.textContent || ""));
    assert.match(await page.locator("#ledger-summary-status").innerText(), pattern);
  }
  assert.doesNotMatch(await page.locator("body").innerText(), /private-bad|\.json/i);

  // Import valid synthetic review-ledger-summary JSON.
  await page.locator("#ledger-summary-file").setInputFiles(synthFile("valid-ledger", synthLedgerSummary));
  await page.waitForFunction(() => /已载入审校汇总/.test(document.querySelector("#ledger-summary-status")?.textContent || ""));
  assert.deepEqual(await page.locator("#ledger-counts dd").allTextContents(), ["2", "1", "2", "1"]);
  assert.equal(await page.locator("img").count(), 0);
  await checkLayout(page, "summary-loaded", width);
  await shot("summary-loaded");

  // Optional trial-summary import + wrong-hash rejection.
  await page.locator("#trial-summary-file").setInputFiles(
    synthFile("bad-trial", { ...synthTrialSummary, materialsSha256: "0".repeat(64) }),
  );
  await page.waitForFunction(() => /载入失败/.test(document.querySelector("#trial-summary-status")?.textContent || ""));
  await page.locator("#trial-summary-file").setInputFiles(synthFile("valid-trial", synthTrialSummary));
  await page.waitForFunction(() => /已载入盲测汇总参考/.test(document.querySelector("#trial-summary-status")?.textContent || ""));

  // Verify filters & keyword search.
  await page.locator("#filter-status").selectOption("conflict");
  assert.deepEqual(await page.locator("article.card .number").allTextContents(), ["D05"]);
  assert.equal(await page.locator("article.card .badge.conflict").first().textContent(), "存在分歧");

  await page.locator("#filter-status").selectOption("revise");
  assert.deepEqual(await page.locator("article.card .number").allTextContents(), ["D05", "S23"]);

  await page.locator("#filter-status").selectOption("candidate");
  assert.equal(await page.locator("article.card").count(), 11);

  await page.locator("#filter-status").selectOption("needs-final");
  assert.equal(await page.locator("article.card").count(), 12); // 11 candidates + W10 uncertain

  await activate(page.locator("#clear-filters"));
  await page.locator("#filter-query").fill("流动");
  assert.deepEqual(await page.locator("article.card .number").allTextContents(), ["D09"]);

  await page.locator("#filter-query").fill("W51");
  assert.equal(await page.locator("#empty-state").isVisible(), true);
  assert.equal(await page.locator("#print").isDisabled(), true);

  await activate(page.locator("#clear-filters"));
  assert.equal(await page.locator("#count").textContent(), "150 题 · 76 页");

  if (!mobile) {
    await page.locator("#filter-book").focus();
    for (const id of ["filter-status", "filter-query", "clear-filters", "print"]) {
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement?.id), id);
    }
    const beforePrint = await page.evaluate(() => window.printCalls);
    await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(() => window.printCalls), beforePrint + 1);
  }

  // Author D05 (adopt candidate + multiline note) & W10 (custom + formula-risk inputs).
  await page.locator("#filter-query").fill("d5");
  assert.deepEqual(await page.locator("article.card .number").allTextContents(), ["D05"]);
  const d05Card = page.locator("article.card").first();
  await activate(d05Card.locator(".fill-candidate"));
  await d05Card.locator('[data-field="note"]').fill("人工采纳候选\n第二行复核");

  await page.locator("#filter-query").fill("W10");
  const w10Card = page.locator('article.card[data-code="W10"]');
  await w10Card.locator("select.draft-decision").selectOption("custom");
  await w10Card.locator('[data-field="context"]').fill("=We must reschedule this W10 call.");
  await w10Card.locator('[data-field="second"]').fill("+She rescheduled the interview.");
  await w10Card.locator('[data-field="meaning"]').fill("-改期");
  await w10Card.locator('[data-field="explanation"]').fill('@解释, "测试"');
  await w10Card.locator('[data-field="note"]').fill("待\t核实");
  await activate(page.locator("#export-patch-json"));
  await page.waitForFunction(() => /导出校验失败/.test(document.querySelector("#draft-status")?.textContent || ""));
  await w10Card.locator('[data-field="note"]').fill("公式前缀与引号转义验证");

  await activate(page.locator("#clear-filters"));
  await page.locator("#filter-status").selectOption("drafted");
  assert.deepEqual(await page.locator("article.card .number").allTextContents(), ["D05", "W10"]);
  await checkLayout(page, "drafted-filtered", width);
  await shot("drafted");

  // Export patch draft JSON and verify schema & dual SHA-256.
  const dlJson = await downloadFile(page, "#export-patch-json", `draft-${width}.json`, mobile);
  assert.equal(dlJson.filename, "content-patch-draft.json");
  const draftJson = JSON.parse(dlJson.text);
  assert.equal(draftJson.format, PATCH_DRAFT_FORMAT);
  assert.equal(draftJson.schemaVersion, 1);
  assert.equal(draftJson.materialsSha256, materials.materialsSha256);
  assert.equal(draftJson.ledgerMaterialsSha256, materials.ledgerMaterialsSha256);
  assert.equal(draftJson.drafts.D05.decision, "adopt-candidate");
  assert.equal(draftJson.drafts.W10.decision, "custom");

  // Export patch draft CSV and verify RFC 4180 + formula prefix escaping.
  const dlCsv = await downloadFile(page, "#export-patch-csv", `draft-${width}.csv`, mobile);
  assert.equal(dlCsv.filename, "content-patch-draft.csv");
  const csvRows = readDelimited(dlCsv.text, ",");
  assert.equal(csvRows.length, 3);
  assert.deepEqual(csvRows[0].cells, CSV_COLUMNS);
  assert.equal(csvRows[1].cells[0], "D05");
  assert.equal(csvRows[2].cells[0], "W10");
  assert.equal(csvRows[2].cells[9], "'=We must reschedule this W10 call.");
  assert.equal(csvRows[2].cells[10], "'+She rescheduled the interview.");
  assert.equal(csvRows[2].cells[11], "'-改期");
  assert.equal(csvRows[2].cells[12], '\'@解释, "测试"');

  // Reset & reject mismatched draft JSON, then re-import valid draft JSON.
  await activate(page.locator("#reset-patch-draft"));
  assert.equal(await page.locator("article.card").count(), 0);
  await page.locator("#patch-draft-file").setInputFiles(
    synthFile("bad-draft-hash", { ...draftJson, materialsSha256: "0".repeat(64) }),
  );
  await page.waitForFunction(() => /草案回导失败/.test(document.querySelector("#draft-status")?.textContent || ""));
  await page.locator("#patch-draft-file").setInputFiles(dlJson.path);
  await page.waitForFunction(() => /已回导补丁草案/.test(document.querySelector("#draft-status")?.textContent || ""));
  assert.deepEqual(await page.locator("article.card .number").allTextContents(), ["D05", "W10"]);

  // A4 PDF generation & geometry verification at desktop width 1280px.
  if (!mobile) {
    const pdfSpecs = [];
    for (const [name, setup] of [
      ["all-items", async () => {
        await activate(page.locator("#clear-filters"));
        return materials.items;
      }],
      ["candidates", async () => {
        await page.locator("#filter-status").selectOption("candidate");
        return filterPreviewItems(materials, synthLedgerSummary.summary, draftJson.drafts, { status: "candidate" });
      }],
      ["drafted-2", async () => {
        await page.locator("#filter-status").selectOption("drafted");
        return filterPreviewItems(materials, synthLedgerSummary.summary, draftJson.drafts, { status: "drafted" });
      }],
    ]) {
      const subset = await setup();
      const expectedPages = 1 + Math.ceil(subset.length / 2);
      const rangeText = formatCodeRanges(subset);
      const pdfPath = join(proof, name + ".pdf");
      await page.emulateMedia({ media: "print" });
      assert.equal(await page.locator(".controls").isVisible(), false);
      assert.equal(await page.locator("#print-sheets .sheet").count(), expectedPages);
      const pdf = await page.pdf({ path: pdfPath, preferCSSPageSize: true, displayHeaderFooter: false });
      assert.equal(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length, expectedPages, name);
      await page.emulateMedia({ media: "screen" });
      pdfSpecs.push({
        name,
        path: pdfPath,
        expectedPages,
        scopeText: `${subset.length} 题 · ${rangeText}`,
      });
    }
    const pdfReport = verifyPdfGeometry(pdfSpecs);
    await writeFile(join(proof, "pdf-report.json"), JSON.stringify(pdfReport, null, 2), { flag: "wx", mode: 0o600 });
    console.log("PDF A4 geometry verified:", pdfReport);
  }

  // Reload resets all memory state and keeps storage zeroed.
  await page.reload();
  assert.equal(await page.locator("#count").textContent(), "150 题 · 76 页");
  assert.equal(await page.locator("#overview-table tbody tr").first().locator("td").last().textContent(), "0");
  await checkStorage(page);
  await context.close();
  console.log(width, mobile ? "touch" : "keyboard", "passed: 150 items, summary import/reject, filters, drafts, JSON/CSV, reload");
}

try {
  const synthLedgerSummary = await buildSyntheticLedgerSummary();
  const synthTrialSummary = buildSyntheticTrialSummary();
  console.log("Chrome", browser.version(), "offline", url);
  for (const width of [320, 390, 1280]) {
    await exercise(width, synthLedgerSummary, synthTrialSummary);
  }
  assert.deepEqual(unexpected, []);
  void limits;
} finally {
  await browser.close();
}
