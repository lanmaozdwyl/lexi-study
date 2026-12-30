import { catalogBooks, catalogWords, getLoadedOfficialWord } from "./study-catalog.ts";
import type { StudyProgress } from "./study-engine.ts";

// Resolve loaded words from visible books or direct global dictionary lookup.
export function findWordDetail(progress: StudyProgress, wordId: string, from: string | null) {
  const word = catalogWords(progress, false).find((item) => item.id === wordId) ?? getLoadedOfficialWord(wordId);
  if (!word) return null;
  const books = catalogBooks(progress).filter((book) => book.wordIds.includes(word.id));
  const book =
    books.find((item) => item.id === from) ??
    books.find((item) => item.id === progress.activeWordbook) ??
    books[0] ??
    null;
  return { word, book, record: progress.words[word.id] };
}

export function findDictation(progress: StudyProgress, bookId: string, item: string | null) {
  if (!item || !/^[1-9]\d*$/.test(item)) return null;
  const book = catalogBooks(progress).find((entry) => entry.id === bookId);
  const id = book?.wordIds[Number(item) - 1];
  if (!id || !book) return null;
  const detail = findWordDetail(progress, id, bookId);
  return detail && detail.book ? { word: detail.word, book: detail.book, record: detail.record } : null;
}
