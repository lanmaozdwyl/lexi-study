import curatedLessonsRaw from "../content/ai-course-lessons.json" with { type: "json" };
import type { AiMistakeCategory } from "./ai-course-store.ts";
import {
  isByokConfigured,
  readByokConfig,
  requestByokAiCourseLesson,
  requestByokTranslationFeedback,
  type ByokGeneratedAiLesson,
} from "./byok-ai.ts";
import { wordCollocations } from "./collocations.ts";
import { companionSupplements } from "./companion-supplements.ts";
import { contextSense, fitsStudyExample } from "./context-senses.ts";
import { learnerGuide } from "./learner-gloss.ts";
import { otherCommonSenses } from "./polysemy.ts";
import type { DictExample } from "./question-builder.ts";
import type { WordItem } from "./study-data.ts";

export type EnToZhStage = {
  kind: "en-to-zh";
  sentence: string;
  referenceZh: string;
  keyTerms: string[];
  knowledgePoint: string;
  missHint: string;
};

export type DialogueOption = {
  text: string;
  correct: boolean;
  feedback: string;
};

export type DialogueStage = {
  kind: "dialogue";
  speaker: string;
  speakerLine: string;
  intentZh: string;
  knowledgePoint: string;
  options: DialogueOption[];
};

export type ZhToEnSlotsStage = {
  kind: "zh-to-en-slots";
  zhPrompt: string;
  targetEn: string;
  knowledgePoint: string;
};

export type AiCourseLesson = {
  wordId: string;
  word: string;
  phonetic: string;
  briefMeaning: string;
  source: "curated" | "synthesized" | "ai";
  stages: [EnToZhStage, DialogueStage, ZhToEnSlotsStage];
};

export type WordSlotToken = {
  index: number;
  prefix: string;
  word: string;
  suffix: string;
  letterCount: number;
};

export type ChineseDiffSegment = {
  text: string;
  matched: boolean;
};

export type EnToZhGradeResult = {
  source: "ai" | "local";
  passed: boolean;
  userDiff: ChineseDiffSegment[];
  referenceDiff: ChineseDiffSegment[];
  referenceZh: string;
  explanation: string;
  suggestions: string[];
  mistakeCategory?: AiMistakeCategory;
};

type CuratedLessonEntry = {
  briefMeaning: string;
  enToZh: Omit<EnToZhStage, "kind">;
  dialogue: Omit<DialogueStage, "kind">;
  zhToEn: Omit<ZhToEnSlotsStage, "kind">;
};

const curatedLessons = curatedLessonsRaw as Record<string, CuratedLessonEntry>;
export function hasCuratedLesson(wordId: string) {
  return Object.hasOwn(curatedLessons, wordId);
}

/**
 * Deterministic shuffle based on seed string so curated/synthesized options
 * appear in varied positions without SSR/CSR hydration mismatch.
 */
function deterministicOrder<T>(items: readonly T[], seed: string): T[] {
  const arr = [...items];
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let i = arr.length - 1; i > 0; i--) {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    const j = Math.abs(hash) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Splits an English sentence into word-by-word fill-in-the-blank slots
 * with surrounding punctuation preserved outside the editable box.
 */
export function parseSentenceSlots(sentence: string): WordSlotToken[] {
  const rawTokens = sentence.trim().split(/\s+/).filter(Boolean);
  const slots: WordSlotToken[] = [];
  for (const raw of rawTokens) {
    const match = raw.match(/^([^A-Za-z0-9]*)([A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*)([^A-Za-z0-9]*)$/);
    if (!match) {
      if (slots.length > 0) {
        slots[slots.length - 1].suffix += ` ${raw}`;
      }
      continue;
    }
    const [, prefix, core, suffix] = match;
    const normalizedCore = core.replace(/’/g, "'");
    const letterCount = normalizedCore.replace(/[^A-Za-z0-9]/g, "").length || normalizedCore.length;
    slots.push({
      index: slots.length,
      prefix,
      word: normalizedCore,
      suffix,
      letterCount,
    });
  }
  return slots;
}

export function normalizeSlotInput(value: string): string {
  return value.trim().replace(/’/g, "'").replace(/\s+/g, "").toLowerCase();
}

export function isSlotCorrect(input: string, target: string): boolean {
  const cleanIn = normalizeSlotInput(input);
  const cleanTarget = normalizeSlotInput(target);
  if (!cleanIn) return false;
  if (cleanIn === cleanTarget) return true;
  // Accept minor punctuation omission inside contractions like cant -> can't only if exact apostropheless?
  // Keep strict on letters and apostrophes so spelling stays accurate.
  return false;
}

function normalizeZhForDiff(text: string): string {
  return text
    .trim()
    .replace(/\s+/g, "")
    .replace(/[，。！？、；：“”‘’（）()《》.,!?;:"'-]/g, "");
}

function mergeSegments(items: { ch: string; matched: boolean }[]): ChineseDiffSegment[] {
  const out: ChineseDiffSegment[] = [];
  for (const item of items) {
    const prev = out[out.length - 1];
    if (prev && prev.matched === item.matched) {
      prev.text += item.ch;
    } else {
      out.push({ text: item.ch, matched: item.matched });
    }
  }
  return out;
}

/**
 * Character-level LCS diff between learner's Chinese translation and reference Chinese.
 * Produces red/green visual contrast like ClingAI's translation check.
 */
export function diffChineseTranslation(
  userZh: string,
  refZh: string,
): { userDiff: ChineseDiffSegment[]; referenceDiff: ChineseDiffSegment[]; overlapRatio: number } {
  const a = Array.from(userZh.trim());
  const b = Array.from(refZh.trim());
  const n = a.length;
  const m = b.length;

  const isPunct = (ch: string) => /[\s，。！？、；：“”‘’（）()《》.,!?;:"'-]/.test(ch);

  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (!isPunct(a[i]) && a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const userMatched = new Array<boolean>(n).fill(false);
  const refMatched = new Array<boolean>(m).fill(false);

  let i = 0;
  let j = 0;
  let matchedContent = 0;
  while (i < n && j < m) {
    if (!isPunct(a[i]) && a[i] === b[j]) {
      userMatched[i] = true;
      refMatched[j] = true;
      matchedContent += 1;
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }

  // Punctuation inherits neutral/matched appearance in reference so it doesn't clutter red highlights.
  const userItems = a.map((ch, idx) => ({ ch, matched: isPunct(ch) ? true : userMatched[idx] }));
  const refItems = b.map((ch, idx) => ({ ch, matched: isPunct(ch) ? true : refMatched[idx] }));

  const refContentLen = Math.max(1, normalizeZhForDiff(refZh).length);
  const userContentLen = Math.max(1, normalizeZhForDiff(userZh).length);
  const recall = matchedContent / refContentLen;
  const precision = matchedContent / userContentLen;
  const overlapRatio = (2 * recall * precision) / Math.max(0.0001, recall + precision);

  return {
    userDiff: mergeSegments(userItems),
    referenceDiff: mergeSegments(refItems),
    overlapRatio,
  };
}

function mapAiErrorTypeToCategory(errorTypes: readonly string[]): AiMistakeCategory {
  if (errorTypes.includes("meaning") || errorTypes.includes("omission")) return "meaning";
  if (errorTypes.includes("word_choice")) return "usage";
  if (errorTypes.includes("grammar")) return "grammar";
  if (errorTypes.includes("fluency") || errorTypes.includes("addition")) return "word_order";
  return "meaning";
}

/**
 * Grades Stage 1 (English -> natural Chinese):
 * - Uses BYOK AI (`requestByokTranslationFeedback`) when configured (e.g. DeepSeek / SiliconFlow / Ollama).
 * - Falls back seamlessly to smart key-term + LCS diff grading offline.
 */
export async function evaluateEnToZhStage(
  stage: EnToZhStage,
  targetWord: string,
  userZh: string,
  options: { forceLocal?: boolean; signal?: AbortSignal } = {},
): Promise<EnToZhGradeResult> {
  const cleanUser = userZh.trim();
  const config = options.forceLocal ? null : readByokConfig();

  if (!options.forceLocal && isByokConfigured(config)) {
    const feedback = await requestByokTranslationFeedback(
      {
        word: targetWord,
        sentence: stage.sentence,
        direction: "en-to-zh",
        userText: cleanUser,
      },
      options.signal,
    );
    const refZh = feedback.referenceTranslation || stage.referenceZh;
    const { userDiff, referenceDiff } = diffChineseTranslation(cleanUser, refZh);
    return {
      source: "ai",
      passed: feedback.passed,
      userDiff,
      referenceDiff,
      referenceZh: refZh,
      explanation: feedback.explanation,
      suggestions: feedback.suggestions,
      mistakeCategory: feedback.passed ? undefined : mapAiErrorTypeToCategory(feedback.errorTypes),
    };
  }

  // Offline evaluation: check Chinese presence, core keyTerms, and semantic character overlap
  const { userDiff, referenceDiff, overlapRatio } = diffChineseTranslation(cleanUser, stage.referenceZh);
  const zhLen = normalizeZhForDiff(cleanUser).length;

  const matchedKeyTerms = stage.keyTerms.filter((term) => term && cleanUser.includes(term));
  const hasCoreTerm = stage.keyTerms.length === 0 ? overlapRatio >= 0.45 : matchedKeyTerms.length >= 1;
  const hasRichMatch = stage.keyTerms.length >= 2 ? matchedKeyTerms.length >= 2 : hasCoreTerm;

  const passed = zhLen >= 4 && ((hasCoreTerm && overlapRatio >= 0.34) || (hasRichMatch && overlapRatio >= 0.26) || overlapRatio >= 0.62);

  if (passed) {
    return {
      source: "local",
      passed: true,
      userDiff,
      referenceDiff,
      referenceZh: stage.referenceZh,
      explanation: `很好！已准确理解 ${targetWord} 在本句中的核心意思。`,
      suggestions: [],
    };
  }

  const explanation = zhLen < 4
    ? "译文过于简短，请把整句英文的意思完整自然地翻译成中文。"
    : !hasCoreTerm
      ? `未通过，核心词义或关键动作有偏差。${stage.missHint}`
      : `接近正确，但部分关键信息漏译或不够准确。${stage.missHint}`;

  return {
    source: "local",
    passed: false,
    userDiff,
    referenceDiff,
    referenceZh: stage.referenceZh,
    explanation,
    suggestions: [
      `对比参考译文中的绿色高亮部分，再试一次（接入 DeepSeek / 硅基流动等 AI 模型后可对任意自由表达做语义判题）。`,
    ],
    mistakeCategory: !hasCoreTerm ? "meaning" : "usage",
  };
}

function extractChineseKeyTerms(meaning: string, referenceZh: string): string[] {
  const parts = meaning
    .split(/[；;，,、/（）()\s]+/)
    .map((p) => p.replace(/^的|地|得$/g, "").trim())
    .filter((p) => p.length >= 2 && /[\u4e00-\u9fff]/.test(p));
  const out = new Set<string>(parts.slice(0, 4));
  // Also keep 2-char content chunks from referenceZh that appear in meaning
  for (const part of parts) {
    if (part.length >= 2 && referenceZh.includes(part.slice(0, 2))) {
      out.add(part.slice(0, 2));
    }
  }
  return Array.from(out).slice(0, 6);
}

function pickConciseSlotSentence(
  word: WordItem,
  dictExamples?: readonly DictExample[],
  avoidEn?: string,
): { en: string; zh: string; knowledgePoint: string } {
  const candidates: { en: string; zh: string; score: number }[] = [];

  const pushCandidate = (en: string | undefined, zh: string | undefined, bonus: number) => {
    if (!en?.trim() || !zh?.trim()) return;
    const cleanEn = en.trim();
    const cleanZh = zh.trim();
    if (cleanEn === avoidEn) return;
    const slots = parseSentenceSlots(cleanEn);
    if (slots.length < 4 || slots.length > 12) return;
    if (!fitsStudyExample(word.word, cleanEn)) return;
    // Ideal length is 6-9 words for crisp word-by-word filling
    const lengthPenalty = Math.abs(slots.length - 7.5);
    candidates.push({ en: cleanEn, zh: cleanZh, score: bonus - lengthPenalty });
  };

  for (const sup of companionSupplements(word.id, word.context)) {
    pushCandidate(sup.en, sup.zh, 14);
  }
  if (dictExamples?.length) {
    for (const ex of dictExamples) {
      pushCandidate(ex.en, ex.zh, 10);
    }
  }
  pushCandidate(word.context, word.contextZh, 8);

  // Even if avoidEn was the only short one, allow fallback to word.context
  if (candidates.length === 0) {
    const fallbackEn = word.context.trim();
    const fallbackZh = word.contextZh?.trim() || `请用 ${word.word}（${word.meaning}）完成这个英文句子。`;
    return {
      en: fallbackEn,
      zh: fallbackZh,
      knowledgePoint: `注意 ${word.word} 在句中的位置、词形变化与常见搭配。`,
    };
  }

  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];
  return {
    en: best.en,
    zh: best.zh,
    knowledgePoint: `通过逐词补全整句，固化 ${word.word}（${word.meaning}）的真实语序与搭配。`,
  };
}

/**
 * Builds a complete 3-stage ClingAI-style lesson for ANY word in the dictionary:
 * 1. Curated multi-sense showcase lesson if present in `content/ai-course-lessons.json`
 * 2. Synthesized multi-sense lesson from local polysemy, collocations, supplements & dict examples
 */
export function buildAiLessonForWord(
  word: WordItem,
  dictExamples?: readonly DictExample[],
  dictCollocations?: readonly string[],
): AiCourseLesson {
  const curated = curatedLessons[word.id];
  if (curated) {
    const orderedOptions = deterministicOrder(curated.dialogue.options, `${word.id}:dialogue`);
    return {
      wordId: word.id,
      word: word.word,
      phonetic: word.phonetic,
      briefMeaning: curated.briefMeaning,
      source: "curated",
      stages: [
        { kind: "en-to-zh", ...curated.enToZh },
        { kind: "dialogue", ...curated.dialogue, options: orderedOptions },
        { kind: "zh-to-en-slots", ...curated.zhToEn },
      ],
    };
  }

  const otherSenses = otherCommonSenses(word, dictExamples, 2);
  const colls = wordCollocations(word, dictCollocations, 3);
  const guide = learnerGuide(word.id);

  // Build concise multi-sense header meaning
  const extraMeanings = otherSenses.map((s) => s.meaning).filter(Boolean);
  const briefMeaning = extraMeanings.length > 0
    ? `${word.meaning}；${extraMeanings[0]}`
    : word.meaning;

  // Stage 1: Prefer an authentic secondary/polysemy example when available, else card context
  const polyWithExample = otherSenses.find((s) => s.en?.trim() && s.zh?.trim());
  const stage1Sentence = polyWithExample?.en?.trim() || word.context.trim();
  const stage1RefZh = polyWithExample?.zh?.trim() || word.contextZh?.trim() || word.meaning;
  const stage1Meaning = polyWithExample?.meaning || word.meaning;
  const stage1Phrase = polyWithExample?.phrase || colls[0]?.phrase;

  const stage1Knowledge = polyWithExample
    ? `${word.word} 除了『${word.meaning}』，还常表示『${polyWithExample.meaning}』${polyWithExample.phrase ? `，如 ${polyWithExample.phrase}${polyWithExample.phraseZh ? `（${polyWithExample.phraseZh}）` : ""}` : ""}。`
    : stage1Phrase
      ? `${word.word}（${word.meaning}）高频搭配 ${stage1Phrase}${colls[0]?.zh ? `（${colls[0].zh}）` : ""}，结合整句语境理解更牢。`
      : guide?.collocation
        ? `${word.word} 常用于『${guide.collocation}』等真实语境中，注意动作与搭配对象。`
        : `${word.word} 在此句中表示『${word.meaning}』，请结合上下文自然译出。`;

  const stage1: EnToZhStage = {
    kind: "en-to-zh",
    sentence: stage1Sentence,
    referenceZh: stage1RefZh,
    keyTerms: extractChineseKeyTerms(stage1Meaning, stage1RefZh),
    knowledgePoint: stage1Knowledge,
    missHint: `注意 ${word.word} 在本句中的语境义是『${stage1Meaning}』${stage1Phrase ? `（常见搭配：${stage1Phrase}）` : ""}。`,
  };

  // Stage 2: Situational response / contextual usage selection using a fresh example if possible
  const supplements = companionSupplements(word.id, stage1Sentence);
  const stage2Sentence =
    (stage1Sentence !== word.context.trim() ? word.context.trim() : undefined) ||
    supplements[0]?.en?.trim() ||
    dictExamples?.find((ex) => ex.en?.trim() && ex.zh?.trim() && ex.en.trim() !== stage1Sentence)?.en?.trim() ||
    word.context.trim();
  const stage2Zh =
    (stage2Sentence === word.context.trim() ? word.contextZh?.trim() : undefined) ||
    supplements.find((s) => s.en.trim() === stage2Sentence)?.zh?.trim() ||
    dictExamples?.find((ex) => ex.en?.trim() === stage2Sentence)?.zh?.trim() ||
    word.meaning;
  const stage2Sense = contextSense(word.id, stage2Sentence)?.meaning || word.meaning;

  const distractor1 = `Let's ignore the ${word.word} completely and walk away without checking.`;
  const distractor2 = `Nothing here has anything to do with ${stage1Phrase ? stage1Phrase : word.word} at all.`;

  const stage2Options = deterministicOrder<DialogueOption>(
    [
      {
        text: stage2Sentence,
        correct: true,
        feedback: `准确地道！这句自然用上了 ${word.word}（${stage2Sense}）的真实语境表达。`,
      },
      {
        text: distractor1,
        correct: false,
        feedback: `语义与你要表达的『${stage2Zh}』不符，且搭配生硬。`,
      },
      {
        text: distractor2,
        correct: false,
        feedback: `这句否定了整个语境，没有传达『${stage2Sense}』的含义。`,
      },
    ],
    `${word.id}:synth-dialogue`,
  );

  const stage2: DialogueStage = {
    kind: "dialogue",
    speaker: "语境伙伴",
    speakerLine: `Could you put "${word.word}" into a natural English sentence for this situation?`,
    intentZh: `你想在真实语境中表达「${stage2Zh}」，哪一句最自然准确？`,
    knowledgePoint: colls[0]
      ? `${word.word} 高频搭配：${colls.map((c) => (c.zh ? `${c.phrase}（${c.zh}）` : c.phrase)).join(" / ")}。`
      : `${word.word} 在此语境中表示『${stage2Sense}』，注意句中词块搭配。`,
    options: stage2Options,
  };

  // Stage 3: Word-by-word Chinese-to-English slot filling
  const slotPick = pickConciseSlotSentence(word, dictExamples, stage1Sentence);
  const stage3: ZhToEnSlotsStage = {
    kind: "zh-to-en-slots",
    zhPrompt: slotPick.zh,
    targetEn: slotPick.en,
    knowledgePoint: slotPick.knowledgePoint,
  };

  return {
    wordId: word.id,
    word: word.word,
    phonetic: word.phonetic,
    briefMeaning,
    source: "synthesized",
    stages: [stage1, stage2, stage3],
  };
}

/**
 * Generates a fresh custom 3-stage ClingAI lesson on demand via BYOK AI (DeepSeek / SiliconFlow / Ollama).
 */
export async function generateLiveAiLesson(
  word: WordItem,
  dictExamples?: readonly DictExample[],
  signal?: AbortSignal,
): Promise<AiCourseLesson> {
  const senses = otherCommonSenses(word, dictExamples, 3).map((s) => `${s.posZh}：${s.meaning}`);
  const generated: ByokGeneratedAiLesson = await requestByokAiCourseLesson(
    {
      word: word.word,
      meaning: word.meaning,
      pos: word.partOfSpeech,
      otherSenses: senses,
    },
    signal,
  );
  return {
    wordId: word.id,
    word: word.word,
    phonetic: word.phonetic,
    briefMeaning: generated.briefMeaning,
    source: "ai",
    stages: [
      { kind: "en-to-zh", ...generated.enToZh },
      {
        kind: "dialogue",
        ...generated.dialogue,
        options: deterministicOrder(generated.dialogue.options, `${word.id}:live:${Date.now()}`),
      },
      { kind: "zh-to-en-slots", ...generated.zhToEn },
    ],
  };
}
