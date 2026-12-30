import { isOfficialWordId } from "./official-catalog.ts";
import { catalogWords } from "./study-catalog.ts";
import type { StudyProgress } from "./study-engine.ts";

export const familiarityLabels = {
  unmarked: "未标记",
  known: "认识",
  unsure: "模糊",
  unknown: "不认识",
};
export type Familiarity = keyof typeof familiarityLabels;
type Mark<T> = { value: T; at: string };
export type CollectionEntry = {
  favorite?: Mark<boolean>;
  familiarity?: Mark<Familiarity>;
};
export type WordCollection = Record<string, CollectionEntry>;
export type CollectionChange =
  | { field: "favorite"; value: boolean }
  | { field: "familiarity"; value: Familiarity };
export type CollectionUpdate = { wordId: string } & CollectionChange;

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function isFamiliarity(value: unknown): value is Familiarity {
  return typeof value === "string" && Object.hasOwn(familiarityLabels, value);
}

function validTime(value: unknown, now?: number): value is string {
  if (typeof value !== "string" || value.length !== 24) return false;
  const time = Date.parse(value);
  return time >= Date.UTC(2020, 0) && new Date(time).toISOString() === value &&
    (now === undefined || time <= now + 5 * 60_000);
}

// Salvage each readable field in storage. At the API boundary reject malformed
// guest imports, including future clocks that could prevent later edits.
export function parseWordCollection(value: unknown, knownIds: Set<string>, serverNow?: number): WordCollection | undefined {
  if (value === undefined) return;
  function invalid() {
    if (serverNow !== undefined) throw new Error("生词本词条、标记或时间有误。");
  }
  if (!isRecord(value)) {
    invalid();
    return;
  }
  const result: WordCollection = {};
  for (const [id, item] of Object.entries(value)) {
    if (!knownIds.has(id) || !isRecord(item)) {
      invalid();
      continue;
    }
    const entry: CollectionEntry = {};
    for (const [field, mark] of Object.entries(item)) {
      if (!isRecord(mark) || !validTime(mark.at, serverNow)) {
        invalid();
      } else if (field === "favorite" && typeof mark.value === "boolean") {
        entry.favorite = { value: mark.value, at: mark.at };
      } else if (field === "familiarity" && isFamiliarity(mark.value)) {
        entry.familiarity = { value: mark.value, at: mark.at };
      } else invalid();
    }
    if (entry.favorite || entry.familiarity) result[id] = entry;
    else invalid();
  }
  if (Object.keys(result).length) return result;
}

export function validateCollectionUpdate(item: Record<string, unknown>, progress: StudyProgress): CollectionUpdate {
  const { wordId, field, value } = item;
  // An offline device can still have changes for a book archived elsewhere.
  if (typeof wordId !== "string" || (!isOfficialWordId(wordId) && !catalogWords(progress).some(word => word.id === wordId))) {
    throw new Error("生词本词条不存在。");
  }
  if (field === "favorite" && typeof value === "boolean") return { wordId, field, value };
  if (field === "familiarity" && isFamiliarity(value)) return { wordId, field, value };
  throw new Error("收藏或熟悉程度有误。");
}

// Equal timestamps must converge in either arrival order. Prefer an explicit
// removal, then the more cautious self-rating. Keep the time even on removal.
const priority = { known: 0, unsure: 1, unknown: 2, unmarked: 3 };
function mergeEntry(current: CollectionEntry = {}, incoming: CollectionEntry) {
  const result = { ...current };
  const { favorite, familiarity } = incoming;
  if (favorite && (!current.favorite || favorite.at > current.favorite.at ||
      (favorite.at === current.favorite.at && !favorite.value))) result.favorite = favorite;
  if (familiarity && (!current.familiarity || familiarity.at > current.familiarity.at ||
      (familiarity.at === current.familiarity.at && priority[familiarity.value] > priority[current.familiarity.value]))) {
    result.familiarity = familiarity;
  }
  return result;
}

export function mergeWordCollection(current: WordCollection = {}, incoming: WordCollection) {
  const result = { ...current };
  for (const [id, entry] of Object.entries(incoming)) result[id] = mergeEntry(current[id], entry);
  return result;
}

export function applyCollectionUpdate(progress: StudyProgress, update: CollectionUpdate & { at: string }): StudyProgress {
  const { wordId, at } = update;
  const entry: CollectionEntry = update.field === "favorite"
    ? { favorite: { value: update.value, at } }
    : { familiarity: { value: update.value, at } };
  return { ...progress, wordCollection: mergeWordCollection(progress.wordCollection, { [wordId]: entry }) };
}
