import { catalogBooks, catalogBookWords, catalogWords } from "./study-catalog.ts";
import type { WordItem } from "./study-data.ts";
import type { StudyProgress, WordProgress } from "./study-engine.ts";
import type { Accent } from "./word-audio.ts";

export type ListenScope = "book" | "due" | "collection" | "mistakes";
export type ListenStep = "word" | "pause" | "zh" | "example";
export type SleepMinutes = 0 | 10 | 20 | 30 | "round";

export type ListenSettings = {
  repeatCount: 1 | 2;
  pauseMs: 800 | 1400 | 2400;
  rate: 0.75 | 0.9 | 1 | 1.15;
  accent: Accent;
  playZh: boolean;
  playExample: boolean;
  blindMode: boolean;
  loop: boolean;
  shuffle: boolean;
};

export type ListenPlaylistOptions = {
  scope: ListenScope;
  bookId?: string | null;
  unit?: string | null;
};

export const LISTEN_SETTINGS_KEY = "lexi-listen-settings-v1";
export const LISTEN_SETTINGS_EVENT = "lexi-listen-settings-change";

export const DEFAULT_LISTEN_SETTINGS: ListenSettings = {
  repeatCount: 2,
  pauseMs: 1400,
  rate: 1,
  accent: "en-US",
  playZh: true,
  playExample: true,
  blindMode: false,
  loop: true,
  shuffle: false,
};

export const LISTEN_SCOPE_LABELS: Record<ListenScope, string> = {
  book: "当前词书",
  due: "待复习词",
  collection: "生词本",
  mistakes: "错题本",
};

export const LISTEN_STEP_LABELS: Record<ListenStep, string> = {
  word: "正在朗读单词",
  pause: "停顿跟读",
  zh: "中文释义",
  example: "语境例句",
};

export const LISTEN_PAUSES: readonly { value: ListenSettings["pauseMs"]; label: string }[] = [
  { value: 800, label: "0.8s" },
  { value: 1400, label: "1.4s" },
  { value: 2400, label: "2.4s" },
];

export const LISTEN_RATES: readonly { value: ListenSettings["rate"]; label: string }[] = [
  { value: 0.75, label: "0.75x" },
  { value: 0.9, label: "0.9x" },
  { value: 1, label: "1.0x" },
  { value: 1.15, label: "1.15x" },
];

export const SLEEP_OPTIONS: readonly { value: SleepMinutes; label: string }[] = [
  { value: 0, label: "不定时" },
  { value: 10, label: "10 分钟" },
  { value: 20, label: "20 分钟" },
  { value: 30, label: "30 分钟" },
  { value: "round", label: "播完本组" },
];

const VALID_PAUSES = new Set<number>([800, 1400, 2400]);
const VALID_RATES = new Set<number>([0.75, 0.9, 1, 1.15]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizeListenSettings(raw: unknown): ListenSettings {
  if (!isRecord(raw)) return { ...DEFAULT_LISTEN_SETTINGS };
  return {
    repeatCount: raw.repeatCount === 1 || raw.repeatCount === 2 ? raw.repeatCount : DEFAULT_LISTEN_SETTINGS.repeatCount,
    pauseMs:
      typeof raw.pauseMs === "number" && VALID_PAUSES.has(raw.pauseMs)
        ? (raw.pauseMs as ListenSettings["pauseMs"])
        : DEFAULT_LISTEN_SETTINGS.pauseMs,
    rate:
      typeof raw.rate === "number" && VALID_RATES.has(raw.rate)
        ? (raw.rate as ListenSettings["rate"])
        : DEFAULT_LISTEN_SETTINGS.rate,
    accent: raw.accent === "en-GB" || raw.accent === "en-US" ? raw.accent : DEFAULT_LISTEN_SETTINGS.accent,
    playZh: typeof raw.playZh === "boolean" ? raw.playZh : DEFAULT_LISTEN_SETTINGS.playZh,
    playExample: typeof raw.playExample === "boolean" ? raw.playExample : DEFAULT_LISTEN_SETTINGS.playExample,
    blindMode: typeof raw.blindMode === "boolean" ? raw.blindMode : DEFAULT_LISTEN_SETTINGS.blindMode,
    loop: typeof raw.loop === "boolean" ? raw.loop : DEFAULT_LISTEN_SETTINGS.loop,
    shuffle: typeof raw.shuffle === "boolean" ? raw.shuffle : DEFAULT_LISTEN_SETTINGS.shuffle,
  };
}

/** Reads persisted commuter listening settings safely across SSR, Node, and restricted storage contexts. */
export function readListenSettings(): ListenSettings {
  if (typeof window === "undefined") return { ...DEFAULT_LISTEN_SETTINGS };
  try {
    const storage = window.localStorage;
    const raw = storage && typeof storage.getItem === "function" ? storage.getItem(LISTEN_SETTINGS_KEY) : null;
    if (!raw) return { ...DEFAULT_LISTEN_SETTINGS };
    return normalizeListenSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_LISTEN_SETTINGS };
  }
}

/** Persists normalized listening settings under `lexi-listen-settings-v1` (SSR/Node-safe). */
export function saveListenSettings(settings: ListenSettings): ListenSettings {
  const normalized = normalizeListenSettings(settings);
  if (typeof window === "undefined") return normalized;
  try {
    const storage = window.localStorage;
    if (storage && typeof storage.setItem === "function") {
      storage.setItem(LISTEN_SETTINGS_KEY, JSON.stringify(normalized));
    }
  } catch {
    // Ignore storage write failures in private browsing or restricted contexts.
  }
  try {
    if (typeof window.dispatchEvent === "function" && typeof Event === "function") {
      window.dispatchEvent(new Event(LISTEN_SETTINGS_EVENT));
    }
  } catch {
    // Ignore event dispatch failures in constrained contexts.
  }
  return normalized;
}

/** Checks whether a word progress record is currently due for review. */
export function isDue(record: WordProgress | undefined, now: Date | number = Date.now()): boolean {
  if (!record) return false;
  const nowMs = now instanceof Date ? now.getTime() : Number.isFinite(now) ? now : Date.now();
  const dueAtMs = Date.parse(record.dueAt);
  return Number.isFinite(dueAtMs) && dueAtMs <= nowMs;
}

/** Returns true when a word item carries a spoken example sentence rather than a fallback definition placeholder. */
export function hasSpokenExample(word: Pick<WordItem, "context" | "hasExample"> | undefined): boolean {
  return Boolean(word && word.hasExample !== false && word.context.trim().length > 0);
}

/** Builds an ordered playlist for the requested scope, optional book, and optional unit without side effects. */
export function buildListenPlaylist(
  progress: StudyProgress,
  now: Date | number = Date.now(),
  options: ListenPlaylistOptions,
): WordItem[] {
  const nowMs = now instanceof Date ? now.getTime() : Number.isFinite(now) ? now : Date.now();
  const activeBooks = catalogBooks(progress, false);
  const activeBookSet = new Set(activeBooks.map((book) => book.id));
  const { scope, bookId, unit } = options;

  let sourceWords: WordItem[];
  if (bookId !== undefined && bookId !== null && bookId !== "") {
    if (!activeBookSet.has(bookId)) {
      return [];
    }
    sourceWords = catalogBookWords(bookId, progress, false);
  } else if (scope === "book" && (bookId === undefined || bookId === null)) {
    if (!activeBookSet.has(progress.activeWordbook)) {
      return [];
    }
    sourceWords = catalogBookWords(progress.activeWordbook, progress, false);
  } else {
    sourceWords = catalogWords(progress, false);
  }

  const deduped: WordItem[] = [];
  const seen = new Set<string>();
  for (const word of sourceWords) {
    if (seen.has(word.id)) continue;
    seen.add(word.id);
    deduped.push(word);
  }

  const unitFiltered =
    unit !== undefined && unit !== null && unit !== ""
      ? deduped.filter((word) => word.unit === unit)
      : deduped;

  switch (scope) {
    case "book":
      return unitFiltered;
    case "due": {
      const dueList = unitFiltered
        .map((word, index) => ({ word, index }))
        .filter(({ word }) => isDue(progress.words[word.id], nowMs));
      dueList.sort((left, right) => {
        const diff = Date.parse(progress.words[left.word.id].dueAt) - Date.parse(progress.words[right.word.id].dueAt);
        return diff || left.index - right.index;
      });
      return dueList.map((item) => item.word);
    }
    case "collection": {
      const entries = progress.wordCollection ?? {};
      const favorites = unitFiltered
        .map((word, index) => ({ word, index, at: entries[word.id]?.favorite?.at ?? "" }))
        .filter(({ word }) => entries[word.id]?.favorite?.value === true);
      favorites.sort((left, right) => {
        const timeDiff = right.at.localeCompare(left.at);
        return timeDiff || left.index - right.index;
      });
      return favorites.map((item) => item.word);
    }
    case "mistakes":
      return unitFiltered.filter((word) => progress.words[word.id]?.mistaken === true);
  }
}

/** Deterministic seeded Fisher-Yates shuffle for stable playlist ordering across re-renders. */
export function shufflePlaylistWithSeed<T>(items: readonly T[], seed: number): T[] {
  const result = [...items];
  let state = (seed >>> 0) || 0x9e3779b9;
  for (let i = result.length - 1; i > 0; i--) {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const rand = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    const j = Math.floor(rand * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Returns the audio playback sequence for a single word.
 * Blind mode hides visual meaning/example on screen while keeping the audio sequence intact for eyes-free listening.
 */
export function stepSequenceForSettings(
  settings: Pick<ListenSettings, "repeatCount" | "playZh" | "playExample" | "blindMode">,
  hasExample: boolean,
): ListenStep[] {
  void settings.blindMode;
  const sequence: ListenStep[] = [];
  const repeats = settings.repeatCount === 2 ? 2 : 1;
  for (let i = 0; i < repeats; i++) {
    sequence.push("word");
  }
  sequence.push("pause");
  if (settings.playZh) {
    sequence.push("zh");
  }
  if (settings.playExample && hasExample) {
    sequence.push("example");
  }
  return sequence;
}

export function localChinese(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  return voices.filter(
    (voice) => voice.localService === true && /^zh(?:[-_]|$)/i.test(voice.lang),
  );
}

/**
 * Selects a clean local Mandarin/Chinese SpeechSynthesisVoice (`localService === true`, `zh-CN` / `zh_CN` / `zh`).
 * Returns undefined when none is installed so callers can fall back gracefully to `lang = "zh-CN"`.
 */
export function selectChineseVoice(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const chinese = localChinese(voices);
  if (!chinese.length) return undefined;

  const isMainlandMandarin = (voice: SpeechSynthesisVoice) => {
    const tag = voice.lang.replaceAll("_", "-").toLowerCase();
    return tag === "zh" || tag === "zh-cn" || tag.startsWith("zh-cn-") || tag === "zh-hans" || tag.startsWith("zh-hans-");
  };

  const mainland = chinese.filter(isMainlandMandarin);
  const pool = mainland.length ? mainland : chinese;

  return (
    pool.find((voice) => voice.default) ??
    pool.find((voice) =>
      /^(Tingting|Ting-Ting|Meijia|Sinji|Li-Mu|Yu-shu|Microsoft Huihui|Microsoft Yaoyao|Microsoft Xiaoxiao|Microsoft Yunxi)\b/i.test(
        voice.name,
      ),
    ) ??
    pool[0]
  );
}

/** Normalizes Chinese meaning text slightly so Web Speech pauses cleanly across multiple senses. */
export function formatZhForSpeech(meaning: string): string {
  return meaning
    .replace(/\s+/g, " ")
    .replace(/[;；]+/g, "，")
    .trim();
}

/** Formats remaining sleep timer milliseconds as `mm:ss`, or `""` when inactive (`null`). */
export function formatSleepCountdown(remainingMs: number | null): string {
  if (remainingMs === null || !Number.isFinite(remainingMs)) return "";
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
