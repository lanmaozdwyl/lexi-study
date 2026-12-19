import { dueWords, newWordAllowance, reviewExclusions, type QueueDeckOption } from "./study-planner.ts";
import { catalogWords, getLoadedOfficialWords } from "./study-catalog.ts";
import { isOfficialBookId } from "./official-catalog.ts";
import { dateKey, getStudyQueue, type StudyProgress } from "./study-engine.ts";

function calendarDay(now: Date, offset: number) {
  // Advance the local calendar instead of adding 24 hours across DST changes.
  const day = new Date(now);
  day.setHours(12, 0, 0, 0);
  day.setDate(day.getDate() + offset);
  return { key: dateKey(day), label: (day.getMonth() + 1) + "/" + day.getDate() };
}

export function studyHistory(progress: StudyProgress, days: 7 | 30, now: Date) {
  const series = Array.from({ length: days }, (_, index) => {
    const day = calendarDay(now, index - days + 1);
    return { ...day, ids: progress.activity[day.key] ?? [] };
  });
  const words = Object.values(progress.words);
  const attempts = words.reduce((sum, word) => sum + word.attempts, 0);
  const correct = words.reduce((sum, word) => sum + word.correct, 0);
  return {
    series,
    activeDays: series.filter(day => day.ids.length).length,
    distinct: new Set(series.flatMap(day => day.ids)).size,
    attempts, correct,
    accuracy: attempts ? Math.round(100 * correct / attempts) : null,
  };
}

export function reviewPlan(progress: StudyProgress, now: Date, deck?: QueueDeckOption) {
  const due = dueWords(progress, now, true, undefined, deck);
  const excluded = reviewExclusions(progress, deck);
  const days = Array.from({ length: 7 }, (_, i) => ({ ...calendarDay(now, i), ids: [] as string[] }));
  const future = catalogWords(progress, false)
    .filter(word => !excluded.has(word.id) && Date.parse(progress.words[word.id]?.dueAt) > now.getTime())
    .sort((a, b) => Date.parse(progress.words[a.id].dueAt) - Date.parse(progress.words[b.id].dueAt));
  for (const word of future) {
    const day = dateKey(new Date(progress.words[word.id].dueAt));
    days.find(item => day === item.key)?.ids.push(word.id);
  }
  return { due, batch: due.slice(0, progress.studyPlan?.reviewLimit ?? undefined), days, next: future.length ? progress.words[future[0].id].dueAt : null };
}

export function studyAction(progress: StudyProgress, now: Date, deck?: QueueDeckOption) {
  // The study room waits for the index. Do not preview a different, unfiltered
  // queue in the meantime. Imports have no dependency on the public index.
  const official = isOfficialBookId(progress.activeWordbook);
  if (official && deck?.membershipPending && !deck.membership) {
    return { href: "/study", label: "正在核对词书…", pending: true, queue: [], nextQueue: [] };
  }
  const queue = getStudyQueue(progress, "learn", now, deck);
  // Keep queue as the planned mixed round. nextQueue always matches the actual CTA.
  if (queue.length) return { href: "/study", label: "开始今天的学习", queue, nextQueue: queue };
  const capped = !newWordAllowance(progress, dateKey(now));
  if (!capped && official && !getLoadedOfficialWords(progress.activeWordbook)) {
    return { href: "/study", label: "开始学习", pending: true, queue, nextQueue: queue };
  }
  // With space left in the daily goal, an empty plan already means there are no fresh words.
  if (!capped && (progress.activity[dateKey(now)]?.length ?? 0) >= progress.dailyGoal) {
    const extra = getStudyQueue(progress, "extra", now, deck);
    if (extra.length) return { href: "/study?mode=extra", label: "再学 " + extra.length + " 个新词", queue, nextQueue: extra };
  }
  const review = getStudyQueue(progress, "review-all", now, deck);
  if (review.length) return { href: "/study?mode=review-all", label: "继续跨书复习", queue, nextQueue: review };
  return capped
    ? { href: "/stats", label: "查看学习安排", queue, nextQueue: queue }
    : { href: "/wordbooks", label: "挑选下一本词书", queue, nextQueue: queue };
}
