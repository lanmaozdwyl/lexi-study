import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { recallSentence } from "../../lib/recall.ts";
import { starterPreview, type StarterPreview } from "../../lib/starter-preview.ts";

// File identity is fixed independently of shelf order and localized display names.
const sources = [
  ["D", "daily-life-50.csv", "be12a824776e32dca3b89852a8bf4fab203d8d1bf9baec7f9d19337c1e765125"],
  ["S", "study-campus-50.csv", "29f800949331eb10c7013cb56d293bd51defe4063ab47ef629720cb865aada95"],
  ["W", "workplace-50.csv", "6a777485b9b89e48d12a1f793cc15ccd696a32e609da80e8097e4a6a72183ff2"],
] as const;

type Group = { bookId: string; examples: { wordId: string; word: string; context: string }[] };

async function readSource(path: string, digest: string) {
  const bytes = await readFile(new URL("../../" + path, import.meta.url));
  assert.equal(createHash("sha256").update(bytes).digest("hex"), digest, path + " 已变，请复核题号与内容");
  return bytes.toString("utf8");
}

export async function readSources() {
  const books = await Promise.all(sources.map(async ([, file, digest]) =>
    starterPreview(file, await readSource("public/wordbooks/" + file, digest))));
  const original: Group[] = JSON.parse(await readSource("content/second-examples.json",
    "9c3b6a08d388825d74ebf2f7f315d2760ce5eb25dee4b66a893adf37b14753bb"));
  const workplace: Group[] = JSON.parse(await readSource("content/workplace-second-examples.json",
    "2ca2f2a0500478df26867dd80a0127afba67fd7f0c334d69676fe4abc36a5ebd"));
  return { books, groups: [...original, ...workplace] };
}

export function pairExamples({ books, groups }: { books: StarterPreview[]; groups: Group[] }) {
  assert.equal(books.length, 3);
  assert.equal(groups.length, 3);
  const byBook = new Map(groups.map(group => [group.bookId, group.examples]));
  assert.equal(byBook.size, 3, "补句书号重复");
  const sentences = new Set<string>();
  const rows = sources.flatMap(([prefix, file]) => {
    const book = books.find(entry => entry.file === file);
    assert.ok(book && book.words.length === 50, file + " 应有 50 题");
    const group = byBook.get(book.id);
    assert.ok(group && group.length === 50, file + " 应有 50 条同书补句");
    byBook.delete(book.id);
    const byId = new Map(group.map(entry => [entry.wordId, entry]));
    assert.equal(byId.size, 50, file + " 补句词条编号重复");
    return book.words.map(({ id, word, meaning, context, unit }, index) => {
      const code = prefix + String(index + 1).padStart(2, "0");
      assert.equal(id, book.id + "-w" + (index + 1), code + " 词条与行号不符");
      const other = byId.get(id);
      assert.ok(other && other.word === word, code + " 缺少同编号同拼写的补句");
      for (const sentence of [context, other.context]) {
        assert.ok(!sentence.includes("______") &&
          recallSentence({ word, context: sentence }).split("______").length === 2,
        code + " 语境应恰含一个目标词");
        assert.ok(!sentences.has(sentence), code + " 语境重复");
        sentences.add(sentence);
      }
      return { code, title: book.title, unit, file, line: index + 2, word, meaning, context, second: other.context };
    });
  });
  assert.equal(new Set(rows.map(row => row.code)).size, 150, "题号不全或重复");
  return rows;
}

export type ReviewRow = ReturnType<typeof pairExamples>[number];
