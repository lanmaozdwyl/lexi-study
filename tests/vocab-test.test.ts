import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import {
  VOCAB_TEST_LENGTH,
  VOCAB_TEST_START_BAND,
  estimateVocabResult,
  nextAdaptiveBand,
  pickNextQuestion,
  type VocabAnswer,
  type VocabTestPool,
} from "../lib/vocab-test.ts";

async function loadPool(): Promise<VocabTestPool> {
  const raw = await readFile(join(process.cwd(), "public/dict/vocab-test-pool.json"), "utf8");
  return JSON.parse(raw) as VocabTestPool;
}

function simulateRun(pool: VocabTestPool, targetAccuracyByBand: (band: number) => boolean): VocabAnswer[] {
  let band = VOCAB_TEST_START_BAND;
  const used = new Set<string>();
  const answers: VocabAnswer[] = [];
  for (let i = 0; i < VOCAB_TEST_LENGTH; i++) {
    const q = pickNextQuestion(pool, band, used, () => 0.1);
    assert.ok(q, `question ${i} should exist`);
    used.add(q.word.id);
    assert.equal(q.choices.length, 4);
    assert.ok(q.answerIndex >= 0 && q.answerIndex < 4);
    const correct = targetAccuracyByBand(q.band);
    answers.push({
      band: q.band,
      wordId: q.word.id,
      word: q.word.word,
      correct,
      unknown: !correct,
    });
    band = nextAdaptiveBand(q.band, correct, answers.length);
  }
  return answers;
}

test("vocab-test-pool.json has 10 ascending bands with complete MCQ items", async () => {
  const pool = await loadPool();
  assert.equal(pool.bands.length, 10);
  for (let i = 0; i < 10; i++) {
    assert.equal(pool.bands[i].band, i);
    assert.ok(pool.bands[i].words.length >= 30);
    assert.equal(pool.bands[i].words[0].distractors.length, 3);
  }
});

test("adaptive stair-step vocab test orders low < mid < high learners and recommends matching books", async () => {
  const pool = await loadPool();

  const beginnerAns = simulateRun(pool, () => false);
  const midAns = simulateRun(pool, (b) => b <= 4);
  const advancedAns = simulateRun(pool, () => true);

  const low = estimateVocabResult(beginnerAns, pool);
  const mid = estimateVocabResult(midAns, pool);
  const high = estimateVocabResult(advancedAns, pool);

  assert.ok(low.estimatedVocab < 1200, `low=${low.estimatedVocab}`);
  assert.equal(low.recommendedBook.id, "official-zk");

  assert.ok(mid.estimatedVocab >= 3500 && mid.estimatedVocab <= 7500, `mid=${mid.estimatedVocab}`);
  assert.ok(mid.estimatedVocab > low.estimatedVocab && mid.estimatedVocab < high.estimatedVocab);

  assert.ok(high.estimatedVocab >= 11000, `high=${high.estimatedVocab}`);
  assert.equal(high.recommendedBook.id, "official-gre");

  assert.equal(mid.coverages.length, 8);
  assert.ok(mid.coverages[0].coveragePercent > mid.coverages[7].coveragePercent);
});
