import assert from "node:assert/strict";
import test from "node:test";
import {
  buildAiLessonForWord,
  diffChineseTranslation,
  evaluateEnToZhStage,
  isSlotCorrect,
  parseSentenceSlots,
} from "../lib/ai-course-engine.ts";
import {
  AI_ABILITY_LABELS,
  AI_MISTAKE_LABELS,
  createEmptyAiCourseState,
  summarizeAiCourse,
} from "../lib/ai-course-store.ts";
import type { WordItem } from "../lib/study-data.ts";

const patchWord: WordItem = {
  id: "dict-patch",
  word: "patch",
  phonetic: "/pætʃ/",
  partOfSpeech: "noun",
  meaning: "补丁；小块土地",
  context: "She sewed a patch onto her jeans.",
  contextZh: "她在牛仔裤上缝了一块补丁。",
  prompt: "结合例句语境，patch 最接近哪项释义？",
  choices: ["补丁", "口袋", "纽扣", "领子"],
  answerIndex: 0,
  explanation: "patch 表示补丁。",
  unit: "CET-4",
};

const pupilWord: WordItem = {
  id: "dict-pupil",
  word: "pupil",
  phonetic: "/ˈpjuːpl/",
  partOfSpeech: "noun",
  meaning: "小学生，学生",
  context: "Every pupil in the class raised a hand.",
  contextZh: "班里的每个小学生都举起了手。",
  prompt: "结合例句语境，pupil 最接近哪项释义？",
  choices: ["学生", "老师", "校长", "家长"],
  answerIndex: 0,
  explanation: "pupil 表示小学生。",
  unit: "CET-4",
};

const genericWord: WordItem = {
  id: "dict-lantern",
  word: "lantern",
  phonetic: "/ˈlæntən/",
  partOfSpeech: "noun",
  meaning: "灯笼，提灯",
  context: "She hung a red lantern beside the wooden gate.",
  contextZh: "她在木门旁挂了一盏红灯笼。",
  prompt: "结合例句语境，lantern 最接近哪项释义？",
  choices: ["灯笼", "窗帘", "地毯", "花瓶"],
  answerIndex: 0,
  explanation: "lantern 表示灯笼。",
  unit: "CET-4",
};

test("parseSentenceSlots extracts word boxes and exact letter counts while keeping punctuation outside", () => {
  const slots = parseSentenceSlots("She is patching a hole in her pants.");
  assert.equal(slots.length, 8);
  assert.deepEqual(
    slots.map((s) => [s.word, s.letterCount, s.suffix]),
    [
      ["She", 3, ""],
      ["is", 2, ""],
      ["patching", 8, ""],
      ["a", 1, ""],
      ["hole", 4, ""],
      ["in", 2, ""],
      ["her", 3, ""],
      ["pants", 5, "."],
    ],
  );
  assert.equal(isSlotCorrect("PATCHING", "patching"), true);
  assert.equal(isSlotCorrect("patch", "patching"), false);
});

test("diffChineseTranslation and offline en-to-zh grading catch wrong meaning and pass accurate translation", async () => {
  const lesson = buildAiLessonForWord(patchWord);
  assert.equal(lesson.source, "curated");
  assert.equal(lesson.stages.length, 3);
  assert.match(lesson.stages[0].sentence, /patched together/);

  // Replicate exact ClingAI video error: translating "patched together" as "暂时推迟了"
  const wrong = await evaluateEnToZhStage(
    lesson.stages[0],
    patchWord.word,
    "在午夜，这个团队因航班延误暂时推迟了规划的行程",
    { forceLocal: true },
  );
  assert.equal(wrong.passed, false);
  assert.equal(wrong.mistakeCategory, "meaning");
  assert.ok(wrong.userDiff.some((seg) => !seg.matched));
  assert.ok(wrong.referenceDiff.some((seg) => !seg.matched));

  const right = await evaluateEnToZhStage(
    lesson.stages[0],
    patchWord.word,
    "午夜时分，团队为延误的航班临时拼凑了一份时间表。",
    { forceLocal: true },
  );
  assert.equal(right.passed, true);

  const diff = diffChineseTranslation("医生检查了他的学生", "医生检查了他的瞳孔");
  assert.ok(diff.userDiff.some((s) => !s.matched && s.text.includes("学生")));
  assert.ok(diff.referenceDiff.some((s) => !s.matched && s.text.includes("瞳孔")));
});

test("buildAiLessonForWord covers curated polysemy (pupil -> 瞳孔) and synthesizes full 3-stage lessons for any word", () => {
  const pupilLesson = buildAiLessonForWord(pupilWord);
  assert.equal(pupilLesson.source, "curated");
  assert.match(pupilLesson.briefMeaning, /瞳孔/);
  assert.match(pupilLesson.stages[0].referenceZh, /瞳孔/);
  assert.equal(pupilLesson.stages[1].options.filter((o) => o.correct).length, 1);

  const genericLesson = buildAiLessonForWord(genericWord);
  assert.equal(genericLesson.source, "synthesized");
  assert.equal(genericLesson.stages.length, 3);
  assert.equal(genericLesson.stages[1].options.filter((o) => o.correct).length, 1);
  assert.ok(parseSentenceSlots(genericLesson.stages[2].targetEn).length >= 4);
});

test("ai-course-store defines all 5 ClingAI abilities and 6 mistake categories", () => {
  assert.equal(AI_ABILITY_LABELS.length, 5);
  assert.equal(Object.keys(AI_MISTAKE_LABELS).length, 6);
  const summary = summarizeAiCourse(createEmptyAiCourseState());
  assert.equal(summary.learnedCount, 0);
  assert.equal(summary.abilityRates.length, 5);
});
