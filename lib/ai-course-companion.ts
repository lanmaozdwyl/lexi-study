import type { AiCourseLesson } from "./ai-course-engine.ts";
import { clearCompanionContext, setCompanionContext, type CompanionContext } from "./companion-personas.ts";

type CourseProgress = {
  stage: 0 | 1 | 2 | 3;
  reviewIndex: number;
  translationGraded: boolean;
  dialoguePassed: boolean;
  slotsPassed: boolean;
  freeMode: boolean;
  freeGraded: boolean;
};

export function courseCompanionContext(lesson: AiCourseLesson, pos: string, progress: CourseProgress): CompanionContext {
  const reviewing = progress.stage === 3;
  const index = reviewing ? Math.min(2, Math.max(0, progress.reviewIndex)) : progress.stage;
  const free = index === 2 && progress.freeMode;
  // A learner can skip any step. Reaching the review page is not a grade.
  const resolved = index === 0 ? progress.translationGraded
    : index === 1 ? progress.dialoguePassed : free ? progress.freeGraded : progress.slotsPassed;
  const [translation, dialogue, composition] = lesson.stages;
  return {
    routeLabel: "深潜研习",
    courseStage: index === 0 ? "translation" : index === 1 ? "dialogue" : free ? "free" : "compose",
    wordId: lesson.wordId,
    word: lesson.word,
    wordHidden: !resolved,
    resolved,
    ...(resolved && { phonetic: lesson.phonetic, pos, meaning: lesson.briefMeaning }),
    context: index === 0 ? translation.sentence : index === 1 ? dialogue.speakerLine
      : resolved && !free ? composition.targetEn : undefined,
    contextZh: index === 0 ? (resolved ? translation.referenceZh : undefined)
      : index === 1 ? (resolved ? dialogue.intentZh : undefined) : free ? undefined : composition.zhPrompt,
  };
}

export function shareCourseContext(context: CompanionContext) {
  setCompanionContext(context);
  return () => clearCompanionContext(context.wordId);
}
