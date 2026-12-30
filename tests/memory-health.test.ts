import assert from "node:assert/strict";
import test from "node:test";
import {
  analyzeMemoryHealth,
  buildForgettingCurve,
  effectiveStabilityDays,
  predictedThresholdDay,
  wordRetrievability,
} from "../lib/memory-health.ts";
import { createProgress, type WordProgress } from "../lib/study-engine.ts";

const NOW = new Date("2026-12-19T12:00:00.000Z");
const DAY = 86_400_000;

function rec(overrides: Partial<WordProgress>): WordProgress {
  return {
    attempts: 1,
    correct: 1,
    stage: 1,
    dueAt: new Date(NOW.getTime() + DAY).toISOString(),
    lastAnsweredAt: NOW.toISOString(),
    mistaken: false,
    ...overrides,
  };
}

test("effectiveStabilityDays uses explicit stability or legacy stage fallback", () => {
  assert.equal(effectiveStabilityDays(rec({ stability: 12.5, stage: 1 })), 12.5);
  assert.equal(effectiveStabilityDays(rec({ stage: 0 })), 0.5);
  assert.equal(effectiveStabilityDays(rec({ stage: 2 })), 3);
  assert.equal(effectiveStabilityDays(rec({ stage: 5 })), 30);
});

test("wordRetrievability matches exponential decay at t=0, t=S, and handles edge timestamps", () => {
  assert.equal(wordRetrievability(rec({ stability: 5 }), NOW), 1);
  const atS = wordRetrievability(
    rec({ stability: 5, lastAnsweredAt: new Date(NOW.getTime() - 5 * DAY).toISOString() }),
    NOW,
  );
  assert.ok(Math.abs(atS - 0.9) < 0.001, `Expected ~0.9 at t=S, got ${atS}`);
  const overdue = wordRetrievability(
    rec({ stability: 2, lastAnsweredAt: new Date(NOW.getTime() - 20 * DAY).toISOString() }),
    NOW,
  );
  assert.ok(overdue > 0 && overdue < atS);
  assert.equal(
    wordRetrievability(rec({ stability: 5, lastAnsweredAt: new Date(NOW.getTime() + DAY).toISOString() }), NOW),
    1,
  );
  assert.equal(wordRetrievability(rec({ stability: 5, lastAnsweredAt: "invalid" }), NOW), 1);
});

test("analyzeMemoryHealth handles empty progress and classifies all 4 tiers accurately", () => {
  const empty = analyzeMemoryHealth(createProgress(), NOW);
  assert.equal(empty.totalLearned, 0);
  assert.equal(empty.averageRetrievability, null);
  assert.equal(empty.medianStabilityDays, 0);
  assert.equal(empty.curveStabilityDays, 3);
  assert.equal(empty.isSampleCurve, true);
  assert.deepEqual(
    empty.tiers.map((t) => t.count),
    [0, 0, 0, 0],
  );

  const progress = createProgress();
  progress.words = {
    "dict-fragile-mistake": rec({ mistaken: true, stability: 2, dueAt: new Date(NOW.getTime() - DAY).toISOString() }),
    "dict-fragile-decay": rec({
      mistaken: false,
      stability: 2,
      lastAnsweredAt: new Date(NOW.getTime() - 10 * DAY).toISOString(),
      dueAt: new Date(NOW.getTime() - DAY).toISOString(),
    }),
    "dict-learning": rec({ stability: 2 }),
    "dict-consolidating": rec({ stability: 8 }),
    "dict-mastered": rec({ stability: 24 }),
  };

  const report = analyzeMemoryHealth(progress, NOW);
  assert.equal(report.totalLearned, 5);
  assert.equal(report.isSampleCurve, false);
  assert.equal(report.fragileCount, 2);
  assert.equal(report.mistakenCount, 1);
  assert.equal(report.overdueCount, 2);
  assert.equal(report.medianStabilityDays, 2);
  const byId = Object.fromEntries(report.tiers.map((t) => [t.id, t]));
  assert.equal(byId.fragile.count, 2);
  assert.equal(byId.learning.count, 1);
  assert.equal(byId.consolidating.count, 1);
  assert.equal(byId.mastered.count, 1);
  assert.equal(
    report.tiers.reduce((sum, t) => sum + t.count, 0),
    report.totalLearned,
  );
  // Lowest retrievability word comes first overall and inside fragile tier
  assert.equal(report.words[0].id, "dict-fragile-decay");
  assert.equal(byId.fragile.wordIds[0], "dict-fragile-decay");
});

test("buildForgettingCurve is monotonically non-increasing and predictedThresholdDay orders 95 < 90 < 85", () => {
  const curve = buildForgettingCurve(6, 30);
  assert.equal(curve.length, 31);
  assert.equal(curve[0].day, 0);
  assert.equal(curve[0].retention, 100);
  assert.equal(curve[30].day, 30);
  for (let i = 1; i < curve.length; i++) {
    assert.ok(curve[i].retention <= curve[i - 1].retention);
  }

  const d95 = predictedThresholdDay(10, 95);
  const d90 = predictedThresholdDay(10, 90);
  const d85 = predictedThresholdDay(10, 85);
  assert.equal(d90, 10);
  assert.ok(d95 < d90 && d90 < d85, `Expected ${d95} < ${d90} < ${d85}`);
});
