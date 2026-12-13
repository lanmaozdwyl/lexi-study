import type { BookMetadata } from "./book-management.ts";
import { parseWordCollection, type WordCollection } from "./word-collection.ts";
import type { WordItem } from "./study-data.ts";
import { catalogBooks, catalogWords, catalogBookWords } from "./study-catalog.ts";
import { validateImportedBook, MAX_BOOKS, MAX_CATALOG_WORDS, type ImportedBook } from "./wordbook-import.ts";

export type WordProgress = {
  attempts: number;
  correct: number;
  stage: number;
  dueAt: string;
  lastAnsweredAt: string;
  mistaken: boolean;
};

export type StudyProgress = {
  version: 2;
  dailyGoal: number;
  activeWordbook: string;
  words: Record<string, WordProgress>;
  activity: Record<string, string[]>;
  customBooks?: ImportedBook[];
  bookMetadata?: Record<string, BookMetadata>;
  wordCollection?: WordCollection;
};

export type StudyMode = "learn" | "review" | "review-all" | "extra" | "mistakes";
const REVIEW_DAYS = [0, 1, 3, 7, 14, 30];
const DAY = 86_400_000;

export function createProgress(): StudyProgress {
  return { version: 2, dailyGoal: 6, activeWordbook: "daily", words: {}, activity: {} };
}

export function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validDate(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function count(value: unknown, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : fallback;
}


/** Validate persisted data before it reaches a component; v1 has no reliable dates. */
export function normalizeProgress(value: unknown, now?: Date): StudyProgress {
  const progress = createProgress();
  if (!isRecord(value)) return progress;
  if (Array.isArray(value.customBooks)) {
    const books: ImportedBook[] = [];
    let wordCount = 0;
    for (const raw of value.customBooks.slice(0, MAX_BOOKS)) {
      try {
        const book = validateImportedBook(raw);
        if (books.some((item) => item.id === book.id) || wordCount + book.words.length > MAX_CATALOG_WORDS) continue;
        books.push(book); wordCount += book.words.length;
      } catch { /* Keep readable books if one stored entry is damaged. */ }
    }
    if (books.length) progress.customBooks = books;
  }
  if (isRecord(value.bookMetadata)) {
    const metadata: Record<string, BookMetadata> = {};
    for (const book of progress.customBooks ?? []) {
      const item = value.bookMetadata[book.id];
      if (!isRecord(item)) continue;
      const entry: BookMetadata = {};
      if (typeof item.name === "string" && item.name.trim() && item.name.trim().length <= 40 && validDate(item.nameAt)) { entry.name = item.name.trim(); entry.nameAt = new Date(item.nameAt).toISOString(); }
      if (typeof item.archived === "boolean" && validDate(item.archivedAt)) { entry.archived = item.archived; entry.archivedAt = new Date(item.archivedAt).toISOString(); }
      if (Object.keys(entry).length) metadata[book.id] = entry;
    }
    if (Object.keys(metadata).length) progress.bookMetadata = metadata;
  }
  const knownIds = new Set(catalogWords(progress).map((word) => word.id));
  progress.dailyGoal = Math.min(100, Math.max(1, count(value.dailyGoal, 6)));
  if (catalogBooks(progress).some((book) => book.id === value.activeWordbook && book.wordIds.length)) {
    progress.activeWordbook = value.activeWordbook as string;
  }
  if (value.version === 2) {
    const collection = parseWordCollection(value.wordCollection, knownIds);
    if (collection) progress.wordCollection = collection;
    if (isRecord(value.words)) {
      for (const [id, item] of Object.entries(value.words)) {
        if (!knownIds.has(id) || !isRecord(item) || !validDate(item.dueAt) || !validDate(item.lastAnsweredAt)) continue;
        const attempts = Math.max(1, count(item.attempts));
        progress.words[id] = {
          attempts,
          correct: Math.min(attempts, count(item.correct)),
          stage: Math.min(REVIEW_DAYS.length - 1, count(item.stage)),
          dueAt: item.dueAt,
          lastAnsweredAt: item.lastAnsweredAt,
          mistaken: item.mistaken === true,
        };
      }
    }
    if (isRecord(value.activity)) {
      for (const [day, ids] of Object.entries(value.activity)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !validDate(day) || !Array.isArray(ids)) continue;
        progress.activity[day] = [...new Set(ids.filter((id): id is string => typeof id === "string" && !!progress.words[id]))];
      }
    }
  } else {
    // Keep legacy word history, but never invent activity dates or streaks.
    const migratedAt = (now ?? new Date()).toISOString();
    const learned = Array.isArray(value.learnedIds) ? value.learnedIds : [];
    const mistakes = Array.isArray(value.mistakeIds) ? value.mistakeIds : [];
    for (const id of new Set([...learned, ...mistakes])) {
      if (typeof id !== "string" || !knownIds.has(id)) continue;
      const mistaken = mistakes.includes(id);
      progress.words[id] = { attempts: 1, correct: mistaken ? 0 : 1, stage: 0, dueAt: migratedAt, lastAnsweredAt: migratedAt, mistaken };
    }
  }
  return progress;
}

export function applyAnswer(progress: StudyProgress, wordId: string, correct: boolean, now = new Date(), activityDay = dateKey(now)): StudyProgress {
  if (!catalogWords(progress).some((word) => word.id === wordId)) return progress;
  const previous = progress.words[wordId];
  // Rehearsing a future review must not keep pushing its due date forward.
  const advance = !previous || previous.stage === 0 || Date.parse(previous.dueAt) <= now.getTime();
  const stage = correct ? (advance ? Math.min((previous?.stage ?? 0) + 1, REVIEW_DAYS.length - 1) : previous.stage) : 0;
  const dueAt = correct
    ? advance ? new Date(now.getTime() + REVIEW_DAYS[stage] * DAY).toISOString() : previous.dueAt
    : new Date(now.getTime() + 10 * 60_000).toISOString();
  const day = activityDay;
  const schedule = previous && Date.parse(previous.lastAnsweredAt) > now.getTime()
    ? { stage: previous.stage, dueAt: previous.dueAt, lastAnsweredAt: previous.lastAnsweredAt, mistaken: previous.mistaken }
    : { stage, dueAt, lastAnsweredAt: now.toISOString(), mistaken: !correct };
  return {
    ...progress,
    words: { ...progress.words, [wordId]: {
      attempts: (previous?.attempts ?? 0) + 1,
      correct: (previous?.correct ?? 0) + Number(correct),
      ...schedule,
    } },
    activity: { ...progress.activity, [day]: [...new Set([...(progress.activity[day] ?? []), wordId])] },
  };
}

export function getStudyQueue(progress: StudyProgress, mode: StudyMode, now = new Date()): WordItem[] {
  if (mode === "mistakes") return catalogWords(progress, false).filter((word) => progress.words[word.id]?.mistaken);
  const words = mode === "review-all" ? catalogWords(progress, false) : catalogBookWords(progress.activeWordbook, progress);
  if (mode === "extra") return words.filter(word => !progress.words[word.id]).slice(0, 5);
  if (mode === "review" || mode === "review-all") {
    return words.filter((word) => progress.words[word.id] && Date.parse(progress.words[word.id].dueAt) <= now.getTime())
      .sort((a, b) => Date.parse(progress.words[a.id].dueAt) - Date.parse(progress.words[b.id].dueAt));
  }
  const due = getStudyQueue(progress, "review", now);
  const todayIds = progress.activity[dateKey(now)] ?? [];
  const dueNotCountedToday = due.filter((word) => !todayIds.includes(word.id)).length;
  const remaining = Math.max(0, progress.dailyGoal - todayIds.length - dueNotCountedToday);
  const fresh = words.filter((word) => !progress.words[word.id]).slice(0, remaining);
  return [...due, ...fresh].slice(0, progress.dailyGoal);
}

export function getProgressStats(progress: StudyProgress, now = new Date()) {
  const today = dateKey(now);
  const learnedIds = Object.keys(progress.words);
  const mistakeIds = learnedIds.filter((id) => progress.words[id].mistaken);
  let streak = 0;
  const cursor = new Date(now);
  // Yesterday's streak remains alive until today has ended.
  if (!progress.activity[today]?.length) cursor.setDate(cursor.getDate() - 1);
  while (progress.activity[dateKey(cursor)]?.length) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  const week = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(now);
    day.setDate(day.getDate() - (6 - index));
    return { date: dateKey(day), day: index === 6 ? "今天" : new Intl.DateTimeFormat("zh-CN", { weekday: "short" }).format(day), value: progress.activity[dateKey(day)]?.length ?? 0 };
  });
  return { dailyDone: progress.activity[today]?.length ?? 0, dueToday: getStudyQueue(progress, "review", now).length, streak, learnedIds, mistakeIds, week };
}

export function getBookStats(progress: StudyProgress, bookId: string) {
  const words = catalogBookWords(bookId, progress, true);
  const learned = words.filter((word) => progress.words[word.id]).length;
  return { wordCount: words.length, learned, percent: words.length ? Math.round(learned / words.length * 100) : 0 };
}
