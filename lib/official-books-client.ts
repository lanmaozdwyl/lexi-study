"use client";

import { useEffect, useState } from "react";
import { bookRoot, ensureEntryNotes } from "#study-material";
import { entryShardOf, isOfficialBookId, isOfficialWordId } from "./official-catalog.ts";
import { cachedLexiconPart, fetchLexiconJson } from "./public-lexicon.ts";
import type { DictEntry, OfficialBookPayload, OfficialWordItem, PreparedBook } from "./question-builder.ts";
import {
  getLoadedOfficialWord,
  getLoadedOfficialWords,
  registerLoadedDictWords,
  registerLoadedOfficialBook,
} from "./study-catalog.ts";

const bookPromises = new Map<string, Promise<OfficialWordItem[]>>();
const rawEntryCache = new Map<string, DictEntry>();
const bookListeners = new Set<() => void>();

function notifyCatalogUpdated() {
  for (const cb of bookListeners) cb();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("lexi-progress-change"));
  }
}

export async function loadOfficialBook(bookId: string): Promise<OfficialWordItem[]> {
  if (!isOfficialBookId(bookId)) return [];
  const cached = getLoadedOfficialWords(bookId);
  if (cached?.length) return cached as OfficialWordItem[];
  const pending = bookPromises.get(bookId);
  if (pending) return pending;

  // Fetch the study corpus alongside the book, never as part of the app shell.
  const payload = fetchLexiconJson<OfficialBookPayload | PreparedBook>(
    bookRoot + `/catalog/books/${bookId}.json`,
    value => value.id === bookId && Array.isArray(value.words) && value.words.length > 0 &&
      (!bookRoot || ("prepared" in value && value.prepared === 1 && value.words.every(row => Array.isArray(row) && row.length === 12))),
    "词书加载失败，请稍后重试。",
  );
  const task = Promise.all([payload, import("./question-builder.ts")])
    .then(([book, { buildOfficialBookWords }]) => {
      const words = buildOfficialBookWords(book);
      registerLoadedOfficialBook(bookId, words);
      notifyCatalogUpdated();
      return words;
    })
    .finally(() => {
      bookPromises.delete(bookId);
    });
  bookPromises.set(bookId, task);
  return task;
}

export const loadEntryShard = cachedLexiconPart(async (shard) => {
  if (!/^[a-f0-9]{2}$/.test(shard)) throw new Error("无效的词典分片。");
  const shardData = fetchLexiconJson<Record<string, DictEntry>>(
    `/dict/entries/${shard}.json`,
    value => typeof value === "object" && !Array.isArray(value) &&
      Object.entries(value).every(([key, entry]) => entry?.id === key && Array.isArray(entry.examples)),
    "词典加载失败，请检查网络后重试。",
  );
  const [data, { learnerEntry }] = await Promise.all([shardData, import("./question-builder.ts"), ensureEntryNotes(shard)]);
  for (const [id, entry] of Object.entries(data)) {
    data[id] = learnerEntry(entry);
    rawEntryCache.set(id, data[id]);
  }
  return data;
});

// Previews and imports can read many entries. They do not enroll them in a study queue.
export async function readDictEntry(wordId: string): Promise<DictEntry | null> {
  if (!isOfficialWordId(wordId)) return null;
  const cached = rawEntryCache.get(wordId);
  if (cached) return cached;
  const shard = await loadEntryShard(entryShardOf(wordId));
  return shard[wordId] ?? null;
}

export async function loadDictEntry(wordId: string): Promise<DictEntry | null> {
  const entry = await readDictEntry(wordId);
  if (entry && !getLoadedOfficialWord(wordId)) {
    const { dictEntryToWordItem } = await import("./question-builder.ts");
    if (registerLoadedDictWords([dictEntryToWordItem(entry)])) notifyCatalogUpdated();
  }
  return entry;
}

export async function loadDictEntries(wordIds: string[]): Promise<Map<string, DictEntry>> {
  const dictIds = [...new Set(wordIds.filter(isOfficialWordId))];
  if (!dictIds.length) return new Map();
  const shards = [...new Set(dictIds.filter(id => !rawEntryCache.has(id)).map(entryShardOf))];
  // Keep a large history from monopolising all the network slots on a cold visit.
  let next = 0;
  async function worker() {
    while (next < shards.length) {
      const shard = shards[next++];
      await loadEntryShard(shard).catch(() => undefined);
    }
  }
  const [{ dictEntryToWordItem }] = await Promise.all([
    import("./question-builder.ts"),
    ...Array.from({ length: Math.min(bookRoot ? 3 : 6, shards.length) }, worker),
  ]);
  const result = new Map<string, DictEntry>();
  const pending: OfficialWordItem[] = [];
  for (const id of dictIds) {
    const entry = rawEntryCache.get(id);
    if (entry) {
      result.set(id, entry);
      if (!getLoadedOfficialWord(id)) {
        pending.push(dictEntryToWordItem(entry));
      }
    }
  }
  if (registerLoadedDictWords(pending)) notifyCatalogUpdated();
  return result;
}

export function getCachedDictEntry(wordId: string): DictEntry | undefined {
  return rawEntryCache.get(wordId);
}

export function useOfficialBook(bookId: string | undefined) {
  const [attempt, setAttempt] = useState(0);
  const isOfficial = !!bookId && isOfficialBookId(bookId);
  const cached = isOfficial && bookId ? (getLoadedOfficialWords(bookId) as OfficialWordItem[] | undefined) : undefined;
  const [asyncState, setAsyncState] = useState<{ bookId: string; words: OfficialWordItem[] | null; error: string }>({
    bookId: "",
    words: null,
    error: "",
  });

  useEffect(() => {
    if (!isOfficial || !bookId || cached?.length) return;
    let cancelled = false;
    void loadOfficialBook(bookId)
      .then((loaded) => {
        if (!cancelled) {
          setAsyncState({ bookId, words: loaded, error: "" });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setAsyncState({ bookId, words: null, error: (err as Error).message || "词书加载失败" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [bookId, isOfficial, cached, attempt]);

  const words = cached?.length ? cached : isOfficial && asyncState.bookId === bookId ? asyncState.words : null;
  const error = isOfficial && !cached?.length && asyncState.bookId === bookId ? asyncState.error : "";
  const loading = isOfficial && Boolean(bookId) && !cached?.length && asyncState.bookId !== bookId;
  function retry() {
    setAsyncState({ bookId: "", words: null, error: "" });
    setAttempt(n => n + 1);
  }
  return { isOfficial, words, loading, error, retry };
}

export function useEnsureOfficialWords(wordIds: string[]) {
  const missing = wordIds.filter((id) => isOfficialWordId(id) && !getLoadedOfficialWord(id));
  const key = [...new Set(missing)].sort().join(",");
  const [doneKey, setDoneKey] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    void loadDictEntries(key.split(","))
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setDoneKey(key);
      });
    return () => {
      cancelled = true;
    };
  }, [key, attempt]);
  const loading = Boolean(key) && doneKey !== key;
  function retry() {
    setDoneKey("");
    setAttempt(n => n + 1);
  }
  return { loading, missing: loading ? 0 : missing.length, retry };
}

export function useDictEntry(wordId: string | undefined) {
  const isDict = !!wordId && isOfficialWordId(wordId);
  const cached = isDict && wordId ? rawEntryCache.get(wordId) : undefined;
  const ready = !!(cached && wordId && getLoadedOfficialWord(wordId));
  const [attempt, setAttempt] = useState(0);
  const [asyncState, setAsyncState] = useState<{ wordId: string; entry: DictEntry | null; error: string }>({
    wordId: "",
    entry: null,
    error: "",
  });

  useEffect(() => {
    if (!isDict || !wordId || ready) return;
    let cancelled = false;
    void loadDictEntry(wordId)
      .then((loaded) => {
        if (!cancelled) {
          setAsyncState({
            wordId,
            entry: loaded,
            error: loaded ? "" : "未在总词库中找到该词条。",
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setAsyncState({
            wordId,
            entry: null,
            error: (err as Error).message || "词条加载失败。",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isDict, wordId, ready, attempt]);

  const entry = cached ?? (isDict && asyncState.wordId === wordId ? asyncState.entry : null);
  const error = isDict && !cached && asyncState.wordId === wordId ? asyncState.error : "";
  const loading = isDict && Boolean(wordId) && !ready && asyncState.wordId !== wordId;
  function retry() {
    setAsyncState({ wordId: "", entry: null, error: "" });
    setAttempt(n => n + 1);
  }
  return { isDict, entry, loading, error, retry };
}

export function useHydrateProgressCatalog(progress: {
  activeWordbook: string;
  words: Record<string, unknown>;
  wordCollection?: Record<string, unknown>;
  spelling?: { words?: Record<string, unknown> };
}, enabled = true) {
  const { loading } = useOfficialBook(enabled ? progress.activeWordbook : undefined);
  const ids = enabled ? [
    ...Object.keys(progress.words ?? {}),
    ...Object.keys(progress.wordCollection ?? {}),
    ...Object.keys(progress.spelling?.words ?? {}),
  ] : [];
  useEnsureOfficialWords(loading ? [] : ids);
}
