import { compareBooks, type BookMembership } from "./book-coverage.ts";
import { isOfficialBookId, officialBookMeta, TAG_LABELS } from "./official-catalog.ts";
import { dateKey, type StudyMode, type StudyProgress } from "./study-engine.ts";
import { newWordAllowance } from "./study-planner.ts";

export type BookPair = { source: string; target: string };

export function bookPair(from: unknown, to: unknown): BookPair | null {
  return isOfficialBookId(from) && isOfficialBookId(to) && from !== to ? { source: from, target: to } : null;
}

export function studyRequest(requested: unknown, from: unknown, to: unknown): {
  mode: StudyMode;
  difference?: BookPair | null;
} {
  if (requested === "difference") return { mode: "extra", difference: bookPair(from, to) };
  const mode = requested === "review" || requested === "review-all" || requested === "review-overnight"
    || requested === "mistakes" || requested === "extra"
    ? requested : "learn";
  return { mode };
}

export function comparisonHref({ source, target }: BookPair) {
  return "/wordbooks?from=" + source + "&to=" + target + "#compare";
}

export function differenceHref({ source, target }: BookPair) {
  return "/study?mode=difference&from=" + source + "&to=" + target;
}

export function pairName({ source, target }: BookPair) {
  const short = (id: string) => TAG_LABELS[officialBookMeta(id)!.tag];
  return short(source) + " → " + short(target);
}

export function differenceBatchSize(remaining: number, progress: StudyProgress, now = new Date()) {
  return Math.min(remaining, 5, newWordAllowance(progress, dateKey(now)));
}

// Only carry public book IDs in the link. Recompute from the current owner's
// answers and actual new-word limit when entering or restarting a round.
export function differenceBatch(index: BookMembership, pair: BookPair, progress: StudyProgress, now = new Date()) {
  const result = compareBooks(index, pair.source, pair.target, progress.words);
  if (!result) return null;
  const { addedUnseen, added } = result;
  const size = differenceBatchSize(addedUnseen.length, progress, now);
  return { ids: addedUnseen.slice(0, size), remaining: addedUnseen.length, total: added };
}
