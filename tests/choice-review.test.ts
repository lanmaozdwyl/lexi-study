import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import {
  buildChoiceHtml, renderWorksheet, reviewRoot, verifyChoiceIsolation, writeChoiceReview,
} from "../scripts/build-choice-review.mts";
import { choiceOrder } from "../public/offline-store.js";
import { loadQualityInputs, verifyContentQuality } from "../scripts/verify-content-quality.mts";
import { readChoices } from "../tools/choice-review/data.mts";

const input = await loadQualityInputs();
const rows = await readChoices();

test("三册 150 个原题按文件、主题和 CSV 行号对应，排除 11 个候选", () => {
  const { books } = verifyContentQuality(input);
  assert.equal(rows.length, 150);
  assert.equal(new Set(rows.map(row => row.unit)).size, 15);
  for (const [i, row] of rows.entries()) {
    const book = Math.floor(i / 50);
    assert.equal(row.code, "DSW"[book] + String(i % 50 + 1).padStart(2, "0"));
    assert.equal(row.file, ["daily-life-50.csv", "study-campus-50.csv", "workplace-50.csv"][book]);
    assert.equal(row.line, i % 50 + 2);
    assert.equal(row.title, ["日常生活", "学习与校园", "职场沟通"][book]);
    const original = books[book].words[i % 50];
    for (const key of ["word", "context", "prompt", "unit", "explanation"] as const) {
      assert.equal(row[key], original[key]);
    }
  }
  assert.equal(input.candidates.length, 11);
  for (const { code, original, proposed } of input.candidates) {
    assert.equal(rows.find(row => row.code === code)?.context, original.context);
    assert.ok(!rows.some(row => row.context === proposed.context));
  }
});

test("600 个选项与试学、正式及离线练习逐位一致，正确字母按实际显示位置核对", () => {
  const items = verifyContentQuality(input).books.flatMap(book => book.words);
  assert.equal(rows.flatMap(row => row.choices).length, 600);
  assert.equal(new Set(rows.map(row => row.answer)).size, 4);
  assert.ok(rows.some((row, i) => row.answer !== items[i].answerIndex));
  for (const [i, item] of items.entries()) {
    const row = rows[i];
    assert.equal(row.choices[row.answer], item.meaning);
    assert.equal(new Set(row.choices).size, 4);
    for (const [position, original] of choiceOrder(item.id).entries()) {
      assert.equal(row.choices[position], item.choices[original], row.code);
      assert.equal(row.answer === position, item.answerIndex === original);
    }
  }
});

async function scratch(t: TestContext) {
  const root = await mkdtemp("/tmp/lexi-choice-review.");
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

test("单文件可重建，样式和脚本哈希匹配，不带候选、站点、网络或存储", async () => {
  const html = await buildChoiceHtml();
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
  const special = { ...rows[0], context: "</script><b>\n'&\" __STYLE__" };
  const html = await renderWorksheet([special]);
  assert.equal(html.match(/<\/script>/g)?.length, 1);
  assert.ok(!html.includes("</script><b>"));
  const embedded = html.match(/startChoiceReview\((\[.*\])\);/)?.[1];
  assert.ok(embedded);
  assert.deepEqual(JSON.parse(embedded), [special]);
});

test("只允许全新私有临时根，排除错前缀、相对、嵌套、链接和非空目录", async t => {
  const root = await scratch(t);
  const sub = join(root, "lexi-choice-review.123456");
  await mkdir(sub);
  await symlink(root, join(root, "link"));
  for (const path of [".", "/tmp", "/tmp/lexi-review-packet.123456", sub, root + "/../" + root.split("/").at(-1),
    root + "/link"]) await assert.rejects(reviewRoot(path), /mktemp/);
  await symlink(join(root, "untouched"), join(root, "choice-review.html"));
  await assert.rejects(writeChoiceReview(root), /空目录/);
  assert.deepEqual((await readdir(root)).sort(), ["choice-review.html", "lexi-choice-review.123456", "link"]);
});

test("并发生成只成功一次，重试保留原文件和权限", async t => {
  const root = await scratch(t);
  const attempts = await Promise.allSettled([writeChoiceReview(root), writeChoiceReview(root)]);
  assert.equal(attempts.filter(x => x.status === "fulfilled").length, 1);
  const path = join(root, "choice-review.html");
  assert.equal((await stat(path)).mode & 0o777, 0o600);
  const before = await stat(path);
  await assert.rejects(writeChoiceReview(root), /空目录/);
  assert.equal((await stat(path)).mtimeMs, before.mtimeMs);
  assert.equal(await readFile(path, "utf8"), await buildChoiceHtml());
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
  assert.deepEqual(await verifyChoiceIsolation(root), { id: "fixture", files: 5 });
  for (const file of [manifest, ...locations.map(dir => join(dir, "safe.js"))]) {
    const previous = await readFile(file);
    await writeFile(file, "\\u9009择题审校");
    await assert.rejects(verifyChoiceIsolation(root), /工作表标记/);
    await writeFile(file, previous);
  }
  await writeFile(join(locations[2], "choice-review.html"), "");
  await assert.rejects(verifyChoiceIsolation(root), /工作表标记/);
});
