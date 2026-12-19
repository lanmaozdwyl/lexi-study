import type { BookMembership } from "./book-coverage.ts";
import { officialBookMeta } from "./official-catalog.ts";
import { catalogBookWords, catalogWords } from "./study-catalog.ts";
import { filterAndOrderDeckWords, type StudyDeckSettings } from "./study-deck.ts";
import type { StudyMode, StudyProgress, WordProgress } from "./study-engine.ts";

export type QueueDeckOption = {
  settings: StudyDeckSettings;
  membership?: BookMembership;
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

// Only compare eligible words. The bounded boost cannot outrank an item more
// than 75 minutes older and never changes its actual scheduled time.
export function reviewPriority(word: WordProgress, now: Date) {
  const overdue = (now.getTime() - Date.parse(word.dueAt)) / 60_000;
  const mistakeBonus = word.mistaken ? 60 : 0;
  const practiceBonus = word.attempts <= 2 ? 15 : 0;
  return { overdue, mistakeBonus, practiceBonus, score: overdue + mistakeBonus + practiceBonus };
}

export function dueWords(progress: StudyProgress, now: Date, acrossBooks = false, strategy = progress.studyPlan?.strategy ?? "due") {
  const words = acrossBooks
    ? catalogWords(progress, false)
    : catalogBookWords(progress.activeWordbook, progress);
  return words.filter(word => Date.parse(progress.words[word.id]?.dueAt) <= now.getTime())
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
export function totalDueCount(progress: StudyProgress, now: Date) {
  const loaded = new Map(catalogWords(progress, false).map((w) => [w.id, w]));
  const archived = new Set(Object.entries(progress.bookMetadata ?? {}).filter(([, m]) => m.archived).map(([id]) => id));
  const archivedWordIds = new Set(
    (progress.customBooks ?? []).filter((b) => archived.has(b.id)).flatMap((b) => b.wordIds),
  );
  let count = 0;
  for (const [id, record] of Object.entries(progress.words)) {
    if (archivedWordIds.has(id) && !loaded.has(id)) continue;
    if (Date.parse(record.dueAt) <= now.getTime()) count++;
  }
  return count;
}

export function activeBookWordCount(progress: StudyProgress) {
  const official = officialBookMeta(progress.activeWordbook);
  if (official) return official.wordCount;
  return catalogBookWords(progress.activeWordbook, progress).length;
}

export function planQueue(progress: StudyProgress, mode: StudyMode, now: Date, day: string, deck?: QueueDeckOption) {
  const plan = progress.studyPlan ?? defaultPlan;
  if (mode === "mistakes") return catalogWords(progress, false).filter(word => progress.words[word.id]?.mistaken);
  const excludedSet = deck?.settings.excludedWordIds.length ? new Set(deck.settings.excludedWordIds) : null;
  const rawDue = dueWords(progress, now, mode === "review-all");
  const due = (excludedSet ? rawDue.filter(word => !excludedSet.has(word.id)) : rawDue).slice(0, plan.reviewLimit ?? undefined);
  if (mode === "review" || mode === "review-all") return due;

  const baseWords = catalogBookWords(progress.activeWordbook, progress);
  const words = deck
    ? filterAndOrderDeckWords(baseWords, progress.activeWordbook, deck.settings, deck.membership).words
    : baseWords;
  const allowance = newWordAllowance(progress, day);
  const fresh = words.filter(word => !progress.words[word.id]).slice(0, allowance);
  if (mode === "extra") return fresh.slice(0, 5);

  const today = new Set(progress.activity[day]);
  const remaining = Math.max(0, progress.dailyGoal - today.size);
  // The goal limits the mixed round's size, never the number of review rounds.
  if (plan.order === "new-first") {
    return [...fresh.slice(0, remaining), ...due].slice(0, progress.dailyGoal);
  }
  const uncounted = due.filter(word => !today.has(word.id)).length;
  return [...due, ...fresh.slice(0, Math.max(0, remaining - uncounted))].slice(0, progress.dailyGoal);
}
