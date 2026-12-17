import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { applyAnswer, computeAdaptiveReview, createProgress, normalizeProgress } from "../lib/study-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

test("computeAdaptiveReview orders intervals as again < hard < good < easy and clamps bounds", () => {
  const now = new Date("2026-12-17T08:00:00Z");
  const prior = {
    attempts: 2,
    correct: 2,
    stage: 1,
    stability: 3,
    difficulty: 5,
    dueAt: now.toISOString(),
    lastAnsweredAt: "2026-12-14T08:00:00Z",
    mistaken: false,
  };

  const again = computeAdaptiveReview(prior, false, now, "again");
  const hard = computeAdaptiveReview(prior, true, now, "hard");
  const good = computeAdaptiveReview(prior, true, now, "good");
  const easy = computeAdaptiveReview(prior, true, now, "easy");

  assert.equal(again.mistaken, true);
  assert.equal(hard.mistaken, false);
  assert.equal(good.mistaken, false);
  assert.equal(easy.mistaken, false);

  assert.ok(Date.parse(again.dueAt) < Date.parse(hard.dueAt));
  assert.ok(Date.parse(hard.dueAt) <= Date.parse(good.dueAt));
  assert.ok(Date.parse(good.dueAt) < Date.parse(easy.dueAt));
  assert.ok(easy.stability > good.stability);
  assert.ok(easy.difficulty < good.difficulty);
  assert.ok(again.difficulty > good.difficulty);
  assert.ok(again.difficulty >= 1 && again.difficulty <= 10);
});

test("normalizeProgress upgrades legacy v2 word records without stability/difficulty cleanly", async () => {
  const tpl = await readFile(join(process.cwd(), "public/templates/wordbook-template.csv"), "utf8");
  const book = makeImportedBook("自适应测试词书", "模板", previewWordbook(tpl).words, "2026-12-01T00:00:00.000Z");
  const wordId = book.wordIds[0];

  const legacy = {
    version: 2,
    dailyGoal: 10,
    activeWordbook: "daily",
    customBooks: [book],
    words: {
      [wordId]: {
        attempts: 3,
        correct: 3,
        stage: 2,
        dueAt: "2026-12-20T00:00:00.000Z",
        lastAnsweredAt: "2026-12-16T00:00:00.000Z",
        mistaken: false,
      },
      "dict-allocate": {
        attempts: 1,
        correct: 0,
        stage: 0,
        dueAt: "2026-12-17T01:00:00.000Z",
        lastAnsweredAt: "2026-12-17T00:50:00.000Z",
        mistaken: true,
      },
    },
    activity: {
      "2026-12-16": [wordId],
    },
  };

  const normalized = normalizeProgress(legacy, new Date("2026-12-17T08:00:00.000Z"));
  assert.equal(normalized.activeWordbook, "official-cet4");
  assert.ok(normalized.words[wordId]);
  assert.ok(normalized.words["dict-allocate"]);

  const afterEasy = applyAnswer(normalized, wordId, true, new Date("2026-12-20T08:00:00.000Z"), "2026-12-20", "easy");
  assert.equal(afterEasy.words[wordId].rating, "easy");
  assert.ok((afterEasy.words[wordId].stability ?? 0) > 2);

  const fresh = createProgress();
  assert.equal(fresh.dailyGoal, 15);
  assert.equal(fresh.activeWordbook, "official-cet4");
});
