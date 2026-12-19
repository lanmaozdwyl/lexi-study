import type { ReaderAnalysis, ReaderTokenStatus, ReaderWordInfo } from "./article-reader.ts";
import { learnerGuide, officialPos, quizGloss } from "./learner-gloss.ts";
import { fnv1a32 } from "./official-catalog.ts";
import type { SentencePrompt } from "./sentence-practice.ts";

export const ARTICLE_CLOZE_COUNT = 6;
export const MIN_ARTICLE_CLOZE_BLANKS = 3;
export const ARTICLE_SPEECH_RATES = [0.8, 1, 1.15] as const;

export type ArticleSpeechRate = (typeof ARTICLE_SPEECH_RATES)[number];

const FALLBACK_CLOZE_DISTRACTORS: readonly string[] = [
  "balance",
  "pattern",
  "process",
  "surface",
  "context",
  "concept",
  "feature",
  "network",
  "benefit",
  "element",
  "project",
  "measure",
  "control",
  "barrier",
  "support",
  "quality",
];

const ELIGIBLE_STATUS_RANK = new Map<ReaderTokenStatus, number>([
  ["mistaken", 0],
  ["in-book", 1],
  ["favorite", 2],
  ["new-dict", 3],
  ["learned", 4],
]);

export type ArticleClozeChoice = {
  lower: string;
  label: string;
};

export type ArticleClozeBlank = {
  id: string;
  index: number;
  paragraphIndex: number;
  tokenIndex: number;
  sentenceIndex: number;
  sentenceText: string;
  lower: string;
  surface: string;
  status: ReaderTokenStatus;
  wordId?: string;
  gloss: string;
  pos: string;
  choices: ArticleClozeChoice[];
};

export type ArticleClozeOutcome = "independent" | "assisted" | "missed";

export type ArticleClozeAnswer = {
  chosenLower: string;
  outcome: ArticleClozeOutcome;
};

export type ArticleClozeRound = {
  round: number;
  blanks: ArticleClozeBlank[];
  eligibleCount: number;
};

export type BuildArticleClozeOptions = {
  maxBlanks?: number;
  round?: number;
  onlyLowers?: ReadonlySet<string>;
  excludeLowers?: ReadonlySet<string>;
};

export type ArticleClozeSummary = {
  total: number;
  answered: number;
  complete: boolean;
  independent: number;
  assisted: number;
  missed: number;
  retryLowers: string[];
};

type TokenCandidate = {
  paragraphIndex: number;
  tokenIndex: number;
  sentenceIndex: number;
  sentenceText: string;
  lower: string;
  surface: string;
  info: ReaderWordInfo;
  rank: number;
  isSentenceInitial: boolean;
};

function resolveGloss(wordId: string | undefined, info: ReaderWordInfo): string {
  const guided = wordId ? learnerGuide(wordId)?.meaning : undefined;
  if (guided) return guided;
  const raw = info.hit?.shortZh ?? "";
  return quizGloss(raw) || raw;
}

function resolveCoarsePos(wordId: string | undefined, info: ReaderWordInfo): string {
  const guided = wordId ? learnerGuide(wordId)?.pos : undefined;
  if (guided) return guided;
  return officialPos("", info.hit?.shortZh ?? "");
}

function isTrivialInflection(a: string, b: string): boolean {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short === long) return true;
  if (long.startsWith(short)) {
    const suffix = long.slice(short.length);
    if (/^(?:s|es|ed|d|ing|er|ers|est|r|ly)$/.test(suffix)) return true;
  }
  if (short.length >= 4 && short.endsWith("e") && long.startsWith(short.slice(0, -1))) {
    const suffix = long.slice(short.length - 1);
    if (/^(?:ed|ing|er|ers|est)$/.test(suffix)) return true;
  }
  if (short.length >= 4 && short.endsWith("y") && long.startsWith(short.slice(0, -1))) {
    const suffix = long.slice(short.length - 1);
    if (/^(?:ies|ied|ier|iest)$/.test(suffix)) return true;
  }
  return false;
}

function deterministicShuffle<T>(items: readonly T[], seedInput: string): T[] {
  const out = [...items];
  let seed = fnv1a32(seedInput) || 1;
  for (let i = out.length - 1; i > 0; i--) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const j = (seed >>> 8) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function buildChoices(
  blankId: string,
  target: TokenCandidate,
  targetPos: string,
  pool: readonly ReaderWordInfo[],
  round: number,
): ArticleClozeChoice[] {
  const targetLower = target.lower;
  const targetWordId = target.info.wordId;
  const seen = new Set<string>([targetLower]);
  const rankedDistractors = pool
    .filter((cand) => {
      if (cand.status === "stop" || cand.status === "plain") return false;
      if (cand.lower.length < 4 || /\d/.test(cand.lower)) return false;
      if (cand.lower === targetLower) return false;
      if (targetWordId && cand.wordId && cand.wordId === targetWordId) return false;
      if (isTrivialInflection(cand.lower, targetLower)) return false;
      return true;
    })
    .map((cand) => {
      const candPos = resolveCoarsePos(cand.wordId, cand);
      const posMismatch = targetPos && candPos === targetPos ? 0 : 1;
      const lenMismatch = Math.abs(cand.lower.length - targetLower.length) <= 3 ? 0 : 1;
      const tie = fnv1a32(`${blankId}|${cand.lower}|${round}`);
      return { lower: cand.lower, posMismatch, lenMismatch, tie };
    })
    .sort((a, b) => a.posMismatch - b.posMismatch || a.lenMismatch - b.lenMismatch || a.tie - b.tie);

  const chosen: ArticleClozeChoice[] = [{ lower: targetLower, label: targetLower }];
  for (const cand of rankedDistractors) {
    if (chosen.length >= 4) break;
    if (seen.has(cand.lower)) continue;
    seen.add(cand.lower);
    chosen.push({ lower: cand.lower, label: cand.lower });
  }

  if (chosen.length < 4) {
    const fallbacks = [...FALLBACK_CLOZE_DISTRACTORS]
      .filter((word) => !seen.has(word) && !isTrivialInflection(word, targetLower))
      .map((word) => ({ word, tie: fnv1a32(`${blankId}|fb|${word}|${round}`) }))
      .sort((a, b) => a.tie - b.tie);
    for (const item of fallbacks) {
      if (chosen.length >= 4) break;
      if (seen.has(item.word)) continue;
      seen.add(item.word);
      chosen.push({ lower: item.word, label: item.word });
    }
  }

  return deterministicShuffle(chosen, `${blankId}|shuffle|${round}`);
}

export function buildArticleCloze(
  analysis: ReaderAnalysis,
  options: BuildArticleClozeOptions = {},
): ArticleClozeRound {
  const maxBlanks = options.maxBlanks ?? ARTICLE_CLOZE_COUNT;
  const round = options.round ?? 1;
  const onlyLowers = options.onlyLowers;
  const excludeLowers = options.excludeLowers;

  const byLower = new Map<string, TokenCandidate>();

  for (const paragraph of analysis.paragraphs) {
    for (let tokenIndex = 0; tokenIndex < paragraph.tokens.length; tokenIndex++) {
      const token = paragraph.tokens[tokenIndex];
      if (token.kind !== "word") continue;
      const lower = token.lower;
      const info = analysis.wordsByLower[lower];
      if (!info) continue;
      const rank = ELIGIBLE_STATUS_RANK.get(info.status);
      if (rank === undefined) continue;
      if (/\d/.test(token.text)) continue;

      if (onlyLowers) {
        if (!onlyLowers.has(lower)) continue;
      } else if (lower.length < 4) {
        continue;
      }

      const isSentenceInitial = /^[A-Z]/.test(token.text);
      const next: TokenCandidate = {
        paragraphIndex: paragraph.index,
        tokenIndex,
        sentenceIndex: token.sentenceIndex,
        sentenceText: token.sentenceText,
        lower,
        surface: token.text,
        info,
        rank,
        isSentenceInitial,
      };

      const existing = byLower.get(lower);
      if (!existing || (existing.isSentenceInitial && !next.isSentenceInitial)) {
        byLower.set(lower, next);
      }
    }
  }

  const allCandidates = [...byLower.values()];
  const eligibleCount = allCandidates.length;

  let selected: TokenCandidate[];
  if (onlyLowers) {
    selected = allCandidates;
  } else {
    const ranked = allCandidates
      .map((cand) => ({
        cand,
        singleOccurrence: cand.info.occurrences === 1 ? 0 : 1,
        excluded: excludeLowers?.has(cand.lower) ? 1 : 0,
        initial: cand.isSentenceInitial ? 1 : 0,
        tie: fnv1a32(`${cand.lower}|${round}`),
      }))
      .sort(
        (a, b) =>
          a.cand.rank - b.cand.rank ||
          a.singleOccurrence - b.singleOccurrence ||
          a.excluded - b.excluded ||
          a.initial - b.initial ||
          a.tie - b.tie,
      );

    selected = [];
    const usedIds = new Set<string>();
    const sentenceCounts = new Map<number, number>();

    const takeWithSentenceCap = (cap: number) => {
      for (const item of ranked) {
        if (selected.length >= maxBlanks) break;
        const c = item.cand;
        const key = `${c.paragraphIndex}:${c.tokenIndex}`;
        if (usedIds.has(key)) continue;
        const usedInSentence = sentenceCounts.get(c.sentenceIndex) ?? 0;
        if (usedInSentence >= cap) continue;
        usedIds.add(key);
        sentenceCounts.set(c.sentenceIndex, usedInSentence + 1);
        selected.push(c);
      }
    };

    takeWithSentenceCap(1);
    if (selected.length < maxBlanks) {
      takeWithSentenceCap(2);
    }

    if (selected.length < MIN_ARTICLE_CLOZE_BLANKS) {
      return { round, blanks: [], eligibleCount };
    }
  }

  selected.sort(
    (a, b) => a.paragraphIndex - b.paragraphIndex || a.tokenIndex - b.tokenIndex,
  );

  const blanks: ArticleClozeBlank[] = selected.map((cand, index) => {
    const id = `blank-${cand.paragraphIndex}-${cand.tokenIndex}`;
    const pos = resolveCoarsePos(cand.info.wordId, cand.info);
    return {
      id,
      index,
      paragraphIndex: cand.paragraphIndex,
      tokenIndex: cand.tokenIndex,
      sentenceIndex: cand.sentenceIndex,
      sentenceText: cand.sentenceText,
      lower: cand.lower,
      surface: cand.surface,
      status: cand.info.status,
      wordId: cand.info.wordId,
      gloss: resolveGloss(cand.info.wordId, cand.info),
      pos,
      choices: buildChoices(id, cand, pos, analysis.orderedWords, round),
    };
  });

  return { round, blanks, eligibleCount };
}

export function evaluateClozeChoice(
  blank: ArticleClozeBlank,
  chosenLower: string,
  hinted: boolean,
): ArticleClozeAnswer {
  const normalized = chosenLower.trim().toLowerCase();
  if (normalized === blank.lower) {
    return { chosenLower: normalized, outcome: hinted ? "assisted" : "independent" };
  }
  return { chosenLower: normalized, outcome: "missed" };
}

export function articleClozeSummary(
  blanks: readonly ArticleClozeBlank[],
  answers: Readonly<Record<string, ArticleClozeAnswer>>,
): ArticleClozeSummary {
  let answered = 0;
  let independent = 0;
  let assisted = 0;
  let missed = 0;
  const retrySet = new Set<string>();

  for (const blank of blanks) {
    const answer = answers[blank.id];
    if (!answer) continue;
    answered++;
    if (answer.outcome === "independent") {
      independent++;
    } else if (answer.outcome === "assisted") {
      assisted++;
      retrySet.add(blank.lower);
    } else {
      missed++;
      retrySet.add(blank.lower);
    }
  }

  return {
    total: blanks.length,
    answered,
    complete: blanks.length > 0 && answered === blanks.length,
    independent,
    assisted,
    missed,
    retryLowers: [...retrySet],
  };
}

export function articleSentencePrompt(
  sentence: string,
  targetWord: string,
  meaning: string,
): SentencePrompt {
  return {
    en: sentence.trim(),
    target: targetWord,
    meaning,
  };
}
