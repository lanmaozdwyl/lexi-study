import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { buildSummaryHtml, verifySummaryIsolation, writeSummary } from "../scripts/build-trial-summary.mts";
import { buildTrialDataset } from "../scripts/build-content-trial.mts";
import { blankResponse, createPlan, resultFile } from "../tools/content-trial/core.js";
import { limits, summarizeBatch } from "../tools/trial-summary/core.js";

const materials = await buildTrialDataset();
const codes = ["D05", "D09", "D13", "D16", "D30", "D36", "D38", "D43", "D49", "S23", "S41"];
const syntheticNote = '合成夹具 "a:b" <img src=x> marker-private';
const batch = (files: Blob[], signal?: AbortSignal) => summarizeBatch(files, materials, createPlan, signal);
const file = (data: unknown) => new File([JSON.stringify(data)], "private-name.json");

// Synthetic protocol fixtures, never human opinions. Only the old exporter builds the rows.
function synthetic(kinds: string[], seed = 42, mode = "demo", includeNotes = false) {
  const plan = createPlan(seed, materials);
  const responses = plan.map(({ options, draft }, i) => {
    const kind = kinds[i];
    const target = options.indexOf(draft.meaning);
    const other = (target + 1) % 4;
    const selected = kind === "hit" ? [target] : kind === "both" ? [other, target] :
      kind === "miss" ? [other] : kind === "neither" ? [other, (target + 2) % 4] : [];
    return {
      ...blankResponse(), selected, status: selected.length ? "answered" : kind || "unanswered",
      opinion: syntheticNote,
    };
  });
  return resultFile({ mode, seed, plan, responses, materialsSha256: materials.materialsSha256 }, includeNotes);
}

const mixed = ["hit", "both", "miss", "neither", "cannot-judge", "skipped"];
const zero = {
  planned: 0, selected: 0, single: 0, double: 0,
  singleHit: 0, doubleHit: 0, miss: 0, uncertain: 0, skipped: 0, unanswered: 0,
};

test("synthetic partial has exact denominators and all six exclusive outcomes by item, slot and version", async () => {
  const { files, demo, review } = await batch([file(synthetic(mixed))]);
  assert.deepEqual(files, { selected: 1, included: 1, duplicates: 0, rejected: 0 });
  assert.deepEqual(review.totals, zero);
  assert.equal(demo.partial, 1);
  assert.equal(demo.complete, 0);
  assert.deepEqual(demo.totals, {
    planned: 22, selected: 4, single: 2, double: 2, singleHit: 1, doubleHit: 1,
    miss: 2, uncertain: 1, skipped: 1, unanswered: 16,
  });
  assert.deepEqual(Object.keys(demo.items), codes);
  assert.deepEqual(demo.items.D05.proposed.first, { ...zero, planned: 1, selected: 1, single: 1, singleHit: 1 });
  assert.deepEqual(demo.items.D05.original.second, { ...zero, planned: 1, unanswered: 1 });
  assert.deepEqual(demo.items.D05.original.first, zero);
  assert.deepEqual(demo.items.D05.proposed.second, zero);
  assert.deepEqual(demo.byVersion.original.first, {
    ...zero, planned: 6, selected: 1, double: 1, doubleHit: 1, uncertain: 1, unanswered: 4,
  });
  assert.deepEqual(demo.byVersion.proposed.first, {
    ...zero, planned: 5, selected: 3, single: 2, double: 1, singleHit: 1, miss: 2, skipped: 1, unanswered: 1,
  });
  assert.deepEqual(demo.byVersion.proposed.second, { ...zero, planned: 6, unanswered: 6 });
  assert.deepEqual(demo.byVersion.original.second, { ...zero, planned: 5, unanswered: 5 });
});

test("synthetic complete opposite seeds balance all 44 cells, review and demo stay separate", async () => {
  const { demo, review } = await batch([
    file(synthetic(Array(22).fill("hit"))), file(synthetic(Array(22).fill("both"), 43)),
    file(synthetic(Array(22).fill("cannot-judge"), 42, "review")),
  ]);
  assert.equal(demo.complete, 2);
  assert.equal(demo.partial, 0);
  assert.deepEqual(demo.totals, { ...zero, planned: 44, selected: 44, single: 22, double: 22, singleHit: 22, doubleHit: 22 });
  assert.deepEqual(review.totals, { ...zero, planned: 22, uncertain: 22 });
  for (const code of codes) {
    for (const version of ["original", "proposed"] as const) {
      for (const round of ["first", "second"] as const) {
        const cell = demo.items[code][version][round];
        assert.equal(cell.planned, 1);
        assert.equal(cell.singleHit + cell.doubleHit, 1);
        assert.equal(cell.selected, 1);
      }
    }
  }
});

test("only entire equal content is deduplicated, no note, seed, filename, option or per-file hash survives", async () => {
  const a = synthetic(mixed, 42, "demo", true);
  const b = synthetic(mixed, 42, "demo", true);
  b.responses[0].opinion = "changed private text";
  const rearranged = Object.fromEntries(Object.entries(a).reverse());
  const report = await batch([
    file(a), file(a), new Blob(["\uFEFF" + JSON.stringify(rearranged, null, 4)]), file(b),
    file(synthetic(["miss"])), file(synthetic(mixed)), file(synthetic(mixed, 43)),
    file(synthetic(mixed, 42, "review")), file(synthetic(mixed, 42, "review")),
  ]);
  assert.deepEqual(report.files, { selected: 9, included: 6, duplicates: 3, rejected: 0 });
  assert.deepEqual([report.demo.included, report.demo.duplicates, report.review.included, report.review.duplicates], [5, 2, 1, 1]);
  const text = JSON.stringify(report);
  assert.doesNotMatch(text, /private|seed|guess|clue|opinion|responses|selectedAnswers|<img|device|username|time|options/i);
  assert.equal(text.includes(a.responses[0].options[0]), false);
  assert.deepEqual(text.match(/[0-9a-f]{64}/g), [materials.materialsSha256]);
});

test("synthetic damage rejects whole files, including the very last row and forged classifications", async () => {
  const cases: [string, (value: ReturnType<typeof synthetic>) => void][] = [
    ["version", x => x.schemaVersion++],
    ["materials", x => x.materialsSha256 = "0".repeat(64)],
    ["format", x => x.format = "other"],
    ["format", x => x.mode = "teacher"],
    ["format", x => x.seed = -1],
    ["format", x => x.seed = 1.5],
    ["format", x => x.seed = 4294967296],
    ["format", x => Object.assign(x, { device: "private" })],
    ["format", x => x.includeNotes = true],
    ["format", x => Object.assign(x.responses[0], { guess: "private" })],
    ["plan", x => x.responses.pop()],
    ["plan", x => x.responses.reverse()],
    ["plan", x => x.responses[0].order++],
    ["plan", x => x.responses[21].code = "D05"],
    ["plan", x => x.responses[0].version = "original"],
    ["plan", x => x.responses[0].round = 2],
    ["plan", x => x.seed = 43],
    ["options", x => x.responses[0].options.reverse()],
    ["options", x => x.responses[21].options[2] = "fake"],
    ["answer", x => x.responses[0].selectedAnswers[0] = "fake"],
    ["answer", x => x.responses[0].selectedAnswers = []],
    ["answer", x => x.responses[0].targetIncluded = false],
    ["answer", x => x.responses[1].selectedAnswers.fill(x.responses[1].selectedAnswers[0])],
    ["answer", x => x.responses[1].selectedAnswers = x.responses[1].options.slice(0, 3)],
    ["answer", x => x.responses[4].targetIncluded = false],
    ["answer", x => x.responses[5].selectedAnswers = [x.responses[5].options[0]]],
    ["answer", x => x.responses[21].status = "constructor"],
    ["counts", x => x.counts.single++],
    ["counts", x => Object.assign(x.counts, { uncertain: "1" })],
    ["counts", x => Object.assign(x.counts, { extra: 1 })],
  ];
  for (const [error, change] of cases) {
    const broken = synthetic(mixed);
    change(broken);
    const report = await batch([file(broken)]);
    assert.deepEqual(report.issues, { [error]: 1 }, String(change));
    assert.deepEqual(report.demo.totals, zero);
  }
});

test("malformed, invalid UTF-8, duplicate members, empty, missing and unreadable are separate from misses", async () => {
  const good = synthetic(["cannot-judge"], 0xffffffff);
  const badNotes = synthetic(mixed, 0, "demo", true);
  badNotes.responses[0].opinion = "a".repeat(401);
  const unreadable = new Blob(["x"]);
  unreadable.arrayBuffer = async () => { throw new Error("private"); };
  const repeatedKey = JSON.stringify(good).replace("{", '{"mode":"review",');
  const report = await batch([
    new Blob([new Uint8Array([0xc0, 0xaf])]), new Blob(["{"]), new Blob(), new Blob(["\n "]),
    file(synthetic([])), file(synthetic(Array(22).fill("skipped"))), file(null), file(badNotes),
    file({ responses: [] }), new Blob([repeatedKey]), unreadable, file(good),
  ]);
  assert.deepEqual(report.issues, { encoding: 1, json: 1, empty: 4, format: 4, read: 1 });
  assert.deepEqual(report.files, { selected: 12, included: 1, duplicates: 0, rejected: 11 });
  assert.deepEqual(report.demo.totals, { ...zero, planned: 22, uncertain: 1, unanswered: 21 });
  assert.deepEqual((await batch([])).files, { selected: 0, included: 0, duplicates: 0, rejected: 0 });
});

test("size and count limits are enforced before reads, batch cancellation is honored", async () => {
  const oversized = new Blob([new Uint8Array(limits.each + 1)]);
  let reads = 0;
  oversized.arrayBuffer = async () => { reads++; throw new Error(); };
  assert.deepEqual((await batch([oversized])).issues, { size: 1 });
  await assert.rejects(batch(Array(limits.files + 1).fill(new Blob())), /files/);
  await assert.rejects(batch(Array(Math.ceil(limits.total / limits.each)).fill(oversized)), /total/);
  assert.equal(reads, 0);
  const controller = new AbortController();
  const slow = file(synthetic(mixed));
  const read = slow.arrayBuffer.bind(slow);
  slow.arrayBuffer = () => { controller.abort(); return read(); };
  await assert.rejects(batch([slow], controller.signal), { name: "AbortError" });
});

test("self-contained HTML is reproducible, excludes draft text and refuses overwrites and unsafe paths", async () => {
  const dir = await mkdtemp(join(tmpdir(), "lexi-trial-summary."));
  try {
    await assert.rejects(writeSummary("."), /绝对路径/);
    await assert.rejects(writeSummary(process.cwd()), /临时根/);
    const link = join(dir, "alias");
    await symlink(dir, link);
    await assert.rejects(writeSummary(link), /临时根/);
    const path = await writeSummary(dir);
    const html = await readFile(path, "utf8");
    assert.equal(html, await buildSummaryHtml());
    assert.match(html, /connect-src 'none'/);
    assert.match(html, /<input [^>]+type="file" multiple/);
    assert.doesNotMatch(html, /<script[^>]*\bsrc=|<link |fetch\(|localStorage|sessionStorage|indexedDB|serviceWorker|__MATERIALS__/i);
    for (const item of materials.pairs) {
      assert.ok(!html.includes(item.reason) && !html.includes(item.proposed.draft.context));
    }
    await assert.rejects(writeSummary(dir), { code: "EEXIST" });
    assert.equal(await readFile(path, "utf8"), html);
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("build scan requires a complete site and detects summary markers in public and generated files", async () => {
  const dir = await mkdtemp(join(tmpdir(), "lexi-trial-summary."));
  try {
    await assert.rejects(verifySummaryIsolation(dir), { code: "ENOENT" });
    for (const folder of [".next/static", ".next/server", "public"]) {
      await mkdir(join(dir, folder), { recursive: true });
    }
    for (const path of [".next/BUILD_ID", ".next/static/app.js", ".next/server/page.html", ".next/server/page.rsc", "public/sw.js"]) {
      await writeFile(join(dir, path), "fixture");
    }
    assert.equal((await verifySummaryIsolation(dir)).summaryFiles, 5);
    const root = await realpath(dir);
    const manifest = join(dir, ".next/required-server-files.json");
    await writeFile(manifest, JSON.stringify({ root, appDir: root, repoRoot: root, outputFileTracingRoot: root }));
    assert.equal((await verifySummaryIsolation(dir)).summaryFiles, 6);
    for (const [where, marker] of [
      [".next/static/app.js", "lexi-trial-summary"], [".next/server/page.rsc", "\\u76f2测结果汇总"],
      ["public/sw.js", materials.materialsSha256], [".next/manifest.json", "trial-summary.html"],
      [".next/required-server-files.json", JSON.stringify({ root, appDir: join(root, "tools/trial-summary") })],
    ]) {
      await writeFile(join(dir, where), marker);
      await assert.rejects(verifySummaryIsolation(dir), /汇总标记/);
      await writeFile(join(dir, where), "fixture");
    }
  } finally {
    await rm(dir, { recursive: true });
  }
});
