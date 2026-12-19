import type { WordItem } from "./study-data.ts";
import type { ReviewRating } from "./study-engine.ts";
import { insertRequeueItem } from "./study-modes.ts";

type Card = { word: WordItem; isRetry?: boolean };
type Answer = { selected: number; rating: ReviewRating; dueAt?: string; stability?: number };
type Round = {
  queue: Card[];
  index: number;
  answer: Answer | null;
  skippedUndo: Card | null;
};

type Action =
  | { type: "answer"; answer: Answer; requeue: boolean }
  | { type: "next" }
  | { type: "exclude" }
  | { type: "undo" };

export function startStudyRound(words: WordItem[]): Round {
  return { queue: words.map(word => ({ word })), index: 0, answer: null, skippedUndo: null };
}

// Cards before the cursor have already been graded. The end of the queue is
// a valid cursor, including when the only card has just been excluded.
export function studyRoundReducer(round: Round, action: Action): Round {
  const { queue, index, skippedUndo, answer } = round;
  const card = queue[index];
  switch (action.type) {
    case "answer": {
      if (!card || answer) return round;
      const retry = action.requeue && !card.isRetry && action.answer.selected !== card.word.answerIndex;
      return {
        ...round,
        answer: action.answer,
        queue: retry ? insertRequeueItem(queue, index, card.word) : queue,
      };
    }
    case "next":
      if (!card || !answer) return round;
      return { ...round, index: index + 1, answer: null };
    case "exclude":
      if (!card || answer) return round;
      return { ...round, queue: queue.filter((_, i) => i !== index), skippedUndo: card };
    case "undo": {
      if (!skippedUndo) return round;
      // Reinsert at the first unanswered slot, even after later cards were
      // answered or a retry was added. Never replay an already graded card.
      const insertAt = index + Number(answer !== null);
      const restored = [...queue];
      restored.splice(insertAt, 0, skippedUndo);
      return { queue: restored, index: insertAt, answer: null, skippedUndo: null };
    }
  }
}
