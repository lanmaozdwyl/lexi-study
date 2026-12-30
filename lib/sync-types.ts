import type { SpellingEvent } from "./spelling-progress.ts";
import type { PlanSettings } from "./study-planner.ts";
import type { BookUpdate } from "./book-management.ts";
import type { CollectionUpdate } from "./word-collection.ts";
import type { ImportedBook } from "./wordbook-import.ts";
import type { StudyProgress, ReviewRating } from "./study-engine.ts";

export type Account = { id: string; username: string; displayName: string };
export type SyncOperation = { id: string; at: string; timezone: string } & (
  | { type: "answer"; wordId: string; choiceIndex: number; rating?: ReviewRating }
  | { type: "study-plan"; plan: PlanSettings; dailyGoal?: number }
  | ({ type: "spelling-attempt" } & SpellingEvent)
  | { type: "preferences"; dailyGoal?: number; activeWordbook?: string }
  | ({ type: "wordbook-update" } & BookUpdate)
  | ({ type: "word-collection" } & CollectionUpdate)
  | { type: "wordbook-import"; book: ImportedBook }
  | { type: "import"; progress: StudyProgress }
);
export type PublicAuthConfig = { inviteRequired: boolean; aiHidden?: boolean };
export type ServerProgress = { account: Account; progress: StudyProgress; revision: number };
export type SyncStatus = { phase: "loading" | "guest" | "ready" | "syncing" | "offline" | "expired"; account: Account | null; pending: number; message: string; inviteRequired?: boolean; aiHidden?: boolean };
