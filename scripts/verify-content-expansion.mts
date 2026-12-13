import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { exportWordbookCsv } from "../lib/book-management.ts";
import { recallSentence } from "../lib/recall.ts";
import { demoWords } from "../lib/study-data.ts";
import {
  hasTarget, makeImportedBook, previewWordbook, readDelimited,
  type ImportedBook,
} from "../lib/wordbook-import.ts";

// Fixed 0.8 snapshots. Do not infer identity from a mutable display name or the trial shelf.
const originals = [
  {
    file: "daily-life-50.csv", name: "日常生活 50 词（原创测试）",
    sha256: "be12a824776e32dca3b89852a8bf4fab203d8d1bf9baec7f9d19337c1e765125",
    id: "custom-82f40035129716f0c5be6a83b60e5ccf7a19178685f68e0742ff1a8bbae1f661",
  },
  {
    file: "study-campus-50.csv", name: "学习与校园 50 词（原创测试）",
    sha256: "29f800949331eb10c7013cb56d293bd51defe4063ab47ef629720cb865aada95",
    id: "custom-bd57166a51e9271d6d1dbef6389548d25281fdf7b37b4f53a00c30f1bc6afe6d",
  },
];
const workplace = { file: "workplace-50.csv", name: "职场沟通 50 词（原创测试）" };
const topics = ["办公室与工作安排", "会议与讨论", "邮件与沟通", "项目与协作", "任务进度与问题处理"];
const columns = [
  "word", "meaning", "context", "phonetic", "partOfSpeech", "explanation", "unit",
  "distractor1", "distractor2", "distractor3",
];
const at = "2026-12-13T12:00:00.000Z";

type ExampleGroup = {
  bookId: string;
  examples: { wordId: string; word: string; context: string }[];
};

async function readText(path: string) {
  const bytes = await readFile(new URL(path, import.meta.url));
  // Keep a leading BOM in the decoded string so the digest covers every original byte.
  return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
}

export async function loadExpansionInputs() {
  const csv: Record<string, string> = {};
  for (const { file } of [...originals, workplace]) {
    csv[file] = await readText(`../public/wordbooks/${file}`);
  }
  const examples: ExampleGroup[] = JSON.parse(await readText("../content/second-examples.json"));
  return { csv, examples };
}

function checkText(value: string, label: string) {
  assert.ok(typeof value === "string" && value.trim(), `${label} 不得留空`);
  assert.equal(value, value.trim().normalize("NFC"), `${label} 有首尾空白或非 NFC 字符`);
  assert.doesNotMatch(value, /[\p{Cc}\p{Cf}\uFFFD]/u, `${label} 有控制字符或编码错误`);
}

function checkSentence(seen: Set<string>, word: string, context: string, label: string) {
  checkText(context, label);
  assert.ok(context.length <= 500, `${label} 例句超过 500 字符`);
  assert.match(context, /^[A-Z].*[.?!]$/u, `${label} 缺少句首大写或句末标点`);
  assert.ok(hasTarget(context, word), `${label} 缺少完整目标词 ${word}`);
  const masked = recallSentence({ word, context });
  assert.equal(masked.split("______").length, 2, `${label} 应只挖一个空`);
  const key = context.normalize("NFKC").toLowerCase().replace(/[\s\p{P}]+/gu, " ").trim();
  assert.ok(!seen.has(key), `${label} 重复例句`);
  seen.add(key);
}

function checkBook(file: string, name: string, text: string, targets: Set<string>, sentences: Set<string>) {
  // The real importer enforces field lengths, the CSV upload limit and imported book size.
  const preview = previewWordbook(text, "csv");
  assert.deepEqual(preview.issues, [], `${file} ${JSON.stringify(preview.issues)}`);
  assert.equal(preview.totalRows, 50, `${file} 应有 50 词`);
  assert.equal(preview.words.length, 50);
  const [header, ...rows] = readDelimited(text, ",");
  assert.deepEqual(header.cells, columns, `${file} 应保留十列表头`);
  const units = new Map<string, number>();
  for (const [index, { line, cells }] of rows.entries()) {
    const label = `${file} 第 ${line} 行`;
    assert.equal(cells.length, columns.length, label);
    cells.forEach((value, i) => checkText(value, `${label} ${columns[i]}`));
    const q = preview.words[index];
    assert.deepEqual([q.word, q.meaning, q.context, q.phonetic, q.partOfSpeech, q.explanation, q.unit],
      cells.slice(0, 7), `${label} 导入后字段变化`);
    assert.match(q.phonetic, /^\/[^/\s]+\/$/u, `${label} 音标格式`);
    assert.ok(["noun", "plural noun", "adjective", "verb"].includes(q.partOfSpeech), `${label} 词性`);
    assert.match(q.explanation, /\p{Script=Han}/u, `${label} 缺少中文解析`);
    const key = q.word.toLowerCase();
    assert.ok(!targets.has(key), `${label} 与其他词条或内置体验词重复 ${key}`);
    targets.add(key);
    checkSentence(sentences, q.word, q.context, label);
    units.set(q.unit, (units.get(q.unit) ?? 0) + 1);

    const choices = q.choices.map(value => value.normalize("NFKC").replace(/\s+/gu, "").toLowerCase());
    assert.equal(new Set(choices).size, 4, `${label} 选项重复`);
    assert.ok(choices.every(choice => /\p{Script=Han}/u.test(choice)), `${label} 选项应含中文`);
    assert.equal(q.choices[q.answerIndex], q.meaning, `${label} 正确答案与原释义不符`);
    assert.deepEqual(q.choices.filter((_, i) => i !== q.answerIndex), cells.slice(7), `${label} 干扰项变化`);
  }
  assert.equal(units.size, 5, `${file} 应有五个主题`);
  for (const [unit, count] of units) assert.equal(count, 10, `${file} ${unit} 应有 10 词`);
  if (file === workplace.file) assert.deepEqual([...units.keys()], topics, `${file} 主题不符`);

  const book = makeImportedBook(name, "词舟原创", preview.words, at);
  const exported = previewWordbook(exportWordbookCsv(book), "csv");
  assert.deepEqual(exported.issues, [], `${file} 导出后无法重新导入`);
  const restored = makeImportedBook(name, book.source, exported.words, at);
  assert.deepEqual(restored, book, `${file} 往返后内容或编号变化`);
  return book;
}

function checkExamples(groups: ExampleGroup[], books: ImportedBook[], sentences: Set<string>) {
  assert.ok(Array.isArray(groups) && groups.length === books.length, "第二例句应分别覆盖两本原书");
  const remaining = new Map(books.map(book => [book.id, book]));
  let count = 0;
  for (const group of groups) {
    const book = remaining.get(group?.bookId);
    assert.ok(book, "第二例句 bookId 未知或重复");
    remaining.delete(book.id);
    assert.ok(Array.isArray(group.examples) && group.examples.length === book.words.length,
      `${book.name} 应有 50 条第二例句`);
    const words = new Map(book.words.map(item => [item.id, item.word]));
    for (const example of group.examples) {
      const word = words.get(example?.wordId);
      assert.ok(word, `${book.name} 第二例句 wordId 未知、跨书或重复 ${example?.wordId}`);
      words.delete(example.wordId);
      assert.equal(example.word, word, `${example.wordId} 第二例句与原词不符`);
      checkSentence(sentences, word, example.context, `${book.name} 第二例句 ${word}`);
      count++;
    }
    assert.equal(words.size, 0, `${book.name} 遗漏第二例句`);
  }
  return count;
}

export function verifyContentExpansion({ csv, examples }: Awaited<ReturnType<typeof loadExpansionInputs>>) {
  const targets = new Set(demoWords.map(({ word }) => word.toLowerCase()));
  const sentences = new Set<string>();
  const books = originals.map(({ file, name, sha256, id }) => {
    assert.equal(createHash("sha256").update(csv[file]).digest("hex"), sha256, `${file} 原书 SHA-256 变化`);
    const book = checkBook(file, name, csv[file], targets, sentences);
    assert.equal(book.id, id, `${file} 原书内容 ID 变化`);
    assert.deepEqual(book.wordIds, book.words.map((_, i) => `${id}-w${i + 1}`), `${file} 词条编号变化`);
    return book;
  });
  const newBook = checkBook(workplace.file, workplace.name, csv[workplace.file], targets, sentences);
  const exampleCount = checkExamples(examples, books, sentences);
  assert.equal(targets.size, demoWords.length + 150);
  assert.equal(exampleCount, 100);
  assert.equal(sentences.size, 250);
  return { books: [...books, newBook], exampleCount, sentenceCount: sentences.size };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = verifyContentExpansion(await loadExpansionInputs());
  for (const book of result.books) console.log(book.name, book.words.length, book.id);
  console.log(`三册共 150 词，与内置 ${demoWords.length} 词无重复。原书哈希、编号、选项和导出回导通过。`);
  console.log(`第二例句 ${result.exampleCount} 条，合计 ${result.sentenceCount} 句可填空。语义及教学质量仍需独立审校。`);
}
