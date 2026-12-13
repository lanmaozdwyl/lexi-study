import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import type { WordItem, Wordbook } from "./study-data.ts";

export type ImportedBook = Wordbook & { words: WordItem[]; source: string; importedAt: string };
export type ImportIssue = { row: number; message: string };
export type ImportPreview = { words: Omit<WordItem, "id">[]; issues: ImportIssue[]; totalRows: number };
export const MAX_WORDS = 100;
export const MAX_BOOKS = 10;
export const MAX_CATALOG_WORDS = 500;
export const MAX_IMPORT_BYTES = 180_000;

const aliases: Record<string, string> = {
  word: "word", 单词: "word", 词汇: "word", meaning: "meaning", 释义: "meaning", 中文释义: "meaning",
  context: "context", 例句: "context", 英文例句: "context", phonetic: "phonetic", 音标: "phonetic",
  partofspeech: "partOfSpeech", 词性: "partOfSpeech", explanation: "explanation", 解析: "explanation",
  unit: "unit", 主题: "unit", distractor1: "distractor1", distractor2: "distractor2", distractor3: "distractor3",
  干扰项1: "distractor1", 干扰项2: "distractor2", 干扰项3: "distractor3",
};
const size = (text: string) => new TextEncoder().encode(text).length;
const clean = (value: string) => value.trim().normalize("NFC");
const wordPattern = /^[a-zA-Z][a-zA-Z'’ -]{0,79}$/;
export function escapePattern(text: string) { return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
export function hasTarget(context: string, word: string) {
  return new RegExp(`(^|[^a-zA-Z])${escapePattern(word)}([^a-zA-Z]|$)`, "i").test(context);
}

/** Small RFC 4180 reader, also used for tab-separated files. No formulas are evaluated. */
export function readDelimited(text: string, delimiter: string) {
  text = text.replace(/^\uFEFF/, "");
  const rows: { line: number; cells: string[] }[] = [];
  let cells: string[] = [], field = "", quoted = false, closed = false, line = 1, rowLine = 1;
  const finish = () => {
    cells.push(field);
    if (cells.some((value) => value.trim())) rows.push({ line: rowLine, cells });
    cells = []; field = ""; closed = false;
  };
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') { field += '"'; index++; }
        else { quoted = false; closed = true; }
      } else { field += char; if (char === "\n") line++; }
      continue;
    }
    if (char === '"') {
      if (field || closed) throw new Error(`第 ${line} 行的引号格式有误，请使用模板中的格式。`);
      quoted = true;
    } else if (char === delimiter) { cells.push(field); field = ""; closed = false; }
    else if (char === "\r" || char === "\n") {
      if (char === "\r" && text[index + 1] === "\n") index++;
      finish(); line++; rowLine = line;
    } else if (closed && !/\s/.test(char)) throw new Error(`第 ${line} 行的引号后有多余内容。`);
    else if (!closed) field += char;
  }
  if (quoted) throw new Error(`第 ${rowLine} 行起有未闭合的引号。`);
  finish();
  return rows;
}

export function previewWordbook(text: string, format: "csv" | "tsv" = "csv"): ImportPreview {
  const issues: ImportIssue[] = [];
  const fail = (row: number, message: string) => { issues.push({ row, message }); };
  if (size(text) > 200_000) return { words: [], issues: [{ row: 0, message: "文件超过 200 KB，请拆分后导入。" }], totalRows: 0 };
  let rows;
  try { rows = readDelimited(text, format === "tsv" ? "\t" : ","); }
  catch (error) { return { words: [], issues: [{ row: 0, message: (error as Error).message }], totalRows: 0 }; }
  if (rows.length < 2) return { words: [], issues: [{ row: 0, message: "需要一行表头和至少一条词汇。" }], totalRows: 0 };
  const header = rows[0].cells.map((value) => aliases[clean(value).toLowerCase().replaceAll("_", "")] ?? clean(value));
  for (const required of ["word", "meaning", "context"]) if (!header.includes(required)) fail(1, `缺少必需列：${required}。`);
  if (new Set(header).size !== header.length) fail(1, "表头含重复列，请保留一份。");
  const totalRows = rows.length - 1;
  if (totalRows > MAX_WORDS) fail(0, `每本最多 ${MAX_WORDS} 个词，请拆分词表。`);
  if (issues.length) return { words: [], issues, totalRows };
  const entries: { row: number; word: Omit<WordItem, "id">; distractors: string[] }[] = [];
  const seen = new Set<string>();
  for (const row of rows.slice(1)) {
    if (row.cells.length !== header.length) { fail(row.line, `有 ${row.cells.length} 列，表头有 ${header.length} 列；含逗号的内容需用双引号包住。`); continue; }
    const values = Object.fromEntries(header.map((key, index) => [key, clean(row.cells[index])]));
    const start = issues.length;
    if (!wordPattern.test(values.word)) fail(row.line, "word 应为 1–80 个英文字母、空格、连字符或撇号。");
    if (!values.meaning || values.meaning.length > 100) fail(row.line, "meaning 不能为空，且最多 100 个字符。");
    if (!values.context || values.context.length > 500 || !hasTarget(values.context, values.word)) fail(row.line, "context 需包含完整目标词，且最多 500 个字符。");
    if ((values.explanation?.length ?? 0) > 500 || (values.phonetic?.length ?? 0) > 100 || (values.partOfSpeech?.length ?? 0) > 50 || (values.unit?.length ?? 0) > 40) fail(row.line, "可选字段过长：解析最多 500、音标 100、词性 50、主题 40 个字符。");
    const key = values.word.toLowerCase();
    if (seen.has(key)) fail(row.line, `单词 ${values.word} 在词表中重复。请合并后再导入。`);
    seen.add(key);
    const distractors = [values.distractor1, values.distractor2, values.distractor3].filter(Boolean);
    if (distractors.length && (distractors.length !== 3 || distractors.some((item) => item.length > 100) || new Set([...distractors, values.meaning]).size !== 4)) fail(row.line, "请提供三个互不重复、且不同于正确释义的干扰项，每项最多 100 个字符。");
    if (issues.length !== start) continue;
    entries.push({ row: row.line, distractors, word: {
      word: values.word, meaning: values.meaning, context: values.context,
      phonetic: values.phonetic || "", partOfSpeech: values.partOfSpeech || "",
      unit: values.unit || "我的词汇", prompt: `结合上下文，${values.word} 在句中最接近什么意思？`,
      choices: [], answerIndex: 0, explanation: values.explanation || `在这个句子里，${values.word} 表示“${values.meaning}”。`,
    } });
  }
  for (const [index, entry] of entries.entries()) {
    const distractors = entry.distractors.length ? entry.distractors : [...new Set(entries.filter((item) => item !== entry).map((item) => item.word.meaning))].filter((meaning) => meaning !== entry.word.meaning).slice(0, 3);
    if (distractors.length < 3) { fail(entry.row, "自动生成选择题需要至少 4 种不同释义；也可填写 distractor1–3 三个干扰项。"); continue; }
    const choices = [...distractors];
    const answerIndex = index % 4;
    choices.splice(answerIndex, 0, entry.word.meaning);
    entry.word.choices = choices;
    entry.word.answerIndex = answerIndex;
  }
  return { words: entries.map((entry) => entry.word), issues, totalRows };
}

export function makeImportedBook(name: string, source: string, words: ImportPreview["words"], importedAt: string): ImportedBook {
  const id = contentId(words);
  const book: ImportedBook = {
    id, name: clean(name), source: clean(source), importedAt, subtitle: `${words.length} 个词 · 自定义词书`, category: "自定义", tint: "ink", mark: "词",
    wordIds: words.map((_, index) => `${id}-w${index + 1}`),
    words: words.map((word, index) => ({ ...word, id: `${id}-w${index + 1}` })),
  };
  return validateImportedBook(book);
}

/** Validate full content again at the server boundary and when reading local caches. */
export function validateImportedBook(value: unknown): ImportedBook {
  if (!value || typeof value !== "object") throw new Error("词书内容有误。");
  const item = value as ImportedBook;
  if (typeof item.id !== "string" || !/^custom-[a-f0-9]{64}$/.test(item.id)) throw new Error("词书编号有误。");
  if (typeof item.name !== "string" || !item.name.trim() || item.name.trim().length > 40) throw new Error("词书名称需为 1–40 个字符。");
  if (typeof item.source !== "string" || !item.source.trim() || item.source.trim().length > 200) throw new Error("请填写内容来源，最多 200 个字符。");
  if (typeof item.importedAt !== "string" || !Number.isFinite(Date.parse(item.importedAt))) throw new Error("导入时间有误。");
  if (!Array.isArray(item.words) || !item.words.length || item.words.length > MAX_WORDS) throw new Error(`词书需包含 1–${MAX_WORDS} 个词。`);
  const ids = new Set<string>();
  const words = item.words.map((word, index) => {
    if (!word || typeof word !== "object" || word.id !== `${item.id}-w${index + 1}`) throw new Error("词条编号有误。");
    for (const [field, limit] of Object.entries({ word: 80, phonetic: 100, partOfSpeech: 50, meaning: 100, context: 500, prompt: 200, explanation: 500, unit: 40 })) {
      if (typeof word[field as keyof WordItem] !== "string" || (word[field as keyof WordItem] as string).length > limit) throw new Error(`词条 ${index + 1} 的 ${field} 字段有误。`);
    }
    if (!wordPattern.test(word.word) || !word.meaning.trim() || !word.prompt.trim() || !hasTarget(word.context, word.word)) throw new Error(`词条 ${index + 1} 缺少有效的单词、释义或语境。`);
    if (ids.has(word.word.toLowerCase())) throw new Error("词书中存在重复单词。");
    ids.add(word.word.toLowerCase());
    if (!Array.isArray(word.choices) || word.choices.length !== 4 || word.choices.some((choice) => typeof choice !== "string" || !choice.trim() || choice.length > 100) || new Set(word.choices.map(clean)).size !== 4 || !Number.isInteger(word.answerIndex) || word.answerIndex < 0 || word.answerIndex > 3 || word.choices[word.answerIndex] !== word.meaning) throw new Error(`词条 ${index + 1} 的选项或答案有误。`);
    return { id: word.id, word: clean(word.word), meaning: clean(word.meaning), phonetic: clean(word.phonetic), partOfSpeech: clean(word.partOfSpeech), context: clean(word.context), prompt: clean(word.prompt), explanation: clean(word.explanation), unit: clean(word.unit), choices: [...word.choices], answerIndex: word.answerIndex };
  });
  if (contentId(words) !== item.id) throw new Error("词书编号与内容不一致，请重新生成词书。");
  const book: ImportedBook = { id: item.id, name: clean(item.name), source: clean(item.source), importedAt: item.importedAt, words, wordIds: words.map((word) => word.id), subtitle: `${words.length} 个词 · 自定义词书`, category: "自定义", tint: "ink", mark: "词" };
  if (size(JSON.stringify(book)) > MAX_IMPORT_BYTES) throw new Error("词书内容过大，请减少词条或缩短解析后再导入。");
  return book;
}

function contentId(words: Omit<WordItem, "id">[]) {
  const content = words.map((word) => ({
    word: clean(word.word), meaning: clean(word.meaning), phonetic: clean(word.phonetic), partOfSpeech: clean(word.partOfSpeech),
    context: clean(word.context), prompt: clean(word.prompt), explanation: clean(word.explanation), unit: clean(word.unit), choices: word.choices, answerIndex: word.answerIndex,
  }));
  return "custom-" + bytesToHex(sha256(new TextEncoder().encode(JSON.stringify(content))));
}
