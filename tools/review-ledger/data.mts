import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { recallSentence } from "../../lib/recall.ts";
import { starterPreview } from "../../lib/starter-preview.ts";
import { readDelimited } from "../../lib/wordbook-import.ts";
import { choiceOrder } from "../../public/offline-store.js";

// Pin the 5 official source files so offline review ledgers stay bound to immutable materials.
const csvSources = [
  ["D", "daily-life-50.csv", "be12a824776e32dca3b89852a8bf4fab203d8d1bf9baec7f9d19337c1e765125"],
  ["S", "study-campus-50.csv", "29f800949331eb10c7013cb56d293bd51defe4063ab47ef629720cb865aada95"],
  ["W", "workplace-50.csv", "6a777485b9b89e48d12a1f793cc15ccd696a32e609da80e8097e4a6a72183ff2"],
] as const;

const exampleSources = [
  ["content/second-examples.json", "9c3b6a08d388825d74ebf2f7f315d2760ce5eb25dee4b66a893adf37b14753bb"],
  ["content/workplace-second-examples.json", "2ca2f2a0500478df26867dd80a0127afba67fd7f0c334d69676fe4abc36a5ebd"],
] as const;

type ExampleGroup = { bookId: string; examples: { wordId: string; word: string; context: string }[] };

async function readPinnedText(relativePath: string, expectedSha256: string) {
  const bytes = await readFile(new URL("../../" + relativePath, import.meta.url));
  const actual = createHash("sha256").update(bytes).digest("hex");
  assert.equal(actual, expectedSha256, relativePath + " 内容已变，请先复核原题、例句与编号");
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export async function readLedgerMaterials() {
  const groups: ExampleGroup[] = [];
  for (const [path, sha] of exampleSources) {
    const parsed: ExampleGroup[] = JSON.parse(await readPinnedText(path, sha));
    assert.ok(Array.isArray(parsed), path + " 应为数组");
    groups.push(...parsed);
  }
  assert.equal(groups.length, 3, "第二例句应覆盖三册");
  const examplesByBook = new Map(groups.map(group => [group.bookId, group.examples]));
  assert.equal(examplesByBook.size, 3, "第二例句书号重复");

  const seenSentences = new Set<string>();
  const items = [];

  for (const [prefix, file, sha] of csvSources) {
    const csv = await readPinnedText("public/wordbooks/" + file, sha);
    const book = starterPreview(file, csv);
    const [header, ...records] = readDelimited(csv, ",");
    assert.equal(book.words.length, 50, file + " 应有 50 词");
    assert.equal(records.length, 50, file + " 记录行应为 50");

    const bookExamples = examplesByBook.get(book.id);
    assert.ok(bookExamples && bookExamples.length === 50, file + " 缺少 50 条第二例句");
    examplesByBook.delete(book.id);
    const exampleById = new Map(bookExamples.map(entry => [entry.wordId, entry]));
    assert.equal(exampleById.size, 50, file + " 第二例句词条编号重复");

    for (const [index, item] of book.words.entries()) {
      const code = prefix + String(index + 1).padStart(2, "0");
      const { line, cells } = records[index];
      const fields = Object.fromEntries(header.cells.map((key, col) => [key, cells[col]]));
      assert.equal(line, index + 2, code + " 行号不符");
      assert.equal(item.id, book.id + "-w" + (index + 1), code + " 词条编号不符");
      for (const key of ["word", "context", "unit", "meaning", "explanation"] as const) {
        assert.equal(item[key], fields[key], code + " 原题字段不符 " + key);
      }

      const second = exampleById.get(item.id);
      assert.ok(second && second.word === item.word, code + " 缺少同编号同拼写第二例句");

      for (const sentence of [item.context, second.context]) {
        assert.ok(!sentence.includes("______") &&
          recallSentence({ word: item.word, context: sentence }).split("______").length === 2,
        code + " 语境应恰含一个目标词");
        assert.ok(!seenSentences.has(sentence), code + " 语境重复");
        seenSentences.add(sentence);
      }

      // Align options with the actual study display order from offline-store.js.
      const order = choiceOrder(item.id);
      const choices = order.map(i => item.choices[i]);
      const answer = order.indexOf(item.answerIndex);
      assert.equal(choices.length, 4);
      assert.equal(new Set(choices).size, 4);
      assert.equal(choices[answer], fields.meaning, code + " 正确项不符");
      assert.deepEqual(
        choices.filter((_, i) => i !== answer).sort(),
        [fields.distractor1, fields.distractor2, fields.distractor3].sort(),
        code + " 干扰项不符",
      );

      items.push({
        code,
        book: prefix,
        file,
        line,
        bookId: book.id,
        wordId: item.id,
        title: book.title,
        unit: item.unit,
        word: item.word,
        meaning: item.meaning,
        context: item.context,
        second: second.context,
        prompt: item.prompt,
        choices,
        answer,
        explanation: item.explanation,
      });
    }
  }

  assert.equal(items.length, 150, "总题数应为 150");
  assert.equal(new Set(items.map(item => item.code)).size, 150, "题号不全或重复");
  assert.equal(seenSentences.size, 300, "三册应含 300 条唯一语境");

  const materialsSha256 = createHash("sha256")
    .update(JSON.stringify({ csvSources, exampleSources, items }))
    .digest("hex");

  return { materialsSha256, items };
}

export type LedgerItem = Awaited<ReturnType<typeof readLedgerMaterials>>["items"][number];
export type LedgerMaterials = Awaited<ReturnType<typeof readLedgerMaterials>>;
