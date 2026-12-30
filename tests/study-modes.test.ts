import assert from "node:assert/strict";
import test from "node:test";
import type { WordItem } from "../lib/study-data.ts";
import {
  buildEnglishOptions,
  buildSpellHint,
  insertRequeueItem,
  isSpellMatch,
  maskWordInSentence,
  normalizeSpellInput,
  REQUEUE_STORAGE_KEY,
  studyCue,
  STUDY_EXERCISE_MODES,
  STUDY_MODE_STORAGE_KEY,
} from "../lib/study-modes.ts";

function makeWord(
  id: string,
  word: string,
  partOfSpeech = "v.",
  answerIndex = 0,
): WordItem {
  return {
    id,
    word,
    phonetic: "/test/",
    partOfSpeech,
    meaning: `${word} 的中文释义`,
    context: `We should ${word} carefully in daily practice.`,
    prompt: "在语境中选择最匹配的含义：",
    choices: ["释义A", "释义B", "释义C", "释义D"],
    answerIndex,
    explanation: "解析说明。",
    unit: "Unit 1",
  };
}

test("study mode constants expose expected keys and 6 exercise modes", () => {
  assert.equal(STUDY_MODE_STORAGE_KEY, "lexi-study-exercise-mode-v1");
  assert.equal(REQUEUE_STORAGE_KEY, "lexi-study-requeue-v1");
  assert.deepEqual(
    STUDY_EXERCISE_MODES.map((m) => [m.id, m.label]),
    [
      ["context", "看句选义"],
      ["cloze", "例句填空"],
      ["zh-to-en", "看中选英"],
      ["listen", "听音辨义"],
      ["flash", "极速刷词"],
      ["spell", "拼写填空"],
    ],
  );
  for (const item of STUDY_EXERCISE_MODES) {
    assert.ok(item.hint.length > 0);
  }
});

test("study cues keep real examples and leave unmatched sentences for review", () => {
  const example = makeWord("demo", "allocate");
  assert.deepEqual(studyCue(example), {
    sentence: example.context, cloze: "We should ______ carefully in daily practice.",
    definition: "", spellingDefinition: "",
  });
  const unit = studyCue({ word: "mm", context: "Use a 10mm lens.", hasExample: true });
  assert.equal(unit.cloze, "");
  assert.equal(unit.sentence, "Use a 10mm lens.");
  assert.equal(studyCue().sentence, "");
});

test("catalog placeholders never become a sentence, cloze or audio cue", () => {
  const bare = { word: "sitting-room", context: "Word: sitting-room", hasExample: false };
  assert.deepEqual(studyCue(bare), { sentence: "", definition: "", cloze: "", spellingDefinition: "" });
  const entry = { word: "so-called", context: "English definition of so-called: s doubtful or suspect", hasExample: false };
  for (const prefix of ["s. ", "s ", "a. ", ""]) {
    assert.deepEqual(studyCue({ ...entry, enDef: prefix + "doubtful or suspect\nmore" }), {
      sentence: "", definition: "doubtful or suspect", cloze: "", spellingDefinition: "doubtful or suspect",
    });
  }
  assert.equal(studyCue({ ...entry, enDef: "a less common spelling" }).definition, "a less common spelling");
});

test("the spelling cue withholds a definition containing the answer or an inflected form", () => {
  for (const [word, enDef] of [["x-ray", "examine by taking X-rays"], ["carry", "a person who carries something"],
    ["interconnect", "cause to be interconnected"], ["capillary", "a tube used for capillary action"]]) {
    const cue = studyCue({ word, enDef, context: "English definition of " + word, hasExample: false });
    assert.equal(cue.definition, enDef);
    assert.equal(cue.spellingDefinition, "");
  }
});

test("maskWordInSentence masks exact, case-insensitive, and regular inflected forms", () => {
  assert.deepEqual(maskWordInSentence("Allocate your budget wisely.", "allocate"), {
    masked: "______ your budget wisely.",
    matched: true,
  });

  assert.deepEqual(maskWordInSentence("They allocated resources and are allocating time.", "allocate"), {
    masked: "They ______ resources and are ______ time.",
    matched: true,
  });

  assert.deepEqual(maskWordInSentence("She studies hard and studied all night.", "study"), {
    masked: "She ______ hard and ______ all night.",
    matched: true,
  });

  assert.deepEqual(maskWordInSentence("Creating tools helps people who created models.", "create"), {
    masked: "______ tools helps people who ______ models.",
    matched: true,
  });

  assert.deepEqual(maskWordInSentence("He supports the plan and supported us.", "support"), {
    masked: "He ______ the plan and ______ us.",
    matched: true,
  });
});

test("maskWordInSentence respects word boundaries, escapes regex characters, and reports non-matches", () => {
  // Word boundary: should not match inside reallocate or allocation
  assert.deepEqual(maskWordInSentence("We will reallocate the allocation.", "allocate"), {
    masked: "We will reallocate the allocation.",
    matched: false,
  });

  // Regex special characters escaped properly: '.' must not match 'x'
  assert.deepEqual(maskWordInSentence("Use axb in tests.", "a.b"), {
    masked: "Use axb in tests.",
    matched: false,
  });
  assert.deepEqual(maskWordInSentence("Use a.b in tests.", "a.b"), {
    masked: "Use ______ in tests.",
    matched: true,
  });
  assert.deepEqual(maskWordInSentence("Learn c++ basics today.", "c++"), {
    masked: "Learn ______ basics today.",
    matched: true,
  });

  // Empty target or sentence
  assert.deepEqual(maskWordInSentence("Some sentence.", ""), {
    masked: "Some sentence.",
    matched: false,
  });
  assert.deepEqual(maskWordInSentence("Go to bed early.", "be"), {
    masked: "Go to bed early.",
    matched: false,
  });
});

test("buildEnglishOptions builds 4 unique deterministic options with answer at word.answerIndex", () => {
  const pool: WordItem[] = [
    makeWord("w-target", "allocate", "v.", 2),
    makeWord("w-v1", "distribute", "v.", 0),
    makeWord("w-v2", "assign", "v.", 1),
    makeWord("w-v3", "reserve", "v.", 3),
    makeWord("w-v4", "measure", "v.", 0),
    makeWord("w-n1", "strategy", "n.", 1),
    makeWord("w-n2", "outcome", "n.", 2),
    makeWord("w-empty", "   ", "v.", 0),
    makeWord("w-dup", "Allocate", "v.", 1),
  ];

  const target = pool[0];
  const first = buildEnglishOptions(target, pool);
  const second = buildEnglishOptions(target, pool);

  assert.deepEqual(first, second);
  assert.equal(first.length, 4);

  const labels = first.map((o) => o.label.toLowerCase());
  assert.equal(new Set(labels).size, 4);

  const indices = first.map((o) => o.choiceIndex).sort((a, b) => a - b);
  assert.deepEqual(indices, [0, 1, 2, 3]);

  const answerOptions = first.filter((o) => o.isAnswer);
  assert.equal(answerOptions.length, 1);
  assert.equal(answerOptions[0].label, "allocate");
  assert.equal(answerOptions[0].choiceIndex, 2);

  // All distractors should come from same POS ("v.") when 4+ same-POS candidates exist, never empty or duplicate
  const samePosPoolWords = new Set(["distribute", "assign", "reserve", "measure"]);
  for (const opt of first) {
    if (!opt.isAnswer) {
      assert.ok(opt.label.trim().length > 0);
      assert.notEqual(opt.label.toLowerCase(), "allocate");
      assert.ok(samePosPoolWords.has(opt.label), `Expected same-POS distractor, got ${opt.label}`);
    }
  }
});

test("buildEnglishOptions falls back cleanly for small or empty pools and all answerIndex values", () => {
  for (const answerIndex of [0, 1, 2, 3]) {
    const target = makeWord(`dict-consider-${answerIndex}`, "consider", "v.", answerIndex);
    const options = buildEnglishOptions(target, [target, makeWord("w-blank", "", "v.", 0)]);
    assert.equal(options.length, 4);
    assert.equal(new Set(options.map((o) => o.label.toLowerCase())).size, 4);
    assert.deepEqual(
      options.map((o) => o.choiceIndex).sort((a, b) => a - b),
      [0, 1, 2, 3],
    );
    const answerOpt = options.find((o) => o.isAnswer);
    assert.ok(answerOpt);
    assert.equal(answerOpt.label, "consider");
    assert.equal(answerOpt.choiceIndex, answerIndex);
    assert.equal(
      options.filter((o) => o.label.toLowerCase() === "consider").length,
      1,
    );
  }
});

test("insertRequeueItem inserts at currentIndex + 3, clamps to end, caps retries, and is immutable", () => {
  const w1 = makeWord("w1", "alpha");
  const w2 = makeWord("w2", "beta");
  const w3 = makeWord("w3", "gamma");
  const w4 = makeWord("w4", "delta");
  const w5 = makeWord("w5", "epsilon");

  const initial: { word: WordItem; isRetry?: boolean }[] = [
    { word: w1 },
    { word: w2 },
    { word: w3 },
    { word: w4 },
    { word: w5 },
  ];
  const snapshotBefore = [...initial];

  // Insert at currentIndex + 3 (= 3)
  const afterFirstMiss = insertRequeueItem(initial, 0, w1);
  assert.deepEqual(initial, snapshotBefore);
  assert.equal(afterFirstMiss.length, 6);
  assert.equal(afterFirstMiss[3].word.id, "w1");
  assert.equal(afterFirstMiss[3].isRetry, true);

  // Capped at maxTotalRetriesForWord = 1
  const afterSecondMiss = insertRequeueItem(afterFirstMiss, 3, w1, 1);
  assert.equal(afterSecondMiss.length, 6);
  assert.notEqual(afterSecondMiss, afterFirstMiss);

  // Different word can still be requeued
  const afterOtherMiss = insertRequeueItem(afterFirstMiss, 1, w2, 1);
  assert.equal(afterOtherMiss.length, 7);
  assert.equal(afterOtherMiss[4].word.id, "w2");
  assert.equal(afterOtherMiss[4].isRetry, true);

  // Clamps to queue.length near end
  const shortQueue = [{ word: w1 }, { word: w2 }];
  const clamped = insertRequeueItem(shortQueue, 1, w2);
  assert.equal(clamped.length, 3);
  assert.deepEqual(clamped[2], { word: w2, isRetry: true });

  // Custom higher retry cap
  const twice = insertRequeueItem(afterFirstMiss, 2, w1, 2);
  assert.equal(twice.length, 7);
  assert.equal(twice[5].word.id, "w1");
  assert.equal(twice[5].isRetry, true);
});

test("normalizeSpellInput trims, normalizes curly apostrophes, collapses whitespace, and lowercases", () => {
  assert.equal(normalizeSpellInput("  ReSilienT  "), "resilient");
  assert.equal(normalizeSpellInput("  It’s   ‘well\tknown’ \n "), "it's 'well known'");
  assert.equal(normalizeSpellInput("   \t\n  "), "");
  assert.equal(normalizeSpellInput("don’t"), "don't");
});

test("isSpellMatch matches normalized non-empty input against target", () => {
  assert.equal(isSpellMatch("  ALLOCATE ", "allocate"), true);
  assert.equal(isSpellMatch("don’t", "don't"), true);
  assert.equal(isSpellMatch("  ice   cream ", "ice cream"), true);
  assert.equal(isSpellMatch("", "allocate"), false);
  assert.equal(isSpellMatch("   ", ""), false);
  assert.equal(isSpellMatch("allocat", "allocate"), false);
});

test("buildSpellHint clamps revealedCount and preserves hyphens, apostrophes, and spaces cleanly", () => {
  assert.equal(buildSpellHint("resilient", 0), "_ _ _ _ _ _ _ _ _");
  assert.equal(buildSpellHint("resilient", -3), "_ _ _ _ _ _ _ _ _");
  assert.equal(buildSpellHint("resilient", 2), "r e _ _ _ _ _ _ _");
  assert.equal(buildSpellHint("resilient", 99), "r e s i l i e n t");
  assert.equal(buildSpellHint("resilient", Number.NaN), "_ _ _ _ _ _ _ _ _");

  assert.equal(buildSpellHint("well-known", 2), "w e _ _ - _ _ _ _ _");
  assert.equal(buildSpellHint("well-known", 4), "w e l l - _ _ _ _ _");
  assert.equal(buildSpellHint("well-known", 5), "w e l l - k _ _ _ _");

  assert.equal(buildSpellHint("don't", 2), "d o _ ' _");
  assert.equal(buildSpellHint("don’t", 3), "d o n ' _");

  assert.equal(buildSpellHint("ice cream", 2), "i c _   _ _ _ _ _");
  assert.equal(buildSpellHint("ice cream", 4), "i c e   c _ _ _ _");
  assert.equal(buildSpellHint("   ", 2), "");
});
