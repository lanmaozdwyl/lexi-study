import { catalogBookWords, catalogWords } from "./study-catalog.ts";
import type { StudyMode, StudyProgress } from "./study-engine.ts";

export type PlanSettings = {
  newLimit: number | null;
  reviewLimit: number | null;
  order: "review-first" | "new-first";
};
export type StudyPlan = PlanSettings & { updatedAt: string };

export const defaultPlan: PlanSettings = { newLimit: null, reviewLimit: null, order: "review-first" };

function limit(value: unknown, min: number) {
  return value === null || (typeof value === "number" && Number.isInteger(value) && value >= min && value <= 100);
}

// Always reconstruct from allowed fields, including when importing a guest snapshot.
export function readPlanSettings(raw: unknown): PlanSettings | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return;
  const { newLimit, reviewLimit, order } = raw as PlanSettings;
  if (!limit(newLimit, 0) || !limit(reviewLimit, 1) || (order !== "review-first" && order !== "new-first")) return;
  return { newLimit, reviewLimit, order };
}

export function normalizePlan(raw: unknown): StudyPlan | undefined {
  const settings = readPlanSettings(raw);
  const at = (raw as StudyPlan | undefined)?.updatedAt;
  if (settings && typeof at === "string" && Number.isFinite(Date.parse(at)) && Date.parse(at) <= Date.now() + 300_000) {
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

export function dueWords(progress: StudyProgress, now: Date, acrossBooks = false) {
  const words = acrossBooks ? catalogWords(progress, false) : catalogBookWords(progress.activeWordbook, progress);
  return words.filter(word => Date.parse(progress.words[word.id]?.dueAt) <= now.getTime())
    .sort((a, b) => Date.parse(progress.words[a.id].dueAt) - Date.parse(progress.words[b.id].dueAt));
}

export function planQueue(progress: StudyProgress, mode: StudyMode, now: Date, day: string) {
  const plan = progress.studyPlan ?? defaultPlan;
  if (mode === "mistakes") return catalogWords(progress, false).filter(word => progress.words[word.id]?.mistaken);
  const due = dueWords(progress, now, mode === "review-all").slice(0, plan.reviewLimit ?? undefined);
  if (mode === "review" || mode === "review-all") return due;

  const words = catalogBookWords(progress.activeWordbook, progress);
  const allowance = plan.newLimit === null ? Infinity : Math.max(0, plan.newLimit - newWordsOn(progress, day));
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
