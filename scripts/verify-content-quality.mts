import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { exportWordbookCsv } from "../lib/book-management.ts";
import { recallSentence } from "../lib/recall.ts";
import { secondExample } from "../lib/second-example.ts";
import { starterPreview } from "../lib/starter-preview.ts";
import { starterWordbooks } from "../lib/starter-wordbooks.ts";
import { previewWordbookEdits, wordbookDrafts, type WordDraft } from "../lib/wordbook-editor.ts";
import { makeImportedBook, previewWordbook, type ImportedBook } from "../lib/wordbook-import.ts";
import { verifyContentExpansion } from "./verify-content-expansion.mts";

// The 0.9 verifier already pins both older CSVs and content IDs. Pin the other
// two immutable files here, including whitespace and a possible leading BOM.
const workplaceId = "custom-b9b4452ef4cd2c0da9c78c9b8346c09ad669bb0664fa9cbb98b8482d31f904ff";
const workplaceSha = "6a777485b9b89e48d12a1f793cc15ccd696a32e609da80e8097e4a6a72183ff2";
const oldExamplesSha = "9c3b6a08d388825d74ebf2f7f315d2760ce5eb25dee4b66a893adf37b14753bb";
const flagged = ["D05", "D09", "D13", "D16", "D30", "D36", "D38", "D43", "D49", "S23", "S41"];
const strategy = { keepOriginal: true, release: "opt-in-new-edition-only", migrateProgress: false };

type Group = { bookId: string; examples: { wordId: string; word: string; context: string }[] };
type Candidate = {
  code: string; bookId: string; wordId: string; word: string; status: string;
  original: WordDraft; proposed: WordDraft; reason: string; versionStrategy: typeof strategy;
};

async function readText(path: string) {
  const bytes = await readFile(new URL(path, import.meta.url));
  return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
}

export async function loadQualityInputs() {
  const csv: Record<string, string> = {};
  for (const { file } of starterWordbooks) csv[file] = await readText(`../public/wordbooks/${file}`);
  const original = await readText("../content/second-examples.json");
  const workplace: Group[] = JSON.parse(await readText("../content/workplace-second-examples.json"));
  const candidates: Candidate[] = JSON.parse(await readText("../content/revision-candidates.json"));
  return { csv, original, workplace, candidates };
}

function checkText(value: string, label: string) {
  assert.ok(typeof value === "string" && value.trim(), label + " 不得留空");
  assert.equal(value, value.trim().normalize("NFC"), label + " 空白或规范化异常");
  assert.doesNotMatch(value, /[\p{Cc}\p{Cf}\uFFFD]/u, label + " 控制或替换字符");
}

function checkSentence(seen: Set<string>, word: string, context: string) {
  checkText(context, word);
  assert.ok(context.length <= 500, word + " 超过 500 字符");
  assert.match(context, /^[A-Z].*[.?!]$/u, word + " 缺少句首大写或句末标点");
  assert.ok(!context.includes("______"), word + " 例句已含空格标记");
  const masked = recallSentence({ word, context });
  assert.equal(masked.split("______").length, 2, word + " 应有且仅有一个完整目标词");
  assert.equal(masked.toLowerCase().replace("______", word.toLowerCase()), context.toLowerCase());
  const key = context.normalize("NFKC").toLowerCase().replace(/[\s\p{P}]+/gu, " ").trim();
  assert.ok(!seen.has(key), word + " 重复语境");
  seen.add(key);
}

function checkCandidates(candidates: Candidate[], books: ImportedBook[], sentences: Set<string>) {
  assert.ok(Array.isArray(candidates));
  assert.deepEqual(candidates.map(c => c.code).sort(), flagged, "需逐一覆盖原 11 道候选");
  const seen = new Set(sentences); // Drafts never count towards the 300 published contexts.
  for (const { code, bookId, wordId, word, original, proposed, reason, status, versionStrategy } of candidates) {
    const book = books[code.startsWith("D") ? 0 : 1];
    const index = Number(code.slice(1)) - 1;
    const drafts = wordbookDrafts(book);
    assert.equal(bookId, book.id, code + " bookId");
    assert.equal(wordId, book.wordIds[index], code + " wordId");
    assert.equal(word, book.words[index].word, code + " 目标词");
    assert.deepEqual(original, drafts[index], code + " 原文必须与原书十列一致");
    assert.equal(status, "pending-review", code + " 必须待审");
    assert.deepEqual(versionStrategy, strategy, code + " 旧版保留、另版自选、不迁移");
    checkText(reason, code + " 理由");
    assert.match(reason, /\p{Script=Han}/u);
    assert.deepEqual(Object.keys(proposed).sort(), Object.keys(original).sort(), code + " 建议须含完整十列");
    for (const field of ["word", "meaning", "unit", "partOfSpeech", "phonetic"] as const) {
      assert.equal(proposed[field], original[field], code + " 不改变目标字段 " + field);
    }
    for (const [field, value] of Object.entries(proposed)) checkText(value, code + " " + field);
    assert.notEqual(proposed.explanation, original.explanation, code + " 须更新解析");
    assert.match(proposed.explanation, /\p{Script=Han}/u);
    assert.ok(proposed.explanation.includes(word), code + " 解析缺少目标词");
    checkSentence(seen, word, proposed.context);
    const choices = [proposed.meaning, proposed.distractor1, proposed.distractor2, proposed.distractor3];
    for (const choice of choices) assert.match(choice, /\p{Script=Han}/u);
    assert.equal(new Set(choices.map(c => c.normalize("NFKC").replace(/\s/gu, ""))).size, 4, code + " 重复选项");

    // Edit just this row in memory, using the same answer indices as the editor.
    drafts[index] = proposed;
    const preview = previewWordbookEdits(book, drafts);
    assert.deepEqual(preview.issues, [], code + " 编辑预览");
    const copy = makeImportedBook(book.name, book.source, preview.words, book.importedAt);
    assert.notEqual(copy.id, book.id);
    assert.deepEqual(wordbookDrafts(copy), drafts);
    assert.equal(copy.words[index].answerIndex, book.words[index].answerIndex);
    for (const item of copy.words) assert.equal(secondExample(copy.id, item), undefined);
  }
}

export function verifyContentQuality({ csv, original, workplace, candidates }: Awaited<ReturnType<typeof loadQualityInputs>>) {
  const digest = (text: string) => createHash("sha256").update(text).digest("hex");
  assert.equal(digest(original), oldExamplesSha, "旧 100 句 SHA-256");
  assert.equal(digest(csv["workplace-50.csv"]), workplaceSha, "职场 CSV SHA-256");
  const examples: Group[] = JSON.parse(original);
  const { books } = verifyContentExpansion({ csv, examples });
  assert.equal(books[2].id, workplaceId);
  assert.ok(Array.isArray(workplace) && workplace.length === 1, "仅应有一组职场补句");
  assert.equal(workplace[0].bookId, workplaceId, "职场 bookId");
  const groups = [...examples, ...workplace];
  const seen = new Set<string>();
  let total = 0;
  for (const [i, book] of books.entries()) {
    const { file } = starterWordbooks[i];
    const trial = starterPreview(file, csv[file]);
    assert.equal(trial.id, book.id);
    assert.deepEqual(trial.words, book.words);
    const exported = previewWordbook(exportWordbookCsv(book), "csv");
    assert.deepEqual(exported.issues, []);
    const restored = makeImportedBook(book.name, book.source, exported.words, book.importedAt);
    assert.deepEqual(restored, book, file + " 回导改变原书");
    const group = groups.find(g => g.bookId === book.id);
    assert.ok(group && Array.isArray(group.examples) && group.examples.length === 50, file + " 应有 50 条补句");
    const byId = new Map(group.examples.map(e => [e.wordId, e]));
    assert.equal(byId.size, 50, file + " 重复 wordId");
    for (const [index, item] of restored.words.entries()) {
      assert.equal(item.id, `${book.id}-w${index + 1}`);
      assert.equal(restored.wordIds[index], item.id);
      const alt = byId.get(item.id);
      assert.ok(alt, item.id + " 缺少对应 wordId");
      assert.equal(alt.word, item.word, item.id + " 拼写不符");
      checkSentence(seen, item.word, item.context);
      checkSentence(seen, item.word, alt.context);
      assert.equal(secondExample(restored.id, item), alt.context, item.word + " 运行时匹配错误");
      total++;
    }
  }
  assert.equal(total, 150);
  assert.equal(seen.size, 300);
  checkCandidates(candidates, books, seen);
  return { books, words: total, contexts: seen.size, pending: candidates.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = verifyContentQuality(await loadQualityInputs());
  for (const book of result.books) console.log(book.name, book.id);
  console.log(`原三册字节、编号、试读及回导一致，旧 100 条补句未变。共 ${result.words} 词、${result.contexts} 个可挖空语境。`);
  console.log(`另验 ${result.pending} 道待审候选，仅内存试装。未计入语境，语义与教学质量仍需独立审核。`);
}
