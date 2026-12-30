import type { BookMembership } from "./book-coverage.ts";
import { practiceCard } from "./advanced-senses.ts";
import { officialBookMeta } from "./official-catalog.ts";
import { catalogBookWords, catalogWords } from "./study-catalog.ts";
import type { WordItem } from "./study-data.ts";
import { filterAndOrderDeckWords, selectDeckIds, type StudyDeckSettings } from "./study-deck.ts";
import type { StudyMode, StudyProgress, WordProgress } from "./study-engine.ts";

export type QueueDeckOption = {
  settings: StudyDeckSettings;
  membership?: BookMembership;
  /** Waiting for the official membership index, before a fallback is needed. */
  membershipPending?: boolean;
};

export type PlanSettings = {
  newLimit: number | null;
  reviewLimit: number | null;
  order: "review-first" | "new-first";
  strategy: "due" | "priority";
};
export type StudyPlan = PlanSettings & { updatedAt: string };

export const defaultPlan: PlanSettings = { newLimit: null, reviewLimit: null, order: "review-first", strategy: "due" };

function limit(value: unknown, min: number) {
  return value === null || (typeof value === "number" && Number.isInteger(value) && value >= min && value <= 100);
}

// Always reconstruct from allowed fields, including when importing a guest snapshot.
export function readPlanSettings(raw: unknown): PlanSettings | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return;
  const { newLimit, reviewLimit, order, strategy = "due" } = raw as PlanSettings;
  if (!limit(newLimit, 0) || !limit(reviewLimit, 1) || (order !== "review-first" && order !== "new-first")) return;
  if (strategy !== "due" && strategy !== "priority") return;
  return { newLimit, reviewLimit, order, strategy };
}

export function normalizePlan(raw: unknown, latest = Infinity): StudyPlan | undefined {
  const settings = readPlanSettings(raw);
  const at = (raw as StudyPlan | undefined)?.updatedAt;
  if (settings && typeof at === "string" && Number.isFinite(Date.parse(at)) && Date.parse(at) <= latest) {
    return { ...settings, updatedAt: new Date(at).toISOString() };
  }
}

export function applyPlan(progress: StudyProgress, plan: PlanSettings, at: string): StudyProgress {
  if (progress.studyPlan && progress.studyPlan.updatedAt > at) return progress;
  return { ...progress, studyPlan: { ...plan, updatedAt: at } };
}

// Activity already records the answering device's local dates, even for delayed uploads.
// A second attempt, another book using the same ID or an archive cannot refund a slot.
export function newWordsOn(progress: StudyProgress, day: string) {
  const firstSeen = new Set(progress.activity[day]);
  for (const [date, ids] of Object.entries(progress.activity)) {
    if (!firstSeen.size) break;
    if (date < day) for (const id of ids) firstSeen.delete(id);
  }
  return firstSeen.size;
}

export function newWordAllowance(progress: StudyProgress, day: string) {
  const cap = progress.studyPlan?.newLimit;
  return cap == null ? Infinity : Math.max(0, cap - newWordsOn(progress, day));
}

export const EXTRA_ROUND_SIZE = 5;

// Only compare eligible words. The bounded boost cannot outrank an item more
// than 75 minutes older and never changes its actual scheduled time.
export function reviewPriority(word: WordProgress, now: Date) {
  const overdue = (now.getTime() - Date.parse(word.dueAt)) / 60_000;
  const mistakeBonus = word.mistaken ? 60 : 0;
  const practiceBonus = word.attempts <= 2 ? 15 : 0;
  return { overdue, mistakeBonus, practiceBonus, score: overdue + mistakeBonus + practiceBonus };
}

// The difficulty floor controls new words only. A learned word can still be due even
// when it overlaps a lower tier. An explicit exclusion pauses it across all books.
export function reviewExclusions(progress: StudyProgress, deck?: QueueDeckOption) {
  const books = progress.customBooks ?? [];
  const excluded = new Set(books.filter(book => progress.bookMetadata?.[book.id]?.archived)
    .flatMap(book => book.wordIds));
  if (excluded.size) {
    for (const book of books) {
      if (!progress.bookMetadata?.[book.id]?.archived) for (const id of book.wordIds) excluded.delete(id);
    }
  }
  for (const id of deck?.settings.excludedWordIds ?? []) excluded.add(id);
  return excluded;
}

export function mistakeWords(progress: StudyProgress, deck?: QueueDeckOption) {
  const excluded = reviewExclusions(progress, deck);
  return catalogWords(progress, false).filter(word => progress.words[word.id]?.mistaken && !excluded.has(word.id));
}

export function isCrossBookStudy(mode: StudyMode) {
  return mode === "review-all" || mode === "review-overnight" || mode === "mistakes";
}

// The caller supplies the already ordered, capped cross-book batch. Do not
// reach beyond the learner's review limit to fill the three slots.
export function overnightReview(batch: WordItem[], progress: StudyProgress, day: string) {
  // dateKey is local. A date-only ISO string would parse as UTC midnight.
  const midnight = Date.parse(day + "T00:00:00");
  const seen = new Set(progress.activity[day]);
  const result: WordItem[] = [];
  for (const word of batch) {
    const record = progress.words[word.id];
    if (!seen.has(word.id) && record?.mistaken && Date.parse(record.lastAnsweredAt) < midnight) {
      result.push(word);
      seen.add(word.id);
      if (result.length === 3) break;
    }
  }
  return result;
}

export function dueWords(
  progress: StudyProgress,
  now: Date,
  acrossBooks = false,
  strategy = progress.studyPlan?.strategy ?? "due",
  deck?: QueueDeckOption,
) {
  const excluded = reviewExclusions(progress, deck);
  const words = acrossBooks
    ? catalogWords(progress, false)
    : catalogBookWords(progress.activeWordbook, progress);
  // Shared words occupy a single slot before the cross-book batch is capped.
  return words.filter(word => {
    if (excluded.has(word.id) || !(Date.parse(progress.words[word.id]?.dueAt) <= now.getTime())) return false;
    if (acrossBooks) excluded.add(word.id);
    return true;
  })
    .sort((a, b) => {
      const left = progress.words[a.id], right = progress.words[b.id];
      if (strategy === "priority") {
        const difference = reviewPriority(right, now).score - reviewPriority(left, now).score;
        if (difference) return difference;
      }
      return Date.parse(left.dueAt) - Date.parse(right.dueAt);
    });
}

/** Count all due words in progress even before a remote official catalog JSON is fetched. */
export function totalDueCount(progress: StudyProgress, now: Date, deck?: QueueDeckOption) {
  const excluded = reviewExclusions(progress, deck);
  let count = 0;
  for (const [id, record] of Object.entries(progress.words)) {
    if (excluded.has(id)) continue;
    if (Date.parse(record.dueAt) <= now.getTime()) count++;
  }
  return count;
}

export function activeBookWordCount(progress: StudyProgress) {
  const official = officialBookMeta(progress.activeWordbook);
  if (official) return official.wordCount;
  return catalogBookWords(progress.activeWordbook, progress).length;
}

/** Unseen retained words, independent of today's goal and new-word allowance. */
export function freshWordCount(progress: StudyProgress, deck?: QueueDeckOption) {
  const bookId = progress.activeWordbook;
  const ids = deck?.membership?.byBook.get(bookId) ?? catalogBookWords(bookId, progress).map(word => word.id);
  const { kept } = selectDeckIds(ids, bookId, deck?.settings, deck?.membership);
  return kept.reduce((count, id) => count + Number(!progress.words[id]), 0);
}

export function planQueue(progress: StudyProgress, mode: StudyMode, now: Date, day: string, deck?: QueueDeckOption) {
  const queue = selectQueue(progress, mode, now, day, deck);
  // A cross-book review can contain words outside the selected syllabus.
  const active = isCrossBookStudy(mode)
    ? new Set(deck?.membership?.byBook.get(progress.activeWordbook)
      ?? catalogBookWords(progress.activeWordbook, progress).map(word => word.id))
    : undefined;
  return queue.map(word => active && !active.has(word.id) ? word : practiceCard(word, progress.activeWordbook));
}

function selectQueue(progress: StudyProgress, mode: StudyMode, now: Date, day: string, deck?: QueueDeckOption) {
  const plan = progress.studyPlan ?? defaultPlan;
  if (mode === "mistakes") return mistakeWords(progress, deck);
  const due = mode === "extra" ? [] : dueWords(progress, now, isCrossBookStudy(mode), plan.strategy, deck)
    .slice(0, plan.reviewLimit ?? undefined);
  if (mode === "review-overnight") return overnightReview(due, progress, day);
  if (mode === "review" || mode === "review-all") return due;

  const today = new Set(progress.activity[day]);
  const remaining = Math.max(0, progress.dailyGoal - today.size);
  const allowance = newWordAllowance(progress, day);
  if (!allowance || (mode === "learn" && !remaining)) {
    return mode === "extra" ? [] : due.slice(0, progress.dailyGoal);
  }
  const baseWords = catalogBookWords(progress.activeWordbook, progress);
  const words = deck
    ? filterAndOrderDeckWords(baseWords, progress.activeWordbook, deck.settings, deck.membership).words
    : baseWords;
  const fresh = words.filter(word => !progress.words[word.id]).slice(0, allowance);
  if (mode === "extra") return fresh.slice(0, EXTRA_ROUND_SIZE);
  // The goal limits the mixed round's size, never the number of review rounds.
  if (plan.order === "new-first") {
    return [...fresh.slice(0, remaining), ...due].slice(0, progress.dailyGoal);
  }
  const uncounted = due.filter(word => !today.has(word.id)).length;
  return [...due, ...fresh.slice(0, Math.max(0, remaining - uncounted))].slice(0, progress.dailyGoal);
}
