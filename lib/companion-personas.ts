"use client";

import { useSyncExternalStore } from "react";
import type { StudyExerciseMode } from "./study-modes.ts";

export const COMPANION_NAME = "小舟";

export type CompanionState = {
  locked: boolean;
  position: { x: number; y: number } | null;
};

export type CompanionContext = {
  word?: string;
  wordId?: string;
  wordHidden?: boolean;
  /** Absent outside a study round. Some exercises show a gloss before grading. */
  resolved?: boolean;
  /** Only scored recall cards restrict pre-answer help to local hints. */
  onHint?: () => void;
  exerciseMode?: StudyExerciseMode;
  courseStage?: "translation" | "dialogue" | "compose" | "free";
  phonetic?: string;
  pos?: string;
  meaning?: string;
  context?: string;
  contextZh?: string;
  bookName?: string;
  routeLabel?: string;
};

export const COMPANION_STORAGE_KEY = "lexi-companion-v1";
export const COMPANION_EVENT = "lexi-companion-change";
const CONTEXT_EVENT = "lexi-companion-context-change";

export const DEFAULT_COMPANION_STATE: CompanionState = Object.freeze({
  locked: false,
  position: null,
});

export function normalizeCompanionState(raw: unknown): CompanionState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_COMPANION_STATE };
  }
  const obj = raw as Record<string, unknown>;
  let position: { x: number; y: number } | null = null;
  if (obj.position && typeof obj.position === "object" && !Array.isArray(obj.position)) {
    const p = obj.position as Record<string, unknown>;
    if (
      typeof p.x === "number" &&
      Number.isFinite(p.x) &&
      typeof p.y === "number" &&
      Number.isFinite(p.y)
    ) {
      position = { x: Math.round(p.x), y: Math.round(p.y) };
    }
  }
  // The old picker persisted a default lock just by choosing an avatar.
  // Retain intentional pins and saved coordinates, and discard the retired avatar setting.
  const locked = obj.locked === true && (!("persona" in obj) || position !== null);
  return { locked, position };
}

let cachedRaw: string | null = null;
let cachedState: CompanionState = DEFAULT_COMPANION_STATE;
const stateListeners = new Set<() => void>();

function readRawState(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(COMPANION_STORAGE_KEY) ?? "";
  } catch {
    return cachedRaw ?? "";
  }
}

export function readCompanionState(): CompanionState {
  if (typeof window === "undefined") return DEFAULT_COMPANION_STATE;
  const raw = readRawState();
  if (raw === cachedRaw) return cachedState;
  cachedRaw = raw;
  if (!raw) {
    cachedState = DEFAULT_COMPANION_STATE;
    return cachedState;
  }
  try {
    cachedState = normalizeCompanionState(JSON.parse(raw));
  } catch {
    cachedState = DEFAULT_COMPANION_STATE;
  }
  return cachedState;
}

export function saveCompanionState(patch: Partial<CompanionState>): CompanionState {
  const next = normalizeCompanionState({ ...readCompanionState(), ...patch });
  const serialized = JSON.stringify(next);
  cachedRaw = serialized;
  cachedState = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(COMPANION_STORAGE_KEY, serialized);
    } catch {
      // Ignore storage restrictions
    }
    window.dispatchEvent(new Event(COMPANION_EVENT));
  }
  for (const listener of stateListeners) listener();
  return next;
}

export function subscribeCompanionState(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === COMPANION_STORAGE_KEY) listener();
  };
  stateListeners.add(listener);
  window.addEventListener(COMPANION_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    stateListeners.delete(listener);
    window.removeEventListener(COMPANION_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useCompanionState(): CompanionState {
  return useSyncExternalStore(
    subscribeCompanionState,
    readCompanionState,
    () => DEFAULT_COMPANION_STATE,
  );
}

/* Ephemeral active study context shared from /study, /words/[id], /read */
let currentContext: CompanionContext = {};
const EMPTY_CONTEXT: CompanionContext = Object.freeze({});
const contextListeners = new Set<() => void>();

export function setCompanionContext(next: CompanionContext): void {
  const same =
    currentContext.word === next.word &&
    currentContext.wordId === next.wordId &&
    currentContext.wordHidden === next.wordHidden &&
    currentContext.resolved === next.resolved &&
    currentContext.onHint === next.onHint &&
    currentContext.exerciseMode === next.exerciseMode &&
    currentContext.courseStage === next.courseStage &&
    currentContext.phonetic === next.phonetic &&
    currentContext.pos === next.pos &&
    currentContext.meaning === next.meaning &&
    currentContext.context === next.context &&
    currentContext.contextZh === next.contextZh &&
    currentContext.bookName === next.bookName &&
    currentContext.routeLabel === next.routeLabel;
  if (same) return;
  currentContext = { ...next };
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CONTEXT_EVENT));
  }
  for (const listener of contextListeners) listener();
}

export function clearCompanionContext(wordId?: string): void {
  if (wordId && currentContext.wordId && currentContext.wordId !== wordId) return;
  if (!Object.keys(currentContext).length) return;
  currentContext = EMPTY_CONTEXT;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CONTEXT_EVENT));
  }
  for (const listener of contextListeners) listener();
}

export function useCompanionContext(): CompanionContext {
  return useSyncExternalStore(
    (listener) => {
      if (typeof window === "undefined") return () => {};
      contextListeners.add(listener);
      window.addEventListener(CONTEXT_EVENT, listener);
      return () => {
        contextListeners.delete(listener);
        window.removeEventListener(CONTEXT_EVENT, listener);
      };
    },
    () => currentContext,
    () => EMPTY_CONTEXT,
  );
}
