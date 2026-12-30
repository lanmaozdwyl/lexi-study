import { ACTIVE_KEY, ACCESS_KEY } from "../public/offline-store.js";
import { guestPreview } from "./guest-preview.ts";
import { currentLearningScope } from "./learning-scope.ts";

export type AiMistakeCategory =
  | "meaning"
  | "usage"
  | "grammar"
  | "word_order"
  | "spelling"
  | "word_form";

export type AiAbilityKey =
  | "translation"
  | "reorder"
  | "usage"
  | "dialogue"
  | "meaning";

export type AiWordArchiveEntry = {
  wordId: string;
  word: string;
  phonetic: string;
  meaning: string;
  completedAt: number;
  knowledgePoints: string[];
  stagesPassed: number;
  reviewDueAt: number;
};

export type AiMistakeEntry = {
  id: string;
  wordId: string;
  word: string;
  category: AiMistakeCategory;
  stageTitle: string;
  prompt: string;
  userAnswer: string;
  referenceAnswer: string;
  feedback: string;
  createdAt: number;
};

export type AiAbilityStat = {
  passed: number;
  total: number;
};

export type AiCourseState = {
  version: 1;
  learned: Record<string, AiWordArchiveEntry>;
  mistakes: AiMistakeEntry[];
  abilities: Record<AiAbilityKey, AiAbilityStat>;
};

export const AI_COURSE_STORAGE_KEY = "lexi-ai-course-v1";
const AI_COURSE_EVENT = "lexi-ai-course-change";
const MAX_MISTAKES = 120;

export const AI_MISTAKE_LABELS: Record<AiMistakeCategory, string> = {
  meaning: "词义",
  usage: "用法",
  grammar: "语法",
  word_order: "语序",
  spelling: "拼写",
  word_form: "词形",
};

export const AI_ABILITY_LABELS: { key: AiAbilityKey; label: string }[] = [
  { key: "translation", label: "句子翻译" },
  { key: "reorder", label: "语序重组" },
  { key: "usage", label: "选词运用" },
  { key: "dialogue", label: "情景回复" },
  { key: "meaning", label: "词义理解" },
];

export function createEmptyAiCourseState(): AiCourseState {
  return {
    version: 1,
    learned: {},
    mistakes: [],
    abilities: {
      translation: { passed: 0, total: 0 },
      reorder: { passed: 0, total: 0 },
      usage: { passed: 0, total: 0 },
      dialogue: { passed: 0, total: 0 },
      meaning: { passed: 0, total: 0 },
    },
  };
}

const empty = createEmptyAiCourseState();
let cache: { scope: string; raw: string | null; state: AiCourseState } | undefined;

export function resetAiCourseCache() {
  cache = undefined;
}

function sanitizeState(raw: unknown): AiCourseState {
  const base = createEmptyAiCourseState();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;
  const obj = raw as Record<string, unknown>;

  if (obj.learned && typeof obj.learned === "object" && !Array.isArray(obj.learned)) {
    for (const [id, val] of Object.entries(obj.learned as Record<string, unknown>)) {
      if (!val || typeof val !== "object") continue;
      const entry = val as Record<string, unknown>;
      if (typeof entry.word !== "string" || !entry.word.trim()) continue;
      const kps = Array.isArray(entry.knowledgePoints)
        ? entry.knowledgePoints.filter((k): k is string => typeof k === "string" && k.trim().length > 0).slice(0, 12)
        : [];
      base.learned[id] = {
        wordId: typeof entry.wordId === "string" ? entry.wordId : id,
        word: entry.word,
        phonetic: typeof entry.phonetic === "string" ? entry.phonetic : "",
        meaning: typeof entry.meaning === "string" ? entry.meaning : "",
        completedAt: typeof entry.completedAt === "number" ? entry.completedAt : Date.now(),
        knowledgePoints: kps,
        stagesPassed: typeof entry.stagesPassed === "number" ? entry.stagesPassed : 0,
        reviewDueAt: typeof entry.reviewDueAt === "number" ? entry.reviewDueAt : Date.now() + 86_400_000,
      };
    }
  }

  if (Array.isArray(obj.mistakes)) {
    for (const item of obj.mistakes.slice(0, MAX_MISTAKES)) {
      if (!item || typeof item !== "object") continue;
      const m = item as Record<string, unknown>;
      const cat = m.category as AiMistakeCategory;
      if (!AI_MISTAKE_LABELS[cat]) continue;
      if (typeof m.word !== "string" || typeof m.prompt !== "string") continue;
      base.mistakes.push({
        id: typeof m.id === "string" ? m.id : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        wordId: typeof m.wordId === "string" ? m.wordId : "",
        word: m.word,
        category: cat,
        stageTitle: typeof m.stageTitle === "string" ? m.stageTitle : "",
        prompt: m.prompt,
        userAnswer: typeof m.userAnswer === "string" ? m.userAnswer : "",
        referenceAnswer: typeof m.referenceAnswer === "string" ? m.referenceAnswer : "",
        feedback: typeof m.feedback === "string" ? m.feedback : "",
        createdAt: typeof m.createdAt === "number" ? m.createdAt : Date.now(),
      });
    }
  }

  if (obj.abilities && typeof obj.abilities === "object" && !Array.isArray(obj.abilities)) {
    const ab = obj.abilities as Record<string, unknown>;
    for (const { key } of AI_ABILITY_LABELS) {
      const stat = ab[key];
      if (!stat || typeof stat !== "object") continue;
      const s = stat as Record<string, unknown>;
      const total = typeof s.total === "number" && s.total >= 0 ? Math.floor(s.total) : 0;
      const passed = typeof s.passed === "number" && s.passed >= 0 ? Math.min(total, Math.floor(s.passed)) : 0;
      base.abilities[key] = { passed, total };
    }
  }

  return base;
}

export function readAiCourseState(): AiCourseState {
  const scope = currentLearningScope();
  if (!scope) {
    resetAiCourseCache();
    return empty;
  }
  if (cache?.scope !== scope) resetAiCourseCache();
  try {
    let raw = window.localStorage.getItem(AI_COURSE_STORAGE_KEY + ":" + scope);
    // Only the dedicated guest deployment has never accepted account data.
    // Preserve unowned history on shared sites without assigning it to anyone.
    if (raw === null && guestPreview && scope === "guest") {
      raw = window.localStorage.getItem(AI_COURSE_STORAGE_KEY);
    }
    if (cache && cache.raw === raw) return cache.state;
    const state = raw ? sanitizeState(JSON.parse(raw)) : createEmptyAiCourseState();
    cache = { scope, raw, state };
    return state;
  } catch {
    resetAiCourseCache();
    return empty;
  }
}

function writeAiCourseState(next: AiCourseState, scope: string | null): AiCourseState {
  // A response from grading may arrive after sign-out or a switch in another tab.
  if (!scope || scope !== currentLearningScope() || cache?.scope !== scope) return empty;
  try {
    const raw = JSON.stringify(next);
    window.localStorage.setItem(AI_COURSE_STORAGE_KEY + ":" + scope, raw);
    cache = { scope, raw, state: next };
  } catch {
    // Quota failure keeps this session usable, never another owner's snapshot.
    cache.state = next;
  }
  window.dispatchEvent(new Event(AI_COURSE_EVENT));
  return next;
}

export function subscribeAiCourseState(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key === ACTIVE_KEY || event.key === ACCESS_KEY ||
        event.key === AI_COURSE_STORAGE_KEY + ":" + currentLearningScope() ||
        (guestPreview && event.key === AI_COURSE_STORAGE_KEY)) {
      resetAiCourseCache();
      cb();
    }
  };
  const onLocal = () => cb();
  window.addEventListener("storage", onStorage);
  window.addEventListener(AI_COURSE_EVENT, onLocal);
  window.addEventListener("lexi-progress-change", onLocal);
  window.addEventListener("pageshow", onLocal);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(AI_COURSE_EVENT, onLocal);
    window.removeEventListener("lexi-progress-change", onLocal);
    window.removeEventListener("pageshow", onLocal);
  };
}

export function recordAiStageResult(ability: AiAbilityKey, passed: boolean, scope = currentLearningScope()): AiCourseState {
  const prev = readAiCourseState();
  const cur = prev.abilities[ability] ?? { passed: 0, total: 0 };
  const next: AiCourseState = {
    ...prev,
    abilities: {
      ...prev.abilities,
      [ability]: {
        passed: cur.passed + (passed ? 1 : 0),
        total: cur.total + 1,
      },
    },
  };
  return writeAiCourseState(next, scope);
}

export function recordAiMistake(input: Omit<AiMistakeEntry, "id" | "createdAt">, scope = currentLearningScope()): AiCourseState {
  const prev = readAiCourseState();
  const entry: AiMistakeEntry = {
    ...input,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: Date.now(),
  };
  // Deduplicate identical consecutive mistake on same word + prompt + userAnswer
  const filtered = prev.mistakes.filter(
    (m) => !(m.wordId === entry.wordId && m.prompt === entry.prompt && m.userAnswer === entry.userAnswer),
  );
  const next: AiCourseState = {
    ...prev,
    mistakes: [entry, ...filtered].slice(0, MAX_MISTAKES),
  };
  return writeAiCourseState(next, scope);
}

export function removeAiMistake(mistakeId: string, scope = currentLearningScope()): AiCourseState {
  const prev = readAiCourseState();
  const next: AiCourseState = {
    ...prev,
    mistakes: prev.mistakes.filter((m) => m.id !== mistakeId),
  };
  return writeAiCourseState(next, scope);
}

export function recordAiWordCompleted(input: {
  wordId: string;
  word: string;
  phonetic: string;
  meaning: string;
  knowledgePoints: readonly string[];
  stagesPassed: number;
}, scope = currentLearningScope()): AiCourseState {
  const prev = readAiCourseState();
  const existing = prev.learned[input.wordId];
  const mergedPoints = Array.from(
    new Set([
      ...(existing?.knowledgePoints ?? []),
      ...input.knowledgePoints.map((k) => k.trim()).filter(Boolean),
    ]),
  ).slice(0, 12);

  const now = Date.now();
  const nextEntry: AiWordArchiveEntry = {
    wordId: input.wordId,
    word: input.word,
    phonetic: input.phonetic,
    meaning: input.meaning,
    completedAt: now,
    knowledgePoints: mergedPoints,
    stagesPassed: Math.max(existing?.stagesPassed ?? 0, input.stagesPassed),
    reviewDueAt: now + 86_400_000,
  };

  return writeAiCourseState({
    ...prev,
    learned: {
      ...prev.learned,
      [input.wordId]: nextEntry,
    },
  }, scope);
}

export function summarizeAiCourse(state: AiCourseState, now = Date.now()) {
  const learnedList = Object.values(state.learned).sort((a, b) => b.completedAt - a.completedAt);
  const dueReviewCount = learnedList.filter((w) => w.reviewDueAt <= now).length;
  const abilityRates = AI_ABILITY_LABELS.map(({ key, label }) => {
    const stat = state.abilities[key] ?? { passed: 0, total: 0 };
    const rate = stat.total > 0 ? Math.round((stat.passed / stat.total) * 100) : null;
    return { key, label, passed: stat.passed, total: stat.total, rate };
  });
  return {
    learnedCount: learnedList.length,
    dueReviewCount,
    mistakeCount: state.mistakes.length,
    learnedList,
    abilityRates,
  };
}
