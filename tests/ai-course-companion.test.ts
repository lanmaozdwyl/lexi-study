import assert from "node:assert/strict";
import { test } from "node:test";
import { courseCompanionContext, shareCourseContext } from "../lib/ai-course-companion.ts";
import type { AiCourseLesson } from "../lib/ai-course-engine.ts";
import { answerCompanionQuestion } from "../lib/companion-ask.ts";
import { clearCompanionContext, setCompanionContext } from "../lib/companion-personas.ts";
import { BYOK_STORAGE_KEY, isByokConfigured } from "../lib/byok-ai.ts";

const lesson: AiCourseLesson = {
  word: "character", wordId: "dict-character", phonetic: "/ˈkærəktə/", briefMeaning: "独立释义", source: "curated",
  stages: [
    { kind: "en-to-zh", sentence: "Introduce this character.", referenceZh: "未公开的参考翻译", keyTerms: [], knowledgePoint: "", missHint: "" },
    { kind: "dialogue", speaker: "A", speakerLine: "Who is he?", intentZh: "未公开的对话意图", options: [], knowledgePoint: "" },
    { kind: "zh-to-en-slots", zhPrompt: "他是故事的主角。", targetEn: "He is the main character.", knowledgePoint: "" },
  ],
};
const pending = { reviewIndex: 0, translationGraded: false, dialoguePassed: false, slotsPassed: false, freeMode: false, freeGraded: false };
const context = (stage: 0 | 1 | 2 | 3, update: Partial<typeof pending> = {}) =>
  courseCompanionContext(lesson, "n.", { ...pending, ...update, stage });

test("ungraded, retried and skipped course stages only expose the prompt, including during review", () => {
  const translation = context(0);
  const dialogue = context(1, { translationGraded: true });
  const slots = context(2, { dialoguePassed: true, freeGraded: true });
  const free = context(2, { slotsPassed: true, freeMode: true });
  assert.equal(translation.context, lesson.stages[0].sentence);
  assert.equal(dialogue.context, lesson.stages[1].speakerLine);
  assert.equal(slots.contextZh, lesson.stages[2].zhPrompt);
  assert.equal(slots.context, undefined);
  assert.equal(free.contextZh, undefined);
  for (const item of [translation, dialogue, slots, free, context(3), context(3, { reviewIndex: 1 }), context(3, { reviewIndex: 2 })]) {
    assert.equal(item.wordHidden, true);
    assert.equal(item.resolved, false);
    assert.doesNotMatch(JSON.stringify(item), /未公开|独立释义|the main character/);
  }
});

test("grading only reveals the corresponding course stage, never the slot solution for free writing", () => {
  const translation = context(0, { translationGraded: true });
  const dialogue = context(1, { dialoguePassed: true });
  const slots = context(2, { slotsPassed: true });
  const free = context(2, { freeMode: true, freeGraded: true });
  assert.equal(translation.contextZh, lesson.stages[0].referenceZh);
  assert.equal(dialogue.contextZh, lesson.stages[1].intentZh);
  assert.equal(slots.context, lesson.stages[2].targetEn);
  assert.equal(free.context, undefined);
  assert.equal(free.contextZh, undefined);
  for (const item of [translation, dialogue, slots, free]) {
    assert.equal(item.wordHidden, false);
    assert.equal(item.resolved, true);
    assert.equal(item.meaning, lesson.briefMeaning);
  }
  assert.deepEqual(context(3, { reviewIndex: 2, slotsPassed: true }), slots);
  assert.deepEqual(context(3, { reviewIndex: 2, freeMode: true, freeGraded: true }), free);
  assert.deepEqual(context(0), context(0, { translationGraded: false }));
});

test("before grading, explicit answer requests and cross-word lookups stay local even with BYOK configured", async t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
    if (previous) Object.defineProperty(globalThis, "window", previous);
    else Reflect.deleteProperty(globalThis, "window");
  });
  const config = JSON.stringify({ owner: "guest", baseUrl: "https://model.invalid/v1", apiKey: "mock", model: "example" });
  const sessionStorage = { getItem: (key: string) => key === BYOK_STORAGE_KEY ? config : null };
  Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage: { getItem: () => null }, sessionStorage } });
  assert.equal(isByokConfigured(), true);
  let requests = 0;
  globalThis.fetch = async () => { requests++; throw new Error("unexpected request"); };
  const replies = new Set<string>();
  for (const stage of [context(0), context(1), context(2), context(2, { freeMode: true })]) {
    for (const question of ["帮我翻译整句", "character 是什么意思", "main", "给我完整答案", "再提示一次"]) {
      const answer = await answerCompanionQuestion(question, stage);
      assert.equal(answer.mode, "local");
      assert.equal(answer.links, undefined);
      assert.doesNotMatch(JSON.stringify(answer), /未公开|独立释义|character/i);
      replies.add(answer.reply);
    }
  }
  assert.equal(replies.size, 4);
  assert.equal(requests, 0);
});

test("course cleanup clears the current context once and leaves the next word's context alone", t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
  const browser = new EventTarget();
  Object.defineProperty(globalThis, "window", { configurable: true, value: browser });
  t.after(() => {
    clearCompanionContext();
    if (previous) Object.defineProperty(globalThis, "window", previous);
    else Reflect.deleteProperty(globalThis, "window");
  });
  let changes = 0;
  browser.addEventListener("lexi-companion-context-change", () => { changes++; });
  const release = shareCourseContext(context(0));
  setCompanionContext(context(0));
  assert.equal(changes, 1);
  release();
  release();
  assert.equal(changes, 2);
  const previousRelease = shareCourseContext(context(2));
  setCompanionContext({ wordId: "dict-other" });
  previousRelease();
  assert.equal(changes, 4);
  clearCompanionContext("dict-other");
  assert.equal(changes, 5);
});
