import { wordClassLabel } from "./learner-gloss.ts";
import type { WordItem } from "./study-data.ts";
import type { StudyProgress } from "./study-engine.ts";
import { familiarityLabels } from "./word-collection.ts";

export type WordlistExportRow = {
  id: string;
  word: string;
  phonetic: string;
  partOfSpeech: string;
  meaning: string;
  context: string;
  note?: string;
  familiarity?: string;
  familiarityKey?: string;
  books?: string[];
};

export type StudySheetMode = "bilingual" | "hide-meaning" | "hide-word";

export function buildExportRows(
  words: readonly WordItem[],
  options: {
    notes?: Readonly<Record<string, string>>;
    collection?: StudyProgress["wordCollection"];
    books?: readonly { id: string; name: string; wordIds: readonly string[] }[];
  } = {},
): WordlistExportRow[] {
  const { notes, collection, books } = options;
  return words.map((word) => {
    const rawNote = notes?.[word.id]?.trim();
    const famValue = collection?.[word.id]?.familiarity?.value;
    const famLabel = famValue ? familiarityLabels[famValue] : undefined;
    const bookNames = books
      ? books.filter((book) => book.wordIds.includes(word.id)).map((book) => book.name)
      : undefined;
    return {
      id: word.id,
      word: word.word,
      phonetic: word.phonetic,
      partOfSpeech: wordClassLabel(word),
      meaning: word.meaning,
      context: word.context,
      ...(rawNote ? { note: rawNote } : {}),
      ...(famLabel ? { familiarity: famLabel, familiarityKey: famValue } : {}),
      ...(bookNames && bookNames.length > 0 ? { books: bookNames } : {}),
    };
  });
}

export function neutralizeFormulaCell(value: string): string {
  const trimmed = value.replace(/^[\r\n]+|[\r\n]+$/g, "");
  if (/^[=+@]/.test(trimmed)) {
    return `'${trimmed}`;
  }
  return trimmed;
}

function escapeCsvCell(value: string): string {
  const safe = neutralizeFormulaCell(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function formatWordlistCsv(rows: readonly WordlistExportRow[]): string {
  const header = "word,phonetic,partOfSpeech,meaning,context,explanation";
  const lines = rows.map((row) =>
    [
      row.word,
      row.phonetic,
      row.partOfSpeech,
      row.meaning,
      row.context,
      row.note ?? "",
    ]
      .map(escapeCsvCell)
      .join(","),
  );
  return `\uFEFF${[header, ...lines].join("\n")}\n`;
}

function sanitizeTsvField(value: string): string {
  return value.replace(/[\t\r\n]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

export function formatAnkiTsv(rows: readonly WordlistExportRow[]): string {
  const header = [
    "#separator:tab",
    "#html:false",
    "#columns:Front\tBack\tTags",
  ];
  const lines = rows.map((row) => {
    const front = sanitizeTsvField(
      [row.word, row.phonetic, row.partOfSpeech].filter(Boolean).join(" · "),
    );
    const back = sanitizeTsvField(
      [
        row.meaning,
        row.context ? `例句：${row.context}` : "",
        row.note ? `助记：${row.note}` : "",
      ]
        .filter(Boolean)
        .join(" | "),
    );
    const tags = [
      "cizhou",
      row.familiarityKey && row.familiarityKey !== "unmarked" ? row.familiarityKey : "",
      row.note ? "has-note" : "",
    ]
      .filter(Boolean)
      .join(" ");
    return `${front}\t${back}\t${tags}`;
  });
  return `${[...header, ...lines].join("\n")}\n`;
}

export function formatPlainWordlist(
  rows: readonly WordlistExportRow[],
  mode: StudySheetMode = "bilingual",
): string {
  return rows
    .map((row, index) => {
      const n = index + 1;
      const pron = row.phonetic ? ` [${row.phonetic}]` : "";
      if (mode === "hide-meaning") {
        return `${n}. ${row.word}${pron} — ________`;
      }
      if (mode === "hide-word") {
        return `${n}. ________ — ${row.meaning}`;
      }
      return `${n}. ${row.word}${pron} — ${row.meaning}`;
    })
    .join("\n");
}

export function makeExportFilename(
  prefix: string,
  ext: "csv" | "tsv",
  now: Date = new Date(),
): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "cizhou-words";
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${safePrefix}-${y}-${m}-${d}.${ext}`;
}
