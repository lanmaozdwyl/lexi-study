import { spellingTotals } from "./spelling-progress.ts";
import { catalogWords } from "./study-catalog.ts";
import { dateKey, type StudyProgress } from "./study-engine.ts";
import { reviewPlan, studyAction, studyHistory } from "./study-insights.ts";
import { newWordsOn, reviewExclusions, type QueueDeckOption } from "./study-planner.ts";

// Activity keys already belong to the answering device's calendar. Parsing them
// as UTC or moving by elapsed hours would shift some days across midnight.
function localDay(key: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const date = new Date(key + "T12:00:00");
  return dateKey(date) === key ? date : null;
}

function shift(date: Date, days: number) {
  const result = new Date(date);
  result.setHours(12, 0, 0, 0);
  result.setDate(result.getDate() + days);
  return result;
}

function summarize(days: { key: string; ids: string[] }[]) {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const day of days) {
    for (const id of new Set(day.ids)) {
      if (seen.has(id)) repeated.add(id);
      seen.add(id);
    }
  }
  return {
    start: days[0].key,
    through: days[days.length - 1].key,
    activeDays: days.filter(day => day.ids.length).length,
    distinct: seen.size,
    repeated: repeated.size,
  };
}

export function reportHistory(progress: StudyProgress, now: Date, selected = "") {
  const today = dateKey(now);
  const day = (selected <= today && localDay(selected)) || now;
  const key = dateKey(day);
  const sunday = shift(day, (7 - day.getDay()) % 7);
  const week = studyHistory(progress, 7, sunday).series;
  const elapsed = week.filter(item => item.key <= today);
  const previous = studyHistory(progress, 7, shift(sunday, -7)).series.slice(0, elapsed.length);
  const days = week.map(({ key, label, ids }, index) => ({
    key, label,
    count: index < elapsed.length ? new Set(ids).size : null,
    prior: previous[index] ? new Set(previous[index].ids).size : null,
  }));

  const words = new Map(catalogWords(progress).map(word => [word.id, word]));
  const visible = new Set(catalogWords(progress, false).map(word => word.id));
  const entries = Array.from(new Set(progress.activity[key])).flatMap(id => {
    const word = words.get(id);
    return word ? [{ id, word: word.word, meaning: word.meaning, archived: !visible.has(id) }] : [];
  });
  // Legacy progress may have a schedule but no activity. Never treat its
  // migration time or last answer timestamp as a practice date.
  const undated = new Set(Object.keys(progress.words));
  let latest = "";
  for (const [date, ids] of Object.entries(progress.activity)) {
    if (!ids.length || !localDay(date)) continue;
    if (date <= today && date > latest) latest = date;
    for (const id of ids) undated.delete(id);
  }
  const nextWeek = dateKey(shift(day, 7));
  return {
    today, key, days, latest, entries, undated: undated.size,
    firstRecorded: newWordsOn(progress, key),
    previousDay: dateKey(shift(day, -1)),
    nextDay: key < today ? dateKey(shift(day, 1)) : null,
    previousWeek: dateKey(shift(day, -7)),
    nextWeek: dateKey(sunday) < today ? (nextWeek > today ? today : nextWeek) : null,
    week: { ...summarize(elapsed), end: dateKey(sunday) },
    previous: summarize(previous),
  };
}

export function currentStudyReport(progress: StudyProgress, now: Date, deck?: QueueDeckOption) {
  const plan = reviewPlan(progress, now, deck);
  const excluded = reviewExclusions(progress, deck);
  const visible = catalogWords(progress, false);
  const ratings = { known: 0, unsure: 0, unknown: 0, unmarked: 0 };
  let favorites = 0;
  let mistakes = 0;
  let missed = 0;
  for (const { id } of visible) {
    const entry = progress.wordCollection?.[id];
    if (entry?.favorite?.value) favorites++;
    ratings[entry?.familiarity?.value ?? "unmarked"]++;
    if (progress.words[id]?.mistaken && !excluded.has(id)) mistakes++;
    const spelling = progress.spelling?.words[id];
    if (spelling && spelling.lastOutcome !== "correct") missed++;
  }
  const hasSpelling = Object.keys(progress.spelling?.words ?? {}).length > 0;
  const due = plan.due.length;
  const batch = plan.batch.length;

  function suggest() {
    if (due) return {
      title: "先复习到期词",
      reason: due > batch
        ? "共有 " + due + " 个词到期。按当前计划，先练 " + batch + " 个，剩下的可以分轮复习。"
        : "有 " + due + " 个词到了复习时间。先回想词义，再读例句找线索。",
      href: "/study?mode=review-all", label: "跨词书复习 " + batch + " 词",
    };
    if (mistakes) return {
      title: "回看上次答错的词", reason: "有 " + mistakes + " 个词待巩固。到错题本看原句，挑一个再练。",
      href: "/mistakes", label: "查看错题本",
    };
    if (missed) return {
      title: "再试一次拼写", reason: "有 " + missed + " 个词上次没能独立拼对。在拼写记录里重练，先试着不看提示写出答案。",
      href: "/stats#spelling", label: "去拼写记录重练",
    };
    if (ratings.unknown || ratings.unsure) {
      const target = ratings.unknown ? "unknown" : "unsure";
      const word = visible.find(item => progress.wordCollection?.[item.id]?.familiarity?.value === target)!;
      return {
        title: "从不熟悉的词开始", reason: "你标了 " + (ratings.unknown + ratings.unsure) + " 个模糊或不认识的词。先回想 " + word.word + " 的意思，再打开详情核对。",
        href: "/words/" + word.id, label: "查看单词详情",
      };
    }
    if (favorites) return {
      title: "回顾收藏", reason: "你收藏了 " + favorites + " 个词。打开生词本，挑一个词重练，更新熟悉程度。",
      href: "/collection", label: "打开生词本",
    };
    const action = studyAction(progress, now, deck);
    if (action.pending) return {
      title: "准备学习计划", reason: "打开学习室后会按当前词书和学习设置出题。",
      href: action.href, label: "打开学习室",
    };
    if (action.href === "/study?mode=extra") return {
      title: "加练新词", reason: "今天的目标已完成，还可以加练 " + action.nextQueue.length + " 个新词。",
      href: action.href, label: action.label,
    };
    if (action.queue.length) return {
      title: "做一组语境练习", reason: "现在没有到期词。按今天的计划，还可以练 " + action.queue.length + " 个新词。",
      href: action.href, label: action.label,
    };
    return action.href === "/stats"
      ? { title: "看看下次复习安排", reason: "今天的新词额度已用完，当前没有到期词。可在复习日历查看接下来的安排。", href: "/stats", label: "查看复习日历" }
      : { title: "选一组新词", reason: "当前词书没有待学的新词，也没有到期词。可以换一本词书继续。", href: "/wordbooks", label: "挑选词书" };
  }

  return {
    due, mistakes, favorites, ratings, visible: visible.length,
    spelling: { enabled: !!progress.spelling?.enabled, totals: hasSpelling ? spellingTotals(progress.spelling) : null, missed },
    suggestion: suggest(),
  };
}
