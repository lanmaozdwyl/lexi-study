import { catalogBooks, catalogWords } from "./study-catalog.ts";
import type { StudyProgress } from "./study-engine.ts";

// Shared demo words can belong to several books. Never use a URL as a return target.
export function findWordDetail(progress: StudyProgress, wordId: string, from: string | null) {
  const word = catalogWords(progress, false).find(item => item.id === wordId);
  if (!word) return null;
  const books = catalogBooks(progress).filter(book => book.wordIds.includes(word.id));
  const book = books.find(item => item.id === from)
    ?? books.find(item => item.id === progress.activeWordbook)
    ?? books[0];
  if (!book) return null;
  return { word, book, record: progress.words[word.id] };
}
