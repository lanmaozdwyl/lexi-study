import { OFFICIAL_BOOKS, officialBookMeta, type OfficialBookMeta } from "./official-catalog.ts";

export const VOCAB_TEST_LENGTH = 30;
export const VOCAB_TEST_START_BAND = 3;

export type VocabPoolWord = {
  id: string;
  word: string;
  phonetic: string;
  pos: string;
  meaning: string;
  distractors: string[];
};

export type VocabPoolBand = {
  band: number;
  minRank: number;
  maxRank: number;
  words: VocabPoolWord[];
};

export type VocabTestPool = {
  bands: VocabPoolBand[];
};

export type VocabQuestion = {
  word: VocabPoolWord;
  band: number;
  choices: string[];
  answerIndex: number;
};

export type VocabAnswer = {
  band: number;
  wordId: string;
  word: string;
  meaning?: string;
  phonetic?: string;
  pos?: string;
  correct: boolean;
  unknown?: boolean;
};

export type VocabBlindSpot = {
  wordId: string;
  word: string;
  meaning: string;
  phonetic: string;
  pos: string;
  band: number;
  unknown: boolean;
};

export type VocabTestHistoryEntry = {
  at: string;
  estimatedVocab: number;
  levelLabel: string;
  recommendedBookId: string;
  recommendedBookName: string;
  blindSpotCount: number;
};

export const VOCAB_HISTORY_KEY = "lexi-vocab-test-history-v1";
const VOCAB_HISTORY_MAX = 10;

export type ExamCoverage = {
  bookId: string;
  name: string;
  stageLabel: string;
  targetVocab: number;
  coveragePercent: number;
};

export type VocabTestResult = {
  estimatedVocab: number;
  correctCount: number;
  unknownCount: number;
  totalCount: number;
  abilityBand: number;
  levelLabel: string;
  recommendedBook: OfficialBookMeta;
  coverages: ExamCoverage[];
};

const EXAM_TARGETS: readonly { bookId: string; targetVocab: number }[] = [
  { bookId: "official-zk", targetVocab: 1600 },
  { bookId: "official-gk", targetVocab: 3500 },
  { bookId: "official-cet4", targetVocab: 4500 },
  { bookId: "official-ky", targetVocab: 5500 },
  { bookId: "official-cet6", targetVocab: 6200 },
  { bookId: "official-ielts", targetVocab: 7500 },
  { bookId: "official-toefl", targetVocab: 9200 },
  { bookId: "official-gre", targetVocab: 13000 },
];

export function nextAdaptiveBand(currentBand: number, correct: boolean, answeredCount: number): number {
  const step = answeredCount <= 6 ? 2 : 1;
  return correct ? Math.min(9, currentBand + step) : Math.max(0, currentBand - step);
}

export function pickNextQuestion(
  pool: VocabTestPool,
  targetBand: number,
  usedWordIds: Set<string>,
  rng: () => number = Math.random,
): VocabQuestion | null {
  const clampedBand = Math.max(0, Math.min(pool.bands.length - 1, targetBand));
  const candidateBands = [clampedBand];
  for (let delta = 1; delta < pool.bands.length; delta++) {
    if (clampedBand + delta < pool.bands.length) candidateBands.push(clampedBand + delta);
    if (clampedBand - delta >= 0) candidateBands.push(clampedBand - delta);
  }

  for (const bandIndex of candidateBands) {
    const band = pool.bands[bandIndex];
    if (!band) continue;
    const available = band.words.filter((w) => !usedWordIds.has(w.id));
    if (!available.length) continue;
    const chosen = available[Math.floor(rng() * available.length) % available.length];
    const items = [
      { text: chosen.meaning, isAnswer: true },
      ...chosen.distractors.slice(0, 3).map((text) => ({ text, isAnswer: false })),
    ];
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1)) % (i + 1);
      const tmp = items[i];
      items[i] = items[j];
      items[j] = tmp;
    }
    return {
      word: chosen,
      band: band.band,
      choices: items.map((item) => item.text),
      answerIndex: items.findIndex((item) => item.isAnswer),
    };
  }
  return null;
}

function logistic(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

function estimateAbilityTheta(answers: VocabAnswer[]): number {
  if (!answers.length) return 0;
  const correctCount = answers.filter((a) => a.correct).length;
  if (correctCount === 0) return -0.8;
  if (correctCount === answers.length && answers.every((a) => !a.unknown)) {
    const maxBand = Math.max(...answers.map((a) => a.band));
    return Math.min(10.2, maxBand + 1.2);
  }

  let bestTheta = 3.0;
  let bestLogLikelihood = -Infinity;
  for (let t = -0.5; t <= 10.5; t += 0.1) {
    let ll = -0.02 * (t - 4.0) * (t - 4.0); // gentle weakly-informative prior
    for (const ans of answers) {
      const baseP = logistic(1.05 * (t - ans.band));
      const p = ans.unknown ? baseP * 0.92 : 0.18 + 0.82 * baseP;
      const safeP = Math.max(0.01, Math.min(0.99, p));
      ll += ans.correct ? Math.log(safeP) : Math.log(1 - safeP);
    }
    if (ll > bestLogLikelihood) {
      bestLogLikelihood = ll;
      bestTheta = t;
    }
  }
  return bestTheta;
}

export function estimateVocabResult(answers: VocabAnswer[], pool?: VocabTestPool): VocabTestResult {
  const totalCount = answers.length;
  const correctCount = answers.filter((a) => a.correct).length;
  const unknownCount = answers.filter((a) => a.unknown).length;
  const theta = estimateAbilityTheta(answers);

  const bands = pool?.bands.length
    ? pool.bands
    : [
        { band: 0, minRank: 1, maxRank: 500 },
        { band: 1, minRank: 501, maxRank: 1200 },
        { band: 2, minRank: 1201, maxRank: 2200 },
        { band: 3, minRank: 2201, maxRank: 3500 },
        { band: 4, minRank: 3501, maxRank: 5200 },
        { band: 5, minRank: 5201, maxRank: 7500 },
        { band: 6, minRank: 7501, maxRank: 10500 },
        { band: 7, minRank: 10501, maxRank: 14500 },
        { band: 8, minRank: 14501, maxRank: 20000 },
        { band: 9, minRank: 20001, maxRank: 30000 },
      ];

  let rawExpected = 0;
  for (const band of bands) {
    const width = band.maxRank - band.minRank + 1;
    // Higher bands contribute progressively discounted core active vocabulary weight for EFL estimation
    const weight = band.band <= 5 ? 0.88 : band.band <= 7 ? 0.72 : 0.45;
    rawExpected += width * weight * logistic(0.95 * (theta - (band.band - 0.1)));
  }

  const estimatedVocab =
    correctCount === 0
      ? 350
      : Math.max(400, Math.min(16500, Math.round(rawExpected / 50) * 50));

  const coverages: ExamCoverage[] = EXAM_TARGETS.map(({ bookId, targetVocab }) => {
    const meta = officialBookMeta(bookId)!;
    const ratio = estimatedVocab / targetVocab;
    const coveragePercent = Math.max(
      4,
      Math.min(99, Math.round(logistic((ratio - 0.65) * 3.8) * 100)),
    );
    return {
      bookId,
      name: meta.name,
      stageLabel: meta.stageLabel,
      targetVocab,
      coveragePercent,
    };
  });

  let recommendedId = "official-gre";
  if (estimatedVocab < 1500) recommendedId = "official-zk";
  else if (estimatedVocab < 3200) recommendedId = "official-gk";
  else if (estimatedVocab < 4400) recommendedId = "official-cet4";
  else if (estimatedVocab < 5400) recommendedId = "official-cet6";
  else if (estimatedVocab < 6600) recommendedId = "official-ky";
  else if (estimatedVocab < 8200) recommendedId = "official-ielts";
  else if (estimatedVocab < 11000) recommendedId = "official-toefl";

  const recommendedBook = officialBookMeta(recommendedId) ?? OFFICIAL_BOOKS[2];
  const levelLabel =
    estimatedVocab < 1500
      ? "初中起步阶段"
      : estimatedVocab < 3200
        ? "高中基础阶段"
        : estimatedVocab < 4800
          ? "大学四级水平"
          : estimatedVocab < 6500
            ? "六级 / 考研水平"
            : estimatedVocab < 9000
              ? "雅思 / 托福进阶水平"
              : "学术与高阶思辨水平";

  return {
    estimatedVocab,
    correctCount,
    unknownCount,
    totalCount,
    abilityBand: Math.max(0, Math.min(9, Math.round(theta))),
    levelLabel,
    recommendedBook,
    coverages,
  };
}

export function extractBlindSpots(answers: VocabAnswer[], pool?: VocabTestPool): VocabBlindSpot[] {
  const poolIndex = new Map<string, { word: VocabPoolWord; band: number }>();
  if (pool) {
    for (const band of pool.bands) {
      for (const word of band.words) {
        poolIndex.set(word.id, { word, band: band.band });
      }
    }
  }

  const seen = new Set<string>();
  const spots: VocabBlindSpot[] = [];

  for (const ans of answers) {
    if (ans.correct && !ans.unknown) continue;
    if (seen.has(ans.wordId)) continue;
    seen.add(ans.wordId);

    const fromPool = poolIndex.get(ans.wordId);
    spots.push({
      wordId: ans.wordId,
      word: ans.word || fromPool?.word.word || "",
      meaning: ans.meaning || fromPool?.word.meaning || "",
      phonetic: ans.phonetic || fromPool?.word.phonetic || "",
      pos: ans.pos || fromPool?.word.pos || "",
      band: Number.isFinite(ans.band) ? ans.band : (fromPool?.band ?? 0),
      unknown: Boolean(ans.unknown),
    });
  }

  spots.sort((a, b) => a.band - b.band);
  return spots;
}

function isValidHistoryEntry(value: unknown): value is VocabTestHistoryEntry {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.at === "string" &&
    typeof item.estimatedVocab === "number" &&
    Number.isFinite(item.estimatedVocab) &&
    typeof item.levelLabel === "string" &&
    typeof item.recommendedBookId === "string" &&
    typeof item.recommendedBookName === "string" &&
    typeof item.blindSpotCount === "number" &&
    Number.isFinite(item.blindSpotCount)
  );
}

export function readVocabHistory(): VocabTestHistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(VOCAB_HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidHistoryEntry).slice(0, VOCAB_HISTORY_MAX);
  } catch {
    return [];
  }
}

export function saveVocabHistory(entry: VocabTestHistoryEntry): VocabTestHistoryEntry[] {
  const current = readVocabHistory();
  const next = [entry, ...current].slice(0, VOCAB_HISTORY_MAX);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(VOCAB_HISTORY_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event("lexi-vocab-history-change"));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }
  return next;
}
