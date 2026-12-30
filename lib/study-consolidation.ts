import { companionSupplements } from "./companion-supplements.ts";
import { contextSense, fitsStudyExample } from "./context-senses.ts";
import type { DictExample } from "./question-builder.ts";
import type { WordItem } from "./study-data.ts";
import type { StudyMode } from "./study-engine.ts";
import { studyCue, type StudyExerciseMode } from "./study-modes.ts";

export type ConsolidationLevel = "deep" | "standard" | "off";

export const CONSOLIDATION_STORAGE_KEY = "lexi-study-consolidation-v1";
const CONSOLIDATION_EVENT = "lexi-study-consolidation-change";

export const CONSOLIDATION_PRESETS: readonly {
  id: ConsolidationLevel;
  label: string;
  shortLabel: string;
  hint: string;
  maxStage: 1 | 2 | 3;
}[] = [
  {
    id: "deep",
    label: "三阶巩固",
    shortLabel: "三阶巩固",
    hint: "新词经语境初识+搭配、换句填空、拼写输出三阶巩固（点「太简单」可跳过）",
    maxStage: 3,
  },
  {
    id: "standard",
    label: "二阶巩固",
    shortLabel: "二阶巩固",
    hint: "认识后隔几题换语境填空再练一次，兼顾效率与记忆深度",
    maxStage: 2,
  },
  {
    id: "off",
    label: "单轮模式",
    shortLabel: "单轮",
    hint: "每词本轮仅考一次（仍保留错词重测）",
    maxStage: 1,
  },
];

export const CONSOLIDATION_ORDER: readonly ConsolidationLevel[] = ["deep", "standard", "off"];

export function isConsolidationLevel(value: unknown): value is ConsolidationLevel {
  return value === "deep" || value === "standard" || value === "off";
}

export function readConsolidationLevel(): ConsolidationLevel {
  if (typeof window === "undefined") return "deep";
  try {
    const saved = window.localStorage.getItem(CONSOLIDATION_STORAGE_KEY);
    if (isConsolidationLevel(saved)) return saved;
  } catch {
    // Ignore storage read failures in restricted contexts.
  }
  return "deep";
}

export function saveConsolidationLevel(level: ConsolidationLevel): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CONSOLIDATION_STORAGE_KEY, level);
    window.dispatchEvent(new Event(CONSOLIDATION_EVENT));
  } catch {
    // Ignore storage write failures.
  }
}

export function subscribeConsolidationLevel(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key === CONSOLIDATION_STORAGE_KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CONSOLIDATION_EVENT, cb);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CONSOLIDATION_EVENT, cb);
  };
}

/**
 * Determines how many in-session stages a word should pass through.
 * - "spell" mode is already active production (stage 3), so no extra stages are appended.
 * - Single-word deep links (/study/dict-...) stay single-card.
 * - High-stability mature review words (stability >= 7 days) use fast 1-stage review.
 * - Low-stability / mistaken review words use up to 2 stages; fresh/new words use full level.
 */
export function consolidationMaxStage(
  level: ConsolidationLevel,
  options: {
    sessionMode: StudyMode;
    preferredMode: StudyExerciseMode;
    isSingleWord?: boolean;
    priorStability?: number;
    priorMistaken?: boolean;
    priorAttempts?: number;
  },
): 1 | 2 | 3 {
  if (level === "off" || options.isSingleWord || options.preferredMode === "spell") return 1;
  const preset = CONSOLIDATION_PRESETS.find((p) => p.id === level) ?? CONSOLIDATION_PRESETS[0];
  if ((options.sessionMode === "review" || options.sessionMode === "review-all" || options.sessionMode === "review-overnight") && !options.priorMistaken) {
    if ((options.priorStability ?? 0) >= 7) return 1;
    if ((options.priorAttempts ?? 0) >= 2) return Math.min(2, preset.maxStage) as 1 | 2 | 3;
  }
  if ((options.preferredMode === "cloze" || options.preferredMode === "zh-to-en") && preset.maxStage === 3) {
    return 2;
  }
  return preset.maxStage;
}

/** Selects the exercise mode for a consolidation stage (always escalates beyond Stage 1). */
export function consolidationModeForStage(
  stage: 2 | 3,
  preferredMode: StudyExerciseMode,
  word: WordItem,
): StudyExerciseMode {
  if (stage === 3) return "spell";
  if (preferredMode === "cloze" || preferredMode === "zh-to-en") return "spell";
  return studyCue(word).cloze ? "cloze" : "zh-to-en";
}

function canSingleBlankCloze(word: string, sentence: string): boolean {
  const cloze = studyCue({ word, context: sentence, hasExample: true }).cloze;
  return Boolean(cloze) && cloze.split("______").length === 2;
}

/**
 * Builds a WordItem for consolidation Stage 2 (cloze) or Stage 3 (spell).
 * Prefers a fresh same-sense sentence (from companionSupplements or dictionary examples)
 * so learners prove real understanding instead of memorizing the first sentence.
 */
export function buildConsolidationWord(
  baseWord: WordItem,
  stage: 2 | 3,
  dictExamples?: readonly DictExample[],
  avoidContexts: readonly string[] = [],
): { word: WordItem; isFreshSentence: boolean } {
  const blocked = new Set([baseWord.context.trim().toLowerCase(), ...avoidContexts.map((c) => c.trim().toLowerCase())]);
  const makeWithSentence = (en: string, zh?: string, tatoebaId?: number): { word: WordItem; isFreshSentence: boolean } => {
    const next: WordItem = {
      ...baseWord,
      context: en,
      contextZh: zh ?? baseWord.contextZh,
      hasExample: true,
    };
    if (tatoebaId !== undefined) next.tatoebaId = tatoebaId;
    else delete next.tatoebaId;
    return { word: next, isFreshSentence: true };
  };

  // 1. Companion bilingual supplements (guaranteed exact same sense as baseWord.context!)
  const supplements = companionSupplements(baseWord.id, baseWord.context).filter(
    (ex) => !blocked.has(ex.en.trim().toLowerCase()) && canSingleBlankCloze(baseWord.word, ex.en),
  );
  if (supplements.length > 0) {
    const pick = stage === 3 && supplements.length >= 2 ? supplements[1] : supplements[0];
    return makeWithSentence(pick.en, pick.zh);
  }

  // 2. Dictionary secondary examples that match the same sense (or have no conflicting sense)
  if (dictExamples?.length) {
    for (const ex of dictExamples) {
      if (!ex.en?.trim() || !ex.zh?.trim()) continue;
      if (blocked.has(ex.en.trim().toLowerCase())) continue;
      if (!fitsStudyExample(baseWord.word, ex.en)) continue;
      if (!canSingleBlankCloze(baseWord.word, ex.en)) continue;
      const sense = contextSense(baseWord.id, ex.en, ex.id);
      if (sense && (sense.meaning !== baseWord.meaning || (sense.phonetic && baseWord.phonetic && sense.phonetic !== baseWord.phonetic))) {
        continue;
      }
      return makeWithSentence(ex.en, ex.zh, ex.id);
    }
  }

  // 3. Fallback: keep baseWord sentence (still escalated to cloze/spell mode!)
  return { word: baseWord, isFreshSentence: false };
}

export function consolidationStageBadge(
  stage: 2 | 3,
  total: 2 | 3,
  mode: StudyExerciseMode,
  freshContext?: boolean,
): string {
  const modeText = mode === "spell" ? "拼写输出" : freshContext ? "换句填空" : "语境填空";
  return `巩固 ${stage}/${total} · ${modeText}`;
}
