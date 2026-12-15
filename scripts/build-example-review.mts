import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { lstat, readFile, readdir, realpath, writeFile } from "node:fs/promises";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { pairExamples, readSources, type ReviewRow } from "../tools/example-review/data.mts";

const project = fileURLToPath(new URL("../", import.meta.url));

export async function renderWorksheet(rows: ReviewRow[]) {
  const read = (file: string) => readFile(join(project, "tools/example-review", file), "utf8");
  const [template, style, app] = await Promise.all([read("index.html"), read("styles.css"), read("app.js")]);
  const data = JSON.stringify(rows).replaceAll("<", "\\u003c");
  const script = app + "\nstartExampleReview(" + data + ");";
  const hash = (value: string) => createHash("sha256").update(value).digest("base64");
  const parts: Record<string, string> = { STYLE: style, SCRIPT: script, STYLE_HASH: hash(style), SCRIPT_HASH: hash(script) };
  return template.replace(/__(STYLE|SCRIPT|STYLE_HASH|SCRIPT_HASH)__/g, (_, key) => parts[key]);
}

export async function buildExampleHtml() {
  return renderWorksheet(pairExamples(await readSources()));
}

export async function reviewRoot(directory: string) {
  const temp = await realpath("/tmp");
  assert.ok(directory === resolve(directory) && ["/tmp", temp].includes(dirname(directory)) &&
    /^lexi-example-review\.[A-Za-z0-9]{6}$/.test(basename(directory)),
  "请使用 mktemp -d /tmp/lexi-example-review.XXXXXX 新建专用目录");
  const stats = await lstat(directory);
  assert.ok(stats.isDirectory() && stats.uid === process.getuid?.() && !(stats.mode & 0o077),
    "请使用本人新建的私有目录，不支持链接");
  const physical = await realpath(directory);
  assert.equal(physical, join(temp, basename(directory)));
  return physical;
}

export async function writeExampleReview(directory: string) {
  const html = await buildExampleHtml();
  const root = await reviewRoot(directory);
  assert.deepEqual(await readdir(root), [], "仅可写入新的空目录");
  const name = "example-review.html";
  await writeFile(join(root, name), html, { flag: "wx", mode: 0o600 });
  return join(directory, name);
}

export async function verifyExampleIsolation(root: string) {
  const build = join(root, ".next");
  const id = (await readFile(join(build, "BUILD_ID"), "utf8")).trim();
  assert.ok(id, "请先完成生产构建");
  const files = (await readdir(build, { withFileTypes: true }))
    .filter(entry => entry.isFile()).map(entry => join(build, entry.name));
  const absolute = JSON.stringify(await realpath(root));
  for (const dir of [join(build, "static"), join(build, "server"), join(root, "public")]) {
    const entries = await readdir(dir, { recursive: true, withFileTypes: true });
    assert.ok(entries.some(entry => entry.isFile()), dir + " 缺少构建文件");
    for (const entry of entries) if (entry.isFile()) files.push(join(entry.parentPath, entry.name));
  }
  const markers = ["example-review", "startExampleReview", "第二例句审校", "无匹配题号"];
  for (const file of files) {
    let text = (await readFile(file, "utf8")).replace(/\\u([0-9a-f]{4})/gi,
      (_, hex) => String.fromCharCode(parseInt(hex, 16)));
    // Next embeds the checkout name itself in the two required-server-files manifests.
    if (/^required-server-files\.(js|json)$/.test(relative(build, file))) {
      text = text.replace(/"(?:outputFileTracingRoot|root|repoRoot|appDir)"\s*:\s*("[^"]*")/g,
        (entry, value) => value === absolute ? "" : entry);
    }
    assert.ok(!markers.some(marker => relative(root, file).includes(marker) || text.includes(marker)),
      "发现工作表标记 " + relative(root, file));
  }
  return { id, files: files.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv[2] === "--check-build" && process.argv.length === 3) {
    console.log("工作表隔离扫描通过", await verifyExampleIsolation(project));
  } else {
    assert.ok(process.argv[2] === "--out" && process.argv.length === 4,
      "请使用 --out <全新临时根绝对路径> 或 --check-build");
    console.log(await writeExampleReview(process.argv[3]));
  }
}
