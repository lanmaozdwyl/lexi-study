"use client";

import { applySpelling, type SpellingEvent } from "./spelling-progress.ts";
import { applyPlan, readPlanSettings, type PlanSettings } from "./study-planner.ts";
import { applyBookUpdate, type BookUpdate } from "./book-management.ts";
import { useMemo, useSyncExternalStore } from "react";
import { isOfficialBookId, isOfficialWordId, officialAnswerIndex } from "./official-catalog.ts";
import { accountProgressSnapshot, currentAccount, operationBase, queueOperation } from "./account-sync.ts";
import { catalogBooks, catalogWords, getCatalogVersion, subscribeCatalog } from "./study-catalog.ts";
import { addImportedBook } from "./sync-engine.ts";
import type { ImportedBook } from "./wordbook-import.ts";
import { applyAnswer, createProgress, normalizeProgress, type ReviewRating, type StudyProgress } from "./study-engine.ts";
import { getRetentionFactor, readRetentionTarget } from "./retention-target.ts";

const STORAGE_KEY = "lexi-study-progress-v2";
const LEGACY_KEY = "lexi-study-progress-v1";
const INITIAL_SNAPSHOT = JSON.stringify(createProgress());
let memorySnapshot = INITIAL_SNAPSHOT;
let storageWarning = "";
let memoryOnly = false;

function getProgressSnapshot() {
  if (typeof window === "undefined") return INITIAL_SNAPSHOT;
  const synced = accountProgressSnapshot();
  if (synced) return synced;
  if (memoryOnly) return memorySnapshot;
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_KEY) ?? INITIAL_SNAPSHOT;
  } catch {
    return memorySnapshot;
  }
}

export function readLocalProgress() {
  if (memoryOnly) return normalizeProgress(JSON.parse(memorySnapshot));
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_KEY) ?? INITIAL_SNAPSHOT;
    return normalizeProgress(JSON.parse(raw));
  } catch { return normalizeProgress(JSON.parse(memorySnapshot)); }
}

export function readProgress() {
  try { return normalizeProgress(JSON.parse(getProgressSnapshot())); }
  catch { return createProgress(); }
}

export function saveProgress(progress: StudyProgress) {
  if (typeof window === "undefined") return;
  const snapshot = JSON.stringify(normalizeProgress(progress));
  try {
    window.localStorage.setItem(STORAGE_KEY, snapshot);
    storageWarning = "";
    memoryOnly = false;
  } catch {
    storageWarning = "浏览器未能保存进度，本次记录可能在关闭页面后丢失。请检查存储设置。";
    memoryOnly = true;
  }
  memorySnapshot = snapshot;
  window.dispatchEvent(new Event("lexi-progress-change"));
}

function subscribe(callback: () => void) {
  window.addEventListener("lexi-progress-change", callback);
  window.addEventListener("storage", callback);
  window.addEventListener("focus", callback);
  const timer = window.setInterval(callback, 30_000);
  return () => {
    window.removeEventListener("lexi-progress-change", callback);
    window.removeEventListener("storage", callback);
    window.removeEventListener("focus", callback);
    window.clearInterval(timer);
  };
}

// A primitive clock snapshot refreshes rollover and due dates on an open page.
function getClockSnapshot() { return Math.floor(Date.now() / 30_000); }
export function useStudyTime() {
  return useSyncExternalStore(subscribe, getClockSnapshot, () => 0) * 30_000;
}
export function useStoredProgress() {
  useStudyTime();
  const catalogVersion = useSyncExternalStore(subscribeCatalog, getCatalogVersion, () => 0);
  const snapshot = useSyncExternalStore(subscribe, getProgressSnapshot, () => INITIAL_SNAPSHOT);
  // Keep derived playlists stable during speech and countdown renders. Consumers
  // also derive book contents from this value when a lazy catalog finishes loading.
  return useMemo(() => {
    void catalogVersion;
    try { return normalizeProgress(JSON.parse(snapshot)); }
    catch { return createProgress(); }
  }, [snapshot, catalogVersion]);
}

export function useStorageWarning() {
  return useSyncExternalStore(subscribe, () => storageWarning, () => "");
}

export function recordAnswer(wordId: string, choiceIndex: number, rating?: ReviewRating) {
  const word = catalogWords(readProgress(), false).find((word) => word.id === wordId);
  const answerIndex = word ? word.answerIndex : isOfficialWordId(wordId) ? officialAnswerIndex(wordId) : -1;
  if (answerIndex < 0) throw new Error("单词不存在。");
  if (currentAccount()) {
    queueOperation({ ...operationBase(), type: "answer", wordId, choiceIndex, ...(rating ? { rating } : {}) });
    return readProgress().words[wordId];
  }
  const next = applyAnswer(
    readProgress(),
    wordId,
    choiceIndex === answerIndex,
    new Date(),
    undefined,
    rating,
    getRetentionFactor(readRetentionTarget()),
  );
  saveProgress(next);
  return next.words[wordId];
}

export function setActiveWordbook(wordbookId: string) {
  if (!isOfficialBookId(wordbookId) && !catalogBooks(readProgress()).some((book) => book.id === wordbookId && book.wordIds.length)) return;
  if (currentAccount() && queueOperation({ ...operationBase(), type: "preferences", activeWordbook: wordbookId })) return;
  saveProgress({ ...readProgress(), activeWordbook: wordbookId });
}

export function setDailyGoal(dailyGoal: number) {
  if (!Number.isInteger(dailyGoal) || dailyGoal < 1 || dailyGoal > 100) return;
  if (currentAccount() && queueOperation({ ...operationBase(), type: "preferences", dailyGoal })) return;
  saveProgress({ ...readProgress(), dailyGoal });
}

export function recordSpelling(event: SpellingEvent, owner: string | undefined) {
  if (currentAccount()?.id !== owner) return false;
  const current = readProgress();
  if ("wordId" in event && (!current.spelling?.enabled || (!isOfficialWordId(event.wordId) && !catalogWords(current, false).some(word => word.id === event.wordId)))) return false;
  const base = operationBase();
  if (owner) return queueOperation({ ...base, type: "spelling-attempt", ...event });
  saveProgress(applySpelling(current, event, base.at));
  return true;
}

export function saveStudyPlan(settings: PlanSettings, dailyGoal: number, owner: string | undefined, restore = false) {
  const plan = readPlanSettings(settings);
  if (!plan || !Number.isInteger(dailyGoal) || dailyGoal < 1 || dailyGoal > 100) throw new Error("请检查学习计划的数量和顺序。");
  if (owner !== currentAccount()?.id) throw new Error("学习空间已变化，请刷新后重试。");
  const current = readProgress();
  const base = operationBase();
  if (owner) {
    queueOperation({ ...base, type: "study-plan", plan, ...(restore || current.dailyGoal !== dailyGoal ? { dailyGoal } : {}) });
  } else {
    saveProgress({ ...applyPlan(current, plan, base.at), dailyGoal });
  }
}

export function importWordbook(book: ImportedBook) {
  if (readProgress().bookMetadata?.[book.id]?.archived) throw new Error("这本词书已归档，请从已归档分类恢复后再学习。");
  const next = addImportedBook(readProgress(), book);
  if (currentAccount() && queueOperation({ ...operationBase(), type: "wordbook-import", book })) return;
  saveProgress(next);
}

export function updateWordbook(update: BookUpdate) {
  const at = operationBase();
  const next = applyBookUpdate(readProgress(), update, at.at);
  if (currentAccount() && queueOperation({ ...at, type: "wordbook-update", ...update })) return;
  saveProgress(next);
}
