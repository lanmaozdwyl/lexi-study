export const MAX_NOTE_LENGTH = 300;
export const EMPTY_WORD_NOTES: Readonly<Record<string, string>> = Object.freeze({});

const STORAGE_PREFIX = "lexi-word-notes-v1:";
const CHANGE_EVENT = "lexi-word-notes-change";

let snapshotCache: { key: string; raw: string | null; map: Readonly<Record<string, string>> } | null = null;

function storageKey(owner: string): string {
  return `${STORAGE_PREFIX}${owner || "guest"}`;
}

function parseNotesRaw(raw: string | null): Readonly<Record<string, string>> {
  if (!raw) return EMPTY_WORD_NOTES;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return EMPTY_WORD_NOTES;
    const map: Record<string, string> = {};
    let hasEntries = false;
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "string" && v.length > 0) {
        map[k] = v.slice(0, MAX_NOTE_LENGTH);
        hasEntries = true;
      }
    }
    return hasEntries ? Object.freeze(map) : EMPTY_WORD_NOTES;
  } catch {
    return EMPTY_WORD_NOTES;
  }
}

function readNotesMap(owner: string): Record<string, string> {
  return { ...readAllWordNotes(owner) };
}

export function readAllWordNotes(owner: string): Readonly<Record<string, string>> {
  if (typeof window === "undefined") return EMPTY_WORD_NOTES;
  const key = storageKey(owner);
  try {
    const raw = window.localStorage.getItem(key);
    if (snapshotCache && snapshotCache.key === key && snapshotCache.raw === raw) {
      return snapshotCache.map;
    }
    const map = parseNotesRaw(raw);
    snapshotCache = { key, raw, map };
    return map;
  } catch {
    return EMPTY_WORD_NOTES;
  }
}

export function subscribeWordNotes(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key.startsWith(STORAGE_PREFIX)) {
      snapshotCache = null;
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, cb);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, cb);
  };
}

export function readWordNote(owner: string, wordId: string): string {
  if (!wordId) return "";
  return readAllWordNotes(owner)[wordId] ?? "";
}

export function saveWordNote(owner: string, wordId: string, note: string): void {
  if (typeof window === "undefined" || !wordId) return;
  const key = storageKey(owner);
  const trimmed = note.trim().slice(0, MAX_NOTE_LENGTH);
  try {
    const map = readNotesMap(owner);
    if (trimmed) {
      map[wordId] = trimmed;
    } else {
      delete map[wordId];
    }
    if (Object.keys(map).length === 0) {
      window.localStorage.removeItem(key);
      snapshotCache = { key, raw: null, map: EMPTY_WORD_NOTES };
    } else {
      const nextRaw = JSON.stringify(map);
      window.localStorage.setItem(key, nextRaw);
      snapshotCache = { key, raw: nextRaw, map: Object.freeze(map) };
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    snapshotCache = null;
    // Ignore storage quota or private browsing write failures cleanly.
  }
}
