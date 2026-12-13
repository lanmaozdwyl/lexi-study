import { demoWords, demoWordbooks, type WordItem, type Wordbook } from "./study-data.ts";
import type { BookMetadata } from "./book-management.ts";
import type { ImportedBook } from "./wordbook-import.ts";

export type CatalogOwner = { customBooks?: ImportedBook[]; bookMetadata?: Record<string, BookMetadata> };
export function catalogWords(owner: CatalogOwner = {}, includeArchived = true): WordItem[] {
  return [...demoWords, ...(owner.customBooks ?? []).filter((book) => includeArchived || !owner.bookMetadata?.[book.id]?.archived).flatMap((book) => book.words)];
}
export function catalogBooks(owner: CatalogOwner = {}, includeArchived = false): Wordbook[] {
  return [...demoWordbooks.filter((book) => book.id !== "custom"), ...(owner.customBooks ?? []).filter((book) => includeArchived || !owner.bookMetadata?.[book.id]?.archived).map((book) => ({ ...book, name: owner.bookMetadata?.[book.id]?.name ?? book.name }))];
}
export function catalogBookWords(id: string, owner: CatalogOwner = {}, includeArchived = false): WordItem[] {
  const all = new Map(catalogWords(owner).map((word) => [word.id, word]));
  return (catalogBooks(owner, includeArchived).find((book) => book.id === id)?.wordIds ?? []).flatMap((id) => all.get(id) ?? []);
}
