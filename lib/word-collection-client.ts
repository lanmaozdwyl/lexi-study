"use client";

import { currentAccount, operationBase, queueOperation } from "./account-sync.ts";
import { isOfficialWordId } from "./official-catalog.ts";
import { catalogWords } from "./study-catalog.ts";
import { readProgress, saveProgress } from "./study-progress.ts";
import { applyCollectionUpdate, type CollectionUpdate } from "./word-collection.ts";

export function updateCollection(ownerId: string | null, update: CollectionUpdate) {
  // A different tab may have switched accounts or archived the book before
  // React received the storage event. Never apply that click to a new owner.
  if ((currentAccount()?.id ?? null) !== ownerId) return false;
  const progress = readProgress();
  if (!isOfficialWordId(update.wordId) && !catalogWords(progress, false).some(word => word.id === update.wordId)) return false;
  const op = { ...operationBase(), type: "word-collection" as const, ...update };
  const previous = progress.wordCollection?.[op.wordId]?.[op.field];
  if (previous && previous.at >= op.at) {
    // Keep edits made after observing another device's slightly faster clock.
    op.at = new Date(Date.parse(previous.at) + 1).toISOString();
  }
  if (ownerId) return queueOperation(op);
  saveProgress(applyCollectionUpdate(progress, op));
  return true;
}
