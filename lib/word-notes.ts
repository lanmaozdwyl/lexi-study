export const MAX_NOTE_LENGTH = 300;

const STORAGE_PREFIX = "lexi-word-notes-v1:";
const CHANGE_EVENT = "lexi-word-notes-change";

function storageKey(owner: string): string {
  return `${STORAGE_PREFIX}${owner || "guest"}`;
}

function readNotesMap(owner: string): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(storageKey(owner));
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const map: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "string" && v.length > 0) {
        map[k] = v.slice(0, MAX_NOTE_LENGTH);
      }
    }
    return map;
  } catch {
    return {};
  }
}

export function subscribeWordNotes(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key.startsWith(STORAGE_PREFIX)) {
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
  return readNotesMap(owner)[wordId] ?? "";
}

export function saveWordNote(owner: string, wordId: string, note: string): void {
  if (typeof window === "undefined" || !wordId) return;
  const trimmed = note.trim().slice(0, MAX_NOTE_LENGTH);
  try {
    const map = readNotesMap(owner);
    if (trimmed) {
      map[wordId] = trimmed;
    } else {
      delete map[wordId];
    }
    if (Object.keys(map).length === 0) {
      window.localStorage.removeItem(storageKey(owner));
    } else {
      window.localStorage.setItem(storageKey(owner), JSON.stringify(map));
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // Ignore storage quota or private browsing write failures cleanly.
  }
}
