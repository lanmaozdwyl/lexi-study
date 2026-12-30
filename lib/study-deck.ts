import { hasAdvancedSense } from "./advanced-senses.ts";
import type { BookMembership } from "./book-coverage.ts";
import {
  OFFICIAL_TIER_ORDER,
  fnv1a32,
  isOfficialBookId,
  lowerTierMaskFor,
  lowestTierIndex,
  officialBookMeta,
} from "./official-catalog.ts";
import type { WordItem } from "./study-data.ts";

export type StudyOrderMode = "tiered-shuffle" | "full-shuffle" | "sequential";
export type EasyWordFloor =
  | "auto"
  | "none"
  | "official-zk"
  | "official-gk"
  | "official-cet4"
  | "official-cet6";
export type DifficultyBand = 1 | 2 | 3;

export type StudyDeckSettings = {
  orderMode: StudyOrderMode;
  skipFloor: EasyWordFloor;
  shuffleSeed: number;
  excludedWordIds: string[];
};

export type DeckFilterResult<T extends WordItem = WordItem> = {
  words: T[];
  filteredByFloorCount: number;
  excludedCount: number;
  effectiveFloor: string | null;
  bandCounts: [number, number, number];
  bandByWordId: Map<string, DifficultyBand>;
};

export type BookDeckSummary = {
  total: number;
  effective: number;
  skippedEasy: number;
  manuallyExcluded: number;
  effectiveFloor: string | null;
};

export const STUDY_DECK_STORAGE_KEY = "lexi-study-deck-v1";
export const STUDY_DECK_EVENT = "lexi-study-deck-change";
const MAX_EXCLUDED_WORDS = 2000;

export const DEFAULT_STUDY_DECK_SETTINGS: StudyDeckSettings = Object.freeze({
  orderMode: "tiered-shuffle",
  skipFloor: "auto",
  shuffleSeed: 20261218,
  excludedWordIds: [],
}) as StudyDeckSettings;

export const ORDER_MODE_OPTIONS: readonly {
  id: StudyOrderMode;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: "tiered-shuffle",
    label: "分级乱序",
    shortLabel: "分级乱序",
    description: "按基础 → 进阶 → 高阶分层，每层内部打乱顺序，避免按字母死记",
  },
  {
    id: "full-shuffle",
    label: "全书乱序",
    shortLabel: "全书乱序",
    description: "打乱当前词书全部保留词条顺序，纯随机主动回忆",
  },
  {
    id: "sequential",
    label: "原书顺序",
    shortLabel: "原书顺序",
    description: "保留词库原有词频与单元排列顺序",
  },
];

export const EASY_FLOOR_OPTIONS: readonly {
  id: EasyWordFloor;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: "auto",
    label: "自动精简简单词",
    shortLabel: "自动精简",
    description: "按词书等级自动过滤明显偏低阶的基础词（如雅思去中高考、GRE 去四级及以下）",
  },
  {
    id: "none",
    label: "保留全部词汇",
    shortLabel: "不屏蔽",
    description: "不自动过滤基础词，保留词书全部考纲词条",
  },
  {
    id: "official-zk",
    label: "跳过中考基础词",
    shortLabel: "去中考",
    description: "在高于中考的词书中自动移出中考核心词",
  },
  {
    id: "official-gk",
    label: "跳过中高考基础词",
    shortLabel: "去中高考",
    description: "在四级及以上词书中自动移出中考与高考核心词",
  },
  {
    id: "official-cet4",
    label: "跳过四级及以下",
    shortLabel: "去四级-",
    description: "在六级、考研、雅思、托福、GRE 中移出四级及以下词",
  },
  {
    id: "official-cet6",
    label: "跳过六级及以下",
    shortLabel: "去六级-",
    description: "在考研、雅思、托福、GRE 中仅专注六级以上新词",
  },
];

export const DIFFICULTY_BAND_META: Record<
  DifficultyBand,
  { label: string; shortLabel: string; description: string }
> = {
  1: { label: "核心基础", shortLabel: "基础", description: "高频骨干或跨阶常考词，先巩固" },
  2: { label: "进阶骨干", shortLabel: "进阶", description: "本阶段核心提升词汇，重点突破" },
  3: { label: "高阶攻坚", shortLabel: "高阶", description: "本阶段难点与低频区分词，强化冲刺" },
};

const VALID_ORDER_MODES = new Set<StudyOrderMode>([
  "tiered-shuffle",
  "full-shuffle",
  "sequential",
]);
const VALID_FLOORS = new Set<EasyWordFloor>([
  "auto",
  "none",
  "official-zk",
  "official-gk",
  "official-cet4",
  "official-cet6",
]);

function isValidWordIdToken(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 120 && !/\s/.test(value);
}

export function normalizeStudyDeckSettings(raw: unknown): StudyDeckSettings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      orderMode: DEFAULT_STUDY_DECK_SETTINGS.orderMode,
      skipFloor: DEFAULT_STUDY_DECK_SETTINGS.skipFloor,
      shuffleSeed: DEFAULT_STUDY_DECK_SETTINGS.shuffleSeed,
      excludedWordIds: [],
    };
  }
  const obj = raw as Record<string, unknown>;
  const orderMode =
    typeof obj.orderMode === "string" && VALID_ORDER_MODES.has(obj.orderMode as StudyOrderMode)
      ? (obj.orderMode as StudyOrderMode)
      : DEFAULT_STUDY_DECK_SETTINGS.orderMode;
  const skipFloor =
    typeof obj.skipFloor === "string" && VALID_FLOORS.has(obj.skipFloor as EasyWordFloor)
      ? (obj.skipFloor as EasyWordFloor)
      : DEFAULT_STUDY_DECK_SETTINGS.skipFloor;
  const rawSeed = obj.shuffleSeed;
  const shuffleSeed =
    typeof rawSeed === "number" && Number.isFinite(rawSeed) && rawSeed > 0
      ? Math.floor(rawSeed) >>> 0 || DEFAULT_STUDY_DECK_SETTINGS.shuffleSeed
      : DEFAULT_STUDY_DECK_SETTINGS.shuffleSeed;
  const excludedWordIds: string[] = [];
  if (Array.isArray(obj.excludedWordIds)) {
    const seen = new Set<string>();
    for (const item of obj.excludedWordIds) {
      if (excludedWordIds.length >= MAX_EXCLUDED_WORDS) break;
      if (!isValidWordIdToken(item) || seen.has(item)) continue;
      seen.add(item);
      excludedWordIds.push(item);
    }
  }
  return { orderMode, skipFloor, shuffleSeed, excludedWordIds };
}

export function resolveEffectiveSkipFloor(
  bookId: string,
  skipFloor: EasyWordFloor,
): string | null {
  if (skipFloor === "none" || !isOfficialBookId(bookId)) return null;
  const targetMeta = officialBookMeta(bookId);
  if (!targetMeta) return null;
  if (skipFloor === "auto") {
    return targetMeta.defaultSkipFloor;
  }
  const floorMeta = officialBookMeta(skipFloor);
  if (!floorMeta) return null;
  return floorMeta.level < targetMeta.level ? skipFloor : null;
}

export function floorShortLabel(floorBookId: string | null): string {
  if (!floorBookId) return "";
  switch (floorBookId) {
    case "official-zk":
      return "中考";
    case "official-gk":
      return "中高考";
    case "official-cet4":
      return "四级及以下";
    case "official-cet6":
      return "六级及以下";
    default:
      return officialBookMeta(floorBookId)?.name ?? "";
  }
}

export function classifyWordDifficultyBand(
  wordId: string,
  bookId: string,
  index: number,
  total: number,
  membership?: BookMembership,
): DifficultyBand {
  const pos = total > 1 ? index / (total - 1) : 0;
  if (membership && isOfficialBookId(bookId)) {
    const mask = membership.words.get(wordId)?.mask ?? 0;
    const bookBit = (OFFICIAL_TIER_ORDER as readonly string[]).indexOf(bookId);
    const minBit = lowestTierIndex(mask);
    if (minBit >= 0 && minBit < bookBit) {
      // Promote only cards that would normally disappear below this book's
      // automatic floor. Keep the reviewed opening sequence for all others.
      if (hasAdvancedSense(wordId, bookId)) {
        const floor = officialBookMeta(bookId)?.defaultSkipFloor ?? null;
        if (mask & lowerTierMaskFor(floor)) return 2;
      }
      return pos < 0.55 ? 1 : 2;
    }
    return pos < 0.28 ? 1 : pos < 0.68 ? 2 : 3;
  }
  return pos < 0.34 ? 1 : pos < 0.68 ? 2 : 3;
}

/** Use the same selection for the ordered queue and for ID-only book statistics. */
function selectDeck<T>(
  entries: readonly T[],
  idOf: (entry: T) => string,
  bookId: string,
  settings?: StudyDeckSettings,
  membership?: BookMembership,
) {
  const excluded = new Set(settings?.excludedWordIds);
  let effectiveFloor = settings && membership ? resolveEffectiveSkipFloor(bookId, settings.skipFloor) : null;
  const mask = effectiveFloor ? lowerTierMaskFor(effectiveFloor) : 0;
  let manuallyExcluded = 0;
  let hasWordsAboveFloor = false;
  const kept: T[] = [];
  for (const entry of entries) {
    const id = idOf(entry);
    const easy = mask !== 0 && ((membership?.words.get(id)?.mask ?? 0) & mask) !== 0;
    if (!easy) hasWordsAboveFloor = true;
    if (excluded.has(id)) manuallyExcluded++;
    else if (!easy || (settings?.skipFloor === "auto" && hasAdvancedSense(id, bookId))) kept.push(entry);
  }
  // Fall back only when the floor alone would empty the book. Manually removing
  // the last advanced word must not silently reintroduce all the easy words.
  if (effectiveFloor && !hasWordsAboveFloor) {
    effectiveFloor = null;
    // A reviewed exception alone must not disable the all-basic-book fallback.
    kept.length = 0;
    for (const entry of entries) if (!excluded.has(idOf(entry))) kept.push(entry);
  }
  const summary: BookDeckSummary = {
    total: entries.length,
    effective: kept.length,
    skippedEasy: entries.length - manuallyExcluded - kept.length,
    manuallyExcluded,
    effectiveFloor,
  };
  return { kept, summary };
}

export function selectDeckIds(
  ids: readonly string[],
  bookId: string,
  settings?: StudyDeckSettings,
  membership?: BookMembership,
) {
  return selectDeck(ids, id => id, bookId, settings, membership);
}

type ShuffledCard<T extends WordItem> = { word: T; hash: number };

function compareShuffled(a: ShuffledCard<WordItem>, b: ShuffledCard<WordItem>) {
  // Locale-specific collation must not break ties differently on another device.
  return a.hash - b.hash || (a.word.id < b.word.id ? -1 : a.word.id > b.word.id ? 1 : 0);
}

function tooSimilar(a: WordItem, b: WordItem) {
  if (a.context && a.hasExample !== false && b.hasExample !== false && a.context === b.context) return true;
  return a.word.length >= 3 && a.word.slice(0, 3).toLowerCase() === b.word.slice(0, 3).toLowerCase();
}

// A repeated sentence gives away the next question. Shared prefixes can also
// cluster after hash sorting (e.g. contrast / contract). Only move a nearby
// card from the same band, keeping the seed order intact elsewhere.
function spaceSimilarCards<T extends WordItem>(ordered: T[], bands: ReadonlyMap<string, DifficultyBand>) {
  for (let i = 1; i < ordered.length; i++) {
    if (!tooSimilar(ordered[i - 1], ordered[i])) continue;
    const band = bands.get(ordered[i].id);
    for (let j = i + 1; j < ordered.length && j <= i + 8; j++) {
      if (bands.get(ordered[j].id) !== band) break;
      if (tooSimilar(ordered[i - 1], ordered[j])) continue;
      [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
      break;
    }
    // The last two cards of a band may share a sentence. Insert their
    // predecessor between them only when this creates no other collision.
    if (i >= 2 && tooSimilar(ordered[i - 1], ordered[i]) && bands.get(ordered[i - 2].id) === band &&
        !tooSimilar(ordered[i - 2], ordered[i]) && (i < 3 || !tooSimilar(ordered[i - 3], ordered[i - 1]))) {
      [ordered[i - 2], ordered[i - 1]] = [ordered[i - 1], ordered[i - 2]];
    }
  }
}

export function filterAndOrderDeckWords<T extends WordItem>(
  words: readonly T[],
  bookId: string,
  settings: StudyDeckSettings,
  membership?: BookMembership,
): DeckFilterResult<T> {
  const { kept, summary } = selectDeck(
    words.map((word, originalIndex) => ({ word, originalIndex })),
    entry => entry.word.id, bookId, settings, membership,
  );
  const { manuallyExcluded: excludedCount, skippedEasy: filteredByFloorCount, effectiveFloor } = summary;

  const total = Math.max(1, words.length);
  const bandByWordId = new Map<string, DifficultyBand>();
  const bandCounts: [number, number, number] = [0, 0, 0];
  for (const entry of kept) {
    const band = classifyWordDifficultyBand(
      entry.word.id,
      bookId,
      entry.originalIndex,
      total,
      membership,
    );
    bandByWordId.set(entry.word.id, band);
    bandCounts[band - 1]++;
  }

  let ordered: T[];
  if (settings.orderMode === "sequential") {
    ordered = kept.map((entry) => entry.word);
  } else if (settings.orderMode === "full-shuffle") {
    ordered = kept
      .map((entry) => ({
        word: entry.word,
        hash: fnv1a32(`${settings.shuffleSeed}:${bookId}:${entry.word.id}`),
      }))
      .sort(compareShuffled)
      .map((item) => item.word);
  } else {
    const b1: ShuffledCard<T>[] = [];
    const b2: ShuffledCard<T>[] = [];
    const b3: ShuffledCard<T>[] = [];
    for (const entry of kept) {
      const band = bandByWordId.get(entry.word.id) ?? 2;
      const item = {
        word: entry.word,
        hash: fnv1a32(`${settings.shuffleSeed}:${bookId}:b${band}:${entry.word.id}`),
      };
      if (band === 1) b1.push(item);
      else if (band === 2) b2.push(item);
      else b3.push(item);
    }
    b1.sort(compareShuffled);
    b2.sort(compareShuffled);
    b3.sort(compareShuffled);
    ordered = [...b1, ...b2, ...b3].map((item) => item.word);
    spaceSimilarCards(ordered, bandByWordId);
  }

  return {
    words: ordered,
    filteredByFloorCount,
    excludedCount,
    effectiveFloor,
    bandCounts,
    bandByWordId,
  };
}

export function summarizeBookWithDeck(
  bookId: string,
  totalWords: number,
  settings: StudyDeckSettings,
  membership?: BookMembership,
): BookDeckSummary {
  const ids = membership?.byBook.get(bookId);
  return ids
    ? selectDeckIds(ids, bookId, settings, membership).summary
    : { total: totalWords, effective: totalWords, skippedEasy: 0, manuallyExcluded: 0, effectiveFloor: null };
}

/* Cached client persistence for useSyncExternalStore referential stability */
let cachedRaw: string | null = null;
let cachedParsed: StudyDeckSettings = DEFAULT_STUDY_DECK_SETTINGS;
const memoryFallbackListeners = new Set<() => void>();

function readRawDeckString(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(STUDY_DECK_STORAGE_KEY) ?? "";
  } catch {
    return cachedRaw ?? "";
  }
}

export function readStudyDeckSettings(): StudyDeckSettings {
  if (typeof window === "undefined") return DEFAULT_STUDY_DECK_SETTINGS;
  const raw = readRawDeckString();
  if (raw === cachedRaw) return cachedParsed;
  cachedRaw = raw;
  if (!raw) {
    cachedParsed = DEFAULT_STUDY_DECK_SETTINGS;
    return cachedParsed;
  }
  try {
    cachedParsed = normalizeStudyDeckSettings(JSON.parse(raw));
  } catch {
    cachedParsed = DEFAULT_STUDY_DECK_SETTINGS;
  }
  return cachedParsed;
}

function writeStudyDeckSettings(next: StudyDeckSettings): StudyDeckSettings {
  const normalized = normalizeStudyDeckSettings(next);
  const serialized = JSON.stringify(normalized);
  cachedRaw = serialized;
  cachedParsed = normalized;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STUDY_DECK_STORAGE_KEY, serialized);
    } catch {
      // Ignore quota/private-browsing errors
    }
    window.dispatchEvent(new Event(STUDY_DECK_EVENT));
  }
  for (const listener of memoryFallbackListeners) listener();
  return normalized;
}

export function saveStudyDeckSettings(patch: Partial<StudyDeckSettings>): StudyDeckSettings {
  const current = readStudyDeckSettings();
  return writeStudyDeckSettings({ ...current, ...patch });
}

export function reshuffleStudyDeck(): StudyDeckSettings {
  const current = readStudyDeckSettings();
  const nextSeed = (fnv1a32(`${current.shuffleSeed}:${Date.now()}:${Math.random()}`) >>> 0) || 1;
  return writeStudyDeckSettings({
    ...current,
    orderMode: current.orderMode === "sequential" ? "tiered-shuffle" : current.orderMode,
    shuffleSeed: nextSeed === current.shuffleSeed ? nextSeed + 1 : nextSeed,
  });
}

export function excludeEasyWord(wordId: string): StudyDeckSettings {
  const current = readStudyDeckSettings();
  if (!isValidWordIdToken(wordId) || current.excludedWordIds.includes(wordId)) return current;
  return writeStudyDeckSettings({
    ...current,
    excludedWordIds: [wordId, ...current.excludedWordIds].slice(0, MAX_EXCLUDED_WORDS),
  });
}

export function restoreExcludedWord(wordId: string): StudyDeckSettings {
  const current = readStudyDeckSettings();
  if (!current.excludedWordIds.includes(wordId)) return current;
  return writeStudyDeckSettings({
    ...current,
    excludedWordIds: current.excludedWordIds.filter((id) => id !== wordId),
  });
}

/** With a book scope restore only its IDs. Shared IDs resume in every book. */
export function restoreAllExcludedWords(bookExcludedIds?: readonly string[]): StudyDeckSettings {
  const current = readStudyDeckSettings();
  const scope = bookExcludedIds && new Set(bookExcludedIds);
  const excludedWordIds = scope ? current.excludedWordIds.filter(id => !scope.has(id)) : [];
  if (excludedWordIds.length === current.excludedWordIds.length) return current;
  return writeStudyDeckSettings({ ...current, excludedWordIds });
}

export function subscribeStudyDeck(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STUDY_DECK_STORAGE_KEY) listener();
  };
  memoryFallbackListeners.add(listener);
  window.addEventListener(STUDY_DECK_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    memoryFallbackListeners.delete(listener);
    window.removeEventListener(STUDY_DECK_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}
