import { catalogBooks, catalogWords } from "./study-catalog.ts";
import type { StudyProgress } from "./study-engine.ts";
import type { SpellingOutcome } from "./spelling-progress.ts";

export type ReviewGroup = Exclude<SpellingOutcome, "correct">;
export const reviewGroups = [
  { id: "wrong", label: "最近一次拼错", hint: "最近一次已保存的拼写结果是拼错，还没有后续纠正或揭晓的记录。" },
  { id: "corrected", label: "提示后纠正", hint: "最近一次先拼错，后来在提示后拼对。" },
  { id: "shown", label: "主动揭晓", hint: "最近一次没有提交拼写，直接查看答案。" },
  { id: "shownAfterWrong", label: "拼错后揭晓", hint: "最近一次先拼错，随后查看答案。" },
] as const satisfies ReadonlyArray<{ id: ReviewGroup; label: string; hint: string }>;

export const maxReviewSize = 100;

export function reviewRound(ids: readonly string[], count: number) {
  if (!Number.isInteger(count) || count < 1 || count > maxReviewSize) return [];
  return ids.slice(0, count);
}

export function spellingReview(progress: StudyProgress, bookId = "") {
  const books = catalogBooks(progress);
  const visible = new Map(catalogWords(progress, false).map(word => [word.id, word]));
  const book = books.find(item => item.id === bookId);
  // A book archived in another tab must never turn into an all-books query.
  const scope = bookId ? new Set(book?.wordIds ?? []) : null;
  const history = Object.entries(progress.spelling?.words ?? {})
    .sort(([a, left], [b, right]) => right.lastAt.localeCompare(left.lastAt) || a.localeCompare(b));
  const groups: Record<ReviewGroup, string[]> = { wrong: [], corrected: [], shown: [], shownAfterWrong: [] };
  const retryResults: Record<ReviewGroup, number> = { wrong: 0, corrected: 0, shown: 0, shownAfterWrong: 0 };
  const missed: string[] = [];
  let recorded = 0;
  let independent = 0;

  // One entry per ID, even when several books share it. Cumulative counters
  // cannot tell us which event was last, or in which book it was recorded.
  for (const [id, { lastOutcome, lastRetry }] of history) {
    if (!visible.has(id)) continue;
    if (lastOutcome !== "correct") missed.push(id);
    if (scope && !scope.has(id)) continue;
    recorded++;
    if (lastOutcome === "correct") independent++;
    else {
      groups[lastOutcome].push(id);
      retryResults[lastOutcome] += Number(lastRetry);
    }
  }
  return { books, missingBook: !!bookId && !book, visible, history, missed, groups, retryResults, recorded, independent };
}
