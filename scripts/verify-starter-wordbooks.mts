import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import {
  hasTarget,
  makeImportedBook,
  MAX_BOOKS,
  MAX_CATALOG_WORDS,
  MAX_IMPORT_BYTES,
  MAX_WORDS,
  previewWordbook,
  readDelimited,
} from "../lib/wordbook-import.ts";

import { starterWordbooks } from "../lib/starter-wordbooks.ts";

const columns = [
  "word", "meaning", "context", "phonetic", "partOfSpeech", "explanation", "unit",
  "distractor1", "distractor2", "distractor3",
];
const limits: Record<string, number> = {
  word: 80, meaning: 100, context: 500, phonetic: 100, partOfSpeech: 50,
  explanation: 500, unit: 40, distractor1: 100, distractor2: 100, distractor3: 100,
};
const at = "2026-12-12T12:00:00.000Z";
const source = "词舟原创通用英语测试内容；例句、释义、解析与选项在窗口 B 编写；未经专业审校。";

export type StarterInput = { file: string; name: string; text: string };

/** Read-only checks: no database, browser storage, account API, or server is used. */
export function verifyStarterWordbooks(inputs: readonly StarterInput[]) {
  assert.equal(inputs.length, 2, "应有两本测试词库");
  const seenWords = new Set<string>();
  const seenContexts = new Set<string>();
  const reports = inputs.map(({ file, name, text }) => {
    const csvBytes = Buffer.byteLength(text, "utf8");
    assert.ok(csvBytes <= 200_000, `${file}: CSV 超过上传上限`);
    const rows = readDelimited(text, ",");
    assert.deepEqual(rows[0]?.cells, columns, `${file}: 表头必须保留完整十列`);
    assert.equal(rows.length - 1, 50, `${file}: 应恰好有 50 词`);
    assert.ok(rows.length - 1 <= MAX_WORDS, `${file}: 超过现有每本容量`);

    const preview = previewWordbook(text, "csv");
    assert.deepEqual(preview.issues, [], `${file}: ${JSON.stringify(preview.issues)}`);
    assert.equal(preview.totalRows, 50, `${file}: 预览总行数不符`);
    assert.equal(preview.words.length, 50, `${file}: 预览词数不符`);
    const fieldMaxima = Object.fromEntries(columns.map((column) => [column, 0]));
    const units: Record<string, number> = {};
    let phonetics = 0;

    rows.slice(1).forEach((row, index) => {
      const location = `${file}:${row.line}`;
      assert.equal(row.cells.length, columns.length, `${location}: 列数不符`);
      const values = Object.fromEntries(columns.map((column, cell) => [column, row.cells[cell]]));
      for (const column of columns) {
        const value = values[column];
        if (column !== "phonetic") assert.ok(value.trim(), `${location}: ${column} 不得留空`);
        assert.equal(value, value.trim().normalize("NFC"), `${location}: ${column} 含多余空格或非 NFC 文本`);
        assert.ok(value.length <= limits[column], `${location}: ${column} 超长`);
        assert.ok(!/[\u0000-\u001f\u007f\uFFFD]/u.test(value), `${location}: ${column} 含控制字符或编码替换符`);
        fieldMaxima[column] = Math.max(fieldMaxima[column], value.length);
      }
      const key = values.word.toLowerCase();
      assert.ok(!seenWords.has(key), `${location}: 跨书或书内重复词 ${values.word}`);
      seenWords.add(key);
      const contextKey = values.context.toLowerCase();
      assert.ok(!seenContexts.has(contextKey), `${location}: 重复例句`);
      seenContexts.add(contextKey);
      assert.ok(hasTarget(values.context, values.word), `${location}: 例句缺少完整目标词`);
      assert.ok(["noun", "plural noun", "verb", "adjective"].includes(values.partOfSpeech), `${location}: 词性需复核`);
      if (values.phonetic) {
        assert.match(values.phonetic, /^\/[^/]+\/$/u, `${location}: 音标须用斜线包围`);
        phonetics++;
      }
      units[values.unit] = (units[values.unit] ?? 0) + 1;
      const distractors = [values.distractor1, values.distractor2, values.distractor3];
      const normalizedChoices = [values.meaning, ...distractors].map((value) => value.normalize("NFKC").toLowerCase());
      assert.equal(new Set(normalizedChoices).size, 4, `${location}: 释义与干扰项必须互异`);
      const question = preview.words[index];
      for (const column of columns.slice(0, 7)) {
        assert.equal(question[column as keyof typeof question], values[column], `${location}: 导入后 ${column} 发生变化`);
      }
      assert.equal(question.choices.length, 4, `${location}: 应生成四个选项`);
      assert.ok(Number.isInteger(question.answerIndex) && question.answerIndex >= 0 && question.answerIndex < 4, `${location}: 答案索引越界`);
      assert.equal(question.choices[question.answerIndex], values.meaning, `${location}: 正确选项不是原始释义`);
      assert.deepEqual(question.choices.filter((_, choice) => choice !== question.answerIndex), distractors, `${location}: 显式干扰项未完整保留`);
    });

    assert.equal(Object.keys(units).length, 5, `${file}: 应有五个主题`);
    assert.ok(Object.values(units).every((count) => count === 10), `${file}: 每主题应有 10 词`);
    // makeImportedBook invokes the same full-content validation used at the server boundary.
    const book = makeImportedBook(name, source, preview.words, at);
    assert.equal(book.wordIds.length, 50);
    assert.equal(new Set(book.wordIds).size, 50);
    const repeated = makeImportedBook(name, source, previewWordbook(text).words, "2026-12-13T12:00:00.000Z");
    assert.equal(book.id, repeated.id, `${file}: 重复导入的内容编号应稳定`);
    const jsonBytes = Buffer.byteLength(JSON.stringify(book), "utf8");
    assert.ok(jsonBytes <= MAX_IMPORT_BYTES, `${file}: 生成词书超过现有内容大小上限`);
    return { file, book, csvBytes, jsonBytes, phonetics, units, fieldMaxima };
  });

  assert.equal(seenWords.size, 100, "合计应有 100 个互不重复的目标词");
  assert.equal(new Set(reports.map(({ book }) => book.id)).size, 2, "两本词库应有独立内容编号");
  assert.ok(reports.length <= MAX_BOOKS && seenWords.size <= MAX_CATALOG_WORDS, "两本词库合计超出现有学习空间容量");
  return reports;
}

export async function loadStarterInputs(): Promise<StarterInput[]> {
  const originals = starterWordbooks.filter(({ file }) => file === "daily-life-50.csv" || file === "study-campus-50.csv");
  return Promise.all(originals.map(async (entry) => {
    const bytes = await readFile(new URL(`../public/wordbooks/${entry.file}`, import.meta.url));
    return { ...entry, text: new TextDecoder("utf-8", { fatal: true }).decode(bytes) };
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const { book, ...report } of verifyStarterWordbooks(await loadStarterInputs())) {
    console.log(JSON.stringify({ ...report, words: book.words.length, id: book.id }));
  }
  console.log("通过：2 本各 50 词，共 100 个不重复目标词；CSV、全部字段、四选项答案、显式干扰项和内容编号已通过现有导入逻辑。语言教学质量仍需独立复核。");
}
