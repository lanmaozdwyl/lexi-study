import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { starterPreview } from "../../lib/starter-preview.ts";
import { readDelimited } from "../../lib/wordbook-import.ts";
import { choiceOrder } from "../../public/offline-store.js";

// Review codes follow the original CSV rows, independently of the shelf order.
const editions = [
  ["D", "daily-life-50.csv", "be12a824776e32dca3b89852a8bf4fab203d8d1bf9baec7f9d19337c1e765125"],
  ["S", "study-campus-50.csv", "29f800949331eb10c7013cb56d293bd51defe4063ab47ef629720cb865aada95"],
  ["W", "workplace-50.csv", "6a777485b9b89e48d12a1f793cc15ccd696a32e609da80e8097e4a6a72183ff2"],
] as const;

export async function readChoices() {
  const rows = [];
  for (const [prefix, file, digest] of editions) {
    const csv = await readFile(new URL("../../public/wordbooks/" + file, import.meta.url), "utf8");
    assert.equal(createHash("sha256").update(csv).digest("hex"), digest, file + " 内容已变，请先复核原题与编号");
    const book = starterPreview(file, csv);
    const [header, ...records] = readDelimited(csv, ",");
    assert.equal(records.length, 50);
    for (const [index, item] of book.words.entries()) {
      const code = prefix + String(index + 1).padStart(2, "0");
      const { line, cells } = records[index];
      const fields = Object.fromEntries(header.cells.map((key, i) => [key, cells[i]]));
      assert.equal(line, index + 2, code + " 行号不符");
      assert.equal(item.id, book.id + "-w" + (index + 1), code + " 词条编号不符");
      const { context, word, unit, prompt, explanation } = item;
      for (const key of ["word", "context", "unit", "meaning", "explanation"] as const) {
        assert.equal(item[key], fields[key], code + " 原题字段不符 " + key);
      }
      // The study room and starter reader reorder choices by word ID. The import
      // preview's answerIndex alone would give a different answer on the page.
      const order = choiceOrder(item.id);
      const choices = order.map(i => item.choices[i]);
      const answer = order.indexOf(item.answerIndex);
      assert.equal(choices.length, 4);
      assert.equal(new Set(choices).size, 4);
      assert.equal(choices[answer], fields.meaning, code + " 正确项不符");
      assert.deepEqual(choices.filter((_, i) => i !== answer).sort(),
        [fields.distractor1, fields.distractor2, fields.distractor3].sort(), code + " 干扰项不符");
      rows.push({ code, file, line, title: book.title, unit, word, context, prompt, choices, answer, explanation });
    }
  }
  assert.equal(new Set(rows.map(row => row.code)).size, 150);
  return rows;
}

export type ChoiceRow = Awaited<ReturnType<typeof readChoices>>[number];
