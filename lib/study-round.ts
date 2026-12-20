import type { WordItem } from "./study-data.ts";
import type { ReviewRating } from "./study-engine.ts";
import { insertRequeueItem } from "./study-modes.ts";

type Answer = { selected: number; rating: ReviewRating; dueAt?: string; stability?: number };
type Card = { word: WordItem; isRetry?: boolean; hints?: number; firstMiss?: Answer };
type Outcome = "independent" | "hinted" | "corrected" | "missed";
type Round = {
  queue: Card[];
  index: number;
  answer: Answer | null;
  skippedUndo: Card | null;
  answers: { word: WordItem; outcome: Outcome }[];
  combo: number;
  bestCombo: number;
  retriedPassed: number;
  retriedAssisted: number;
};

type Action =
  | { type: "spell-hint" }
  | { type: "spell-miss"; answer: Answer }
  | { type: "answer"; answer: Answer; requeue: boolean }
  | { type: "next" }
  | { type: "exclude" }
  | { type: "undo" };

export function startStudyRound(words: WordItem[]): Round {
  return {
    queue: words.map(word => ({ word })), index: 0, answer: null, skippedUndo: null,
    answers: [], combo: 0, bestCombo: 0, retriedPassed: 0, retriedAssisted: 0,
  };
}

export function countSpellLetters(text: string): number {
  return (text.match(/[a-zA-Z]/g) ?? []).length || Math.max(1, text.length);
}

export function answerOutcome(card: Card, selected: number): Outcome {
  if (selected !== card.word.answerIndex) return "missed";
  if (card.firstMiss) return "corrected";
  return (card.hints ?? 1) > 1 ? "hinted" : "independent";
}

// Only event handlers call this function. Replaying the reducer cannot write
// progress. A correction keeps the schedule from the first submission.
export function recordCardAnswer(
  card: Card, selected: number, rating: ReviewRating | undefined,
  record: (id: string, choice: number, rating: ReviewRating) => { dueAt: string; stability?: number } | undefined,
): Answer {
  const outcome = answerOutcome(card, selected);
  const grade = outcome === "independent" ? rating ?? "good" : "again";
  // The existing sync protocol represents a non-independent answer with a
  // non-target choice, just like "不认识". Keep the actual selection for feedback.
  const choice = outcome === "hinted" ? (card.word.answerIndex + 1) % 4 : selected;
  const saved = card.firstMiss ?? (card.isRetry ? undefined : record(card.word.id, choice, grade));
  return {
    selected: rating === "again" ? -1 : selected, rating: grade,
    dueAt: saved?.dueAt, stability: saved?.stability,
  };
}

// Cards before the cursor have already been graded. The end of the queue is
// a valid cursor, including when the only card has just been excluded.
export function studyRoundReducer(round: Round, action: Action): Round {
  const { queue, index, skippedUndo, answer } = round;
  const card = queue[index];
  switch (action.type) {
    case "spell-hint":
    case "spell-miss": {
      if (!card || answer || (action.type === "spell-miss" && card.firstMiss)) return round;
      const hints = Math.min(countSpellLetters(card.word.word), (card.hints ?? 1) + 1);
      const updated = action.type === "spell-miss"
        ? { ...card, hints, firstMiss: action.answer }
        : { ...card, hints };
      return {
        ...round,
        queue: queue.map((item, i) => i === index ? updated : item),
        combo: action.type === "spell-miss" && !card.isRetry ? 0 : round.combo,
      };
    }
    case "answer": {
      if (!card || answer) return round;
      const outcome = answerOutcome(card, action.answer.selected);
      if (card.isRetry) return {
        ...round,
        answer: action.answer,
        retriedPassed: round.retriedPassed + Number(outcome === "independent"),
        retriedAssisted: round.retriedAssisted + Number(outcome === "hinted" || outcome === "corrected"),
      };
      // The first miss already broke the streak. An undo may have inserted
      // an independently answered card before this correction.
      const combo = card.firstMiss ? round.combo : outcome === "independent" ? round.combo + 1 : 0;
      // Spelling with help earns a fresh recall attempt, with no hints carried
      // over. Near the end, keep the scheduled review instead of immediately
      // showing the same word again. An outright miss always gets its retry.
      const assisted = outcome === "corrected" || outcome === "hinted";
      const retry = action.requeue && (outcome === "missed" || (assisted && queue.length - index - 1 >= 2));
      return {
        ...round,
        answer: action.answer,
        answers: [...round.answers, { word: card.word, outcome }],
        combo, bestCombo: Math.max(round.bestCombo, combo),
        queue: retry ? insertRequeueItem(queue, index, card.word, 1, outcome === "hinted" ? 4 : 2) : queue,
      };
    }
    case "next":
      if (!card || !answer) return round;
      return { ...round, index: index + 1, answer: null };
    case "exclude":
      if (!card || answer || card.firstMiss) return round;
      return { ...round, queue: queue.filter((_, i) => i !== index), skippedUndo: card };
    case "undo": {
      if (!skippedUndo) return round;
      // Reinsert at the first unanswered slot, even after later cards were
      // answered or a retry was added. Never replay an already graded card.
      const insertAt = index + Number(answer !== null);
      const restored = [...queue];
      restored.splice(insertAt, 0, skippedUndo);
      return { ...round, queue: restored, index: insertAt, answer: null, skippedUndo: null };
    }
  }
}
