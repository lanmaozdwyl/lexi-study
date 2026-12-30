import { dateKey } from "./study-engine.ts";

export type HeatmapCell = {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
  inFuture: boolean;
};

export type HeatmapWeek = {
  cells: HeatmapCell[];
  monthLabel?: string;
};

export type HeatmapData = {
  weeks: HeatmapWeek[];
  totalActiveDays: number;
  totalEntries: number;
  longestStreak: number;
  currentStreak: number;
};

function countToLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count <= 4) return 1;
  if (count <= 14) return 2;
  if (count <= 29) return 3;
  return 4;
}

function parseValidDay(key: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const parts = key.split("-");
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  const dt = new Date(y, m - 1, d, 12, 0, 0, 0);
  if (dateKey(dt) !== key) return null;
  return dt;
}

export function buildActivityHeatmap(
  activity: Record<string, string[]>,
  now = new Date(),
  weekCount = 52,
): HeatmapData {
  const safeWeekCount = Math.max(1, Math.floor(weekCount));
  const today = new Date(now);
  today.setHours(12, 0, 0, 0);
  const todayKey = dateKey(today);

  const activeMap = new Map<string, number>();
  let totalEntries = 0;

  for (const [key, ids] of Object.entries(activity ?? {})) {
    if (!Array.isArray(ids) || ids.length === 0) continue;
    if (key > todayKey) continue;
    const parsed = parseValidDay(key);
    if (!parsed) continue;
    activeMap.set(key, ids.length);
    totalEntries += ids.length;
  }

  const totalActiveDays = activeMap.size;
  const sortedKeys = Array.from(activeMap.keys()).sort();

  let longestStreak = 0;
  let run = 0;
  let prevDate: Date | null = null;
  for (const key of sortedKeys) {
    const currentDate = parseValidDay(key)!;
    if (prevDate) {
      const nextExpected = new Date(prevDate);
      nextExpected.setDate(nextExpected.getDate() + 1);
      run = dateKey(nextExpected) === key ? run + 1 : 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevDate = currentDate;
  }

  let currentStreak = 0;
  const streakCursor = new Date(today);
  if (!activeMap.has(todayKey)) {
    streakCursor.setDate(streakCursor.getDate() - 1);
  }
  while (activeMap.has(dateKey(streakCursor))) {
    currentStreak++;
    streakCursor.setDate(streakCursor.getDate() - 1);
  }

  const todayDow = today.getDay();
  const currentWeekStart = new Date(today);
  currentWeekStart.setDate(today.getDate() - todayDow);

  const gridStart = new Date(currentWeekStart);
  gridStart.setDate(currentWeekStart.getDate() - (safeWeekCount - 1) * 7);

  const weeks: HeatmapWeek[] = [];
  let prevMonth: number | null = null;

  for (let w = 0; w < safeWeekCount; w++) {
    const cells: HeatmapCell[] = [];
    for (let d = 0; d < 7; d++) {
      const cellDate = new Date(gridStart);
      cellDate.setDate(gridStart.getDate() + w * 7 + d);
      const key = dateKey(cellDate);
      const inFuture = key > todayKey;
      const count = inFuture ? 0 : (activeMap.get(key) ?? 0);
      cells.push({
        date: key,
        count,
        level: countToLevel(count),
        inFuture,
      });
    }

    const firstInRange = cells.find((cell) => !cell.inFuture);
    let monthLabel: string | undefined;
    if (firstInRange) {
      const month = Number(firstInRange.date.slice(5, 7));
      if (month !== prevMonth) {
        monthLabel = `${month}月`;
        prevMonth = month;
      }
    }

    weeks.push(monthLabel ? { cells, monthLabel } : { cells });
  }

  return {
    weeks,
    totalActiveDays,
    totalEntries,
    longestStreak,
    currentStreak,
  };
}
