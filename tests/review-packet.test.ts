import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { buildPacketHtml, verifyPacketIsolation, writePacket } from "../scripts/build-review-packet.mts";
import { buildTrialDataset } from "../scripts/build-content-trial.mts";
import { blankResponse, createPlan, resultFile } from "../tools/content-trial/core.js";
import { summarizeBatch } from "../tools/trial-summary/core.js";
import { codes, digest, maxBytes, readSummary } from "../tools/review-packet/core.js";

const data = await buildTrialDataset();
const blob = (obj: unknown) => new Blob([JSON.stringify(obj)]);
const batch = (files: Blob[]) => summarizeBatch(files, data, createPlan, undefined);

// Protocol fixtures only. Produce the aggregate via both unmodified upstream tools.
function synthetic(seed: number, mode = "review", partial = false) {
  const plan = createPlan(seed, data);
  const responses = plan.map(({ options, draft }, i) => {
    const target = options.indexOf(draft.meaning);
    const other = (target + 1) % 4;
    const selected = i === 0 ? [other, target] : i === 1 ? [other, (target + 2) % 4] : [target];
    if (partial && i >= 2) return { ...blankResponse(), status:
      i === 2 ? "cannot-judge" : i === 3 ? "skipped" : "unanswered" };
    return { ...blankResponse(), status: "answered", selected };
  });
  return blob(resultFile({ mode, seed, plan, responses, materialsSha256: digest }, false));
}

const partial = synthetic(42, "review", true);
const demo = synthetic(43, "demo");
const mixed = await batch([demo, partial, partial, new Blob(["{"])]);
type Report = typeof mixed;
const read = (file: Blob) => readSummary(file, undefined);

test("original v1 aggregate, BOM, partial, duplicate and rejected inputs give only self-selected counts", async () => {
  assert.equal(data.materialsSha256, digest);
  assert.deepEqual(codes, data.pairs.map(p => p.code));
  assert.deepEqual(mixed.files, { selected: 4, included: 2, duplicates: 1, rejected: 1 });
  assert.deepEqual(mixed.issues, { json: 1 });
  const reversed = Object.fromEntries(Object.entries(mixed).reverse());
  const packet = await read(new Blob(["\uFEFF", JSON.stringify(reversed, null, 2)]));
  assert.deepEqual(packet, { included: 1, partial: 1, complete: 0, demoCount: 1, items: mixed.review.items });
  assert.equal(packet.items.D05.proposed.first.doubleHit, 1);
  assert.equal(packet.items.D05.original.second.unanswered, 1);
  assert.equal(packet.items.D49.original.first.miss, 1);
  assert.equal(packet.items.D49.original.first.double, 1);
});

test("empty review stays empty for all 11 pairs, empty demo works, no accepted files cannot be exported", async () => {
  const empty = await read(blob(await batch([demo])));
  assert.equal(empty.included, 0);
  assert.equal(empty.demoCount, 1);
  for (const code of codes) for (const version of ["original", "proposed"]) {
    const cell = empty.items[code][version];
    assert.equal(cell.first.planned + cell.second.planned, 0);
  }
  const full = await read(blob(await batch([synthetic(42), synthetic(43)])));
  assert.equal(full.complete, 2);
  assert.equal(full.demoCount, 0);
  assert.equal(full.items.D05.proposed.first.planned, 1);
  await assert.rejects(read(blob(await batch([]))), /empty/);
  await assert.rejects(read(blob(await batch([new Blob()]))), /empty/);
});

test("v1 limits allow 200 distinct files and padded UTF-8 at the byte cap, refuse larger before reading", async () => {
  const many = await batch(Array.from({ length: 200 }, (_, i) => synthetic(i, "review", i % 3 === 0)));
  const json = JSON.stringify(many, null, 2);
  assert.ok(Buffer.byteLength(json) < maxBytes);
  const padded = new Blob([json.padEnd(maxBytes)]);
  assert.equal((await read(padded)).included, 200);
  let reads = 0;
  const large = new Blob([padded, " "]);
  large.arrayBuffer = async () => { reads++; throw new Error(); };
  await assert.rejects(read(large), /size/);
  assert.equal(reads, 0);
});

test("raw, personal, corrupt, duplicate or rounded JSON never yields a checklist", async () => {
  const json = JSON.stringify(mixed);
  for (const bad of [partial, blob({ schemaVersion: 1, account: {}, exportedAt: "", progress: {}, revision: 0 }),
    blob(null), blob([]), new Blob(), new Blob(["{"]), new Blob([new Uint8Array([0xff]), json]),
    new Blob([json.replace("{", '{"schemaVersion":1,')]),
    new Blob([json.replace('"D05":', '"D\\u00305":null,"D05":')]),
    new Blob([json.replace('"miss":0', '"miss":1e-800')]),
    new Blob([json.replace('"schemaVersion":1', '"schemaVersion":1.0000000000000001')]),
  ]) await assert.rejects(read(bad));
  const failed = new Blob(["a"]);
  failed.arrayBuffer = async () => { throw new Error("private"); };
  await assert.rejects(read(failed), { message: "read" });
  failed.arrayBuffer = async () => new ArrayBuffer(0);
  await assert.rejects(read(failed), /read/);
  const controller = new AbortController();
  const slow = blob(mixed);
  const bytes = await slow.arrayBuffer();
  slow.arrayBuffer = async () => { controller.abort(); return bytes; };
  await assert.rejects(readSummary(slow, controller.signal), { name: "AbortError" });
});

test("schema and counts fail closed at every level including ignored demo cells", async () => {
  const changes: ((x: Report) => void)[] = [
    x => x.format = "other", x => x.schemaVersion++, x => x.materialsSha256 = "0".repeat(64),
    x => Object.assign(x, { opinion: "private" }), x => Reflect.deleteProperty(x, "demo"),
    x => Object.assign(x.files, { mode: "demo" }), x => x.files.selected++, x => x.files.duplicates++,
    x => { x.files.selected = 201; x.files.rejected = 198; x.issues = { json: 198 }; },
    x => { x.files.selected = 67; x.files.rejected = 64; x.issues = { size: 64 }; },
    x => x.issues = { unknown: 1 }, x => x.issues = { json: 0, size: 1 }, x => x.issues = {},
    x => x.issues = { read: 2 }, x => x.issues = { read: "1" }, x => x.issues = { constructor: 1 },
    x => x.review.duplicates++, x => x.demo.complete--, x => x.review.partial++,
    x => { x.review.partial = 0; x.review.complete = 1; },
    x => { x.demo.partial = 1; x.demo.complete = 0; },
    x => Object.assign(x.demo, { extra: 0 }), x => Reflect.deleteProperty(x.review.items, "D05"),
    x => Object.assign(x.demo.items, { D06: x.demo.items.D05 }),
    x => Reflect.deleteProperty(x.review.items.D05, "original"),
    x => Reflect.deleteProperty(x.demo.items.S41.proposed, "second"),
    x => Object.assign(x.review.items.D05.original, { third: {} }),
    x => Object.assign(x.review.byVersion.original.first, { text: "private" }),
    x => Object.assign(x.demo.items.S41.proposed.second, { device: 0 }),
    x => Reflect.deleteProperty(x.review.totals, "doubleHit"),
    x => x.review.items.D05.proposed.first.planned++, x => x.demo.totals.selected--,
    x => x.review.items.D05.proposed.first.singleHit++, x => x.review.items.D05.proposed.first.doubleHit--,
    x => x.demo.items.S41.original.first.skipped = -1, x => x.demo.byVersion.original.first.miss = 0.5,
    x => Object.assign(x.review.totals, { uncertain: "1" }),
    x => x.review.totals.miss = Number.MAX_SAFE_INTEGER + 1,
    x => x.review.items.D05.original.first = x.review.items.D05.original.second,
    x => { x.review.items.D05.original.second.skipped++; x.review.items.D05.original.second.unanswered--; },
    x => { x.review.byVersion.original.second.skipped++; x.review.byVersion.original.second.unanswered--; },
    x => { x.review.totals.skipped++; x.review.totals.unanswered--; },
  ];
  for (const change of changes) {
    const value = structuredClone(mixed);
    change(value);
    await assert.rejects(read(blob(value)), String(change));
  }
});

test("internally consistent cells cannot hide a broken crossover or impossible 5/6 assignment", async () => {
  const good = await batch([synthetic(42), synthetic(43)]);
  const swap = structuredClone(good);
  // Reassign two second-round cells between codes while keeping version sums unchanged.
  const pair = swap.review.items.D05;
  const second = pair.original.second;
  const other = swap.review.items.S41.original.second;
  for (const key of Object.keys(second)) {
    other[key] += second[key];
    second[key] = 0;
  }
  await assert.rejects(read(blob(swap)), /counts/);
  const skew = structuredClone(good);
  for (const code of codes) {
    const item = skew.review.items[code];
    for (const [from, to] of [["original", "proposed"], ["proposed", "original"]] as const) {
      const round = from === "original" ? "first" : "second";
      const source = item[from][round];
      for (const key of Object.keys(source) as (keyof typeof skew.review.totals)[]) {
        item[to][round][key] += source[key];
        skew.review.byVersion[to][round][key] += source[key];
        skew.review.byVersion[from][round][key] -= source[key];
        source[key] = 0;
      }
    }
  }
  await assert.rejects(read(blob(skew)), /counts/);
});

test("gaps across opposite rounds cannot require seven same-version first slots in one partial file", async () => {
  const report = await batch([synthetic(42), synthetic(43)]);
  const group = report.review;
  group.complete = group.partial = 1;
  // Four original-first gaps and three different proposed-second gaps sum
  // correctly in each table, but require at least seven original-first slots.
  for (const [i, code] of codes.slice(0, 7).entries()) {
    const version = i < 4 ? "original" : "proposed";
    const round = i < 4 ? "first" : "second";
    const target = group.items[code][version][round];
    assert.equal(target.selected, 1);
    for (const key of ["single", "singleHit", "double", "doubleHit", "selected", "miss"] as const) {
      group.totals[key] -= target[key];
      group.byVersion[version][round][key] -= target[key];
      target[key] = 0;
    }
    for (const cell of [target, group.byVersion[version][round], group.totals]) cell.skipped++;
    if (i === 5) assert.equal((await read(blob(report))).partial, 1);
  }
  await assert.rejects(read(blob(report)), /counts/);
});

test("single-file generator pins materials, contains no prompts, writes once in its own temporary root only", async () => {
  const dir = await mkdtemp("/tmp/lexi-review-packet.");
  try {
    await assert.rejects(writePacket("."), /绝对路径/);
    await assert.rejects(writePacket(process.cwd()), /临时根/);
    const alias = join(dir, "alias");
    await symlink(dir, alias);
    await assert.rejects(writePacket(alias), /临时根/);
    const nested = join(dir, "lexi-review-packet.nested");
    await mkdir(nested);
    await assert.rejects(writePacket(nested), /临时根/);
    const file = await writePacket(dir);
    const html = await readFile(file, "utf8");
    assert.equal(html, await buildPacketHtml());
    assert.match(html, /connect-src 'none'/);
    assert.match(html, /script-src 'sha256-/);
    assert.match(html, /@media print/);
    assert.match(html, /type="file"/);
    assert.doesNotMatch(html, /multiple|__SCRIPT|__STYLE|<script[^>]*src=|<link |fetch\(|localStorage|sessionStorage|indexedDB|serviceWorker|window\.open|innerHTML|textarea|contenteditable/i);
    for (const item of data.pairs) {
      for (const text of [item.reason, item.original.draft.context, item.proposed.draft.context,
        item.original.draft.explanation, item.proposed.draft.explanation]) assert.ok(!html.includes(text));
    }
    await assert.rejects(writePacket(dir), { code: "EEXIST" });
    assert.equal(await readFile(file, "utf8"), html);
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("site scan requires build evidence, detects packet assets, escaped text and nested paths", async () => {
  const dir = await mkdtemp("/tmp/lexi-review-packet.");
  try {
    await assert.rejects(verifyPacketIsolation(dir), { code: "ENOENT" });
    for (const folder of ["public", ".next/static", ".next/server"]) {
      await mkdir(join(dir, folder), { recursive: true });
    }
    const root = await realpath(dir);
    const manifest = ".next/required-server-files.json";
    for (const part of [".next/BUILD_ID", "public/sw.js", ".next/static/app.js", ".next/server/page.html", ".next/server/page.rsc"]) {
      await writeFile(join(dir, part), "fixture");
    }
    await writeFile(join(dir, manifest), JSON.stringify({ root, appDir: root }));
    assert.equal((await verifyPacketIsolation(dir)).packetFiles, 6);
    for (const [part, value] of [
      ["public/sw.js", "/review-packet.html"], [".next/server/page.rsc", "\\u76f2测审校清单"],
      [".next/static/app.js", "startPacket("], [manifest, JSON.stringify({ root, appDir: join(root, "tools/review-packet") })],
      ["public/review-packet.html", "fixture"],
    ]) {
      await writeFile(join(dir, part), value);
      await assert.rejects(verifyPacketIsolation(dir), /审校清单标记/);
      await writeFile(join(dir, part), "fixture");
    }
  } finally {
    await rm(dir, { recursive: true });
  }
});
