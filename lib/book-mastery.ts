import { DEFAULT_OFFICIAL_BOOK } from "./official-catalog.ts";
import { learnedPercent, type BookMembership } from "./book-coverage.ts";
import { catalogBooks, catalogWords } from "./study-catalog.ts";
import type { StudyProgress } from "./study-engine.ts";
import { isFamiliarity, type Familiarity } from "./word-collection.ts";

export type FamiliarityCounts = Record<Familiarity, number>;

export type BookMasteryEntry = {
  id: string;
  name: string;
  subtitle: string;
  category: string;
  active: boolean;
  total: number;
  percent: number;
  learnedIds: string[];
  unseenIds: string[];
  mistakenIds: string[];
  dueIds: string[];
  favoriteIds: string[];
  familiarity: FamiliarityCounts;
  sharedCount: number;
  sharedIds: string[];
};

/**
 * Compute per-book mastery and review breakdowns for active (non-archived) books.
 * Every metric is keyed strictly by real `word.id` so homographs stay independent
 * while shared IDs across active books are counted in each book that includes them.
 */
export function bookMastery(progress: StudyProgress, now = new Date(), index?: BookMembership): BookMasteryEntry[] {
  const visibleIds = new Set(catalogWords(progress, false).map((word) => word.id));
  const rawBooks = catalogBooks(progress, false);
  const activeId = rawBooks.some((b) => b.id === progress.activeWordbook)
    ? progress.activeWordbook
    : (rawBooks.find((b) => b.id === DEFAULT_OFFICIAL_BOOK)?.id ?? rawBooks[0]?.id ?? "");
  const books = [...rawBooks].sort(
    (a, b) => Number(b.id === activeId) - Number(a.id === activeId),
  );
  const membershipCount = new Map<string, number>();
  const uniqueBookWords = books.map((book) => {
    const ids = index?.byBook.get(book.id) ?? Array.from(new Set(book.wordIds)).filter((id) => visibleIds.has(id));
    for (const id of ids) {
      membershipCount.set(id, (membershipCount.get(id) ?? 0) + 1);
    }
    return { book, ids };
  });

  const dueCutoff = now.getTime();
  return uniqueBookWords.map(({ book, ids }) => {
    const learnedIds: string[] = [];
    const unseenIds: string[] = [];
    const mistakenIds: string[] = [];
    const dueIds: string[] = [];
    const favoriteIds: string[] = [];
    const sharedIds: string[] = [];
    const familiarity: FamiliarityCounts = { known: 0, unsure: 0, unknown: 0, unmarked: 0 };

    for (const id of ids) {
      const record = progress.words[id];
      if (record) {
        learnedIds.push(id);
        if (record.mistaken) mistakenIds.push(id);
        if (Date.parse(record.dueAt) <= dueCutoff) dueIds.push(id);
      } else {
        unseenIds.push(id);
      }

      const collection = progress.wordCollection?.[id];
      if (collection?.favorite?.value) favoriteIds.push(id);
      const rating = collection?.familiarity?.value;
      familiarity[isFamiliarity(rating) ? rating : "unmarked"]++;

      if ((membershipCount.get(id) ?? 0) > 1) sharedIds.push(id);
    }

    const total = ids.length;
    return {
      id: book.id,
      name: book.name,
      subtitle: book.subtitle,
      category: book.category,
      active: book.id === activeId,
      total,
      percent: learnedPercent(learnedIds.length, total),
      learnedIds,
      unseenIds,
      mistakenIds,
      dueIds,
      favoriteIds,
      familiarity,
      sharedCount: sharedIds.length,
      sharedIds,
    };
  });
}
