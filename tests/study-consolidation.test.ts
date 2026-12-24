import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isCleanDictCollocation, wordCollocations } from "../lib/collocations.ts";
import { entryShardOf } from "../lib/official-catalog.ts";
import { buildOfficialBookWords, learnerEntry, type DictEntry } from "../lib/question-builder.ts";
import {
  buildConsolidationWord,
  CONSOLIDATION_PRESETS,
  CONSOLIDATION_STORAGE_KEY,
  consolidationMaxStage,
  consolidationModeForStage,
  consolidationStageBadge,
} from "../lib/study-consolidation.ts";
import type { WordItem } from "../lib/study-data.ts";
import { applyAnswer, createProgress, type ReviewRating } from "../lib/study-engine.ts";
import { recordCardAnswer, startStudyRound, studyRoundReducer as update } from "../lib/study-round.ts";

const read = (p: string) => JSON.parse(readFileSync(new URL("../" + p, import.meta.url), "utf8"));
const lookup = (id: string): DictEntry => read("public/dict/entries/" + entryShardOf(id) + ".json")[id];

function makeWord(name: string, context = `We can ${name} this task together.`): WordItem {
  return {
    id: "dict-" + name,
    word: name,
    phonetic: "/test/",
    partOfSpeech: "verb",
    meaning: `${name} 的释义`,
    context,
    contextZh: `${name} 的译文。`,
    prompt: "在语境中选择最匹配的含义：",
    choices: [`${name} 的释义`, "干扰A", "干扰B", "干扰C"],
    answerIndex: 0,
    explanation: "解析",
    unit: "Unit 1",
  };
}

test("wordCollocations filters noisy fragments and prioritizes curated bilingual collocations", () => {
  assert.equal(isCleanDictCollocation("address on", "address"), false);
  assert.equal(isCleanDictCollocation("minute of", "minute"), false);
  assert.equal(isCleanDictCollocation("chance to", "chance"), false);
  assert.equal(isCleanDictCollocation("situation like", "situation"), false);
  assert.equal(isCleanDictCollocation("make an effort", "effort"), true);
  assert.equal(isCleanDictCollocation("wait a minute", "minute"), true);

  const cet4 = buildOfficialBookWords(read("public/catalog/books/official-cet4.json"));
  const movement = cet4.find((w) => w.id === "dict-movement")!;
  const items = wordCollocations(movement, lookup("dict-movement").collocations, 3);
  assert.equal(items.length, 3);
  assert.ok(items.every((it) => it.source === "reviewed" && it.phrase.trim() && it.zh?.trim()));

  // Uncurated word still gets clean filtered dictionary collocations + cue without dangling prepositions
  const uncurated = makeWord("effort", "She made a great effort to finish early.");
  uncurated.id = "dict-custom-effort";
  const fallback = wordCollocations(uncurated, ["effort to", "make an effort", "effort of", "team effort"], 3);
  assert.deepEqual(fallback.map((x) => x.phrase), ["make an effort", "team effort"]);
});

test("consolidationMaxStage handles presets, spelling mode, single-word and mature review words", () => {
  assert.equal(CONSOLIDATION_STORAGE_KEY, "lexi-study-consolidation-v1");
  assert.deepEqual(CONSOLIDATION_PRESETS.map((p) => [p.id, p.maxStage]), [["deep", 3], ["standard", 2], ["off", 1]]);
  assert.equal(consolidationMaxStage("deep", { sessionMode: "learn", preferredMode: "context" }), 3);
  assert.equal(consolidationMaxStage("standard", { sessionMode: "learn", preferredMode: "flash" }), 2);
  assert.equal(consolidationMaxStage("off", { sessionMode: "learn", preferredMode: "context" }), 1);
  assert.equal(consolidationMaxStage("deep", { sessionMode: "learn", preferredMode: "spell" }), 1);
  assert.equal(consolidationMaxStage("deep", { sessionMode: "learn", preferredMode: "context", isSingleWord: true }), 1);
  assert.equal(consolidationMaxStage("deep", { sessionMode: "review", preferredMode: "context", priorStability: 12 }), 1);
  assert.equal(consolidationMaxStage("deep", { sessionMode: "review", preferredMode: "context", priorStability: 12, priorMistaken: true }), 3);
  assert.equal(consolidationMaxStage("deep", { sessionMode: "learn", preferredMode: "cloze" }), 2);
});

test("buildConsolidationWord picks fresh same-sense companion supplements for stage 2 and stage 3", () => {
  const cet4 = buildOfficialBookWords(read("public/catalog/books/official-cet4.json"));
  const slice = cet4.find((w) => w.id === "dict-slice")!;
  const dictEx = learnerEntry(lookup("dict-slice")).examples;
  const stage2 = buildConsolidationWord(slice, 2, dictEx);
  assert.equal(stage2.isFreshSentence, true);
  assert.notEqual(stage2.word.context, slice.context);
  assert.equal(stage2.word.meaning, slice.meaning);
  const stage3 = buildConsolidationWord(slice, 3, dictEx, [stage2.word.context]);
  assert.equal(stage3.isFreshSentence, true);
  assert.notEqual(stage3.word.context, slice.context);
  assert.notEqual(stage3.word.context, stage2.word.context);
  assert.equal(consolidationModeForStage(2, "context", stage2.word), "cloze");
  assert.equal(consolidationModeForStage(3, "context", stage3.word), "spell");
  assert.equal(consolidationStageBadge(2, 3, "cloze", true), "巩固 2/3 · 换句填空");
  assert.equal(consolidationStageBadge(3, 3, "spell", true), "巩固 3/3 · 拼写输出");
});

test("3-stage consolidation advances recognized words from stage 1 -> 2 -> 3 without double-counting SRS", () => {
  const a = makeWord("alpha"), b = makeWord("beta"), c = makeWord("gamma"), d = makeWord("delta");
  let progress = createProgress();
  let writes = 0;
  const now = new Date("2026-12-23T12:00:00Z");
  const record = (wordId: string, choiceIndex: number, rating: ReviewRating) => {
    writes++;
    progress = applyAnswer(progress, wordId, choiceIndex === 0, now, "2026-12-23", rating);
    return progress.words[wordId];
  };

  let round = startStudyRound([a, b, c, d]);
  // Stage 1 on alpha (recognized -> schedules Stage 2 cloze at index 4)
  const stage2Word = { ...a, context: "They tested alpha in a fresh trial." };
  const ans1 = recordCardAnswer(round.queue[0], 0, "good", record);
  round = update(round, {
    type: "answer",
    answer: ans1,
    requeue: true,
    consolidation: { maxStage: 3, nextWord: stage2Word, nextMode: "cloze", freshContext: true },
  });
  assert.equal(writes, 1);
  assert.equal(round.answers.length, 1);
  assert.equal(round.queue.length, 5);
  assert.equal(round.queue[4].word.id, a.id);
  assert.equal(round.queue[4].consolidationStage, 2);
  assert.equal(round.queue[4].forcedMode, "cloze");

  // Easy ("太简单") on beta skips consolidation completely
  round = update(round, { type: "next" });
  const ansBeta = recordCardAnswer(round.queue[1], 0, "easy", record);
  round = update(round, {
    type: "answer",
    answer: ansBeta,
    requeue: true,
    consolidation: { maxStage: 3, nextWord: b, nextMode: "cloze", freshContext: false },
  });
  assert.equal(writes, 2);
  assert.equal(round.queue.length, 5, "easy rating should skip extra consolidation");

  // Advance past gamma & delta with easy to reach alpha Stage 2
  round = update(round, { type: "next" });
  round = update(round, { type: "answer", answer: recordCardAnswer(round.queue[2], 0, "easy", record), requeue: true });
  round = update(round, { type: "next" });
  round = update(round, { type: "answer", answer: recordCardAnswer(round.queue[3], 0, "easy", record), requeue: true });
  round = update(round, { type: "next" });
  assert.equal(round.queue[round.index].consolidationStage, 2);

  // Answer alpha Stage 2 correctly -> schedules Stage 3 spell, does NOT call recordAnswer
  const stage3Word = { ...a, context: "Please spell alpha from this third cue." };
  const ans2 = recordCardAnswer(round.queue[round.index], 0, "good", record);
  assert.equal(writes, 4, "consolidation stage 2 must not write SRS progress");
  round = update(round, {
    type: "answer",
    answer: ans2,
    requeue: true,
    consolidation: { maxStage: 3, nextWord: stage3Word, nextMode: "spell", freshContext: true },
  });
  assert.equal(round.consolidatedPassed, 1);
  assert.equal(round.answers.length, 4, "formal answers count remains 4");
  assert.equal(round.queue.length, 6);
  assert.equal(round.queue[5].consolidationStage, 3);
  assert.equal(round.queue[5].forcedMode, "spell");

  // Complete Stage 3 spelling -> increments consolidatedPassed & records alpha in consolidatedWords
  round = update(round, { type: "next" });
  const ans3 = recordCardAnswer(round.queue[round.index], 0, "good", record);
  assert.equal(writes, 4, "consolidation stage 3 must not write SRS progress");
  round = update(round, { type: "answer", answer: ans3, requeue: true });
  assert.equal(round.consolidatedPassed, 2);
  assert.deepEqual(round.consolidatedWords, [a.id]);
  assert.equal(progress.words[a.id].attempts, 1, "alpha SRS attempts stay at 1");

  // Skip-consolidation removes a pending consolidation card cleanly
  const withStage2 = update(
    startStudyRound([a, b]),
    {
      type: "answer",
      answer: { selected: 0, rating: "good" },
      requeue: true,
      consolidation: { maxStage: 2, nextWord: stage2Word, nextMode: "cloze", freshContext: true },
    },
  );
  const atStage2 = update(
    update(
      update(withStage2, { type: "next" }),
      { type: "answer", answer: { selected: 0, rating: "easy" }, requeue: true },
    ),
    { type: "next" },
  );
  assert.equal(atStage2.queue[atStage2.index].consolidationStage, 2);
  const skipped = update(atStage2, { type: "skip-consolidation" });
  assert.equal(skipped.index, skipped.queue.length);
});
