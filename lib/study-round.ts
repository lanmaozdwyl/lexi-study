import type { WordItem } from "./study-data.ts";
import type { ReviewRating } from "./study-engine.ts";
import { insertRequeueItem, type StudyExerciseMode } from "./study-modes.ts";

export type Answer = { selected: number; rating: ReviewRating; dueAt?: string; stability?: number };
export type Card = {
  word: WordItem;
  isRetry?: boolean;
  hints?: number;
  companionHint?: boolean;
  firstMiss?: Answer;
  /** In-session consolidation stage (2 = cloze/context recall, 3 = spelling output) */
  consolidationStage?: 2 | 3;
  /** Total planned stages for this word in this session */
  consolidationTotal?: 2 | 3;
  /** Explicit exercise mode for this consolidation card */
  forcedMode?: StudyExerciseMode;
  /** True when the consolidation card swaps in a fresh example sentence */
  freshContext?: boolean;
  /** Original Stage 1 WordItem so Stage 3 can look up supplements & avoid both prior contexts */
  baseWord?: WordItem;
  /** Contexts already used for this word in this session */
  usedContexts?: string[];
};
type Outcome = "independent" | "hinted" | "corrected" | "missed";
type RoundResponse = { outcome: Outcome; selfRating?: ReviewRating };
// This evidence belongs only to the open round. Keep the original outcome intact
// when the learner later succeeds on a different exercise for the same word.
export type RoundAnswer = RoundResponse & {
  word: WordItem;
  retry?: RoundResponse;
  consolidation?: { outcome: Outcome; final: boolean; recovered: boolean };
};

export type Round = {
  queue: Card[];
  index: number;
  answer: Answer | null;
  skippedUndo: Card | null;
  answers: RoundAnswer[];
  combo: number;
  bestCombo: number;
  retriedPassed: number;
  retriedAssisted: number;
  consolidatedPassed: number;
  consolidatedWords: string[];
};

export type ConsolidationPlan = {
  maxStage: 1 | 2 | 3;
  nextWord?: WordItem;
  nextMode?: StudyExerciseMode;
  freshContext?: boolean;
};

type Action =
  | { type: "companion-hint"; index: number; wordId: string }
  | { type: "spell-hint" }
  | { type: "spell-miss"; answer: Answer }
  | { type: "answer"; answer: Answer; requeue: boolean; selfRated?: boolean; consolidation?: ConsolidationPlan }
  | { type: "skip-consolidation" }
  | { type: "next" }
  | { type: "exclude" }
  | { type: "undo" };

export function startStudyRound(words: WordItem[]): Round {
  return {
    queue: words.map(word => ({ word })), index: 0, answer: null, skippedUndo: null,
    answers: [], combo: 0, bestCombo: 0, retriedPassed: 0, retriedAssisted: 0,
    consolidatedPassed: 0, consolidatedWords: [],
  };
}

export function countSpellLetters(text: string): number {
  return (text.match(/[a-zA-Z]/g) ?? []).length || Math.max(1, text.length);
}

export function answerOutcome(card: Card, selected: number): Outcome {
  if (selected !== card.word.answerIndex) return "missed";
  if (card.firstMiss) return "corrected";
  return card.companionHint || (card.hints ?? 1) > 1 ? "hinted" : "independent";
}

function insertCardAt(queue: Card[], currentIndex: number, card: Card, interveningCards: number): Card[] {
  const insertAt = Math.max(0, Math.min(queue.length, currentIndex + 1 + interveningCards));
  return [...queue.slice(0, insertAt), card, ...queue.slice(insertAt)];
}

// Only event handlers call this function. Replaying the reducer cannot write
// progress. A correction keeps the schedule from the first submission.
// Consolidation cards and retries never write a duplicate SRS answer.
export function recordCardAnswer(
  card: Card, selected: number, rating: ReviewRating | undefined,
  record: (id: string, choice: number, rating: ReviewRating) => { dueAt: string; stability?: number } | undefined,
): Answer {
  const outcome = answerOutcome(card, selected);
  const grade = outcome === "independent" ? rating ?? "good" : "again";
  // The existing sync protocol represents a non-independent answer with a
  // non-target choice, just like "不认识". Keep the actual selection for feedback.
  const choice = outcome === "hinted" ? (card.word.answerIndex + 1) % 4 : selected;
  const skipWrite = Boolean(card.isRetry || card.consolidationStage);
  const saved = card.firstMiss ?? (skipWrite ? undefined : record(card.word.id, choice, grade));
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
    case "companion-hint":
      // A late reply must not affect a new card, even a retry of the same word.
      if (!card || answer || card.companionHint || action.index !== index || action.wordId !== card.word.id) return round;
      return { ...round, queue: queue.map((item, i) => i === index ? { ...item, companionHint: true } : item) };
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
        combo: action.type === "spell-miss" && !card.isRetry && !card.consolidationStage ? 0 : round.combo,
      };
    }
    case "answer": {
      if (!card || answer) return round;
      const outcome = answerOutcome(card, action.answer.selected);
      const easySkip = action.answer.rating === "easy";
      const response: RoundResponse = easySkip || action.selfRated
        ? { outcome, selfRating: action.answer.rating }
        : { outcome };

      // Consolidation cards (Stage 2 or Stage 3) never double-count formal SRS answers.
      if (card.consolidationStage) {
        const passed = outcome === "independent";
        const nextStage = card.consolidationStage === 2 && (card.consolidationTotal ?? 2) >= 3 ? 3 : null;
        let nextQueue = queue;
        if (passed && !easySkip && nextStage === 3 && action.consolidation?.nextWord && action.consolidation.nextMode) {
          const used = [...(card.usedContexts ?? [card.baseWord?.context ?? card.word.context]), card.word.context];
          nextQueue = insertCardAt(queue, index, {
            word: action.consolidation.nextWord,
            consolidationStage: 3,
            consolidationTotal: 3,
            forcedMode: action.consolidation.nextMode,
            freshContext: action.consolidation.freshContext,
            baseWord: card.baseWord ?? card.word,
            usedContexts: used,
          }, 3);
        } else if (!passed && !card.isRetry && action.requeue) {
          nextQueue = insertCardAt(queue, index, {
            ...card,
            isRetry: true,
            hints: undefined,
            companionHint: undefined,
            firstMiss: undefined,
          }, 2);
        }
        // Skipping with "太简单" still ends this branch, but is not a verified pass.
        const verified = passed && !response.selfRating;
        const completedFinalStage = verified && !nextStage;
        // Preserve a previous miss when its retry is skipped. A stage 3 pass
        // must also remember any independent recovery during stage 2.
        const answers = response.selfRating ? round.answers : round.answers.map(item => {
          if (item.word.id !== card.word.id) return item;
          const recovered = Boolean(item.consolidation?.recovered ||
            (card.isRetry && item.consolidation?.outcome === "missed" && verified));
          return { ...item, consolidation: { outcome, final: completedFinalStage, recovered } };
        });
        const consolidatedWords = completedFinalStage && !round.consolidatedWords.includes(card.word.id)
          ? [...round.consolidatedWords, card.word.id]
          : round.consolidatedWords;
        return {
          ...round,
          answer: action.answer,
          queue: nextQueue,
          answers,
          consolidatedPassed: round.consolidatedPassed + Number(verified),
          consolidatedWords,
        };
      }

      if (card.isRetry) {
        let nextQueue = queue;
        const plan = action.consolidation;
        if (
          outcome === "independent" &&
          !easySkip &&
          plan &&
          plan.maxStage >= 2 &&
          plan.nextWord &&
          plan.nextMode
        ) {
          nextQueue = insertCardAt(queue, index, {
            word: plan.nextWord,
            consolidationStage: 2,
            consolidationTotal: plan.maxStage === 3 ? 3 : 2,
            forcedMode: plan.nextMode,
            freshContext: plan.freshContext,
            baseWord: card.word,
            usedContexts: [card.word.context],
          }, 3);
        }
        return {
          ...round,
          answer: action.answer,
          queue: nextQueue,
          answers: round.answers.map(item => item.word.id === card.word.id ? { ...item, retry: response } : item),
          retriedPassed: round.retriedPassed + Number(outcome === "independent" && !response.selfRating),
          retriedAssisted: round.retriedAssisted + Number(outcome === "hinted" || outcome === "corrected"),
        };
      }

      // Initial Stage 1 card
      const independentlyCorrect = outcome === "independent" && !response.selfRating;
      const combo = card.firstMiss ? round.combo : independentlyCorrect ? round.combo + 1 : 0;
      const assisted = outcome === "corrected" || outcome === "hinted";
      const retry = action.requeue && (outcome === "missed" || (assisted && queue.length - index - 1 >= 2));
      let nextQueue = retry ? insertRequeueItem(queue, index, card.word, 1, outcome === "hinted" ? 4 : 2) : queue;

      // Schedule Stage 2 consolidation even when Stage 1 was answered correctly ("认识也要巩固")!
      // "太简单" (easy) explicitly bypasses extra consolidation for already-mastered words.
      const plan = action.consolidation;
      if (
        !retry &&
        outcome === "independent" &&
        !easySkip &&
        plan &&
        plan.maxStage >= 2 &&
        plan.nextWord &&
        plan.nextMode
      ) {
        nextQueue = insertCardAt(nextQueue, index, {
          word: plan.nextWord,
          consolidationStage: 2,
          consolidationTotal: plan.maxStage === 3 ? 3 : 2,
          forcedMode: plan.nextMode,
          freshContext: plan.freshContext,
          baseWord: card.word,
          usedContexts: [card.word.context],
        }, 3);
      }

      return {
        ...round,
        answer: action.answer,
        answers: [...round.answers, { word: card.word, ...response }],
        combo, bestCombo: Math.max(round.bestCombo, combo),
        queue: nextQueue,
      };
    }
    case "skip-consolidation": {
      if (!card || answer || !card.consolidationStage) return round;
      return {
        ...round,
        queue: queue.filter((_, i) => i !== index),
      };
    }
    case "next":
      if (!card || !answer) return round;
      return { ...round, index: index + 1, answer: null };
    case "exclude":
      if (!card || answer || card.firstMiss || card.consolidationStage) return round;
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
