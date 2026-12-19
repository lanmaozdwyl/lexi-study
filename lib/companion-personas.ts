"use client";

import { useSyncExternalStore } from "react";

export type CompanionPersonaId = "owl" | "sprite" | "cat" | "shiba";

export type CompanionPersonaMeta = {
  readonly id: CompanionPersonaId;
  readonly name: string;
  readonly tagline: string;
  readonly greeting: string;
};

export const COMPANION_PERSONAS: readonly CompanionPersonaMeta[] = [
  {
    id: "owl",
    name: "舟小鸮",
    tagline: "森林书房猫头鹰 · 沉稳细心",
    greeting: "遇到生词、变形或搭配问题，随时点我问问。",
  },
  {
    id: "sprite",
    name: "词小灵",
    tagline: "极简黑白小精灵 · 灵动敏锐",
    greeting: "直接丢给我一个英文词（比如 tore），秒查原形与释义。",
  },
  {
    id: "cat",
    name: "墨小猫",
    tagline: "墨绿耳书房猫 · 温柔陪伴",
    greeting: "今天也按自己的节奏慢慢来，想查什么我都陪着你。",
  },
  {
    id: "shiba",
    name: "星小柴",
    tagline: "暖沙元气小柴 · 打卡鼓励",
    greeting: "冲呀！不懂的词根、例句或易混词尽管问我！",
  },
];

export type CompanionState = {
  persona: CompanionPersonaId;
  hidden: boolean;
  locked: boolean;
  position: { x: number; y: number } | null;
};

export type CompanionContext = {
  word?: string;
  wordId?: string;
  phonetic?: string;
  pos?: string;
  meaning?: string;
  context?: string;
  bookName?: string;
  routeLabel?: string;
};

export const COMPANION_STORAGE_KEY = "lexi-companion-v1";
export const COMPANION_EVENT = "lexi-companion-change";
const CONTEXT_EVENT = "lexi-companion-context-change";

export const DEFAULT_COMPANION_STATE: CompanionState = Object.freeze({
  persona: "owl",
  hidden: false,
  locked: true,
  position: null,
}) as CompanionState;

const VALID_PERSONAS = new Set<CompanionPersonaId>(["owl", "sprite", "cat", "shiba"]);

export function getCompanionMeta(id: CompanionPersonaId): CompanionPersonaMeta {
  return COMPANION_PERSONAS.find((item) => item.id === id) ?? COMPANION_PERSONAS[0];
}

export function normalizeCompanionState(raw: unknown): CompanionState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_COMPANION_STATE };
  }
  const obj = raw as Record<string, unknown>;
  const persona =
    typeof obj.persona === "string" && VALID_PERSONAS.has(obj.persona as CompanionPersonaId)
      ? (obj.persona as CompanionPersonaId)
      : "owl";
  const hidden = obj.hidden === true;
  const locked = typeof obj.locked === "boolean" ? obj.locked : true;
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
  return { persona, hidden, locked, position };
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
    currentContext.meaning === next.meaning &&
    currentContext.context === next.context &&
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
