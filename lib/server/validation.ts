import { isOfficialBookId, isOfficialWordId, migrateLegacyBookId } from "../official-catalog.ts";
import { isOutcome } from "../spelling-progress.ts";
import { readPlanSettings } from "../study-planner.ts";
import { validateBookUpdate, applyBookUpdate } from "../book-management.ts";
import { parseWordCollection, validateCollectionUpdate } from "../word-collection.ts";
import { catalogBooks, catalogWords } from "../study-catalog.ts";
import { addImportedBook, mergeProgress } from "../sync-engine.ts";
import { validateImportedBook } from "../wordbook-import.ts";
import { createProgress, isReviewRating, normalizeProgress, type StudyProgress } from "../study-engine.ts";
import type { SyncOperation } from "../sync-types.ts";

export function validateImportedCollection(raw: unknown, progress: StudyProgress, now = Date.now()) {
  if (raw && typeof raw === "object" && "wordCollection" in raw) {
    const knownIds = new Set(catalogWords(progress).map(word => word.id));
    if (raw.wordCollection && typeof raw.wordCollection === "object" && !Array.isArray(raw.wordCollection)) {
      for (const id of Object.keys(raw.wordCollection)) {
        if (isOfficialWordId(id)) knownIds.add(id);
      }
    }
    parseWordCollection(raw.wordCollection, knownIds, now);
  }
}

export function validateOperations(value: unknown, now = Date.now(), progress: StudyProgress = createProgress()): SyncOperation[] {
  if (!Array.isArray(value) || value.length > 100 || !value.length) throw new Error("每次请同步 1–100 条记录。");
  let catalog = progress;
  return value.map((op: unknown) => {
    if (!op || typeof op !== "object") throw new Error("同步记录格式有误。");
    const item = op as Record<string, unknown>;
    if (typeof item.id !== "string" || !/^[a-f0-9-]{36}$/.test(item.id)) throw new Error("记录编号有误。");
    if (typeof item.at !== "string" || !Number.isFinite(Date.parse(item.at)) || Date.parse(item.at) > now + 5 * 60_000 || Date.parse(item.at) < Date.UTC(2020, 0)) throw new Error("记录时间有误，请检查设备时钟。");
    if (typeof item.timezone !== "string" || item.timezone.length > 80) throw new Error("时区有误。");
    try { new Intl.DateTimeFormat("en", { timeZone: item.timezone }).format(); } catch { throw new Error("时区有误。"); }
    const base = { id: item.id, at: new Date(item.at).toISOString(), timezone: item.timezone };
    if (item.type === "word-collection") {
      if (item.at !== base.at) throw new Error("生词本记录时间有误。");
      return { ...base, type: "word-collection", ...validateCollectionUpdate(item, catalog) };
    }
    if (item.type === "answer") {
      if (item.rating !== undefined && !isReviewRating(item.rating)) throw new Error("复习评分有误。");
      if (isOfficialWordId(item.wordId)) {
        if (typeof item.choiceIndex !== "number" || !Number.isInteger(item.choiceIndex) || item.choiceIndex < 0 || item.choiceIndex >= 4) {
          throw new Error("单词或选项不存在。");
        }
        return { ...base, type: "answer", wordId: item.wordId, choiceIndex: item.choiceIndex, ...(item.rating ? { rating: item.rating } : {}) };
      }
      const word = catalogWords(catalog).find((word) => word.id === item.wordId);
      if (!word || typeof item.choiceIndex !== "number" || !Number.isInteger(item.choiceIndex) || item.choiceIndex < 0 || item.choiceIndex >= word.choices.length) throw new Error("单词或选项不存在。");
      return { ...base, type: "answer", wordId: word.id, choiceIndex: item.choiceIndex, ...(item.rating ? { rating: item.rating } : {}) };
    }
    if (item.type === "spelling-attempt") {
      if (typeof item.enabled === "boolean" && item.wordId === undefined && item.outcome === undefined && item.retry === undefined) {
        return { ...base, type: "spelling-attempt", enabled: item.enabled };
      }
      // An archive on another device must not block previously queued results.
      const customWord = catalogWords(catalog).find(word => word.id === item.wordId);
      if ((!customWord && !isOfficialWordId(item.wordId)) || item.enabled !== undefined || !isOutcome(item.outcome) || typeof item.retry !== "boolean") throw new Error("拼写记录格式有误。");
      return { ...base, type: "spelling-attempt", wordId: customWord ? customWord.id : (item.wordId as string), outcome: item.outcome, retry: item.retry };
    }
    if (item.type === "preferences" || item.type === "study-plan") {
      if (item.dailyGoal !== undefined && (typeof item.dailyGoal !== "number" || !Number.isInteger(item.dailyGoal) || item.dailyGoal < 1 || item.dailyGoal > 100)) throw new Error("每日目标应为 1–100 词。");
      if (item.type === "study-plan") {
        const plan = readPlanSettings(item.plan);
        if (!plan) throw new Error("学习计划格式有误。");
        return { ...base, type: "study-plan", plan, dailyGoal: item.dailyGoal as number | undefined };
      }
      if (item.dailyGoal === undefined && item.activeWordbook === undefined) throw new Error("设置内容为空。");
      const targetBook = item.activeWordbook !== undefined ? migrateLegacyBookId(item.activeWordbook) : undefined;
      if (targetBook !== undefined && !isOfficialBookId(targetBook) && !catalogBooks(catalog, true).some((book) => book.id === targetBook && book.wordIds.length)) throw new Error("词书不可用。");
      return { ...base, type: "preferences", dailyGoal: item.dailyGoal as number | undefined, activeWordbook: targetBook };
    }
    if (item.type === "wordbook-update") {
      const update = validateBookUpdate({ bookId: item.bookId as string, name: item.name as string | undefined, archived: item.archived as boolean | undefined }, catalog);
      catalog = applyBookUpdate(catalog, update, base.at);
      return { ...base, type: "wordbook-update", ...update };
    }
    if (item.type === "wordbook-import") {
      const book = validateImportedBook(item.book);
      catalog = addImportedBook(catalog, book);
      return { ...base, type: "wordbook-import", book };
    }
    if (item.type === "import") {
      if (!item.progress || typeof item.progress !== "object" || (item.progress as Record<string, unknown>).version !== 2) throw new Error("本地进度格式有误。");
      const extraBooks = (item.progress as StudyProgress).customBooks;
      if (extraBooks !== undefined && !Array.isArray(extraBooks)) throw new Error("本地词书格式有误。");
      const imported = normalizeProgress({ ...(item.progress as Record<string, unknown>), customBooks: [...(catalog.customBooks ?? []), ...(extraBooks ?? [])] }, new Date(now));
      validateImportedCollection(item.progress, imported, now);
      catalog = mergeProgress(catalog, imported);
      return { ...base, type: "import", progress: imported };
    }
    throw new Error("不支持的同步操作。");
  });
}
