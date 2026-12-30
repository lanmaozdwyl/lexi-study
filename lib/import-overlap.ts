import { catalogBooks, catalogWords, type CatalogOwner } from "./study-catalog.ts";
import { previewWordbook, readDelimited, type ImportPreview } from "./wordbook-import.ts";

export type FilePreview = ImportPreview & { lines: number[] };

export function previewImport(text: string, format: "csv" | "tsv"): FilePreview {
  const preview = previewWordbook(text, format);
  // A valid preview has one word per record, but blank lines and quoted
  // newlines mean that its index is not the line number in the original file.
  const lines = preview.issues.length ? [] :
    readDelimited(text, format === "tsv" ? "\t" : ",").slice(1).map(row => row.line);
  return { ...preview, lines };
}

type Spelling = { word: string; meaning: string };
type Group = {
  rows: (Spelling & { line: number })[];
  entries: (Spelling & { id: string; books: string[] })[];
};

// Only a lookup key. Never rewrite the preview words or the book's content ID.
function spellingKey(word: string) {
  return word.trim().replace(/\s+/g, " ").toLowerCase();
}

export function findImportOverlap(preview: FilePreview, owner: CatalogOwner) {
  const bySpelling = new Map<string, Group>();
  if (!preview.issues.length) {
    preview.words.forEach(({ word, meaning }, index) => {
      const key = spellingKey(word);
      const group: Group = bySpelling.get(key) ?? { rows: [], entries: [] };
      group.rows.push({ line: preview.lines[index], word, meaning });
      bySpelling.set(key, group);
    });
  }
  if (!bySpelling.size) return { groups: [], rowCount: 0, entryCount: 0 };

  const sources = new Map<string, string[]>();
  for (const book of catalogBooks(owner, false)) {
    for (const id of book.wordIds) {
      const names = sources.get(id) ?? [];
      names.push(book.name);
      sources.set(id, names);
    }
  }
  // Shared demo entries belong to several books. Consume each ID only once,
  // preserving separate IDs even when both the spelling and meaning coincide.
  for (const { id, word, meaning } of catalogWords(owner, false)) {
    const group = bySpelling.get(spellingKey(word));
    const books = sources.get(id);
    if (group && books) {
      group.entries.push({ id, word, meaning, books });
      sources.delete(id);
    }
  }
  const groups = [...bySpelling.values()].filter(group => group.entries.length);
  return {
    groups,
    rowCount: groups.reduce((count, group) => count + group.rows.length, 0),
    entryCount: groups.reduce((count, group) => count + group.entries.length, 0),
  };
}
