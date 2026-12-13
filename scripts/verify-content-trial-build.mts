import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { loadQualityInputs } from "./verify-content-quality.mts";

const buildRoot = resolve(".next");
const scannedFiles: string[] = [];
async function collect(directory: string) {
  let entries;
  try { entries = await readdir(directory, { withFileTypes: true }); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw error;
  }
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await collect(path);
    else if (/\.(?:js|mjs|html|json|css)$/u.test(entry.name)) scannedFiles.push(path);
  }
}
await collect(join(buildRoot, "static"));
await collect(join(buildRoot, "server/app"));
assert.ok(scannedFiles.length, "未找到生产浏览器代码或预渲染页面，请先完成生产构建");
const assets = await Promise.all(scannedFiles.map(path => readFile(path, "utf8")));
const sources = assets.join("\n");
const { candidates } = await loadQualityInputs();
const leaks: string[] = [];
for (const candidate of candidates) {
  for (const [label, value] of [
    ["proposed.context", candidate.proposed.context],
    ["proposed.explanation", candidate.proposed.explanation],
    ["candidate.reason", candidate.reason],
  ]) if (sources.includes(value)) leaks.push(`${candidate.code} ${label}`);
}
assert.deepEqual(leaks, [], "审阅工具候选材料泄入站点 JS/预渲染页面");
assert.ok(!sources.includes("lexi-content-trial-results"), "站点构建包含独立试做导出格式");
console.log(`候选材料泄漏检查通过。检查 ${scannedFiles.length} 个浏览器脚本、样式与预渲染页面。`);
console.log("建议稿例句、解析、编写理由和独立试做导出标记均未进入站点构建。");
console.log("原题 CSV 仍是已有公开文件，本检查只针对站点生成脚本和预渲染页面。");
