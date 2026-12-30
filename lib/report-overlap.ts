import { catalogWords } from "./study-catalog.ts";
import { dateKey, type StudyProgress } from "./study-engine.ts";
import type { reportHistory } from "./study-reports.ts";

type Periods = Pick<ReturnType<typeof reportHistory>, "week" | "previous">;
export type OverlapEntry =
  | { id: string; status: "available"; word: string; meaning: string }
  | { id: string; status: "archived" | "unknown" };

// Use the report's inclusive bounds, including its cutoff for the earlier week.
// Look up real calendar days so a malformed date like February 30 cannot slip in.
function periodIds(activity: StudyProgress["activity"], { start, through }: Periods["previous"]) {
  const ids = new Set<string>();
  const day = new Date(start + "T12:00:00");
  for (let index = 0; index < 7; index++) {
    const key = dateKey(day);
    if (key > through) break;
    for (const id of activity[key] ?? []) ids.add(id);
    day.setDate(day.getDate() + 1);
  }
  return ids;
}

export function reportOverlap(progress: StudyProgress, { week, previous }: Periods) {
  const earlier = periodIds(progress.activity, previous);
  const selected = periodIds(progress.activity, week);
  const visible = new Map(catalogWords(progress, false).map(word => [word.id, word]));
  const known = new Set(catalogWords(progress).map(word => word.id));

  function entry(id: string): OverlapEntry {
    const item = visible.get(id);
    if (!item) return { id, status: known.has(id) ? "archived" : "unknown" };
    return { id, status: "available", word: item.word, meaning: item.meaning };
  }

  const both: OverlapEntry[] = [];
  const previousOnly: OverlapEntry[] = [];
  const weekOnly: OverlapEntry[] = [];
  for (const id of earlier) {
    if (selected.has(id)) both.push(entry(id));
    else previousOnly.push(entry(id));
  }
  for (const id of selected) {
    if (!earlier.has(id)) weekOnly.push(entry(id));
  }
  return { both, previousOnly, weekOnly, total: earlier.size + weekOnly.length };
}
