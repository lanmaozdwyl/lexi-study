import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { choiceOrder } from "../public/offline-store.js";
import {
  buildLedgerHtml, renderLedgerHtml, reviewRoot, verifyLedgerIsolation, writeReviewLedger,
} from "../scripts/build-review-ledger.mts";
import { loadQualityInputs, verifyContentQuality } from "../scripts/verify-content-quality.mts";
import {
  FORMAT, PARTS, SUMMARY_FORMAT, aggregateLedgers, createEmptyDraft, filterLedgerItems,
  formatCodeRanges, limits, readLedgerFile, serializeLedger, summarizeLedgers, validateLedgerData,
} from "../tools/review-ledger/core.js";
import { readLedgerMaterials } from "../tools/review-ledger/data.mts";

const qualityInput = await loadQualityInputs();
const materials = await readLedgerMaterials();

async function scratch(t: TestContext) {
  const root = await mkdtemp("/tmp/lexi-review-ledger.");
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

function makeBlob(value: unknown, name = "synthetic.json") {
  return new File([typeof value === "string" ? value : JSON.stringify(value)], name, {
    type: "application/json",
  });
}

test("三册 150 词、300 句、600 选项与正式来源一致，生成确定性摘要并排除 11 份候选", async () => {
  const { books } = verifyContentQuality(qualityInput);
  assert.equal(materials.items.length, 150);
  assert.equal(new Set(materials.items.map(item => item.unit)).size, 15);
  assert.match(materials.materialsSha256, /^[0-9a-f]{64}$/);
  assert.equal((await readLedgerMaterials()).materialsSha256, materials.materialsSha256);

  const rawWords = books.flatMap(book => book.words);
  assert.ok(materials.items.some((item, i) => item.answer !== rawWords[i].answerIndex));
  for (const [i, item] of materials.items.entries()) {
    const bookIndex = Math.floor(i / 50);
    const word = rawWords[i];
    assert.equal(item.code, "DSW"[bookIndex] + String((i % 50) + 1).padStart(2, "0"));
    assert.equal(item.line, (i % 50) + 2);
    assert.equal(item.word, word.word);
    assert.equal(item.context, word.context);
    assert.equal(item.meaning, word.meaning);
    assert.equal(item.explanation, word.explanation);
    assert.equal(item.choices[item.answer], word.meaning);
    assert.equal(new Set(item.choices).size, 4);
    for (const [pos, origin] of choiceOrder(word.id).entries()) {
      assert.equal(item.choices[pos], word.choices[origin]);
    }
  }

  for (const candidate of qualityInput.candidates) {
    const row = materials.items.find(item => item.code === candidate.code);
    assert.ok(row);
    assert.equal(row.context, candidate.original.context);
    assert.notEqual(row.context, candidate.proposed.context);
    assert.ok(!materials.items.some(item => item.context === candidate.proposed.context));
  }
});

test("规范 JSON 校验拒绝缺字段、错状态、越界标记/批注、重复键、损坏 UTF-8 与超限文件", async () => {
  const valid = createEmptyDraft(materials, "R-alpha");
  valid.entries.D01.context = { status: "approved", tags: ["线索不足"], note: "第一行\n第二行 <img src=x>" };
  valid.entries.D01.second = { status: "revise", tags: ["词义偏移"], note: "需改写" };
  valid.entries.D01.choices = { status: "uncertain", tags: [], note: "" };

  const text = serializeLedger(valid, materials);
  const parsed = await readLedgerFile(makeBlob(text), materials);
  assert.ok(!parsed.error && parsed.data && parsed.key);
  assert.deepEqual(PARTS, ["context", "second", "choices"]);
  assert.equal(parsed.data.format, FORMAT);
  assert.equal(parsed.data.schemaVersion, 1);

  const mutators: [string, (draft: ReturnType<typeof createEmptyDraft>) => void][] = [
    ["format", d => { (d as { format: string }).format = SUMMARY_FORMAT; }],
    ["version", d => { (d as { schemaVersion: number }).schemaVersion = 2; }],
    ["materials", d => { d.materialsSha256 = "0".repeat(64); }],
    ["reviewerTag", d => { d.reviewerTag = ""; }],
    ["reviewerTag", d => { d.reviewerTag = " a "; }],
    ["reviewerTag", d => { d.reviewerTag = "x".repeat(limits.reviewerTag + 1); }],
    ["reviewerTag", d => { d.reviewerTag = "a\nb"; }],
    ["format", d => { Object.assign(d, { extra: 1 }); }],
    ["entries", d => { delete (d.entries as Record<string, unknown>).W50; }],
    ["entries", d => { delete (d.entries.D01 as Record<string, unknown>).choices; }],
    ["part", d => { (d.entries.D01.context as { status: string }).status = "consensus"; }],
    ["part", d => { d.entries.D01.context.tags = Array.from({ length: 7 }, (_, i) => "t" + i); }],
    ["part", d => { d.entries.D01.context.tags = ["重复", "重复"]; }],
    ["part", d => { d.entries.D01.context.tags = ["x".repeat(limits.tagLength + 1)]; }],
    ["part", d => { d.entries.D01.context.tags = ["bad\nline"]; }],
    ["part", d => { d.entries.D01.context.note = "x".repeat(limits.noteLength + 1); }],
    ["part", d => { d.entries.D01.context.note = "bad\rnote"; }],
    ["part", d => { Object.assign(d.entries.D01.context, { score: 1 }); }],
  ];
  for (const [expected, mutate] of mutators) {
    const clone = structuredClone(valid);
    mutate(clone);
    assert.equal(validateLedgerData(clone, materials), expected);
    const res = await readLedgerFile(makeBlob(clone), materials);
    assert.equal(res.error, expected);
  }

  const dupTop = text.replace('"format":', '"format":"x","format":');
  const dupEntry = text.replace('"D05":', '"D05":null,"D05":');
  const dupPart = text.replace('"status":', '"status":"pending","status":');
  const unreadable = new Blob(["x"]);
  unreadable.arrayBuffer = async () => { throw new Error("io"); };
  const oversized = new Blob([new Uint8Array(limits.each + 1)]);
  let oversizedReads = 0;
  oversized.arrayBuffer = async () => { oversizedReads++; return new ArrayBuffer(0); };

  const report = await summarizeLedgers([
    new Blob(),
    new Blob(["  \n "]),
    new Blob([new Uint8Array([0xc0, 0xaf])]),
    new Blob(["{bad"]),
    new Blob([dupTop]),
    new Blob([dupEntry]),
    new Blob([dupPart]),
    unreadable,
    oversized,
  ], materials);
  assert.equal(oversizedReads, 0);
  assert.deepEqual(report.files, { selected: 9, included: 0, duplicates: 0, rejected: 9 });
  assert.deepEqual(report.issues, { empty: 2, encoding: 1, json: 1, format: 3, read: 1, size: 1 });
});

test("去重严格基于内容、禁止按标签合并身份、显式标出分歧且不捏造共识", async () => {
  const a = createEmptyDraft(materials, "tag-A");
  a.entries.D01.context = { status: "approved", tags: ["清晰"], note: "A 认为清晰" };
  a.entries.D01.second = { status: "revise", tags: ["词义偏移"], note: "A 建议修改二句" };
  a.entries.S05.choices = { status: "revise", tags: ["干扰项也成立"], note: "A 标修订" };

  // Same reviewerTag as `a`, DIFFERENT entries -> MUST NOT deduplicate or collapse identity.
  const a2 = createEmptyDraft(materials, "tag-A");
  a2.entries.D01.context = { status: "approved", tags: [], note: "" };
  a2.entries.W10.context = { status: "approved", tags: [], note: "" };

  // Minority "revise" against 2 "approved" -> MUST flag explicit conflict, NEVER majority-vote consensus!
  const b = createEmptyDraft(materials, "tag-B");
  b.entries.D01.context = { status: "revise", tags: ["双解歧义"], note: "B 标需修订" };
  b.entries.D01.second = { status: "revise", tags: ["词义偏移"], note: "B 也标需修订" };
  b.entries.D02.context = { status: "uncertain", tags: [], note: "仅 1 份存疑，其余待审" };

  // Exact same canonical content as `a`, different whitespace / BOM / key order -> deduplicated.
  const reordered = Object.fromEntries(Object.entries(a).reverse());
  const duplicateBlob = new Blob(["\uFEFF" + JSON.stringify(reordered)]);

  const report = await summarizeLedgers([makeBlob(a), duplicateBlob, makeBlob(a2), makeBlob(b)], materials);
  assert.deepEqual(report.files, { selected: 4, included: 3, duplicates: 1, rejected: 0 });
  assert.deepEqual(report.reviewerTags, ["tag-A", "tag-A", "tag-B"]);

  const sum = report.summary;
  assert.equal(sum.included, 3);
  assert.equal(sum.totals.partsTotal, 1350);
  assert.equal(sum.totals.approved, 3); // D01.context x2 + W10.context x1
  assert.equal(sum.totals.revise, 4);   // D01.context x1 + D01.second x2 + S05.choices x1
  assert.equal(sum.totals.uncertain, 1); // D02.context x1
  assert.equal(sum.totals.reviewed, 8);
  assert.equal(sum.totals.pending, 1342);
  assert.equal(sum.totals.conflictItems, 1); // only D01
  assert.equal(sum.totals.conflictParts, 1); // D01.context only

  assert.equal(sum.items.D01.hasConflict, true);
  assert.equal(sum.items.D01.parts.context.conflict, true);
  assert.deepEqual(sum.items.D01.parts.context.counts, { pending: 0, approved: 2, revise: 1, uncertain: 0 });
  assert.equal(sum.items.D01.parts.second.conflict, false);
  assert.deepEqual(sum.items.D01.parts.second.counts, { pending: 1, approved: 0, revise: 2, uncertain: 0 });
  assert.equal(sum.items.D02.hasConflict, false); // approved/pending or uncertain/pending is partial, not conflict

  assert.equal(
    sum.byBook.D.reviewed + sum.byBook.S.reviewed + sum.byBook.W.reviewed,
    sum.totals.reviewed,
  );
  assert.equal(
    sum.byTopic.reduce((acc: number, topic: { reviewed: number }) => acc + topic.reviewed, 0),
    sum.totals.reviewed,
  );

  // Filter checks
  const codesOf = (list: { code: string }[]) => list.map(item => item.code);
  assert.deepEqual(codesOf(filterLedgerItems(materials, sum, { conflict: "conflict" })), ["D01"]);
  assert.deepEqual(codesOf(filterLedgerItems(materials, sum, { conflict: "revise-or-conflict" })), ["D01", "S05"]);
  assert.deepEqual(codesOf(filterLedgerItems(materials, sum, { conflict: "actionable" })), ["D01", "D02", "S05"]);
  assert.deepEqual(codesOf(filterLedgerItems(materials, sum, { code: "d1" })), ["D01"]);
  assert.deepEqual(codesOf(filterLedgerItems(materials, sum, { code: "5" })), ["D05", "S05", "W05"]);
  assert.equal(formatCodeRanges(filterLedgerItems(materials, sum, {})), "D01–D50 / S01–S50 / W01–W50");

  // Batch limits checked before reading
  await assert.rejects(summarizeLedgers(Array(limits.files + 1).fill(new Blob()), materials), /files/);
  await assert.rejects(
    summarizeLedgers(Array(Math.ceil(limits.total / limits.each) + 1).fill(new Blob([new Uint8Array(limits.each)])), materials),
    /total/,
  );
  const controller = new AbortController();
  const slow = makeBlob(a);
  const orig = slow.arrayBuffer.bind(slow);
  slow.arrayBuffer = () => { controller.abort(); return orig(); };
  await assert.rejects(summarizeLedgers([slow], materials, controller.signal), { name: "AbortError" });
  void aggregateLedgers;
});

test("离线单文件满足严格 CSP、转义保护且排除 11 份候选与联网/持久化接口", async () => {
  const html = await buildLedgerHtml();
  assert.equal(html, await renderLedgerHtml(materials));
  assert.match(html, /default-src 'none'/);
  assert.match(html, /connect-src 'none'/);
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
  for (const { proposed, reason } of qualityInput.candidates) {
    for (const field of [proposed.context, proposed.explanation, reason]) {
      assert.ok(!html.includes(field));
    }
  }

  const special = {
    ...materials,
    items: [{ ...materials.items[0], context: "</script><b>\n'&\" __STYLE__" }, ...materials.items.slice(1)],
  };
  const escapedHtml = await renderLedgerHtml(special);
  assert.equal(escapedHtml.match(/<\/script>/g)?.length, 1);
  assert.ok(!escapedHtml.includes("</script><b>"));
});

test("生成器仅写入全新空私有临时根并拒绝符号链接与覆盖", async t => {
  const root = await scratch(t);
  const sub = join(root, "lexi-review-ledger.123456");
  await mkdir(sub);
  await symlink(root, join(root, "link"));
  for (const bad of [".", "/tmp", "/tmp/lexi-choice-review.123456", sub, root + "/link"]) {
    await assert.rejects(reviewRoot(bad), /mktemp/);
  }
  await symlink(join(root, "untouched"), join(root, "review-ledger.html"));
  await assert.rejects(writeReviewLedger(root), /空目录/);
  assert.deepEqual((await readdir(root)).sort(), ["lexi-review-ledger.123456", "link", "review-ledger.html"]);
});

test("并发生成只成功一次，重试保留原文件和权限", async t => {
  const root = await scratch(t);
  const attempts = await Promise.allSettled([writeReviewLedger(root), writeReviewLedger(root)]);
  assert.equal(attempts.filter(x => x.status === "fulfilled").length, 1);
  const out = join(root, "review-ledger.html");
  assert.equal((await stat(out)).mode & 0o777, 0o600);
  const before = await stat(out);
  await assert.rejects(writeReviewLedger(root), /空目录/);
  assert.equal((await stat(out)).mtimeMs, before.mtimeMs);
  assert.equal(await readFile(out, "utf8"), await buildLedgerHtml());
});

test("构建隔离扫描识别站点产物、public 与 Unicode 转义并仅忽略自身根路径元数据", async t => {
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
  assert.deepEqual(await verifyLedgerIsolation(root), { id: "fixture", files: 5 });

  for (const target of [manifest, ...dirs.map(dir => join(dir, "safe.js"))]) {
    const prev = await readFile(target);
    await writeFile(target, "\\u4eba工审校记录汇总");
    await assert.rejects(verifyLedgerIsolation(root), /审校汇总工具标记/);
    await writeFile(target, prev);
  }
  await writeFile(join(dirs[2], "review-ledger.html"), "");
  await assert.rejects(verifyLedgerIsolation(root), /审校汇总工具标记/);
});
