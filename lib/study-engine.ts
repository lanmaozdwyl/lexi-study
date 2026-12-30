import { DEFAULT_OFFICIAL_BOOK, isOfficialBookId, isOfficialWordId, migrateLegacyBookId } from "./official-catalog.ts";
import { learnedPercent, type BookMembership } from "./book-coverage.ts";
import { selectDeckIds, type StudyDeckSettings } from "./study-deck.ts";
import { dueWords, normalizePlan, planQueue, reviewExclusions, type QueueDeckOption, type StudyPlan } from "./study-planner.ts";
import { normalizeSpelling, type SpellingProgress } from "./spelling-progress.ts";
import type { BookMetadata } from "./book-management.ts";
import { parseWordCollection, type WordCollection } from "./word-collection.ts";
import type { WordItem } from "./study-data.ts";
import { catalogBooks, catalogWords, catalogBookWords, bookTotalCount } from "./study-catalog.ts";
import { validateImportedBook, MAX_BOOKS, MAX_CATALOG_WORDS, type ImportedBook } from "./wordbook-import.ts";

export type ReviewRating = "again" | "hard" | "good" | "easy";

export type WordProgress = {
  attempts: number;
  correct: number;
  stage: number;
  dueAt: string;
  lastAnsweredAt: string;
  mistaken: boolean;
  stability?: number;
  difficulty?: number;
  rating?: ReviewRating;
};

export type StudyProgress = {
  version: 2;
  dailyGoal: number;
  studyPlan?: StudyPlan;
  spelling?: SpellingProgress;
  activeWordbook: string;
  words: Record<string, WordProgress>;
  activity: Record<string, string[]>;
  customBooks?: ImportedBook[];
  bookMetadata?: Record<string, BookMetadata>;
  wordCollection?: WordCollection;
};

export type StudyMode = "learn" | "review" | "review-all" | "review-overnight" | "extra" | "mistakes";
const LEGACY_REVIEW_DAYS = [0, 1, 3, 7, 14, 30];
const DAY = 86_400_000;

export function isReviewRating(value: unknown): value is ReviewRating {
  return value === "again" || value === "hard" || value === "good" || value === "easy";
}

export function createProgress(): StudyProgress {
  return { version: 2, dailyGoal: 15, activeWordbook: DEFAULT_OFFICIAL_BOOK, words: {}, activity: {} };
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

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

/** Adaptive FSRS-inspired interval & stability scheduler compatible with legacy WordProgress fields. */
export function computeAdaptiveReview(
  previous: WordProgress | undefined,
  correct: boolean,
  now: Date,
  explicitRating?: ReviewRating,
  retentionFactor = 1,
): { stage: number; dueAt: string; mistaken: boolean; stability: number; difficulty: number; rating: ReviewRating } {
  const factor = clamp(Number.isFinite(retentionFactor) ? retentionFactor : 1, 0.65, 1.4);
  const rating: ReviewRating = !correct ? "again" : explicitRating && explicitRating !== "again" ? explicitRating : "good";
  const prevStability = previous?.stability ?? (previous ? Math.max(0.5, LEGACY_REVIEW_DAYS[clamp(previous.stage, 0, LEGACY_REVIEW_DAYS.length - 1)] || 0.5) : 0);
  const prevDifficulty = previous?.difficulty ?? (previous?.mistaken ? 6.5 : 5);
  const advance = !previous || previous.stage === 0 || Date.parse(previous.dueAt) <= now.getTime();

  if (rating === "again") {
    const nextDifficulty = Number(clamp(prevDifficulty + 0.85, 1, 10).toFixed(2));
    const nextStability = Number(Math.max(0.4, prevStability * 0.35).toFixed(2));
    return {
      stage: Math.max(0, Math.floor((previous?.stage ?? 0) / 2)),
      dueAt: new Date(now.getTime() + 10 * 60_000).toISOString(),
      mistaken: true,
      stability: nextStability,
      difficulty: nextDifficulty,
      rating,
    };
  }

  if (!advance && previous) {
    return {
      stage: previous.stage,
      dueAt: previous.dueAt,
      mistaken: false,
      stability: Number(prevStability.toFixed(2)) || 1,
      difficulty: Number(clamp(prevDifficulty, 1, 10).toFixed(2)),
      rating,
    };
  }

  const nextStage = clamp((previous?.stage ?? 0) + 1, 1, 5);
  const diffDelta = rating === "hard" ? 0.35 : rating === "easy" ? -0.55 : -0.15;
  const nextDifficulty = Number(clamp(prevDifficulty + diffDelta, 1, 10).toFixed(2));

  let days: number;
  if (!previous || prevStability < 0.8) {
    if (factor === 1) {
      days = rating === "hard" ? 0.5 : rating === "easy" ? 3 : 1;
    } else {
      days =
        rating === "hard"
          ? factor < 0.85
            ? 0.5
            : factor > 1.15
              ? 0.75
              : 0.5
          : rating === "easy"
            ? Math.max(2, Math.round(3 * factor))
            : factor <= 0.85
              ? 1
              : factor >= 1.15
                ? 2
                : 1;
    }
  } else {
    const elapsedDays = Math.max(0, (now.getTime() - Date.parse(previous.lastAnsweredAt)) / DAY);
    const retrievability = Math.exp(Math.log(0.9) * (elapsedDays / Math.max(0.5, prevStability)));
    const difficultyFactor = 1.15 - (nextDifficulty - 5) * 0.05; // 0.90 .. 1.35
    const overdueBonus = 1 + 0.35 * clamp(1 - retrievability, 0, 1);
    const multiplier = rating === "hard" ? 1.25 : rating === "easy" ? 2.65 : 2.1;
    const rawDays = prevStability * multiplier * clamp(difficultyFactor, 0.85, 1.35) * overdueBonus * factor;
    days =
      rating === "hard"
        ? clamp(rawDays, 0.5, 14)
        : clamp(rawDays, Math.max(1, prevStability + (factor < 1 ? 0.5 : 1)), 180);
  }

  const roundedDays = days < 1 ? 0.5 : Math.round(days);
  return {
    stage: nextStage,
    dueAt: new Date(now.getTime() + roundedDays * DAY).toISOString(),
    mistaken: false,
    stability: Number(roundedDays.toFixed(2)),
    difficulty: nextDifficulty,
    rating,
  };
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

  const customIds = new Set((progress.customBooks ?? []).flatMap((book) => book.words.map((word) => word.id)));
  const isKnownId = (id: string) => isOfficialWordId(id) || customIds.has(id);

  progress.dailyGoal = Math.min(100, Math.max(1, count(value.dailyGoal, 15)));
  const rawBook = typeof value.activeWordbook === "string" ? migrateLegacyBookId(value.activeWordbook) : DEFAULT_OFFICIAL_BOOK;
  if (isOfficialBookId(rawBook) || catalogBooks(progress).some((book) => book.id === rawBook && book.wordIds.length)) {
    progress.activeWordbook = rawBook;
  }

  if (value.version === 2) {
    // Allow official dict-* word IDs alongside active/custom IDs in collections and spelling
    const knownForRecords = new Set<string>(customIds);
    const addOfficial = (container: unknown) => {
      if (!isRecord(container)) return;
      for (const id of Object.keys(container)) {
        if (isOfficialWordId(id)) knownForRecords.add(id);
      }
    };
    addOfficial(value.words);
    addOfficial(value.wordCollection);
    addOfficial(isRecord(value.spelling) ? value.spelling.words : undefined);

    const collection = parseWordCollection(value.wordCollection, knownForRecords);
    if (collection) progress.wordCollection = collection;
    const latest = now ? now.getTime() + 300_000 : Infinity;
    const plan = normalizePlan(value.studyPlan, latest);
    if (plan) progress.studyPlan = plan;
    const spelling = normalizeSpelling(value.spelling, knownForRecords, latest);
    if (spelling) progress.spelling = spelling;
    if (isRecord(value.words)) {
      for (const [id, item] of Object.entries(value.words)) {
        if (!isKnownId(id) || !isRecord(item) || !validDate(item.dueAt) || !validDate(item.lastAnsweredAt)) continue;
        const attempts = Math.max(1, count(item.attempts));
        const normalized: WordProgress = {
          attempts,
          correct: Math.min(attempts, count(item.correct)),
          stage: Math.min(5, count(item.stage)),
          dueAt: item.dueAt,
          lastAnsweredAt: item.lastAnsweredAt,
          mistaken: item.mistaken === true,
        };
        if (typeof item.stability === "number" && Number.isFinite(item.stability) && item.stability > 0 && item.stability <= 3650) {
          normalized.stability = Number(item.stability.toFixed(2));
        }
        if (typeof item.difficulty === "number" && Number.isFinite(item.difficulty) && item.difficulty >= 1 && item.difficulty <= 10) {
          normalized.difficulty = Number(item.difficulty.toFixed(2));
        }
        if (isReviewRating(item.rating)) {
          normalized.rating = item.rating;
        }
        progress.words[id] = normalized;
      }
    }
    if (isRecord(value.activity)) {
      for (const [day, ids] of Object.entries(value.activity)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !validDate(day) || !Array.isArray(ids)) continue;
        progress.activity[day] = [...new Set(ids.filter((id): id is string => typeof id === "string" && !!progress.words[id]))];
      }
    }
  } else {
    const migratedAt = (now ?? new Date()).toISOString();
    const learned = Array.isArray(value.learnedIds) ? value.learnedIds : [];
    const mistakes = Array.isArray(value.mistakeIds) ? value.mistakeIds : [];
    for (const id of new Set([...learned, ...mistakes])) {
      if (typeof id !== "string" || !isKnownId(id)) continue;
      const mistaken = mistakes.includes(id);
      progress.words[id] = { attempts: 1, correct: mistaken ? 0 : 1, stage: 0, dueAt: migratedAt, lastAnsweredAt: migratedAt, mistaken };
    }
  }
  return progress;
}

export function applyAnswer(
  progress: StudyProgress,
  wordId: string,
  correct: boolean,
  now = new Date(),
  activityDay = dateKey(now),
  explicitRating?: ReviewRating,
  retentionFactor = 1,
): StudyProgress {
  if (!isOfficialWordId(wordId) && !catalogWords(progress).some((word) => word.id === wordId)) return progress;
  const previous = progress.words[wordId];
  const scheduled = computeAdaptiveReview(previous, correct, now, explicitRating, retentionFactor);
  const schedule = previous && Date.parse(previous.lastAnsweredAt) > now.getTime()
    ? {
        stage: previous.stage,
        dueAt: previous.dueAt,
        lastAnsweredAt: previous.lastAnsweredAt,
        mistaken: previous.mistaken,
        ...(previous.stability !== undefined ? { stability: previous.stability } : {}),
        ...(previous.difficulty !== undefined ? { difficulty: previous.difficulty } : {}),
        ...(previous.rating !== undefined ? { rating: previous.rating } : {}),
      }
    : {
        stage: scheduled.stage,
        dueAt: scheduled.dueAt,
        lastAnsweredAt: now.toISOString(),
        mistaken: scheduled.mistaken,
        stability: scheduled.stability,
        difficulty: scheduled.difficulty,
        rating: scheduled.rating,
      };
  return {
    ...progress,
    words: {
      ...progress.words,
      [wordId]: {
        attempts: (previous?.attempts ?? 0) + 1,
        correct: (previous?.correct ?? 0) + Number(correct),
        ...schedule,
      },
    },
    activity: { ...progress.activity, [activityDay]: [...new Set([...(progress.activity[activityDay] ?? []), wordId])] },
  };
}

export function getStudyQueue(progress: StudyProgress, mode: StudyMode, now = new Date(), deck?: QueueDeckOption): WordItem[] {
  return planQueue(progress, mode, now, dateKey(now), deck);
}

export function getProgressStats(progress: StudyProgress, now = new Date(), deck?: QueueDeckOption) {
  const today = dateKey(now);
  const learnedIds = Object.keys(progress.words);
  const excluded = reviewExclusions(progress, deck);
  const mistakeIds = learnedIds.filter((id) => progress.words[id].mistaken && !excluded.has(id));
  let streak = 0;
  const cursor = new Date(now);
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
  return { dailyDone: progress.activity[today]?.length ?? 0, dueToday: dueWords(progress, now, false, undefined, deck).length, streak, learnedIds, mistakeIds, week };
}

export function getBookStats(
  progress: StudyProgress,
  bookId: string,
  index?: BookMembership,
  settings?: StudyDeckSettings,
) {
  const ids = index?.byBook.get(bookId) ?? catalogBookWords(bookId, progress, true).map(word => word.id);
  const wordCount = Math.max(ids.length, bookTotalCount(bookId, progress));
  const { kept, summary } = selectDeckIds(ids, bookId, settings, index);
  const { skippedEasy, manuallyExcluded, effectiveFloor } = summary;
  const effective = wordCount - skippedEasy - manuallyExcluded;
  const learned = kept.reduce((count, id) => count + Number(Boolean(progress.words[id])), 0);
  const pending = ids.length < wordCount && Object.keys(progress.words).some(isOfficialWordId);
  return { wordCount, effective, skippedEasy, manuallyExcluded, effectiveFloor, learned, pending, percent: learnedPercent(learned, effective) };
}
