import type { StudyProgress, WordProgress } from "./study-engine.ts";
import { reviewExclusions, type QueueDeckOption } from "./study-planner.ts";

export const MEMORY_TIERS = ["fragile", "learning", "consolidating", "mastered"] as const;

export type MemoryTierId = (typeof MEMORY_TIERS)[number];

export type MemoryWordSnapshot = {
  id: string;
  tier: MemoryTierId;
  stabilityDays: number;
  retrievability: number;
  mistaken: boolean;
  dueAt: string;
};

export type MemoryTierSummary = {
  id: MemoryTierId;
  label: string;
  description: string;
  count: number;
  percent: number;
  wordIds: string[];
};

export type MemoryHealthReport = {
  totalLearned: number;
  averageRetrievability: number | null;
  medianStabilityDays: number;
  curveStabilityDays: number;
  isSampleCurve: boolean;
  fragileCount: number;
  mistakenCount: number;
  overdueCount: number;
  tiers: MemoryTierSummary[];
  words: MemoryWordSnapshot[];
};

export type CurvePoint = {
  day: number;
  retention: number;
};

const DAY_MS = 86_400_000;
const LEGACY_REVIEW_DAYS = [0, 1, 3, 7, 14, 30];

const TIER_META: Record<MemoryTierId, { label: string; description: string }> = {
  fragile: {
    label: "遗忘高危",
    description: "答错过或预估保持率低于 72%",
  },
  learning: {
    label: "初学强化",
    description: "稳定度不足 4 天，需近期重复提取",
  },
  consolidating: {
    label: "巩固加深",
    description: "稳定度 4–14 天，正在转为长期记忆",
  },
  mastered: {
    label: "长期稳固",
    description: "稳定度 15 天及以上，保持低频抽查",
  },
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function effectiveStabilityDays(record: WordProgress): number {
  if (typeof record.stability === "number" && Number.isFinite(record.stability) && record.stability > 0) {
    return record.stability;
  }
  const idx = clamp(Math.floor(record.stage), 0, LEGACY_REVIEW_DAYS.length - 1);
  return Math.max(0.5, LEGACY_REVIEW_DAYS[idx] || 0.5);
}

export function wordRetrievability(record: WordProgress, now: Date): number {
  const answeredAt = Date.parse(record.lastAnsweredAt);
  const rawElapsed = Number.isFinite(answeredAt) ? (now.getTime() - answeredAt) / DAY_MS : 0;
  const elapsedDays = Math.max(0, rawElapsed);
  const stability = Math.max(0.5, effectiveStabilityDays(record));
  const value = Math.exp(Math.log(0.9) * (elapsedDays / stability));
  return clamp(Number.isFinite(value) ? value : 0, 0, 1);
}

export function classifyMemoryTier(record: WordProgress, retrievability: number): MemoryTierId {
  if (record.mistaken || retrievability < 0.72) return "fragile";
  const stability = effectiveStabilityDays(record);
  if (stability < 4) return "learning";
  if (stability < 15) return "consolidating";
  return "mastered";
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const raw = sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return Math.round(raw * 10) / 10;
}

export function analyzeMemoryHealth(
  progress: StudyProgress,
  now: Date = new Date(),
  deck?: QueueDeckOption,
): MemoryHealthReport {
  const excluded = reviewExclusions(progress, deck);
  const entries = Object.entries(progress.words).filter(([id]) => !excluded.has(id));
  const nowMs = now.getTime();
  const words: MemoryWordSnapshot[] = [];
  const buckets: Record<MemoryTierId, MemoryWordSnapshot[]> = {
    fragile: [],
    learning: [],
    consolidating: [],
    mastered: [],
  };

  let totalRetrievability = 0;
  let mistakenCount = 0;
  let overdueCount = 0;
  const stabilities: number[] = [];

  for (const [id, record] of entries) {
    const stabilityDays = effectiveStabilityDays(record);
    const retrievability = wordRetrievability(record, now);
    const tier = classifyMemoryTier(record, retrievability);
    const snap: MemoryWordSnapshot = {
      id,
      tier,
      stabilityDays,
      retrievability,
      mistaken: record.mistaken === true,
      dueAt: record.dueAt,
    };
    words.push(snap);
    buckets[tier].push(snap);
    totalRetrievability += retrievability;
    stabilities.push(stabilityDays);
    if (record.mistaken) mistakenCount++;
    const dueMs = Date.parse(record.dueAt);
    if (Number.isFinite(dueMs) && dueMs <= nowMs) overdueCount++;
  }

  const compare = (a: MemoryWordSnapshot, b: MemoryWordSnapshot) =>
    a.retrievability - b.retrievability ||
    Number(b.mistaken) - Number(a.mistaken) ||
    a.id.localeCompare(b.id);

  words.sort(compare);
  for (const tier of MEMORY_TIERS) {
    buckets[tier].sort(compare);
  }

  const totalLearned = words.length;
  const averageRetrievability =
    totalLearned > 0 ? Math.round((totalRetrievability / totalLearned) * 100) : null;
  const medianStabilityDays = totalLearned > 0 ? median(stabilities) : 0;
  const isSampleCurve = totalLearned === 0;
  const curveStabilityDays = medianStabilityDays > 0 ? medianStabilityDays : 3;

  const tiers: MemoryTierSummary[] = MEMORY_TIERS.map((id) => {
    const count = buckets[id].length;
    return {
      id,
      label: TIER_META[id].label,
      description: TIER_META[id].description,
      count,
      percent: totalLearned > 0 ? Math.round((count / totalLearned) * 100) : 0,
      wordIds: buckets[id].map((item) => item.id),
    };
  });

  return {
    totalLearned,
    averageRetrievability,
    medianStabilityDays,
    curveStabilityDays,
    isSampleCurve,
    fragileCount: buckets.fragile.length,
    mistakenCount,
    overdueCount,
    tiers,
    words,
  };
}

export function buildForgettingCurve(stabilityDays: number, horizonDays = 30): CurvePoint[] {
  const safeS = Math.max(0.5, Number.isFinite(stabilityDays) ? stabilityDays : 3);
  const points: CurvePoint[] = [];
  for (let day = 0; day <= horizonDays; day++) {
    const raw = Math.exp(Math.log(0.9) * (day / safeS)) * 100;
    points.push({ day, retention: Math.round(raw * 10) / 10 });
  }
  return points;
}

export function predictedThresholdDay(stabilityDays: number, targetPercent: number): number {
  const safeS = Math.max(0.5, Number.isFinite(stabilityDays) ? stabilityDays : 3);
  const p = clamp(targetPercent, 10, 99) / 100;
  const raw = safeS * (Math.log(p) / Math.log(0.9));
  return Math.max(0.5, Math.round(raw * 10) / 10);
}
