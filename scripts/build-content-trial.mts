import assert from "node:assert/strict";
import { lstat, readFile, realpath, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { recallSentence } from "../lib/recall.ts";
import { loadQualityInputs, verifyContentQuality } from "./verify-content-quality.mts";

const root = fileURLToPath(new URL("../", import.meta.url));

export async function buildTrialDataset() {
  const input = await loadQualityInputs();
  // Pins the CSV bytes and IDs, both ten-column versions, review status and edition strategy.
  const { books } = verifyContentQuality(input);
  const pairs = [...input.candidates].sort((a, b) => a.code < b.code ? -1 : 1).map(candidate => {
    const { code, reason, original, proposed } = candidate;
    const source = books[code.startsWith("D") ? 0 : 1].words[Number(code.slice(1)) - 1];
    function form(draft: typeof original) {
      const choices = [draft.distractor1, draft.distractor2, draft.distractor3];
      choices.splice(source.answerIndex, 0, draft.meaning);
      if (draft === original) assert.deepEqual(choices, source.choices, code);
      assert.equal(choices[source.answerIndex], source.meaning, code);
      return { draft, choices, answerIndex: source.answerIndex, masked: recallSentence(draft) };
    }
    return { code, reason, original: form(original), proposed: form(proposed) };
  });
  const materialsSha256 = createHash("sha256").update(JSON.stringify(pairs)).digest("hex");
  return { pairs, materialsSha256 };
}

export async function buildHtml() {
  const read = (name: string) => readFile(join(root, "tools/content-trial", name), "utf8");
  const [template, css, core, app, materials] = await Promise.all([
    read("index.html"), read("styles.css"), read("core.js"), read("app.js"), buildTrialDataset(),
  ]);
  // Inline a single module. No file: imports, network resources or global answer key.
  const packed = Buffer.from(JSON.stringify(materials)).toString("base64");
  const contents: Record<string, string> = { CSS: css, CORE: core, APP: app, MATERIALS: packed };
  return template.replace(/__(CSS|CORE|APP|MATERIALS)__/g, (_, key) => contents[key]);
}

// Write one new file in an existing mktemp root. Check the physical directory
// as well as the user's path (/tmp and $TMPDIR can differ on macOS).
export async function writeTrial(directory: string) {
  assert.ok(directory && isAbsolute(directory), "请指定绝对路径的临时根");
  const path = resolve(directory);
  const parents = await Promise.all([realpath("/tmp"), realpath(tmpdir())]);
  const physical = await realpath(path);
  assert.ok((await lstat(path)).isDirectory() && parents.includes(dirname(physical))
    && /^lexi-content-trial\.[\w-]+$/.test(basename(physical)), "请使用独立的 lexi-content-trial.* 临时根");
  const file = join(physical, "content-trial.html");
  await writeFile(file, await buildHtml(), { mode: 0o600, flag: "wx" });
  return join(path, basename(file));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  assert.ok(process.argv.length === 4 && process.argv[2] === "--out",
    "用法：node --experimental-default-type=module --experimental-strip-types scripts/build-content-trial.mts --out <独立临时根>");
  console.log(await writeTrial(process.argv[3]));
}
