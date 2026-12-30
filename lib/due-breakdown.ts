import type { reviewPlan } from "./study-insights.ts";

type Plan = Pick<ReturnType<typeof reviewPlan>, "due" | "batch">;

// Both lists already have the planner's order. Only the IDs of due words
// can enter either group, even when a word belongs to several books.
export function dueBreakdown({ due, batch }: Plan) {
  const remaining = new Set(due.map(word => word.id));
  const current: string[] = [];
  for (const { id } of batch) {
    if (remaining.delete(id)) current.push(id);
  }
  return { current, later: [...remaining] };
}

// The calendar can roll over before another word becomes eligible.
export function nextReviewChange(now: Date, next: string | null) {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return Math.min(midnight.getTime(), next ? Date.parse(next) : Infinity);
}
