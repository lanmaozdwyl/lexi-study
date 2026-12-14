import assert from "node:assert/strict";
import { lstat, readFile, readdir, realpath, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildTrialDataset } from "./build-content-trial.mts";
import { verifyTrialIsolation } from "./verify-content-trial-build.mts";

const project = fileURLToPath(new URL("../", import.meta.url));
const digest = "c140de2025624ba22783cf17955b204f89a90b850b5792cb1d1e1839d639b32e";

export async function buildSummaryHtml() {
  const read = (name: string) => readFile(join(project, "tools/trial-summary", name), "utf8");
  const [template, css, scheduler, core, app, materials] = await Promise.all([
    read("index.html"), read("styles.css"), read("../content-trial/core.js"),
    read("core.js"), read("app.js"), buildTrialDataset(),
  ]);
  assert.equal(materials.materialsSha256, digest, "材料已变化，请先复核旧版导出兼容性");
  // The original planner needs only choices and meanings. Do not embed the
  // candidate sentences, editorial explanations, or review comments.
  const form = ({ choices, answerIndex, draft }: typeof materials.pairs[number]["original"]) =>
    ({ choices, answerIndex, draft: { meaning: draft.meaning } });
  const pairs = materials.pairs.map(({ code, original, proposed }) =>
    ({ code, original: form(original), proposed: form(proposed) }));
  const packed = JSON.stringify({ pairs, materialsSha256: digest }).replaceAll("<", "\\u003c");
  const parts: Record<string, string> = { CSS: css, SCHEDULER: scheduler, CORE: core, APP: app, MATERIALS: packed };
  return template.replace(/__(CSS|SCHEDULER|CORE|APP|MATERIALS)__/g, (_, key) => parts[key]);
}

export async function writeSummary(directory: string) {
  assert.ok(directory && isAbsolute(directory), "请指定临时根的绝对路径");
  const path = resolve(directory);
  const parents = await Promise.all([realpath("/tmp"), realpath(tmpdir())]);
  const physical = await realpath(path);
  assert.ok((await lstat(path)).isDirectory() && parents.includes(dirname(physical)) &&
    /^lexi-trial-summary\.[\w-]+$/.test(basename(physical)), "请使用独立的 lexi-trial-summary.* 临时根");
  const name = "trial-summary.html";
  await writeFile(join(physical, name), await buildSummaryHtml(), { flag: "wx", mode: 0o600 });
  return join(path, name);
}

// Supplement the existing content check without changing its scope or markers.
export async function verifySummaryIsolation(root: string) {
  const trial = await verifyTrialIsolation(root);
  const markers = ["trial-summary", "盲测结果汇总", "选择匿名 JSON", digest];
  const build = join(root, ".next");
  const quotedRoot = JSON.stringify(await realpath(root));
  const files = (await readdir(build, { withFileTypes: true }))
    .filter(entry => entry.isFile()).map(entry => join(build, entry.name));
  for (const dir of [join(build, "static"), join(build, "server"), join(root, "public")]) {
    for (const entry of await readdir(dir, { withFileTypes: true, recursive: true })) {
      if (entry.isFile()) files.push(join(entry.parentPath, entry.name));
    }
  }
  for (const file of files) {
    let text = (await readFile(file, "utf8")).replace(/\\u([0-9a-f]{4})/gi,
      (_, hex) => String.fromCharCode(parseInt(hex, 16)));
    // Next records the checkout's absolute path in the two server manifests.
    // Mask only exact root values, never paths to files or tool directories.
    if (/^required-server-files\.(js|json)$/.test(relative(build, file))) {
      text = text.replace(/"(?:outputFileTracingRoot|root|repoRoot|appDir)"\s*:\s*("[^"]*")/g,
        (entry, value) => value === quotedRoot ? "" : entry);
    }
    assert.ok(!markers.some(token => text.includes(token) || relative(root, file).includes(token)),
      "站点构建中发现盲测汇总标记 " + file);
  }
  return { trial, summaryFiles: files.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv[2] === "--check-build" && process.argv.length === 3) {
    console.log("候选及汇总工具隔离检查通过", await verifySummaryIsolation(project));
  } else {
    assert.ok(process.argv[2] === "--out" && process.argv.length === 4,
      "请使用 --out <临时根绝对路径> 或 --check-build");
    console.log(await writeSummary(process.argv[3]));
  }
}
