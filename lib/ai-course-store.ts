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

let cachedRaw: string | null | undefined;
let cachedState: AiCourseState = createEmptyAiCourseState();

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
  if (typeof window === "undefined") return cachedState;
  try {
    const raw = window.localStorage.getItem(AI_COURSE_STORAGE_KEY);
    if (raw === cachedRaw) return cachedState;
    cachedRaw = raw;
    cachedState = raw ? sanitizeState(JSON.parse(raw)) : createEmptyAiCourseState();
    return cachedState;
  } catch {
    return cachedState;
  }
}

function writeAiCourseState(next: AiCourseState): AiCourseState {
  if (typeof window !== "undefined") {
    try {
      const serialized = JSON.stringify(next);
      window.localStorage.setItem(AI_COURSE_STORAGE_KEY, serialized);
      cachedRaw = serialized;
      cachedState = next;
      window.dispatchEvent(new Event(AI_COURSE_EVENT));
      return next;
    } catch {
      // Ignore storage quota / privacy errors.
    }
  }
  cachedState = next;
  return next;
}

export function subscribeAiCourseState(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key === AI_COURSE_STORAGE_KEY) {
      cachedRaw = undefined;
      cb();
    }
  };
  const onLocal = () => cb();
  window.addEventListener("storage", onStorage);
  window.addEventListener(AI_COURSE_EVENT, onLocal);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(AI_COURSE_EVENT, onLocal);
  };
}

export function recordAiStageResult(ability: AiAbilityKey, passed: boolean): AiCourseState {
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
  return writeAiCourseState(next);
}

export function recordAiMistake(input: Omit<AiMistakeEntry, "id" | "createdAt">): AiCourseState {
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
  return writeAiCourseState(next);
}

export function removeAiMistake(mistakeId: string): AiCourseState {
  const prev = readAiCourseState();
  const next: AiCourseState = {
    ...prev,
    mistakes: prev.mistakes.filter((m) => m.id !== mistakeId),
  };
  return writeAiCourseState(next);
}

export function recordAiWordCompleted(input: {
  wordId: string;
  word: string;
  phonetic: string;
  meaning: string;
  knowledgePoints: readonly string[];
  stagesPassed: number;
}): AiCourseState {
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
  });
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
