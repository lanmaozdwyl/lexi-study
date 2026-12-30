import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { findImportOverlap, previewImport } from "../lib/import-overlap.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";
import { applyAnswer, createProgress } from "../lib/study-engine.ts";
import { addImportedBook } from "../lib/sync-engine.ts";

const at = "2026-12-14T12:00:00Z";
const header = "单词,释义,例句,干扰项1,干扰项2,干扰项3\n";
const row = (word: string, meaning: string) => [word, meaning, "We study " + word.trim() + ".", "看见", "增加", "同意"].join(",");
const preview = (...rows: string[]) => previewImport(header + rows.join("\n"), "csv");
const book = (name: string, ...rows: string[]) => makeImportedBook(name, "原创", preview(...rows).words, at);
const none = { groups: [], rowCount: 0, entryCount: 0 };

test("CSV physical lines survive blanks, BOM, multiline fields and shared official IDs", (t) => {
  clearLoadedOfficialCache();
  const cet4 = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet4.json", import.meta.url), "utf8")) as OfficialBookPayload);
  const ky = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-ky.json", import.meta.url), "utf8")) as OfficialBookPayload);
  registerLoadedOfficialBook("official-cet4", cet4);
  registerLoadedOfficialBook("official-ky", ky);
  t.after(() => clearLoadedOfficialCache());

  const abilityWord = cet4.find((w) => w.id === "dict-ability")!;
  const deliberateWord = cet4.find((w) => w.id === "dict-deliberate")!;
  const file = `\uFEFF${header}\r\n ${abilityWord.word.toUpperCase()} ,"能力,\n本领",We show ${abilityWord.word} daily.,停下,商定,离开\r\n` +
    row("zzunseen", "未收录") + "\r\n" + row(deliberateWord.word, "仔细考虑");
  const input = previewImport(file, "csv");
  assert.deepEqual(input, { ...previewWordbook(file), lines: [3, 5, 6] });
  const { groups, rowCount, entryCount } = findImportOverlap(input, {});
  assert.deepEqual([rowCount, entryCount], [2, 2]);
  assert.equal(groups[0].rows[0].line, 3);
  assert.equal(groups[0].entries[0].id, abilityWord.id);
  assert.ok(groups[0].entries[0].books.includes("大学英语四级"));
  assert.equal(groups[1].rows[0].line, 6);
  assert.equal(groups[1].entries[0].id, deliberateWord.id);
});

test("TSV homographs retain all live IDs, current titles and Chinese senses without reading private or archived fields", () => {
  clearLoadedOfficialCache();
  const input = previewImport((header + row("Bank", "河岸")).replaceAll(",", "\t"), "tsv");
  const first = book("旧名", row("bank", "银行"));
  const second = book("地理", row("BANK", "河岸"));
  const archived = book("不应读取", row("bank", "储存"));
  const forbidden = () => { throw new Error("unexpected read"); };
  Object.defineProperty(archived, "words", { get: forbidden });
  const owner = {
    customBooks: [archived, first, second],
    bookMetadata: { [archived.id]: { archived: true }, [first.id]: { name: "金融" } },
    get words() { return forbidden(); }, get activity() { return forbidden(); },
  };
  const match = findImportOverlap(input, owner);
  assert.deepEqual([match.rowCount, match.entryCount], [1, 2]);
  assert.deepEqual(match.groups[0].entries, [
    { id: first.wordIds[0], word: "bank", meaning: "银行", books: ["金融"] },
    { id: second.wordIds[0], word: "BANK", meaning: "河岸", books: ["地理"] },
  ]);
  assert.deepEqual(findImportOverlap(input, {}), none);
});

test("spacing affects only matching, counting both legal rows once and their common existing entry once", () => {
  clearLoadedOfficialCache();
  const input = preview(row("look  up", "向上看"), row(" LOOK UP ", "查阅"),
    row("look-up", "查询"), row("lookup", "检索"), row("it's", "它是"));
  assert.deepEqual(input.issues, []);
  const owner = { customBooks: [book("短语", row("Look up", "抬头"), row("it’s", "它是"))] };
  const before = structuredClone(input);
  const result = findImportOverlap(input, owner);
  assert.deepEqual([result.rowCount, result.entryCount], [2, 1]);
  assert.deepEqual(result.groups[0].rows.map(r => r.line), [2, 3]);
  assert.deepEqual(input, before);
});

test("no partial matches for duplicate, empty, malformed, oversized or 101-row files", () => {
  const valid = row("allocate", "分派");
  for (const file of ["", header, header + valid + "\n" + row(" Allocate ", "划拨"),
    header + valid + "\nabc", header + valid + "\n" + " ".repeat(200_001), header + (valid + "\n").repeat(101)]) {
    const input = previewImport(file, "csv");
    assert.ok(input.issues.length);
    assert.deepEqual(findImportOverlap(input, {}), none);
  }
});

test("100 rows at 500-word capacity keep distinct IDs, identical content, old scores and limits", () => {
  clearLoadedOfficialCache();
  const rows = Array.from({ length: 100 }, (_, i) =>
    row("term " + String.fromCharCode(97 + Math.floor(i / 26), 97 + i % 26), "释义" + i));
  const input = preview(...rows);
  const original = book("原书", ...rows);
  let owner = applyAnswer(addImportedBook(createProgress(), original), original.wordIds[0], false, new Date(at));
  for (let i = 1; i < 5; i++) owner = addImportedBook(owner, book("版本" + i, row("term aa", "新版" + i), ...rows.slice(1)));
  const before = structuredClone(owner);
  const result = findImportOverlap(input, owner);
  assert.deepEqual([result.rowCount, result.entryCount, result.groups.length], [100, 500, 100]);
  assert.equal(result.groups[99].entries.length, 5);
  const repeated = addImportedBook(owner, makeImportedBook("再导入", "自编", input.words, at));
  assert.equal(repeated.customBooks?.length, 5);
  assert.deepEqual(repeated.words, before.words);
  assert.throws(() => addImportedBook(owner, book("超额", rows[0])), /最多/);
  assert.deepEqual(owner, before);
});
