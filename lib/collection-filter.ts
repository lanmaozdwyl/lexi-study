import { MAX_ROUND_SIZE, practiceCatalog, prepareCards, roundSize, startRound, type PracticeMode } from "./focus-practice.ts";
import type { StudyProgress } from "./study-engine.ts";

type Filters = {
  favoritesOnly: boolean;
  notesOnly?: boolean;
  query: string;
  bookId: string;
  rating: string;
  notes?: Readonly<Record<string, string>>;
};

// The list and the exercise use the same full result. Pagination is only for rendering.
export function filterCollection(
  progress: StudyProgress,
  { favoritesOnly, notesOnly = false, query, bookId, rating, notes }: Filters,
) {
  const { books, visible, scopes } = practiceCatalog(progress, bookId);
  const entries = progress.wordCollection ?? {};
  const savedCount = visible.filter(word => entries[word.id]?.favorite?.value).length;
  const notedCount = visible.filter(word => Boolean(notes?.[word.id]?.trim())).length;
  const keyword = query.trim().toLowerCase();
  const base = notesOnly
    ? scopes.all.filter(word => Boolean(notes?.[word.id]?.trim()))
    : favoritesOnly
      ? scopes.favorite
      : scopes.all;
  const matches = base.filter(word =>
    (!rating || (entries[word.id]?.familiarity?.value ?? "unmarked") === rating) &&
    (!keyword || [word.word, word.meaning, word.context, notes?.[word.id] ?? ""].some(text => text.toLowerCase().includes(keyword)))
  );
  if (favoritesOnly && !notesOnly) {
    matches.sort((a, b) => entries[b.id].favorite!.at.localeCompare(entries[a.id].favorite!.at));
  }
  return { books, visible, savedCount, notedCount, matches };
}

export function previewCollection({ visible, matches }: ReturnType<typeof filterCollection>) {
  const available = matches.length ? prepareCards(visible, matches).length : 0;
  return { available, count: roundSize(available, MAX_ROUND_SIZE) };
}

// A storage event from another tab may still be in flight. Never silently
// substitute another set of targets, even if the two counts are identical.
export function startCollectionRound(progress: StudyProgress, filters: Filters,
  shown: ReturnType<typeof filterCollection>, mode: PracticeMode, random = Math.random) {
  const { visible, matches } = filterCollection(progress, filters);
  const ids = new Set(shown.matches.map(word => word.id));
  if (!matches.length || matches.length !== ids.size || matches.some(word => !ids.has(word.id))) return null;
  const cards = prepareCards(visible, matches, random);
  return cards.length ? startRound(cards, mode, MAX_ROUND_SIZE, random) : null;
}
