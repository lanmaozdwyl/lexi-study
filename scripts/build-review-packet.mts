import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { lstat, readFile, readdir, realpath, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { codes, digest } from "../tools/review-packet/core.js";
import { buildTrialDataset } from "./build-content-trial.mts";
import { verifySummaryIsolation } from "./build-trial-summary.mts";

const project = fileURLToPath(new URL("../", import.meta.url));

export async function buildPacketHtml() {
  const load = (file: string) => readFile(join(project, "tools/review-packet", file), "utf8");
  const [template, style, core, app, data] = await Promise.all([
    load("index.html"), load("styles.css"), load("core.js"), load("app.js"), buildTrialDataset(),
  ]);
  assert.equal(data.materialsSha256, digest, "盲测材料已变，请复核兼容性");
  assert.deepEqual(data.pairs.map(pair => pair.code), codes);
  // No material text or upstream application code is shipped in the checklist.
  const script = [core, app, "startPacket(codes, readSummary);"].join("\n");
  const hash = (source: string) => createHash("sha256").update(source).digest("base64");
  const parts: Record<string, string> = { STYLE: style, SCRIPT: script, STYLE_HASH: hash(style), SCRIPT_HASH: hash(script) };
  return template.replace(/__(STYLE|SCRIPT|STYLE_HASH|SCRIPT_HASH)__/g, (_, key) => parts[key]);
}

export async function writePacket(directory: string) {
  assert.ok(directory && isAbsolute(directory), "请指定临时根的绝对路径");
  const path = resolve(directory);
  const physical = await realpath(path);
  const temp = await realpath("/tmp");
  assert.ok((await lstat(path)).isDirectory() && ["/tmp", temp].includes(dirname(path)) &&
    dirname(physical) === temp && /^lexi-review-packet\.[\w-]+$/.test(basename(physical)),
  "请使用独立的 /tmp/lexi-review-packet.* 临时根");
  const file = "review-packet.html";
  await writeFile(join(physical, file), await buildPacketHtml(), { flag: "wx", mode: 0o600 });
  return join(path, file);
}

export async function verifyPacketIsolation(root: string) {
  const upstream = await verifySummaryIsolation(root);
  const build = join(root, ".next");
  const markers = ["review-packet", "盲测审校清单", "startPacket(", "选择汇总文件", "纸面备注"];
  const files = (await readdir(build, { withFileTypes: true }))
    .filter(entry => entry.isFile()).map(entry => join(build, entry.name));
  for (const folder of [join(build, "static"), join(build, "server"), join(root, "public")]) {
    for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
      if (entry.isFile()) files.push(join(entry.parentPath, entry.name));
    }
  }
  const absolute = JSON.stringify(await realpath(root));
  for (const path of files) {
    let text = (await readFile(path, "utf8")).replace(/\\u([0-9a-f]{4})/gi,
      (_, hex) => String.fromCharCode(parseInt(hex, 16)));
    // The checkout name itself contains review-packet. Only omit exact Next root metadata.
    if (/^required-server-files\.(json|js)$/.test(relative(build, path))) {
      text = text.replace(/"(?:outputFileTracingRoot|root|repoRoot|appDir)"\s*:\s*("[^"]*")/g,
        (entry, value) => value === absolute ? "" : entry);
    }
    assert.ok(!markers.some(marker => text.includes(marker) || relative(root, path).includes(marker)),
      "站点构建中发现审校清单标记 " + path);
  }
  return { ...upstream, packetFiles: files.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv[2] === "--check-build" && process.argv.length === 3) {
    console.log("盲测、汇总、清单隔离检查通过", await verifyPacketIsolation(project));
  } else {
    assert.ok(process.argv[2] === "--out" && process.argv.length === 4,
      "请使用 --out <临时根绝对路径> 或 --check-build");
    console.log(await writePacket(process.argv[3]));
  }
}
