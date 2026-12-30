import { dueWords, EXTRA_ROUND_SIZE, newWordAllowance, reviewExclusions, type QueueDeckOption } from "./study-planner.ts";
import type { WordItem } from "./study-data.ts";
import { catalogWords, getLoadedOfficialWords } from "./study-catalog.ts";
import { isOfficialBookId } from "./official-catalog.ts";
import { dateKey, getBookStats, getStudyQueue, type StudyProgress } from "./study-engine.ts";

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

type AvailableStudy = { planned?: boolean; extra?: number; review?: boolean; capped?: boolean };

function studyLink({ planned, extra, review, capped }: AvailableStudy) {
  if (planned) return { href: "/study", label: "开始今天的学习" };
  if (extra) return { href: "/study?mode=extra", label: "再学 " + extra + " 个新词" };
  if (review) return { href: "/study?mode=review-all", label: "继续跨书复习" };
  return capped
    ? { href: "/stats", label: "查看学习安排" }
    : { href: "/wordbooks", label: "挑选下一本词书" };
}

// Shelf cards need a destination before the target book has been downloaded.
// Use its public membership and the same retained counts as its progress bar.
export function bookStudyLinks(progress: StudyProgress, now: Date, deck: QueueDeckOption) {
  const day = dateKey(now);
  const allowance = newWordAllowance(progress, day);
  const goalMet = new Set(progress.activity[day]).size >= progress.dailyGoal;
  const excluded = reviewExclusions(progress, deck);
  const due = new Set(Object.keys(progress.words).filter(id =>
    !excluded.has(id) && Date.parse(progress.words[id].dueAt) <= now.getTime()));

  return (book: { id: string; wordIds?: readonly string[] }, stats: { effective: number; learned: number }) => {
    const ids = deck.membership?.byBook.get(book.id) ?? book.wordIds ?? [];
    // An unindexed official book cannot be declared complete or free of reviews.
    if (isOfficialBookId(book.id) && !ids.length) return studyLink({ planned: true });
    const fresh = Math.max(0, Math.min(allowance, stats.effective - stats.learned));
    // An automatically pruned, previously learned word may still be due.
    const planned = (!goalMet && fresh > 0) || (due.size > 0 && ids.some(id => due.has(id)));
    return studyLink({ planned, extra: Math.min(fresh, EXTRA_ROUND_SIZE), review: due.size > 0, capped: !allowance });
  };
}

type StudyAction = ReturnType<typeof studyLink> & { pending?: boolean; queue: WordItem[]; nextQueue: WordItem[] };

export function studyAction(progress: StudyProgress, now: Date, deck?: QueueDeckOption): StudyAction {
  // The study room waits for the index. Do not preview a different, unfiltered
  // queue in the meantime. Imports have no dependency on the public index.
  const official = isOfficialBookId(progress.activeWordbook);
  if (official && deck?.membershipPending && !deck.membership) {
    return { href: "/study", label: "正在核对词书…", pending: true, queue: [], nextQueue: [] };
  }
  const queue = getStudyQueue(progress, "learn", now, deck);
  // Keep queue as the planned mixed round. nextQueue always matches the actual CTA.
  if (queue.length) return { ...studyLink({ planned: true }), queue, nextQueue: queue };
  const capped = !newWordAllowance(progress, dateKey(now));
  if (official && !getLoadedOfficialWords(progress.activeWordbook)) {
    // After a book switch the membership index can arrive before the full book.
    // Pick the same link as the shelf while waiting for the actual queue preview.
    if (deck?.membership) {
      const id = progress.activeWordbook;
      const stats = getBookStats(progress, id, deck.membership, deck.settings);
      const action = bookStudyLinks(progress, now, deck)({ id }, stats);
      return { ...action, pending: true, queue, nextQueue: queue };
    }
    if (!capped) return { href: "/study", label: "开始学习", pending: true, queue, nextQueue: queue };
  }
  // With space left in the daily goal, an empty plan already means there are no fresh words.
  if (!capped && (progress.activity[dateKey(now)]?.length ?? 0) >= progress.dailyGoal) {
    const extra = getStudyQueue(progress, "extra", now, deck);
    if (extra.length) return { ...studyLink({ extra: extra.length }), queue, nextQueue: extra };
  }
  const review = getStudyQueue(progress, "review-all", now, deck);
  return { ...studyLink({ review: review.length > 0, capped }), queue, nextQueue: review };
}
