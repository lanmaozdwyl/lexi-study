import { OFFICIAL_BOOKS, isOfficialBookId, officialBookMeta, type OfficialBookMeta } from "./official-catalog.ts";
import type { WordItem, Wordbook } from "./study-data.ts";
import type { BookMetadata } from "./book-management.ts";
import type { ImportedBook } from "./wordbook-import.ts";

export type CatalogOwner = { customBooks?: ImportedBook[]; bookMetadata?: Record<string, BookMetadata> };

const loadedBooks = new Map<string, WordItem[]>();
const loadedWords = new Map<string, WordItem>();
let catalogVersion = 0;
const catalogListeners = new Set<() => void>();

export function subscribeCatalog(listener: () => void) {
  catalogListeners.add(listener);
  return () => {
    catalogListeners.delete(listener);
  };
}

export function getCatalogVersion() {
  return catalogVersion;
}

function bumpCatalogVersion() {
  catalogVersion++;
  for (const listener of catalogListeners) listener();
}

export function registerLoadedOfficialBook(bookId: string, words: WordItem[]) {
  if (!isOfficialBookId(bookId)) return;
  loadedBooks.set(bookId, words);
  for (const word of words) {
    loadedWords.set(word.id, word);
  }
  bumpCatalogVersion();
}

export function registerLoadedDictWords(words: WordItem[]) {
  let changed = false;
  for (const word of words) {
    // A detail lookup must never replace a book's unit, context or distractors.
    if (loadedWords.has(word.id)) continue;
    loadedWords.set(word.id, word);
    changed = true;
  }
  if (changed) bumpCatalogVersion();
  return changed;
}

export function registerLoadedDictWord(word: WordItem) {
  registerLoadedDictWords([word]);
}

export function getLoadedOfficialWords(bookId: string): WordItem[] | undefined {
  return loadedBooks.get(bookId);
}

export function getLoadedOfficialWord(wordId: string): WordItem | undefined {
  return loadedWords.get(wordId);
}

export function clearLoadedOfficialCache() {
  loadedBooks.clear();
  loadedWords.clear();
}

export function catalogWords(owner: CatalogOwner = {}, includeArchived = true): WordItem[] {
  const custom = (owner.customBooks ?? [])
    .filter((book) => includeArchived || !owner.bookMetadata?.[book.id]?.archived)
    .flatMap((book) => book.words);
  const customIds = new Set(custom.map((w) => w.id));
  const official: WordItem[] = [];
  for (const word of loadedWords.values()) {
    if (!customIds.has(word.id)) official.push(word);
  }
  return [...official, ...custom];
}

export function officialWordbookDescriptor(bookId: string): Wordbook | undefined {
  const meta = officialBookMeta(bookId);
  if (!meta) return undefined;
  return {
    id: meta.id,
    name: meta.name,
    subtitle: meta.subtitle,
    wordIds: [],
    category: meta.category,
    tint: meta.tint,
    mark: meta.mark,
    wordCount: meta.wordCount,
    unitCount: meta.unitCount,
    stage: meta.stage,
    official: true,
  };
}

export function catalogBooks(owner: CatalogOwner = {}, includeArchived = false): Wordbook[] {
  const officials = OFFICIAL_BOOKS.map((meta: OfficialBookMeta) => {
    const desc = officialWordbookDescriptor(meta.id)!;
    const loaded = loadedBooks.get(meta.id);
    return loaded ? { ...desc, wordIds: loaded.map((w) => w.id) } : desc;
  });
  const customs = (owner.customBooks ?? [])
    .filter((book) => includeArchived || !owner.bookMetadata?.[book.id]?.archived)
    .map((book) => ({ ...book, name: owner.bookMetadata?.[book.id]?.name ?? book.name, wordCount: book.words.length }));
  return [...officials, ...customs];
}

export function catalogBookWords(id: string, owner: CatalogOwner = {}, includeArchived = false): WordItem[] {
  if (isOfficialBookId(id)) {
    return loadedBooks.get(id) ?? [];
  }
  const all = new Map(catalogWords(owner, includeArchived).map((word) => [word.id, word]));
  return (catalogBooks(owner, includeArchived).find((book) => book.id === id)?.wordIds ?? []).flatMap((wordId) => all.get(wordId) ?? []);
}

export function bookTotalCount(bookId: string, owner: CatalogOwner = {}): number {
  const meta = officialBookMeta(bookId);
  if (meta) return meta.wordCount;
  return catalogBookWords(bookId, owner, true).length;
}
