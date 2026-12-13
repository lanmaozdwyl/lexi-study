import assert from "node:assert/strict";
import { readFile, realpath, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadQualityInputs, verifyContentQuality } from "./verify-content-quality.mts";

const expectedCodes = ["D05", "D09", "D13", "D16", "D30", "D36", "D38", "D43", "D49", "S23", "S41"];
const sourceRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export type TrialQuestion = {
  id: string;
  word: string;
  context: string;
  choices: string[];
};

export type TrialReveal = {
  code: string;
  version: "original" | "proposed";
  meaning: string;
  explanation: string;
  reason: string;
};

export type TrialDataset = {
  questions: TrialQuestion[];
  reveal: Record<string, TrialReveal>;
};

const inputPromise = loadQualityInputs();

export async function buildTrialDataset(): Promise<TrialDataset> {
  const inputs = await inputPromise;
  const { books } = verifyContentQuality(inputs);
  assert.deepEqual(inputs.candidates.map(candidate => candidate.code).sort(), expectedCodes);
  const questions: TrialQuestion[] = [];
  const reveal: Record<string, TrialReveal> = {};

  for (const candidate of inputs.candidates) {
    const bookIndex = candidate.code.startsWith("D") ? 0 : 1;
    const wordIndex = Number(candidate.code.slice(1)) - 1;
    const sourceWord = books[bookIndex].words[wordIndex];
    assert.ok(sourceWord, `${candidate.code} 原题行缺失`);
    assert.equal(sourceWord.id, candidate.wordId, `${candidate.code} 原题编号未匹配`);
    assert.equal(sourceWord.choices[sourceWord.answerIndex], candidate.original.meaning);

    for (const [version, draft] of [["original", candidate.original], ["proposed", candidate.proposed]] as const) {
      const id = `${candidate.code}.${version}`;
      const choices = version === "original" ? [...sourceWord.choices] : [draft.distractor1, draft.distractor2, draft.distractor3];
      const answerIndex = sourceWord.answerIndex;
      if (version === "proposed") choices.splice(answerIndex, 0, draft.meaning);
      assert.equal(choices.length, 4, `${id} 应有四项`);
      assert.equal(choices[answerIndex], draft.meaning, `${id} 正确选项映射错误`);
      questions.push({ id, word: draft.word, context: draft.context, choices: [...choices] });
      reveal[id] = { code: candidate.code, version, meaning: draft.meaning, explanation: draft.explanation, reason: candidate.reason };
    }
  }
  assert.equal(questions.length, 22);
  return { questions, reveal };
}

export async function buildHtml(): Promise<string> {
  const template = await readFile(join(sourceRoot, "tools/content-trial/index.html"), "utf8");
  const styles = await readFile(join(sourceRoot, "tools/content-trial/styles.css"), "utf8");
  const core = await readFile(join(sourceRoot, "tools/content-trial/core.js"), "utf8");
  const app = await readFile(join(sourceRoot, "tools/content-trial/app.js"), "utf8");
  const dataset = await buildTrialDataset();
  const json = JSON.stringify(dataset).replaceAll("<", "\\u003c");
  const html = template
    .replace("__INLINE_STYLES__", styles)
    .replace("__TRIAL_DATA__", json)
    .replace("__INLINE_CORE__", core)
    .replace("__INLINE_APP__", app);
  assert.doesNotMatch(html, /__[A-Z_]+__/u, "静态模板存在未替换标记");
  assert.match(html, /<!doctype html>/iu);
  assert.ok(!html.includes("<script src=") && !html.includes("<link rel="), "离线文件不能引用外部脚本或样式");
  return html;
}

export async function resolveOutputDirectory(argument?: string): Promise<string> {
  const requested = argument || process.env.LEXI_CONTENT_TRIAL_OUT;
  assert.ok(requested && isAbsolute(requested), "请使用绝对路径指定输出目录");
  const output = resolve(requested);
  const realTemporaryRoot = await realpath(tmpdir());
  const realOutputParent = await realpath(dirname(output));
  assert.equal(realOutputParent === realTemporaryRoot || realOutputParent.startsWith(realTemporaryRoot + sep), true,
    "输出目录必须位于系统临时目录");
  const parts = relative(realTemporaryRoot, output).split(sep);
  assert.ok(parts[0]?.startsWith("lexi-content-trial."), "输出目录必须位于 lexi-content-trial.* 临时根内");
  assert.notEqual(output, sourceRoot, "不能把生成文件写回源工作树根目录");
  return output;
}

async function main() {
  const argumentIndex = process.argv.indexOf("--out");
  const outputArgument = argumentIndex >= 0 ? process.argv[argumentIndex + 1] : undefined;
  const outputDirectory = await resolveOutputDirectory(outputArgument);
  const { mkdir } = await import("node:fs/promises");
  await mkdir(outputDirectory, { recursive: true });
  const outputFile = join(outputDirectory, "content-trial.html");
  await writeFile(outputFile, await buildHtml(), { mode: 0o600 });
  console.log(`已生成离线试做工具：${outputFile}`);
  console.log("内容来自 11 道待审候选，仅用于本地试做，不代表真人测试或专业审校。");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await main();
}
