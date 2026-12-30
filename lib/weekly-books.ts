import { catalogBooks, catalogWords } from "./study-catalog.ts";
import type { StudyProgress } from "./study-engine.ts";
import type { reportHistory } from "./study-reports.ts";

// The report supplies actual calendar dates. A null count marks an unelapsed day.
export function weeklyBooks(progress: StudyProgress, { days }: Pick<ReturnType<typeof reportHistory>, "days">) {
  const practiced = new Set(days.flatMap(day => day.count === null ? [] : progress.activity[day.key] ?? []));
  const visible = new Map(catalogWords(progress, false).map(word => [word.id, word]));
  const matched = new Set<string>();
  const books = catalogBooks(progress).flatMap(book => {
    const entries = Array.from(new Set(book.wordIds)).flatMap(id => {
      const word = visible.get(id);
      if (!word || !practiced.has(id)) return [];
      matched.add(id);
      return [{ id, status: "available" as const, word: word.word, meaning: word.meaning }];
    });
    return entries.length ? [{ id: book.id, name: book.name, entries }] : [];
  });
  // Shared IDs can occur in several books. Never expose hidden IDs or metadata.
  return { books, total: practiced.size, hidden: practiced.size - matched.size };
}
