import { dueWords, newWordsOn, type QueueDeckOption } from "./study-planner.ts";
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

export function reviewPlan(progress: StudyProgress, now: Date) {
  const due = dueWords(progress, now, true);
  const days = Array.from({ length: 7 }, (_, i) => ({ ...calendarDay(now, i), ids: [] as string[] }));
  const future = catalogWords(progress, false)
    .filter(word => Date.parse(progress.words[word.id]?.dueAt) > now.getTime())
    .sort((a, b) => Date.parse(progress.words[a.id].dueAt) - Date.parse(progress.words[b.id].dueAt));
  for (const word of future) {
    const day = dateKey(new Date(progress.words[word.id].dueAt));
    days.find(item => day === item.key)?.ids.push(word.id);
  }
  return { due, batch: due.slice(0, progress.studyPlan?.reviewLimit ?? undefined), days, next: future.length ? progress.words[future[0].id].dueAt : null };
}

export function studyAction(progress: StudyProgress, now: Date, deck?: QueueDeckOption) {
  const queue = getStudyQueue(progress, "learn", now, deck);
  if (queue.length) return { href: "/study", label: "开始今天的学习", queue };
  const extra = getStudyQueue(progress, "extra", now, deck);
  if (extra.length) return { href: "/study?mode=extra", label: "再学 " + extra.length + " 个新词", queue };
  if (progress.studyPlan?.newLimit != null && newWordsOn(progress, dateKey(now)) >= progress.studyPlan.newLimit) {
    return dueWords(progress, now, true).length
      ? { href: "/study?mode=review-all", label: "继续跨书复习", queue }
      : { href: "/stats", label: "查看学习安排", queue };
  }
  if (isOfficialBookId(progress.activeWordbook) && !getLoadedOfficialWords(progress.activeWordbook)) {
    return { href: "/study", label: "开始学习", queue };
  }
  return { href: "/wordbooks", label: "挑选下一本词书", queue };
}
