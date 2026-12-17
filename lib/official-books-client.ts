"use client";

import { useEffect, useState } from "react";
import { entryShardOf, isOfficialBookId, isOfficialWordId } from "./official-catalog.ts";
import {
  buildOfficialBookWords,
  dictEntryToWordItem,
  type DictEntry,
  type OfficialBookPayload,
  type OfficialWordItem,
} from "./question-builder.ts";
import {
  getLoadedOfficialWord,
  getLoadedOfficialWords,
  registerLoadedDictWord,
  registerLoadedOfficialBook,
} from "./study-catalog.ts";

const bookPromises = new Map<string, Promise<OfficialWordItem[]>>();
const shardPromises = new Map<string, Promise<Record<string, DictEntry>>>();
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

  const task = fetch(`/catalog/books/${bookId}.json`, { cache: "force-cache" })
    .then(async (res) => {
      if (!res.ok) throw new Error("词书加载失败，请稍后重试。");
      const payload = (await res.json()) as OfficialBookPayload;
      const words = buildOfficialBookWords(payload);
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

export async function loadEntryShard(shard: string): Promise<Record<string, DictEntry>> {
  const existing = shardPromises.get(shard);
  if (existing) return existing;
  const task = fetch(`/dict/entries/${shard}.json`, { cache: "force-cache" }).then(async (res) => {
    if (!res.ok) throw new Error("词典数据加载失败。");
    const data = (await res.json()) as Record<string, DictEntry>;
    for (const [id, entry] of Object.entries(data)) {
      rawEntryCache.set(id, entry);
    }
    return data;
  });
  shardPromises.set(shard, task);
  return task;
}

export async function loadDictEntry(wordId: string): Promise<DictEntry | null> {
  if (!isOfficialWordId(wordId)) return null;
  const cached = rawEntryCache.get(wordId);
  if (cached) return cached;
  const shard = await loadEntryShard(entryShardOf(wordId));
  const entry = shard[wordId] ?? null;
  if (entry) {
    rawEntryCache.set(wordId, entry);
    registerLoadedDictWord(dictEntryToWordItem(entry));
    notifyCatalogUpdated();
  }
  return entry;
}

export async function loadDictEntries(wordIds: string[]): Promise<Map<string, DictEntry>> {
  const dictIds = [...new Set(wordIds.filter(isOfficialWordId))];
  const shards = [...new Set(dictIds.map(entryShardOf).filter((s) => !rawEntryCache.size || dictIds.some((id) => entryShardOf(id) === s && !rawEntryCache.has(id))))];
  await Promise.all(shards.map(loadEntryShard));
  const result = new Map<string, DictEntry>();
  let updated = false;
  for (const id of dictIds) {
    const entry = rawEntryCache.get(id);
    if (entry) {
      result.set(id, entry);
      if (!getLoadedOfficialWord(id)) {
        registerLoadedDictWord(dictEntryToWordItem(entry));
        updated = true;
      }
    }
  }
  if (updated) notifyCatalogUpdated();
  return result;
}

export function getCachedDictEntry(wordId: string): DictEntry | undefined {
  return rawEntryCache.get(wordId);
}

export function useOfficialBook(bookId: string | undefined) {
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
  }, [bookId, isOfficial, cached]);

  const words = cached?.length ? cached : isOfficial && asyncState.bookId === bookId ? asyncState.words : null;
  const error = isOfficial && !cached?.length && asyncState.bookId === bookId ? asyncState.error : "";
  const loading = isOfficial && Boolean(bookId) && !cached?.length && asyncState.bookId !== bookId;
  return { isOfficial, words, loading, error };
}

export function useEnsureOfficialWords(wordIds: string[]) {
  const missing = wordIds.filter((id) => isOfficialWordId(id) && !rawEntryCache.has(id));
  const key = [...new Set(missing)].sort().join(",");
  const [doneKey, setDoneKey] = useState("");
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    const ids = key.split(",");
    const batches: string[][] = [];
    for (let i = 0; i < ids.length; i += 120) {
      batches.push(ids.slice(i, i + 120));
    }
    void Promise.all(batches.map((batch) => loadDictEntries(batch)))
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setDoneKey(key);
      });
    return () => {
      cancelled = true;
    };
  }, [key]);
  return Boolean(key) && doneKey !== key;
}

export function useDictEntry(wordId: string | undefined) {
  const isDict = !!wordId && isOfficialWordId(wordId);
  const cached = isDict && wordId ? rawEntryCache.get(wordId) : undefined;
  const [asyncState, setAsyncState] = useState<{ wordId: string; entry: DictEntry | null; error: string }>({
    wordId: "",
    entry: null,
    error: "",
  });

  useEffect(() => {
    if (!isDict || !wordId || cached) return;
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
  }, [isDict, wordId, cached]);

  const entry = cached ?? (isDict && asyncState.wordId === wordId ? asyncState.entry : null);
  const error = isDict && !cached && asyncState.wordId === wordId ? asyncState.error : "";
  const loading = isDict && Boolean(wordId) && !cached && asyncState.wordId !== wordId;
  return { isDict, entry, loading, error };
}

export function useHydrateProgressCatalog(progress: {
  activeWordbook: string;
  words: Record<string, unknown>;
  wordCollection?: Record<string, unknown>;
  spelling?: { words?: Record<string, unknown> };
}) {
  useOfficialBook(progress.activeWordbook);
  const ids = [
    ...Object.keys(progress.words ?? {}),
    ...Object.keys(progress.wordCollection ?? {}),
    ...Object.keys(progress.spelling?.words ?? {}),
  ];
  useEnsureOfficialWords(ids);
}
