import { fnv1a32 } from "./official-catalog.ts";
import type { WordItem } from "./study-data.ts";

export type StudyExerciseMode = "context" | "cloze" | "zh-to-en" | "listen" | "flash" | "spell";

export const STUDY_MODE_STORAGE_KEY = "lexi-study-exercise-mode-v1";
export const REQUEUE_STORAGE_KEY = "lexi-study-requeue-v1";

export const STUDY_EXERCISE_MODES: readonly { id: StudyExerciseMode; label: string; hint: string }[] = [
  { id: "context", label: "看句选义", hint: "结合例句语境选择最匹配的中文释义" },
  { id: "cloze", label: "例句填空", hint: "根据挖空例句上下文选出正确英文单词" },
  { id: "zh-to-en", label: "看中选英", hint: "看中文释义反向匹配对应英文单词" },
  { id: "listen", label: "听音辨义", hint: "先听单词发音再辨别中文释义" },
  { id: "flash", label: "极速刷词", hint: "快速自评掌握程度，极速推进刷词节奏" },
  { id: "spell", label: "拼写填空", hint: "结合挖空例句与中文释义，键盘拼写目标英文单词" },
];

const FALLBACK_DISTRACTORS: readonly string[] = [
  "consider",
  "provide",
  "develop",
  "support",
  "maintain",
  "create",
  "explain",
  "reduce",
  "connect",
  "predict",
  "arrange",
  "improve",
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function maskWordInSentence(sentence: string, targetWord: string): { masked: string; matched: boolean } {
  const clean = targetWord.trim();
  if (!sentence || !clean) {
    return { masked: sentence, matched: false };
  }

  const escaped = escapeRegex(clean);
  const forms: string[] = [];

  if (/[A-Za-z]{2,}$/.test(clean)) {
    forms.push(clean.length >= 3 ? `${escaped}(?:s|es|ed|d|ing)` : `${escaped}(?:s|es|ed|ing)`);
    if (clean.length >= 3 && /y$/i.test(clean)) {
      forms.push(`${escapeRegex(clean.slice(0, -1))}i(?:es|ed)`);
    }
    if (clean.length >= 3 && /e$/i.test(clean)) {
      forms.push(`${escapeRegex(clean.slice(0, -1))}(?:ing|ed)`);
    }
  }
  forms.push(escaped);

  // The noun “haven” is not the beginning of “haven't”. Keep genuine
  // contractions such as “can't” available for the modal verb “can”.
  const end = clean.toLowerCase() === "haven" ? "(?!['’]t\\b)" : "";
  const pattern = new RegExp(`(?<!\\w)(?:${forms.join("|")})(?!\\w)${end}`, "gi");
  let matched = false;
  const masked = sentence.replace(pattern, () => {
    matched = true;
    return "______";
  });

  return matched ? { masked, matched: true } : { masked: sentence, matched: false };
}

// The catalog also stores legacy "Word: ..." and "English definition of ..."
// strings in context. Only a real example can be used as a gap sentence.
export function studyCue(word?: Pick<WordItem, "word" | "context" | "hasExample" | "enDef">) {
  const sentence = word && word.hasExample !== false ? word.context.trim() : "";
  const gap = sentence && word ? maskWordInSentence(sentence, word.word) : null;
  // Keep an unpunctuated "a" as it may be the article, not a POS label.
  const definition = sentence ? "" : word?.enDef?.split(/\r?\n/, 1)[0].trim()
    .replace(/^(?:[anrsv]\.|[nrsv])\s+/, "") ?? "";
  const revealsWord = definition && word && (definition.toLowerCase().includes(word.word.toLowerCase())
    || maskWordInSentence(definition, word.word).matched);
  return {
    sentence,
    definition,
    cloze: gap?.matched ? gap.masked : "",
    spellingDefinition: revealsWord ? "" : definition,
  };
}

function nextXorShift32(state: number): number {
  let x = state || 0x811c9dc5;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  return x >>> 0;
}

function pickFromCandidates(
  candidates: readonly string[],
  needed: number,
  seed: number,
  chosenLower: Set<string>,
): { picked: string[]; seed: number } {
  if (needed <= 0) return { picked: [], seed };
  const available = candidates.filter((item) => !chosenLower.has(item.toLowerCase()));
  if (available.length <= needed) {
    for (const item of available) chosenLower.add(item.toLowerCase());
    return { picked: available, seed };
  }

  const copy = [...available];
  const picked: string[] = [];
  let state = seed || 0x811c9dc5;
  for (let i = 0; i < needed && copy.length > 0; i++) {
    state = nextXorShift32(state);
    const idx = state % copy.length;
    const [selected] = copy.splice(idx, 1);
    chosenLower.add(selected.toLowerCase());
    picked.push(selected);
  }
  return { picked, seed: state };
}

export function buildEnglishOptions(
  word: WordItem,
  pool: WordItem[],
): { label: string; choiceIndex: number; isAnswer: boolean }[] {
  const answerText = word.word.trim() || word.word;
  const answerLower = answerText.toLowerCase();
  const targetPos = (word.partOfSpeech ?? "").trim().toLowerCase();
  const answerIndex =
    Number.isInteger(word.answerIndex) && word.answerIndex >= 0 && word.answerIndex < 4 ? word.answerIndex : 0;

  const samePos: string[] = [];
  const otherPos: string[] = [];
  const seen = new Set<string>([answerLower]);

  for (const item of pool) {
    const candidate = (item.word ?? "").trim();
    if (!candidate) continue;
    const lower = candidate.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    const itemPos = (item.partOfSpeech ?? "").trim().toLowerCase();
    if (targetPos && itemPos === targetPos) {
      samePos.push(candidate);
    } else {
      otherPos.push(candidate);
    }
  }

  const chosenLower = new Set<string>([answerLower]);
  const distractors: string[] = [];
  let seed = fnv1a32(word.id) || 0x811c9dc5;

  const fromSame = pickFromCandidates(samePos, 3, seed, chosenLower);
  distractors.push(...fromSame.picked);
  seed = nextXorShift32(fromSame.seed ^ 0x9e3779b9);

  if (distractors.length < 3) {
    const fromOther = pickFromCandidates(otherPos, 3 - distractors.length, seed, chosenLower);
    distractors.push(...fromOther.picked);
    seed = nextXorShift32(fromOther.seed ^ 0x85ebca6b);
  }

  if (distractors.length < 3) {
    const fromFallback = pickFromCandidates(FALLBACK_DISTRACTORS, 3 - distractors.length, seed, chosenLower);
    distractors.push(...fromFallback.picked);
  }

  const remainingIndices = [0, 1, 2, 3].filter((idx) => idx !== answerIndex);
  const slots: { label: string; choiceIndex: number; isAnswer: boolean }[] = new Array(4);
  slots[answerIndex] = { label: answerText, choiceIndex: answerIndex, isAnswer: true };
  for (let i = 0; i < 3; i++) {
    const ci = remainingIndices[i];
    slots[ci] = { label: distractors[i], choiceIndex: ci, isAnswer: false };
  }

  let optSeed = fnv1a32(`${word.id}:opts`) || 0x811c9dc5;
  const ordered = [...slots];
  for (let i = ordered.length - 1; i > 0; i--) {
    optSeed = nextXorShift32(optSeed);
    const j = optSeed % (i + 1);
    [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
  }
  return ordered;
}

export function insertRequeueItem<T extends { word: WordItem; isRetry?: boolean }>(
  queue: T[],
  currentIndex: number,
  word: WordItem,
  maxTotalRetriesForWord = 1,
  interveningCards: 2 | 4 = 2,
): T[] {
  const existingRetries = queue.filter((item) => item.word.id === word.id && item.isRetry === true).length;
  if (existingRetries >= maxTotalRetriesForWord) {
    return [...queue];
  }
  const insertAt = Math.max(0, Math.min(queue.length, currentIndex + 1 + interveningCards));
  return [...queue.slice(0, insertAt), { word, isRetry: true } as T, ...queue.slice(insertAt)];
}

/** Normalizes keyboard spelling input by straightening apostrophes, trimming, collapsing spaces, and lowercasing. */
export function normalizeSpellInput(raw: string): string {
  return raw.replace(/[’‘]/g, "'").trim().replace(/\s+/g, " ").toLowerCase();
}

/** Returns true when normalized non-empty input matches the normalized target word. */
export function isSpellMatch(input: string, target: string): boolean {
  const normalizedInput = normalizeSpellInput(input);
  const normalizedTarget = normalizeSpellInput(target);
  return normalizedInput !== "" && normalizedInput === normalizedTarget;
}

/** Builds a spaced spelling hint revealing the first `revealedCount` letters and preserving hyphens/apostrophes/spaces. */
export function buildSpellHint(target: string, revealedCount: number): string {
  const cleaned = target.replace(/[’‘]/g, "'").trim().replace(/\s+/g, " ");
  if (!cleaned) return "";

  let letterCount = 0;
  for (const ch of cleaned) {
    if (/[a-zA-Z]/.test(ch)) letterCount++;
  }

  const rawCount = Number.isNaN(revealedCount) ? 0 : Math.floor(revealedCount);
  const clamped = Math.max(0, Math.min(letterCount, rawCount));

  let seenLetters = 0;
  return cleaned
    .split(" ")
    .map((segment) => {
      const tokens: string[] = [];
      for (const ch of segment) {
        if (/[a-zA-Z]/.test(ch)) {
          tokens.push(seenLetters < clamped ? ch : "_");
          seenLetters++;
        } else {
          tokens.push(ch);
        }
      }
      return tokens.join(" ");
    })
    .join("   ");
}
