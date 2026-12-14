import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { loadQualityInputs } from "./verify-content-quality.mts";

const assetType = /\.(?:[cm]?js|html?|json|css|rsc|body|meta|map|txt|svg|csv|webmanifest)$/iu;

async function collect(directory: string, recurse = true): Promise<string[]> {
  const files: string[] = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory() && recurse) files.push(...await collect(path));
    if (entry.isFile() && assetType.test(entry.name)) files.push(path);
  }
  return files;
}

export async function verifyTrialIsolation(project: string) {
  const build = join(project, ".next");
  const id = (await readFile(join(build, "BUILD_ID"), "utf8")).trim();
  assert.ok(id, "请先完成生产构建");
  const client = await collect(join(build, "static"));
  const server = await collect(join(build, "server"));
  const assets = await collect(join(project, "public"));
  assert.ok(client.some(p => p.endsWith(".js")) && server.some(p => p.endsWith(".html"))
    && server.some(p => p.endsWith(".rsc")) && assets.some(p => p.endsWith("sw.js")),
  "缺少客户端脚本、页面、RSC 或公开离线脚本");
  const files = [...client, ...server, ...assets, ...await collect(build, false)];
  const { candidates } = await loadQualityInputs();
  const markers = candidates.flatMap(({ code, proposed, reason }) => [
    [code + " 建议句", proposed.context],
    [code + " 解析", proposed.explanation],
    [code + " 理由", reason],
  ]);
  markers.push(["独立结果格式", "lexi-content-trial-results"], ["候选数据文件", "revision-candidates.json"],
    ["盲测文件", "content-trial.html"]);
  const leaks: string[] = [];
  for (const path of files) {
    // Include JS Unicode escapes and common apostrophe encodings in prerendered HTML.
    const text = (await readFile(path, "utf8"))
      .replace(/\\u([0-9a-f]{4})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
      .replace(/&(?:apos|#39|#x27);|\\'/gi, "'");
    for (const [label, marker] of markers) {
      if (text.includes(marker) || path.endsWith("/" + marker)) leaks.push(path + " " + label);
    }
  }
  assert.deepEqual(leaks, [], "候选材料或离线工具出现在站点构建中");
  return { id, files: files.length, client: client.length, server: server.length, public: assets.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = await verifyTrialIsolation(process.cwd());
  console.log("站点隔离检查通过，未匹配建议句、解析、理由、候选文件或导出标记。", result);
}
