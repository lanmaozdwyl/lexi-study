import { isOfficialWordId, officialAnswerIndex } from "../official-catalog.ts";
import { applySpelling } from "../spelling-progress.ts";
import { applyPlan } from "../study-planner.ts";
import { applyBookUpdate } from "../book-management.ts";
import { applyCollectionUpdate } from "../word-collection.ts";
import { applyAnswer, normalizeProgress, type StudyProgress } from "../study-engine.ts";
import { catalogWords } from "../study-catalog.ts";
import { addImportedBook, mergeProgress, operationDay } from "../sync-engine.ts";
import type { SyncOperation } from "../sync-types.ts";

// The storage adapter performs deduplication and commits these clocks with the new revision.
export function reduceProgress(initial: StudyProgress, operations: SyncOperation[], goalAt: string, bookAt: string) {
  let progress = normalizeProgress(initial);
  for (const op of operations) {
    if (op.type === "answer") {
      if (isOfficialWordId(op.wordId)) {
        progress = applyAnswer(progress, op.wordId, officialAnswerIndex(op.wordId) === op.choiceIndex, new Date(op.at), operationDay(op), op.rating);
      } else {
        const word = catalogWords(progress).find((word) => word.id === op.wordId)!;
        progress = applyAnswer(progress, op.wordId, word.answerIndex === op.choiceIndex, new Date(op.at), operationDay(op), op.rating);
      }
    } else if (op.type === "spelling-attempt") progress = applySpelling(progress, op, op.at);
    else if (op.type === "wordbook-import") progress = addImportedBook(progress, op.book);
    else if (op.type === "wordbook-update") progress = applyBookUpdate(progress, op, op.at);
    else if (op.type === "word-collection") progress = applyCollectionUpdate(progress, op);
    else if (op.type === "import") progress = mergeProgress(progress, op.progress);
    else {
      if (op.type === "study-plan") progress = applyPlan(progress, op.plan, op.at);
      if (op.dailyGoal !== undefined && op.at >= goalAt) { progress.dailyGoal = op.dailyGoal; goalAt = op.at; }
      if (op.type === "preferences" && op.activeWordbook !== undefined && op.at >= bookAt) { progress.activeWordbook = op.activeWordbook; bookAt = op.at; }
    }
  }
  return { progress: normalizeProgress(progress), goalAt, bookAt };
}
