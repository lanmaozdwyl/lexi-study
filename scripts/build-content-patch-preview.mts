import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { lstat, readFile, readdir, realpath, writeFile } from "node:fs/promises";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as core from "../tools/content-patch-preview/core.js";
import { readPatchPreviewMaterials, type PatchPreviewMaterials } from "../tools/content-patch-preview/data.mts";

const project = fileURLToPath(new URL("../", import.meta.url));

export async function renderPatchPreviewHtml(materials: PatchPreviewMaterials) {
  const read = (file: string) => readFile(join(project, "tools/content-patch-preview", file), "utf8");
  const [template, style, coreSource, appSource] = await Promise.all([
    read("index.html"), read("styles.css"), read("core.js"), read("app.js"),
  ]);
  const data = JSON.stringify(materials).replaceAll("<", "\\u003c");
  const apiKeys = Object.keys(core).join(", ");
  const script = `${coreSource}\n${appSource}\nstartContentPatchPreview(${data}, { ${apiKeys} });`;
  const hash = (value: string) => createHash("sha256").update(value).digest("base64");
  const parts: Record<string, string> = {
    STYLE: style,
    SCRIPT: script,
    STYLE_HASH: hash(style),
    SCRIPT_HASH: hash(script),
  };
  return template.replace(/__(STYLE|SCRIPT|STYLE_HASH|SCRIPT_HASH)__/g, (_, key) => parts[key]);
}

export async function buildPatchPreviewHtml() {
  return renderPatchPreviewHtml(await readPatchPreviewMaterials());
}

export async function previewRoot(directory: string) {
  const temp = await realpath("/tmp");
  assert.ok(
    directory === resolve(directory) && ["/tmp", temp].includes(dirname(directory)) &&
    /^lexi-content-patch-preview\.[A-Za-z0-9]{6}$/.test(basename(directory)),
    "请使用 mktemp -d /tmp/lexi-content-patch-preview.XXXXXX 新建专用目录",
  );
  const stats = await lstat(directory);
  assert.ok(
    stats.isDirectory() && !stats.isSymbolicLink() && stats.uid === process.getuid?.() && !(stats.mode & 0o077),
    "请使用本人新建的私有目录，不支持链接",
  );
  const physical = await realpath(directory);
  assert.equal(physical, join(temp, basename(directory)));
  return physical;
}

export async function writePatchPreview(directory: string) {
  const html = await buildPatchPreviewHtml();
  const root = await previewRoot(directory);
  assert.deepEqual(await readdir(root), [], "仅可写入新的空目录");
  const name = "content-patch-preview.html";
  await writeFile(join(root, name), html, { flag: "wx", mode: 0o600 });
  return join(directory, name);
}

export async function verifyPatchPreviewIsolation(root: string) {
  const build = join(root, ".next");
  const id = (await readFile(join(build, "BUILD_ID"), "utf8")).trim();
  assert.ok(id, "请先完成生产构建");
  const files = (await readdir(build, { withFileTypes: true }))
    .filter(entry => entry.isFile())
    .map(entry => join(build, entry.name));
  const absolute = JSON.stringify(await realpath(root));
  for (const dir of [join(build, "static"), join(build, "server"), join(root, "public")]) {
    const entries = await readdir(dir, { recursive: true, withFileTypes: true });
    assert.ok(entries.some(entry => entry.isFile()), dir + " 缺少构建文件");
    for (const entry of entries) {
      if (entry.isFile()) files.push(join(entry.parentPath, entry.name));
    }
  }
  const { materialsSha256, candidateSourceSha256, items } = await readPatchPreviewMaterials();
  const markers = [
    "content-patch-preview",
    "lexi-content-patch-preview",
    "lexi-content-patch-draft",
    "startContentPatchPreview",
    "修订补丁预览",
    materialsSha256,
    candidateSourceSha256,
  ];
  for (const item of items) {
    if (item.candidate) {
      markers.push(
        item.candidate.proposed.context,
        item.candidate.proposed.explanation,
        item.candidate.reason,
      );
    }
  }
  for (const file of files) {
    let text = (await readFile(file, "utf8")).replace(
      /\\u([0-9a-f]{4})/gi,
      (_, hex) => String.fromCharCode(parseInt(hex, 16)),
    );
    // Next records the worktree path (which itself contains "content-patch-preview") in these manifests.
    if (/^required-server-files\.(js|json)$/.test(relative(build, file))) {
      text = text.replace(
        /"(?:outputFileTracingRoot|root|repoRoot|appDir)"\s*:\s*("[^"]*")/g,
        (entry, value) => (value === absolute ? "" : entry),
      );
    }
    assert.ok(
      !markers.some(marker => relative(root, file).includes(marker) || text.includes(marker)),
      "发现补丁预览工具或候选材料标记 " + relative(root, file),
    );
  }
  return { id, files: files.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv[2] === "--check-build" && process.argv.length === 3) {
    console.log("补丁预览工具隔离扫描通过", await verifyPatchPreviewIsolation(project));
  } else {
    assert.ok(
      process.argv[2] === "--out" && process.argv.length === 4,
      "请使用 --out <全新临时根绝对路径> 或 --check-build",
    );
    console.log(await writePatchPreview(process.argv[3]));
  }
}
