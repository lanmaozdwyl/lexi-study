import { isOfficialWordId, officialAnswerIndex } from "./official-catalog.ts";
import { applySpelling, mergeSpelling } from "./spelling-progress.ts";
import { applyPlan } from "./study-planner.ts";
import { applyBookUpdate, mergeBookMetadata } from "./book-management.ts";
import { applyCollectionUpdate, mergeWordCollection } from "./word-collection.ts";
import { applyAnswer, normalizeProgress, type StudyProgress } from "./study-engine.ts";
import { catalogWords } from "./study-catalog.ts";
import { validateImportedBook, MAX_BOOKS, MAX_CATALOG_WORDS, type ImportedBook } from "./wordbook-import.ts";
import type { SyncOperation } from "./sync-types.ts";

/** Import is a union of history. Repeated imports must never double the attempts. */
export function mergeProgress(current: StudyProgress, incoming: StudyProgress) {
  const result = structuredClone(current);
  for (const book of incoming.customBooks ?? []) {
    if (result.customBooks?.some((item) => item.id === book.id)) continue;
    try { result.customBooks = addImportedBook(result, book).customBooks; } catch { /* Preserve existing catalog limits. */ }
  }
  // A manual import fills missing settings. Existing account preferences win.
  if (!result.studyPlan && incoming.studyPlan) {
    result.studyPlan = incoming.studyPlan;
    if (!Object.keys(current.words).length && (current.dailyGoal === 15 || current.dailyGoal === 6)) result.dailyGoal = incoming.dailyGoal;
  }
  if (incoming.spelling) result.spelling = mergeSpelling(result.spelling, incoming.spelling);
  const metadata = mergeBookMetadata(result.bookMetadata, incoming.bookMetadata);
  if (Object.keys(metadata).length) result.bookMetadata = metadata;
  if (incoming.wordCollection) result.wordCollection = mergeWordCollection(result.wordCollection, incoming.wordCollection);
  for (const [id, word] of Object.entries(incoming.words)) {
    const old = result.words[id];
    if (!old) result.words[id] = word;
    else {
      const latest = Date.parse(word.lastAnsweredAt) > Date.parse(old.lastAnsweredAt) ? word : old;
      const attempts = Math.max(old.attempts, word.attempts);
      result.words[id] = { ...latest, attempts, correct: Math.min(attempts, Math.max(old.correct, word.correct)) };
    }
  }
  for (const [day, ids] of Object.entries(incoming.activity)) result.activity[day] = [...new Set([...(result.activity[day] ?? []), ...ids])];
  return normalizeProgress(result);
}

export function operationDay(operation: SyncOperation) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: operation.timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(operation.at));
  const part = (type: string) => parts.find((item) => item.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function addImportedBook(progress: StudyProgress, value: ImportedBook): StudyProgress {
  const book = validateImportedBook(value);
  const books = progress.customBooks ?? [];
  const existing = books.find((item) => item.id === book.id);
  if (existing) return { ...progress, activeWordbook: progress.bookMetadata?.[existing.id]?.archived ? progress.activeWordbook : existing.id };
  if (books.length >= MAX_BOOKS || books.reduce((sum, item) => sum + item.words.length, 0) + book.words.length > MAX_CATALOG_WORDS) throw new Error(`当前最多保存 ${MAX_BOOKS} 本自定义词书、合计 ${MAX_CATALOG_WORDS} 个词。`);
  return { ...progress, customBooks: [...books, book], activeWordbook: book.id };
}

export function applyPending(progress: StudyProgress, operations: SyncOperation[]) {
  let result = progress;
  for (const op of operations) {
    if (op.type === "answer") {
      if (isOfficialWordId(op.wordId)) {
        result = applyAnswer(result, op.wordId, officialAnswerIndex(op.wordId) === op.choiceIndex, new Date(op.at), operationDay(op), op.rating);
      } else {
        const word = catalogWords(result).find((word) => word.id === op.wordId);
        if (word) result = applyAnswer(result, op.wordId, word.answerIndex === op.choiceIndex, new Date(op.at), operationDay(op), op.rating);
      }
    } else if (op.type === "spelling-attempt") {
      result = applySpelling(result, op, op.at);
    } else if (op.type === "study-plan") {
      result = applyPlan(result, op.plan, op.at);
      if (op.dailyGoal !== undefined) result = { ...result, dailyGoal: op.dailyGoal };
    } else if (op.type === "wordbook-import") result = addImportedBook(result, op.book);
    else if (op.type === "wordbook-update") result = applyBookUpdate(result, op, op.at);
    else if (op.type === "word-collection") result = applyCollectionUpdate(result, op);
    else if (op.type === "import") result = mergeProgress(result, op.progress);
    else result = { ...result, ...(op.dailyGoal !== undefined ? { dailyGoal: op.dailyGoal } : {}), ...(op.activeWordbook !== undefined ? { activeWordbook: op.activeWordbook } : {}) };
  }
  return normalizeProgress(result);
}
