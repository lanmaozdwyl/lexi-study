import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { readDelimited } from "../lib/wordbook-import.ts";
import { choiceOrder } from "../public/offline-store.js";
import {
  buildPatchPreviewHtml, previewRoot, renderPatchPreviewHtml,
  verifyPatchPreviewIsolation, writePatchPreview,
} from "../scripts/build-content-patch-preview.mts";
import { buildTrialDataset } from "../scripts/build-content-trial.mts";
import { loadQualityInputs, verifyContentQuality } from "../scripts/verify-content-quality.mts";
import { createEmptyDraft, serializeLedger, summarizeLedgers } from "../tools/review-ledger/core.js";
import { readLedgerMaterials } from "../tools/review-ledger/data.mts";
import {
  CSV_COLUMNS, PATCH_DRAFT_FORMAT, computePreviewStats, createEmptyDraftEntry,
  createEmptyPatchDraft, diffTokens, escapeCsvCell, filterPreviewItems,
  formatCodeRanges, limits, readLedgerSummaryFile, readPatchDraftFile,
  readTrialSummaryFile, serializePatchDraft, serializePatchDraftCsv,
  validateLedgerSummaryData, validatePatchDraftData,
} from "../tools/content-patch-preview/core.js";
import { readPatchPreviewMaterials } from "../tools/content-patch-preview/data.mts";

const qualityInput = await loadQualityInputs();
const ledgerMaterials = await readLedgerMaterials();
const materials = await readPatchPreviewMaterials();

async function scratch(t: TestContext) {
  const root = await mkdtemp("/tmp/lexi-content-patch-preview.");
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

function makeBlob(value: unknown, name = "synthetic.json") {
  return new File([typeof value === "string" ? value : JSON.stringify(value)], name, {
    type: "application/json",
  });
}

async function buildSampleLedgerSummary() {
  const r1 = createEmptyDraft(ledgerMaterials, "R1-synth");
  r1.entries.D05.context = { status: "approved", tags: ["清晰"], note: "原句保留：可用" };
  r1.entries.D05.second = { status: "revise", tags: ["词义偏移"], note: "二句待调\n第二行 <img src=x>" };
  r1.entries.S23.choices = { status: "revise", tags: ["干扰项也成立"], note: "页码干扰项需调整" };
  r1.entries.W10.context = { status: "uncertain", tags: [], note: "待核对美式读音" };

  const r2 = createEmptyDraft(ledgerMaterials, "R2-synth");
  r2.entries.D05.context = { status: "revise", tags: ["双解歧义"], note: "厚浴巾也可盖腿: 建议修订" };
  r2.entries.D05.second = { status: "revise", tags: ["词义偏移"], note: "同建议修订" };

  return await summarizeLedgers([
    makeBlob(serializeLedger(r1, ledgerMaterials)),
    makeBlob(serializeLedger(r2, ledgerMaterials)),
  ], ledgerMaterials);
}

test("6 源文件校验、11 候选精确对齐与双 SHA-256 锚定", async () => {
  const { books } = verifyContentQuality(qualityInput);
  const trialData = await buildTrialDataset();
  assert.equal(materials.items.length, 150);
  assert.equal(new Set(materials.items.map(item => item.unit)).size, 15);
  assert.equal(
    materials.candidateSourceSha256,
    "8366c174ed9ccdf86e971fafd70c1ceeb1d18bea24d1a09c44086eed519d8d1e",
  );
  assert.equal(materials.ledgerMaterialsSha256, ledgerMaterials.materialsSha256);
  assert.equal(materials.trialMaterialsSha256, trialData.materialsSha256);
  assert.match(materials.materialsSha256, /^[0-9a-f]{64}$/);
  assert.notEqual(materials.materialsSha256, materials.ledgerMaterialsSha256);
  assert.equal((await readPatchPreviewMaterials()).materialsSha256, materials.materialsSha256);

  const rawWords = books.flatMap(book => book.words);
  for (const [i, item] of materials.items.entries()) {
    const word = rawWords[i];
    assert.equal(item.word, word.word);
    assert.equal(item.meaning, word.meaning);
    assert.equal(item.context, word.context);
    assert.equal(item.explanation, word.explanation);
    assert.equal(item.choices[item.answer], word.meaning);
    for (const [pos, origin] of choiceOrder(word.id).entries()) {
      assert.equal(item.choices[pos], word.choices[origin]);
    }
  }

  const candidateItems = materials.items.filter(item => item.candidate !== null);
  assert.equal(candidateItems.length, 11);
  for (const raw of qualityInput.candidates) {
    const item = materials.items.find(entry => entry.code === raw.code);
    assert.ok(item?.candidate);
    assert.equal(item.bookId, raw.bookId);
    assert.equal(item.wordId, raw.wordId);
    assert.deepEqual(item.candidate.original, raw.original);
    assert.deepEqual(item.candidate.proposed, raw.proposed);
    assert.equal(item.candidate.reason, raw.reason);
    assert.equal(item.candidate.proposedChoices[item.answer], raw.proposed.meaning);
    assert.equal(new Set(item.candidate.proposedChoices).size, 4);
  }
});

test("review-ledger 汇总 JSON 严格校验：接受真实汇总并拒绝异版、防共识篡改、重复键与超限文件", async () => {
  const validSummary = await buildSampleLedgerSummary();
  const text = JSON.stringify(validSummary, null, 2);
  const parsed = await readLedgerSummaryFile(makeBlob(text), materials);
  assert.ok(!parsed.error && parsed.data);
  assert.equal(parsed.data.summary.items.D05.hasConflict, true);
  assert.equal(parsed.data.summary.items.S23.hasRevise, true);

  const mutators: [string, (s: typeof validSummary) => void][] = [
    ["format", s => { (s as { format: string }).format = "lexi-review-ledger"; }],
    ["version", s => { (s as { schemaVersion: number }).schemaVersion = 2; }],
    ["materials", s => { s.materialsSha256 = "0".repeat(64); }],
    // Using 6-source materialsSha256 instead of 5-source ledgerMaterialsSha256 must also fail.
    ["materials", s => { s.materialsSha256 = materials.materialsSha256; }],
    ["empty", s => { s.files.included = 0; s.files.selected = 0; }],
    ["format", s => { Object.assign(s, { extra: 1 }); }],
    ["reviewerTag", s => { s.reviewerTags[0] = "bad\ntag"; }],
    ["entries", s => { delete (s.summary.items as Record<string, unknown>).W50; }],
    ["part", s => { s.summary.items.D05.parts.context.conflict = false; }], // forbid suppressing conflict
    ["summary", s => { s.summary.totals.conflictItems = 0; }],
    ["part", s => { s.summary.items.D05.parts.context.tags.push({ tag: "重复", count: 1 }, { tag: "重复", count: 1 }); }],
    ["part", s => { s.summary.items.D05.parts.second.notes[0].note = "x".repeat(limits.ledgerNote + 1); }],
  ];
  for (const [expected, mutate] of mutators) {
    const clone = structuredClone(validSummary);
    mutate(clone);
    assert.equal(validateLedgerSummaryData(clone, materials), expected);
    const res = await readLedgerSummaryFile(makeBlob(clone), materials);
    assert.equal(res.error, expected);
  }

  const dupTop = text.replace('"format":', '"format":"x","format":');
  const dupItem = text.replace('"D05":', '"D05":null,"D05":');
  const oversized = new Blob([new Uint8Array(limits.ledgerSummaryBytes + 1)]);
  let reads = 0;
  oversized.arrayBuffer = async () => { reads++; return new ArrayBuffer(0); };

  for (const [blob, expected] of [
    [new Blob(), "empty"],
    [new Blob([new Uint8Array([0xc0, 0xaf])]), "encoding"],
    [new Blob(["{bad"]), "json"],
    [new Blob([dupTop]), "format"],
    [new Blob([dupItem]), "format"],
    [oversized, "size"],
  ] as const) {
    const res = await readLedgerSummaryFile(blob, materials);
    assert.equal(res.error, expected);
  }
  assert.equal(reads, 0);
});

test("可选盲测汇总参考 lexi-trial-summary 严格校验", async () => {
  const trialData = await buildTrialDataset();
  const makeCell = (planned: number) => ({
    planned, selected: planned, single: planned, double: 0, singleHit: planned,
    doubleHit: 0, miss: 0, uncertain: 0, skipped: 0, unanswered: 0,
  });
  const emptyCell = () => makeCell(0);
  const items = Object.fromEntries(trialData.pairs.map((p, idx) => {
    const firstOrig = idx < 6 ? 1 : 0;
    const firstProp = 1 - firstOrig;
    return [p.code, {
      original: { first: makeCell(firstOrig), second: makeCell(1 - firstOrig) },
      proposed: { first: makeCell(firstProp), second: makeCell(1 - firstProp) },
    }];
  }));
  const validTrialSummary = {
    format: "lexi-trial-summary",
    schemaVersion: 1,
    materialsSha256: trialData.materialsSha256,
    files: { selected: 1, included: 1, duplicates: 0, rejected: 0 },
    issues: {},
    demo: {
      included: 0, duplicates: 0, complete: 0, partial: 0,
      totals: emptyCell(),
      byVersion: { original: { first: emptyCell(), second: emptyCell() }, proposed: { first: emptyCell(), second: emptyCell() } },
      items: Object.fromEntries(trialData.pairs.map(p => [p.code, {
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

  const ok = await readTrialSummaryFile(makeBlob(validTrialSummary), materials);
  assert.ok(!ok.error && ok.data);
  const badHash = await readTrialSummaryFile(makeBlob({ ...validTrialSummary, materialsSha256: "0".repeat(64) }), materials);
  assert.equal(badHash.error, "materials");
  const dup = await readTrialSummaryFile(makeBlob(JSON.stringify(validTrialSummary).replace('"D05":', '"D05":null,"D05":')), materials);
  assert.equal(dup.error, "format");
});

test("补丁草案 JSON 导出/回导严格校验与筛选、统计、词级对比", async () => {
  const summary = await buildSampleLedgerSummary();
  const draft = createEmptyPatchDraft(materials);
  const d05 = materials.items.find(i => i.code === "D05")!.candidate!.proposed;
  draft.drafts.D05 = {
    ...createEmptyDraftEntry(),
    decision: "adopt-candidate",
    context: d05.context,
    meaning: d05.meaning,
    explanation: d05.explanation,
    distractor1: d05.distractor1,
    distractor2: d05.distractor2,
    distractor3: d05.distractor3,
    note: "采纳 11 候选，二句保持不变\n待二轮审校确认",
  };
  draft.drafts.W10 = {
    ...createEmptyDraftEntry(),
    decision: "custom",
    context: "We had to reschedule Tuesday's client call to Thursday morning.",
    note: "=待核实公式符号保护",
  };

  const jsonText = serializePatchDraft(draft, materials);
  const reimported = await readPatchDraftFile(makeBlob(jsonText), materials);
  assert.ok(!reimported.error && reimported.data);
  assert.equal(reimported.data.format, PATCH_DRAFT_FORMAT);
  assert.equal(reimported.data.schemaVersion, 1);
  assert.equal(reimported.data.materialsSha256, materials.materialsSha256);
  assert.equal(reimported.data.ledgerMaterialsSha256, materials.ledgerMaterialsSha256);
  assert.deepEqual(reimported.data.drafts.D05, draft.drafts.D05);
  assert.deepEqual(reimported.data.drafts.W10, draft.drafts.W10);

  const mutators: [string, (d: ReturnType<typeof createEmptyPatchDraft>) => void][] = [
    ["format", d => { (d as { format: string }).format = "other"; }],
    ["version", d => { (d as { schemaVersion: number }).schemaVersion = 2; }],
    ["materials", d => { d.materialsSha256 = "0".repeat(64); }],
    ["materials", d => { d.ledgerMaterialsSha256 = "0".repeat(64); }],
    ["drafts", d => { d.drafts.W51 = createEmptyDraftEntry(); }],
    ["draftEntry", d => { d.drafts.D01 = { ...createEmptyDraftEntry(), decision: "adopt-candidate" }; }],
    ["draftEntry", d => { (d.drafts.D05 as { decision: string }).decision = "auto-apply"; }],
    ["draftEntry", d => { d.drafts.D05.context = "x".repeat(limits.context + 1); }],
    ["draftEntry", d => { d.drafts.D05.meaning = "x".repeat(limits.meaning + 1); }],
    ["draftEntry", d => { d.drafts.D05.explanation = "x".repeat(limits.explanation + 1); }],
    ["draftEntry", d => { d.drafts.D05.distractor1 = "x".repeat(limits.distractor1 + 1); }],
    ["draftEntry", d => { d.drafts.D05.context = "bad\nline"; }],
    ["draftEntry", d => { d.drafts.D05.note = "bad\tnote"; }],
    ["draftEntry", d => { d.drafts.D05.note = "bad\rnote"; }],
    ["draftEntry", d => { d.drafts.D05.note = "x".repeat(limits.note + 1); }],
    ["drafts", d => { Object.assign(d.drafts.D05, { extra: "1" }); }],
  ];
  for (const [expected, mutate] of mutators) {
    const clone = structuredClone(draft);
    mutate(clone);
    assert.equal(validatePatchDraftData(clone, materials), expected);
    const res = await readPatchDraftFile(makeBlob(clone), materials);
    assert.equal(res.error, expected);
  }

  const dupDraft = jsonText.replace('"D05":', '"D05":null,"D05":');
  assert.equal((await readPatchDraftFile(makeBlob(dupDraft), materials)).error, "format");

  // Stats & Filters
  const stats = computePreviewStats(materials, summary.summary, reimported.data.drafts);
  assert.equal(stats.totals.candidates, 11);
  assert.equal(stats.totals.conflict, 1);
  assert.equal(stats.totals.revise, 2);
  assert.equal(stats.totals.drafted, 2);
  assert.equal(stats.totals.needsFinal, 10); // 11 candidates + W10 uncertain = 12 flagged; D05 & W10 drafted -> 10 remaining

  const codesOf = (list: { code: string }[]) => list.map(i => i.code);
  assert.deepEqual(codesOf(filterPreviewItems(materials, summary.summary, reimported.data.drafts, { status: "conflict" })), ["D05"]);
  assert.deepEqual(codesOf(filterPreviewItems(materials, summary.summary, reimported.data.drafts, { status: "revise" })), ["D05", "S23"]);
  assert.equal(filterPreviewItems(materials, summary.summary, reimported.data.drafts, { status: "candidate" }).length, 11);
  assert.deepEqual(codesOf(filterPreviewItems(materials, summary.summary, reimported.data.drafts, { status: "drafted" })), ["D05", "W10"]);
  assert.deepEqual(codesOf(filterPreviewItems(materials, summary.summary, reimported.data.drafts, { query: "d5" })), ["D05"]);
  assert.deepEqual(codesOf(filterPreviewItems(materials, summary.summary, reimported.data.drafts, { query: "05" })), ["D05", "S05", "W05"]);
  assert.deepEqual(codesOf(filterPreviewItems(materials, summary.summary, reimported.data.drafts, { query: "流动" })), ["D09"]);
  assert.deepEqual(codesOf(filterPreviewItems(materials, summary.summary, reimported.data.drafts, { query: "W51" })), []);
  assert.equal(formatCodeRanges(materials.items), "D01–D50 / S01–S50 / W01–W50");

  const diff = diffTokens("thick blanket", "woollen blanket");
  assert.ok(diff.some(op => op.type === "del" && op.text.includes("thick")));
  assert.ok(diff.some(op => op.type === "ins" && op.text.includes("woollen")));
});

test("补丁草案 CSV 使用 RFC 4180 转义并对 = + - @ \\t \\r 前缀做安全转义", () => {
  for (const raw of ["=1+1", "+SUM(A1)", "-2+3", "@cmd", "\t=1", "\r=1", " =2"]) {
    const escaped = escapeCsvCell(raw);
    assert.ok(escaped.startsWith('"\''), raw + " 应前置单引号并引号包裹");
    const parsed = readDelimited("col\r\n" + escaped + "\r\n", ",");
    assert.equal(parsed[1].cells[0], "'" + raw);
  }
  assert.equal(escapeCsvCell('a, "b"'), '"a, ""b"""');

  const draft = createEmptyPatchDraft(materials);
  draft.drafts.D05 = {
    ...createEmptyDraftEntry(),
    decision: "custom",
    context: "=HYPERLINK(\"http://evil\",\"bad\")",
    second: "+1+1",
    meaning: "-负号",
    explanation: "@批注, \"测试\"",
    distractor1: "选项A",
    distractor2: "选项B",
    distractor3: "选项C",
    note: "多行\n说明",
  };
  const csv = serializePatchDraftCsv(draft, materials, null);
  const rows = readDelimited(csv, ",");
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0].cells, CSV_COLUMNS);
  assert.equal(rows[1].cells[0], "D05");
  assert.equal(rows[1].cells[9], '\'=HYPERLINK("http://evil","bad")');
  assert.equal(rows[1].cells[10], "'+1+1");
  assert.equal(rows[1].cells[11], "'-负号");
  assert.equal(rows[1].cells[12], '\'@批注, "测试"');
  assert.equal(rows[1].cells[16], "多行\n说明");
});

test("离线单文件满足严格 CSP、HTML 转义保护且零联网/零持久化接口", async () => {
  const html = await buildPatchPreviewHtml();
  assert.equal(html, await renderPatchPreviewHtml(materials));
  assert.match(html, /default-src 'none'/);
  assert.match(html, /connect-src 'none'/);
  assert.match(html, /img-src 'none'/);
  assert.match(html, /base-uri 'none'/);
  assert.match(html, /form-action 'none'/);
  for (const tag of ["script", "style"]) {
    const body = html.match(new RegExp("<" + tag + "[^>]*>([\\s\\S]*?)</" + tag + ">"))?.[1];
    assert.ok(body);
    const hash = createHash("sha256").update(body).digest("base64");
    assert.ok(html.includes(tag + "-src 'sha256-" + hash + "'"));
  }
  assert.doesNotMatch(
    html,
    /\b(?:src|href)=|https?:|fetch\(|serviceWorker|localStorage|sessionStorage|indexedDB|document\.cookie|\/api\//i,
  );

  const special = {
    ...materials,
    items: [{ ...materials.items[0], context: "</script><b>\n'&\" __STYLE__" }, ...materials.items.slice(1)],
  };
  const escapedHtml = await renderPatchPreviewHtml(special);
  assert.equal(escapedHtml.match(/<\/script>/g)?.length, 1);
  assert.ok(!escapedHtml.includes("</script><b>"));
});

test("生成器仅写入全新空私有临时根并拒绝符号链接、覆盖与非空目录", async t => {
  const root = await scratch(t);
  const sub = join(root, "lexi-content-patch-preview.123456");
  await mkdir(sub);
  await symlink(root, join(root, "link"));
  for (const bad of [".", "/tmp", "/tmp/lexi-review-ledger.123456", sub, root + "/link"]) {
    await assert.rejects(previewRoot(bad), /mktemp/);
  }
  await symlink(join(root, "untouched"), join(root, "content-patch-preview.html"));
  await assert.rejects(writePatchPreview(root), /空目录/);
  assert.deepEqual((await readdir(root)).sort(), ["content-patch-preview.html", "lexi-content-patch-preview.123456", "link"]);
});

test("并发生成只成功一次，文件权限为 0600，重试保留原文件", async t => {
  const root = await scratch(t);
  const attempts = await Promise.allSettled([writePatchPreview(root), writePatchPreview(root)]);
  assert.equal(attempts.filter(x => x.status === "fulfilled").length, 1);
  const out = join(root, "content-patch-preview.html");
  assert.equal((await stat(out)).mode & 0o777, 0o600);
  const before = await stat(out);
  await assert.rejects(writePatchPreview(root), /空目录/);
  assert.equal((await stat(out)).mtimeMs, before.mtimeMs);
  assert.equal(await readFile(out, "utf8"), await buildPatchPreviewHtml());
});

test("构建隔离扫描识别站点产物、public、候选正文与 Unicode 转义并仅忽略自身根路径元数据", async t => {
  const root = await scratch(t);
  const build = join(root, ".next");
  const dirs = [join(build, "static"), join(build, "server"), join(root, "public")];
  for (const dir of dirs) {
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, "safe.js"), "safe");
  }
  await writeFile(join(build, "BUILD_ID"), "fixture");
  const manifest = join(build, "required-server-files.json");
  const abs = await realpath(root);
  await writeFile(manifest, JSON.stringify({ root: abs, appDir: abs, repoRoot: abs, outputFileTracingRoot: abs }));
  assert.deepEqual(await verifyPatchPreviewIsolation(root), { id: "fixture", files: 5 });

  for (const target of [manifest, ...dirs.map(dir => join(dir, "safe.js"))]) {
    const prev = await readFile(target);
    await writeFile(target, "\\u4fee订补丁预览");
    await assert.rejects(verifyPatchPreviewIsolation(root), /补丁预览工具或候选材料标记/);
    await writeFile(target, prev);
  }
  await writeFile(join(dirs[2], "content-patch-preview.html"), "");
  await assert.rejects(verifyPatchPreviewIsolation(root), /补丁预览工具或候选材料标记/);
});
