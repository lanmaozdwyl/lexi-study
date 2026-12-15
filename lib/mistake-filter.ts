import { catalogBooks, catalogWords } from "./study-catalog.ts";
import type { StudyProgress } from "./study-engine.ts";

export type MistakeFilters = { bookId: string; rating: string };

export function filterMistakes(progress: StudyProgress, { bookId, rating }: MistakeFilters) {
  const books = catalogBooks(progress);
  const selected = books.find(book => book.id === bookId);
  // A missing selection is an empty set, even if other books still have mistakes.
  const ids = bookId ? new Set(selected?.wordIds) : null;

  // The active catalog has one entry per ID, including words shared by several books.
  const mistakes = catalogWords(progress, false).filter(word => progress.words[word.id]?.mistaken);
  const matches = mistakes.flatMap(word => {
    if (ids && !ids.has(word.id)) return [];
    const current = progress.wordCollection?.[word.id]?.familiarity?.value ?? "unmarked";
    if (rating && current !== rating) return [];
    return [{ word, rating: current }];
  });
  return { books, missingBook: !!bookId && !selected, total: mistakes.length, matches };
}
