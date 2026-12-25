import {
  isByokConfigured,
  readByokConfig,
  requestByokSentenceFeedback,
  type ByokSentenceFeedback,
} from "./byok-ai.ts";
import { wordCollocations } from "./collocations.ts";
import { companionSupplements } from "./companion-supplements.ts";
import { contextSense, fitsStudyExample } from "./context-senses.ts";
import type { DictExample } from "./question-builder.ts";
import { alignTranscript } from "./sentence-dictation.ts";
import type { WordItem } from "./study-data.ts";
import { maskWordInSentence } from "./study-modes.ts";

export type StudyTrack = "normal" | "ai";
export type ProductionTaskKind = "zh-to-en" | "free-sentence";

export const STUDY_TRACK_STORAGE_KEY = "lexi-study-track-v1";
const STUDY_TRACK_EVENT = "lexi-study-track-change";

export const STUDY_TRACK_OPTIONS: readonly {
  id: StudyTrack;
  label: string;
  shortLabel: string;
  hint: string;
}[] = [
  {
    id: "normal",
    label: "普通模式",
    shortLabel: "普通模式",
    hint: "离线零成本卡片流：语境认词 + 常见搭配 + 多义拓展 + 轮内换句填空/拼写巩固",
  },
  {
    id: "ai",
    label: "深潜研习",
    shortLabel: "深潜研习",
    hint: "词舟三步书页研习：语境识义 + 港湾对答 + 横线成句 + 小舟批注与航行手札（接入 AI 后支持实时判题与换题）",
  },
];

export function readStudyTrack(): StudyTrack {
  if (typeof window === "undefined") return "normal";
  try {
    return window.localStorage.getItem(STUDY_TRACK_STORAGE_KEY) === "ai" ? "ai" : "normal";
  } catch {
    return "normal";
  }
}

export function saveStudyTrack(track: StudyTrack): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STUDY_TRACK_STORAGE_KEY, track);
    window.dispatchEvent(new Event(STUDY_TRACK_EVENT));
  } catch {
    // Ignore storage failures in restricted contexts.
  }
}

export function subscribeStudyTrack(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key === STUDY_TRACK_STORAGE_KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(STUDY_TRACK_EVENT, cb);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(STUDY_TRACK_EVENT, cb);
  };
}

export type ProductionChallenge = {
  wordId: string;
  targetWord: string;
  meaning: string;
  pos: string;
  zhPrompt: string;
  referenceEn: string;
  collocationHint?: string;
};

export type ProductionGradeResult = {
  source: "ai" | "local";
  passed: boolean;
  score: number;
  usedTargetWord: boolean;
  issues: string[];
  explanation: string;
  naturalRewrites: string[];
  collocationTips: string[];
};

/**
 * Builds a Chinese-to-English sentence-making challenge for the newly learned word.
 * Prefers a fresh same-sense bilingual supplement (so the learner translates a new
 * sentence rather than parroting the card sentence they just read 2 seconds ago).
 */
export function buildProductionChallenge(
  word: WordItem,
  dictExamples?: readonly DictExample[],
  dictCollocations?: readonly string[],
): ProductionChallenge {
  const colls = wordCollocations(word, dictCollocations, 2);
  const collocationHint = colls[0]
    ? `${colls[0].phrase}${colls[0].zh ? `（${colls[0].zh}）` : ""}`
    : undefined;

  // 1. Fresh same-sense bilingual supplement from companionSupplements
  const supplements = companionSupplements(word.id, word.context);
  if (supplements.length > 0 && supplements[0].zh?.trim()) {
    return {
      wordId: word.id,
      targetWord: word.word,
      meaning: word.meaning,
      pos: word.partOfSpeech,
      zhPrompt: supplements[0].zh.trim(),
      referenceEn: supplements[0].en.trim(),
      collocationHint,
    };
  }

  // 2. Secondary dictionary example with Chinese translation and same sense
  if (dictExamples?.length) {
    for (const ex of dictExamples) {
      if (!ex.en?.trim() || !ex.zh?.trim() || ex.en === word.context) continue;
      if (!fitsStudyExample(word.word, ex.en)) continue;
      const sense = contextSense(word.id, ex.en, ex.id);
      if (sense && sense.meaning !== word.meaning) continue;
      return {
        wordId: word.id,
        targetWord: word.word,
        meaning: word.meaning,
        pos: word.partOfSpeech,
        zhPrompt: ex.zh.trim(),
        referenceEn: ex.en.trim(),
        collocationHint,
      };
    }
  }

  // 3. Card's own bilingual sentence
  return {
    wordId: word.id,
    targetWord: word.word,
    meaning: word.meaning,
    pos: word.partOfSpeech,
    zhPrompt: word.contextZh?.trim() || `请用「${word.word}」（${word.meaning}）造一个完整的英文句子。`,
    referenceEn: word.context.trim(),
    collocationHint,
  };
}

export function containsTargetOrInflection(
  sentence: string,
  targetWord: string,
  knownForms?: readonly [string, string][],
): boolean {
  if (maskWordInSentence(sentence, targetWord).matched) return true;
  if (knownForms?.length) {
    for (const [, form] of knownForms) {
      if (form && maskWordInSentence(sentence, form).matched) return true;
    }
  }
  return false;
}

/**
 * Offline fallback evaluator when no AI API key is configured yet.
 * Checks target word usage, sentence completeness, and word-level overlap against referenceEn.
 */
export function evaluateProductionLocally(
  challenge: ProductionChallenge,
  kind: ProductionTaskKind,
  userSentence: string,
  knownForms?: readonly [string, string][],
): ProductionGradeResult {
  const clean = userSentence.trim().replace(/\s+/g, " ");
  const tokens = clean.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) ?? [];
  const usedTargetWord = containsTargetOrInflection(clean, challenge.targetWord, knownForms);
  const issues: string[] = [];

  if (!usedTargetWord) {
    issues.push(`句中未检测到目标词「${challenge.targetWord}」（或其常见词形变化）。`);
  }
  if (tokens.length < 4) {
    issues.push("句子偏短，建议写出包含主谓宾或完整语境的句子（至少 4 个词）。");
  }
  if (!/^[A-Z"“']/.test(clean)) {
    issues.push("句首字母建议大写。");
  }
  if (!/[.!?]["”']?$/.test(clean)) {
    issues.push("句末建议补上英文句号、问号或感叹号。");
  }

  if (kind === "zh-to-en" && challenge.referenceEn) {
    const aligned = alignTranscript(
      challenge.referenceEn.slice(0, 350),
      clean.slice(0, 350),
    );
    const matched = aligned.edits.filter((e) => e.kind === "match").length;
    const totalRef = Math.max(1, aligned.edits.filter((e) => e.kind !== "extra").length);
    const matchRatio = Math.max(0, matched / totalRef);
    const passed = usedTargetWord && tokens.length >= 4 && (aligned.correct || matchRatio >= 0.35);
    const score = !usedTargetWord
      ? Math.min(45, Math.round(matchRatio * 55))
      : aligned.correct
        ? 100
        : Math.max(55, Math.min(96, Math.round(55 + matchRatio * 42) - (issues.length > 0 ? 4 : 0)));

    const explanation = aligned.correct
      ? "与参考英文句完全吻合，目标词与语境运用准确！"
      : usedTargetWord
        ? `已正确用上目标词「${challenge.targetWord}」（离线参考重合度 ${Math.round(matchRatio * 100)}%）。同一句中文可以有多种地道译法；当前为离线参考比对，接入 AI 模型后可对任意自由译法做实时语法与地道度批改。`
        : `请结合中文提示，尝试把新学的「${challenge.targetWord}」（${challenge.meaning}）放进译句中。`;

    return {
      source: "local",
      passed,
      score,
      usedTargetWord,
      issues,
      explanation,
      naturalRewrites: [challenge.referenceEn],
      collocationTips: challenge.collocationHint ? [challenge.collocationHint] : [],
    };
  }

  // Free sentence offline check
  const passed = usedTargetWord && tokens.length >= 4;
  const score = !usedTargetWord ? 35 : Math.min(92, 72 + Math.min(20, tokens.length * 2) - issues.length * 4);
  return {
    source: "local",
    passed,
    score: Math.max(20, score),
    usedTargetWord,
    issues,
    explanation: passed
      ? `已在自造句中用上「${challenge.targetWord}」！当前为离线规则初检（未检查深层语法）；配置 AI Key 后可获得逐句语法纠错与地道改写。`
      : `请用「${challenge.targetWord}」（${challenge.meaning}）写出一个完整的英文句子。`,
    naturalRewrites: challenge.referenceEn ? [challenge.referenceEn] : [],
    collocationTips: challenge.collocationHint ? [challenge.collocationHint] : [],
  };
}

/**
 * Evaluates a learner's Chinese-to-English translation or free sentence:
 * - Uses real BYOK LLM grading (`ByokSentenceFeedback`) when configured.
 * - Falls back cleanly to `evaluateProductionLocally` when unconfigured (or when `forceLocal` is true).
 */
export async function evaluateProductionSubmission(
  input: {
    challenge: ProductionChallenge;
    kind: ProductionTaskKind;
    userSentence: string;
    knownForms?: readonly [string, string][];
    forceLocal?: boolean;
  },
  signal?: AbortSignal,
): Promise<ProductionGradeResult> {
  const usedTargetWord = containsTargetOrInflection(
    input.userSentence,
    input.challenge.targetWord,
    input.knownForms,
  );
  const config = readByokConfig();
  if (input.forceLocal || !isByokConfigured(config)) {
    return evaluateProductionLocally(input.challenge, input.kind, input.userSentence, input.knownForms);
  }

  const meaningPrompt =
    input.kind === "zh-to-en"
      ? `${input.challenge.meaning}（中译英题目原意：「${input.challenge.zhPrompt}」；请同时评估英文是否准确传达该中文原意、是否正确自然地使用了目标词 ${input.challenge.targetWord} 及其搭配）`
      : input.challenge.meaning;

  const feedback: ByokSentenceFeedback = await requestByokSentenceFeedback(
    {
      word: input.challenge.targetWord,
      meaning: meaningPrompt,
      pos: input.challenge.pos,
      userSentence: input.userSentence,
    },
    signal,
  );

  return {
    source: "ai",
    passed: feedback.passed,
    score: feedback.score,
    usedTargetWord,
    issues: feedback.issues,
    explanation: feedback.explanation,
    naturalRewrites: feedback.naturalRewrites,
    collocationTips: feedback.collocationTips,
  };
}
