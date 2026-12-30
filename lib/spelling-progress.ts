import type { StudyProgress } from "./study-engine.ts";

// A wrong answer starts a question. Correction / reveal completes that same
// question, even if the learner requested the hint more than once.
export const outcomes = ["correct", "wrong", "corrected", "shown", "shownAfterWrong"] as const;
export type SpellingOutcome = typeof outcomes[number];
export type SpellingEvent =
  | { enabled: boolean }
  | { wordId: string; retry: boolean; outcome: SpellingOutcome };

type Counts = Record<SpellingOutcome, number>;
type SpellingWord = {
  first: Counts;
  retry: Counts;
  lastAt: string;
  lastOutcome: SpellingOutcome;
  lastRetry: boolean;
};
export type SpellingProgress = {
  enabled: boolean;
  updatedAt: string;
  words: Record<string, SpellingWord>;
};

function emptyCounts(): Counts {
  return { correct: 0, wrong: 0, corrected: 0, shown: 0, shownAfterWrong: 0 };
}

export function isOutcome(value: unknown): value is SpellingOutcome {
  return typeof value === "string" && outcomes.some(outcome => outcome === value);
}

function readCounts(raw: Counts | undefined) {
  const counts = emptyCounts();
  for (const key of outcomes) {
    const value = raw?.[key];
    if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= 1_000_000_000) counts[key] = value;
  }
  return counts;
}

function timestamp(value: unknown, latest: number) {
  if (typeof value === "string" && Number.isFinite(Date.parse(value)) && Date.parse(value) <= latest) {
    return new Date(value).toISOString();
  }
}

export function normalizeSpelling(raw: unknown, knownIds: Set<string>, latest = Infinity): SpellingProgress | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return;
  const item = raw as Partial<SpellingProgress>;
  const updatedAt = timestamp(item.updatedAt, latest);
  if (!updatedAt || typeof item.enabled !== "boolean" || !item.words || typeof item.words !== "object" || Array.isArray(item.words)) return;
  const words: Record<string, SpellingWord> = {};
  for (const [id, value] of Object.entries(item.words)) {
    const lastAt = timestamp(value?.lastAt, latest);
    if (!knownIds.has(id) || !lastAt || !isOutcome(value.lastOutcome) || typeof value.lastRetry !== "boolean") continue;
    words[id] = {
      first: readCounts(value.first), retry: readCounts(value.retry),
      lastAt, lastOutcome: value.lastOutcome, lastRetry: value.lastRetry,
    };
  }
  return { enabled: item.enabled, updatedAt, words };
}

export function applySpelling(progress: StudyProgress, event: SpellingEvent, at: string): StudyProgress {
  const spelling = progress.spelling;
  if ("enabled" in event) {
    if (spelling && at < spelling.updatedAt) return progress;
    return { ...progress, spelling: { enabled: event.enabled, updatedAt: at, words: spelling?.words ?? {} } };
  }
  // A queued result recorded before a later opt-out may still arrive offline.
  if (!spelling || (!spelling.enabled && at >= spelling.updatedAt)) return progress;
  const { wordId, retry, outcome } = event;
  const previous = spelling.words[wordId];
  const key = retry ? "retry" : "first";
  const base = previous ?? { first: emptyCounts(), retry: emptyCounts() };
  const latest = previous && previous.lastAt > at ? previous : { lastAt: at, lastOutcome: outcome, lastRetry: retry };
  const word = { ...base, ...latest, [key]: { ...base[key], [outcome]: base[key][outcome] + 1 } };
  return { ...progress, spelling: { ...spelling, words: { ...spelling.words, [wordId]: word } } };
}

// Match the existing guest-history union. Importing a snapshot twice must
// never add its counters twice or change an existing account's opt-in.
export function mergeSpelling(current: SpellingProgress | undefined, incoming: SpellingProgress) {
  if (!current) return incoming;
  const words = { ...current.words };
  for (const [id, entry] of Object.entries(incoming.words)) {
    const old = words[id];
    if (!old) { words[id] = entry; continue; }
    const merged = structuredClone(entry.lastAt > old.lastAt ? entry : old);
    for (const bucket of ["first", "retry"] as const) {
      for (const key of outcomes) merged[bucket][key] = Math.max(old[bucket][key], entry[bucket][key]);
    }
    words[id] = merged;
  }
  return { ...current, words };
}

export function spellingTotals(spelling?: SpellingProgress) {
  const first = emptyCounts();
  const retry = emptyCounts();
  for (const entry of Object.values(spelling?.words ?? {})) {
    for (const key of outcomes) {
      first[key] += entry.first[key];
      retry[key] += entry.retry[key];
    }
  }
  const attempts = first.correct + first.wrong;
  const retries = retry.correct + retry.wrong + retry.shown;
  return {
    first, retry, attempts, retries, revealed: first.shown + first.shownAfterWrong,
    accuracy: attempts ? Math.round(100 * first.correct / attempts) : null,
  };
}
