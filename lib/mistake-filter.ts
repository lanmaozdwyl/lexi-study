import { catalogBooks } from "./study-catalog.ts";
import type { StudyProgress } from "./study-engine.ts";
import { mistakeWords, type QueueDeckOption } from "./study-planner.ts";

export type MistakeFilters = { bookId: string; rating: string; deck?: QueueDeckOption };

export function filterMistakes(progress: StudyProgress, { bookId, rating, deck }: MistakeFilters) {
  const books = catalogBooks(progress);
  const selected = books.find(book => book.id === bookId);
  // A missing selection is an empty set, even if other books still have mistakes.
  const ids = bookId ? new Set(deck?.membership?.byBook.get(bookId) ?? selected?.wordIds) : null;

  // The active catalog has one entry per ID, including words shared by several books.
  const mistakes = mistakeWords(progress, deck);
  const matches = mistakes.flatMap(word => {
    if (ids && !ids.has(word.id)) return [];
    const current = progress.wordCollection?.[word.id]?.familiarity?.value ?? "unmarked";
    if (rating && current !== rating) return [];
    return [{ word, rating: current }];
  });
  return { books, missingBook: !!bookId && !selected, total: mistakes.length, matches };
}
