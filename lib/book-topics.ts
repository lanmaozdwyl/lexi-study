import type { WordItem } from "./study-data.ts";
import type { StudyProgress } from "./study-engine.ts";

export const wordStates = ["全部", "未学", "已学", "待巩固", "到期复习"] as const;
export type BookFilters = {
  query: string;
  state: typeof wordStates[number];
  topic: string | null; // null includes every unit, "" is a genuinely blank unit.
};

export function bookTopics(words: readonly WordItem[]) {
  const counts = new Map<string, number>();
  for (const { unit } of words) counts.set(unit, (counts.get(unit) ?? 0) + 1);
  return counts;
}

export function filterBookWords(
  words: readonly WordItem[], records: StudyProgress["words"], now: number,
  { query, state, topic }: BookFilters,
) {
  const term = query.trim().toLowerCase();
  return words.filter(word => {
    if (topic !== null && word.unit !== topic) return false;
    if (term && ![word.word, word.meaning, word.unit].join(" ").toLowerCase().includes(term)) return false;
    const record = records[word.id];
    switch (state) {
      case "未学": return !record;
      case "已学": return !!record;
      case "待巩固": return record?.mistaken === true;
      case "到期复习": return !!record && Date.parse(record.dueAt) <= now;
      case "全部": return true;
    }
  });
}
