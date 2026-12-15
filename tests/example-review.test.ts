import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import {
  buildExampleHtml, renderWorksheet, reviewRoot, verifyExampleIsolation, writeExampleReview,
} from "../scripts/build-example-review.mts";
import { secondExample } from "../lib/second-example.ts";
import { loadQualityInputs, verifyContentQuality } from "../scripts/verify-content-quality.mts";
import { pairExamples, readSources } from "../tools/example-review/data.mts";

const input = await readSources();
const rows = pairExamples(input);

test("D/S/W 各 50 题按 CSV 行号逐字对应正式题和站内第二句，排除 11 份改稿", async () => {
  const quality = await loadQualityInputs();
  const { books } = verifyContentQuality(quality);
  assert.equal(rows.length, 150);
  assert.equal(new Set(rows.flatMap(row => [row.context, row.second])).size, 300);
  for (const [i, book] of books.entries()) {
    const slice = rows.slice(50 * i, 50 * (i + 1));
    assert.equal(new Set(slice.map(row => row.unit)).size, 5);
    for (const [j, item] of book.words.entries()) {
      const row = slice[j];
      assert.equal(row.code, "DSW"[i] + String(j + 1).padStart(2, "0"));
      assert.equal(row.line, j + 2);
      assert.equal(row.file, ["daily-life-50.csv", "study-campus-50.csv", "workplace-50.csv"][i]);
      assert.equal(row.title, ["日常生活", "学习与校园", "职场沟通"][i]);
      for (const field of ["word", "meaning", "unit", "context"] as const) assert.equal(row[field], item[field]);
      assert.equal(row.second, secondExample(book.id, item));
    }
  }
  for (const { code, original, proposed } of quality.candidates) {
    assert.equal(rows.find(row => row.code === code)?.context, original.context);
    assert.ok(rows.every(row => ![row.context, row.second].includes(proposed.context)));
  }
});

test("补句与书目乱序仍按文件和 ID 关联", () => {
  const copy = structuredClone(input);
  copy.books.reverse();
  for (const group of copy.groups.reverse()) group.examples.reverse();
  assert.deepEqual(pairExamples(copy), rows);
});

function reject(change: (copy: typeof input) => void, error: RegExp) {
  const copy = structuredClone(input);
  change(copy);
  assert.throws(() => pairExamples(copy), error);
}

test("拒绝重复书号、缺补句、重号、跨书和错行", () => {
  reject(({ groups }) => { groups[0] = groups[1]; }, /书号重复/);
  reject(({ groups }) => groups[2].examples.pop(), /50 条/);
  reject(({ groups }) => { groups[1].examples[0] = groups[1].examples[1]; }, /编号重复/);
  reject(({ groups }) => { groups[2].examples[0].wordId = groups[0].examples[0].wordId; }, /W01/);
  reject(({ books }) => books[1].words.reverse(), /S01/);
});

test("拒绝拼写不符、语境错配、重复语境和重复目标词", () => {
  reject(({ groups }) => { groups[0].examples[0].word = "Kettle"; }, /D01/);
  reject(({ groups }) => { groups[1].examples[49].context = groups[0].examples[0].context; }, /S50/);
  reject(({ books, groups }) => { groups[2].examples[49].context = books[2].words[49].context; }, /W50 语境重复/);
  reject(({ groups }) => { groups[0].examples[0].context = "Kettle or kettle?"; }, /D01/);
});

async function scratch(t: TestContext) {
  const root = await mkdtemp("/tmp/lexi-example-review.");
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

test("单文件可重建，样式和脚本哈希匹配，不带候选、站点、网络或存储", async () => {
  const html = await buildExampleHtml();
  assert.equal(html, await renderWorksheet(rows));
  assert.match(html, /default-src 'none'/);
  assert.match(html, /connect-src 'none'/);
  for (const tag of ["script", "style"]) {
    const body = html.match(new RegExp("<" + tag + "[^>]*>([\\s\\S]*?)</" + tag + ">"))?.[1];
    assert.ok(body);
    const hash = createHash("sha256").update(body).digest("base64");
    assert.ok(html.includes(tag + "-src 'sha256-" + hash + "'"));
  }
  assert.doesNotMatch(html, /\b(?:src|href)=|https?:|fetch\(|serviceWorker|localStorage|sessionStorage|indexedDB|document\.cookie|\/api\//i);
  for (const { proposed, reason } of (await loadQualityInputs()).candidates) {
    for (const field of [proposed.context, proposed.explanation, reason]) assert.ok(!html.includes(field));
  }
});

test("引号、换行和尖括号保持文本，不能提前结束脚本或替换模板", async () => {
  const special = { ...rows[0], meaning: "</script><b>\n'&\" __STYLE__" };
  const html = await renderWorksheet([special]);
  assert.equal(html.match(/<\/script>/g)?.length, 1);
  assert.ok(!html.includes("</script><b>"));
  const embedded = html.match(/startExampleReview\((\[.*\])\);/)?.[1];
  assert.ok(embedded);
  assert.deepEqual(JSON.parse(embedded), [special]);
});

test("只允许全新私有临时根，排除错前缀、相对、嵌套、链接和非空目录", async t => {
  const root = await scratch(t);
  const sub = join(root, "lexi-example-review.123456");
  await mkdir(sub);
  await symlink(root, join(root, "link"));
  for (const path of [".", "/tmp", "/tmp/lexi-review-packet.123456", sub, root + "/../" + root.split("/").at(-1),
    root + "/link"]) await assert.rejects(reviewRoot(path), /mktemp/);
  await symlink(join(root, "untouched"), join(root, "example-review.html"));
  await assert.rejects(writeExampleReview(root), /空目录/);
  assert.deepEqual((await readdir(root)).sort(), ["example-review.html", "lexi-example-review.123456", "link"]);
});

test("并发生成只成功一次，重试保留原文件和权限", async t => {
  const root = await scratch(t);
  const attempts = await Promise.allSettled([writeExampleReview(root), writeExampleReview(root)]);
  assert.equal(attempts.filter(x => x.status === "fulfilled").length, 1);
  const path = join(root, "example-review.html");
  assert.equal((await stat(path)).mode & 0o777, 0o600);
  const before = await stat(path);
  await assert.rejects(writeExampleReview(root), /空目录/);
  assert.equal((await stat(path)).mtimeMs, before.mtimeMs);
  assert.equal(await readFile(path, "utf8"), await buildExampleHtml());
});

test("扫描四处站点产物，仅忽略 Next 根路径元数据，识别文件名与 Unicode 转义", async t => {
  const root = await scratch(t);
  const build = join(root, ".next");
  const locations = [join(build, "static"), join(build, "server"), join(root, "public")];
  for (const dir of locations) {
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, "safe.js"), "safe");
  }
  await writeFile(join(build, "BUILD_ID"), "fixture");
  const manifest = join(build, "required-server-files.json");
  const absolute = await realpath(root);
  await writeFile(manifest, JSON.stringify({ appDir: absolute }));
  assert.deepEqual(await verifyExampleIsolation(root), { id: "fixture", files: 5 });
  for (const file of [manifest, ...locations.map(dir => join(dir, "safe.js"))]) {
    const previous = await readFile(file);
    await writeFile(file, "\\u7b2c二例句审校");
    await assert.rejects(verifyExampleIsolation(root), /工作表标记/);
    await writeFile(file, previous);
  }
  await writeFile(join(locations[2], "example-review.html"), "");
  await assert.rejects(verifyExampleIsolation(root), /工作表标记/);
});
