import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { filterCollection } from "../lib/collection-filter.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { clearLoadedOfficialCache, registerLoadedOfficialBook } from "../lib/study-catalog.ts";
import { createProgress } from "../lib/study-engine.ts";
import { readAllWordNotes, saveWordNote } from "../lib/word-notes.ts";
import { readDelimited } from "../lib/wordbook-import.ts";
import {
  buildExportRows,
  formatAnkiTsv,
  formatPlainWordlist,
  formatWordlistCsv,
  makeExportFilename,
  neutralizeFormulaCell,
} from "../lib/wordlist-export.ts";

test("formatWordlistCsv outputs BOM, quotes cells, neutralizes formulas, and round-trips through readDelimited", () => {
  const rows = [
    {
      id: "w-1",
      word: "allocate",
      phonetic: "/ˈæləkeɪt/",
      partOfSpeech: "动词",
      meaning: "分配, 拨给",
      context: 'Teams "allocate" funds\nwisely.',
      note: "=SUM(A1) 记住 alloc- 分配",
    },
    {
      id: "w-2",
      word: "resilient",
      phonetic: "/rɪˈzɪliənt/",
      partOfSpeech: "形容词",
      meaning: "有弹性的",
      context: "Cities stay resilient.",
      note: "+prefix re- 弹回",
    },
  ];

  assert.equal(neutralizeFormulaCell("=SUM(A1)"), "'=SUM(A1)");
  assert.equal(neutralizeFormulaCell("@cmd"), "'@cmd");
  assert.equal(neutralizeFormulaCell("+123"), "'+123");
  assert.equal(neutralizeFormulaCell("/ˈæləkeɪt/"), "/ˈæləkeɪt/");

  const csv = formatWordlistCsv(rows);
  assert.ok(csv.startsWith("\uFEFFword,phonetic,partOfSpeech,meaning,context,explanation\n"));
  assert.ok(csv.includes('"\'=SUM(A1) 记住 alloc- 分配"') || csv.includes("'=SUM(A1) 记住 alloc- 分配"));
  assert.ok(csv.includes('"+prefix re- 弹回"') === false);

  const parsed = readDelimited(csv, ",");
  assert.equal(parsed.length, 3);
  assert.deepEqual(parsed[0].cells, [
    "word",
    "phonetic",
    "partOfSpeech",
    "meaning",
    "context",
    "explanation",
  ]);
  assert.equal(parsed[1].cells[0], "allocate");
  assert.equal(parsed[1].cells[3], "分配, 拨给");
  assert.equal(parsed[1].cells[4], 'Teams "allocate" funds\nwisely.');
  assert.equal(parsed[1].cells[5], "'=SUM(A1) 记住 alloc- 分配");
  assert.equal(parsed[2].cells[5], "'+prefix re- 弹回");
});

test("formatAnkiTsv produces strict 3-column Anki TSV and sanitizes embedded tabs/newlines", () => {
  const rows = [
    {
      id: "w-1",
      word: "sustain",
      phonetic: "/səˈsteɪn/",
      partOfSpeech: "动词",
      meaning: "维持；支撑",
      context: "Hard work\tsustains\nlong-term growth.",
      note: "词根 tain\t拿住",
      familiarity: "模糊",
      familiarityKey: "unsure",
    },
    {
      id: "w-2",
      word: "calm",
      phonetic: "/kɑːm/",
      partOfSpeech: "形容词",
      meaning: "平静的",
      context: "Stay calm.",
    },
  ];

  const tsv = formatAnkiTsv(rows);
  const lines = tsv.trimEnd().split("\n");
  assert.equal(lines[0], "#separator:tab");
  assert.equal(lines[1], "#html:false");
  assert.equal(lines[2], "#columns:Front\tBack\tTags");
  assert.equal(lines.length, 5);

  const row1 = lines[3].split("\t");
  assert.equal(row1.length, 3);
  assert.equal(row1[0], "sustain · /səˈsteɪn/ · 动词");
  assert.ok(row1[1].includes("维持；支撑"));
  assert.ok(row1[1].includes("例句：Hard work sustains long-term growth."));
  assert.ok(row1[1].includes("助记：词根 tain 拿住"));
  assert.equal(row1[2], "cizhou unsure has-note");

  const row2 = lines[4].split("\t");
  assert.equal(row2.length, 3);
  assert.equal(row2[2], "cizhou");
});

test("formatPlainWordlist masks answers accurately across all modes and makeExportFilename sanitizes", () => {
  const rows = [
    {
      id: "w-1",
      word: "corridor",
      phonetic: "/ˈkɒrɪdɔː/",
      partOfSpeech: "名词",
      meaning: "走廊",
      context: "A green corridor connects parks.",
    },
  ];

  const bilingual = formatPlainWordlist(rows, "bilingual");
  assert.equal(bilingual, "1. corridor [/ˈkɒrɪdɔː/] — 走廊");

  const hideMeaning = formatPlainWordlist(rows, "hide-meaning");
  assert.equal(hideMeaning, "1. corridor [/ˈkɒrɪdɔː/] — ________");
  assert.ok(!hideMeaning.includes("走廊"));

  const hideWord = formatPlainWordlist(rows, "hide-word");
  assert.equal(hideWord, "1. ________ — 走廊");
  assert.ok(!hideWord.toLowerCase().includes("corridor"));

  const name = makeExportFilename("cizhou collection!", "csv", new Date(2026, 11, 19));
  assert.equal(name, "cizhou-collection-2026-12-19.csv");
  assert.equal(makeExportFilename("cizhou-mistakes", "tsv", new Date(2026, 0, 5)), "cizhou-mistakes-2026-01-05.tsv");
});

test("filterCollection supports notesOnly, notedCount, note search, and stays backward compatible", (t) => {
  clearLoadedOfficialCache();
  const cet4 = buildOfficialBookWords(
    JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet4.json", import.meta.url), "utf8")) as OfficialBookPayload,
  ).slice(0, 6);
  registerLoadedOfficialBook("official-cet4", cet4);
  t.after(() => clearLoadedOfficialCache());

  const progress = createProgress();
  const base = filterCollection(progress, {
    favoritesOnly: false,
    query: "",
    bookId: "",
    rating: "",
  });
  assert.ok(base.visible.length >= 2);
  assert.equal(base.notedCount, 0);

  const first = base.visible[0];
  const notes = { [first.id]: "独特助记口诀-星舟" };
  const notedOnly = filterCollection(progress, {
    favoritesOnly: false,
    notesOnly: true,
    query: "",
    bookId: "",
    rating: "",
    notes,
  });
  assert.equal(notedOnly.notedCount, 1);
  assert.deepEqual(notedOnly.matches.map((w) => w.id), [first.id]);

  const byNoteQuery = filterCollection(progress, {
    favoritesOnly: false,
    query: "星舟",
    bookId: "",
    rating: "",
    notes,
  });
  assert.deepEqual(byNoteQuery.matches.map((w) => w.id), [first.id]);

  const rows = buildExportRows(notedOnly.matches, { notes, collection: progress.wordCollection, books: base.books });
  assert.equal(rows[0].note, "独特助记口诀-星舟");
});

test("readAllWordNotes returns referentially stable snapshots and invalidates on saveWordNote", () => {
  const store = new Map<string, string>();
  const prevWindow = globalThis.window;
  const events: string[] = [];

  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => void store.set(key, value),
        removeItem: (key: string) => void store.delete(key),
      },
      dispatchEvent: (event: Event) => {
        events.push(event.type);
        return true;
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    },
  });

  try {
    const empty1 = readAllWordNotes("m17-owner");
    const empty2 = readAllWordNotes("m17-owner");
    assert.strictEqual(empty1, empty2);

    saveWordNote("m17-owner", "dict-alpha", "联想法 A");
    const snap1 = readAllWordNotes("m17-owner");
    const snap2 = readAllWordNotes("m17-owner");
    assert.strictEqual(snap1, snap2);
    assert.equal(snap1["dict-alpha"], "联想法 A");
    assert.notStrictEqual(snap1, empty1);
    assert.ok(events.includes("lexi-word-notes-change"));

    saveWordNote("m17-owner", "dict-alpha", "");
    const snap3 = readAllWordNotes("m17-owner");
    assert.equal(Object.keys(snap3).length, 0);
  } finally {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: prevWindow,
    });
  }
});
