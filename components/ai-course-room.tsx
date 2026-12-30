"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  KeyRound,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import {
  buildAiLessonForWord,
  hasCuratedLesson,
  evaluateEnToZhStage,
  generateLiveAiLesson,
  isSlotCorrect,
  parseSentenceSlots,
  type AiCourseLesson,
  type EnToZhGradeResult,
} from "@/lib/ai-course-engine";
import {
  AI_MISTAKE_LABELS,
  createEmptyAiCourseState,
  readAiCourseState,
  recordAiMistake,
  recordAiStageResult,
  recordAiWordCompleted,
  removeAiMistake,
  subscribeAiCourseState,
  summarizeAiCourse,
  type AiMistakeCategory,
} from "@/lib/ai-course-store";
import { courseCompanionContext, shareCourseContext } from "@/lib/ai-course-companion";
import { currentLearningScope } from "@/lib/learning-scope";
import { browserDictionaryLoader, searchDictionary, type DictionaryHit } from "@/lib/dictionary-search";
import { useDictEntry } from "@/lib/official-books-client";
import {
  buildProductionChallenge,
  evaluateProductionSubmission,
  type ProductionGradeResult,
} from "@/lib/study-ai-lesson";
import type { WordItem } from "@/lib/study-data";
import type { WordReading } from "@/lib/word-audio";
import { keepFolioEditorVisible, revealFolioBlock } from "./study-editor";
import { useMotionDialog } from "./use-motion-dialog";
import { StudyCompanionAnchor } from "./companion-slot";
import { InteractiveSentence } from "./inline-word-lookup";
import { InlineByokModal, StudyTrackSwitch, useByokReady } from "./study-ai-step";
import styles from "./ai-course-room.module.css";

const EMPTY_COURSE_STATE = createEmptyAiCourseState();
const CHOICE_KEYS = ["A", "B", "C"] as const;

function useAiCourseState() {
  return useSyncExternalStore(
    subscribeAiCourseState,
    readAiCourseState,
    () => EMPTY_COURSE_STATE,
  );
}

function stripSlotAffixes(token: string, prefix: string, suffix: string): string {
  let out = token;
  if (prefix && out.startsWith(prefix)) {
    out = out.slice(prefix.length);
  }
  if (suffix && out.endsWith(suffix)) {
    out = out.slice(0, -suffix.length);
  }
  return out.replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9']+$/g, "");
}

type StageIndex = 0 | 1 | 2 | 3; // 0: 识义, 1: 对答, 2: 成句, 3: 收卷

// Replay only material already encountered. Opening a cue never grades it.
function LessonRecall({ stage, onSpeakText }: {
  stage: AiCourseLesson["stages"][number];
  onSpeakText: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const answerId = useId();
  const line = useRef<HTMLDivElement>(null);
  const dialogue = stage.kind === "dialogue";
  const prompt = dialogue ? stage.speakerLine : stage.kind === "en-to-zh" ? stage.referenceZh : stage.zhPrompt;
  const answer = dialogue ? stage.options.find(option => option.correct)?.text
    : stage.kind === "en-to-zh" ? stage.sentence : stage.targetEn;
  const label = dialogue ? "回应" : "原句";

  useLayoutEffect(() => {
    if (open) revealFolioBlock(line.current?.closest("footer") ?? line.current);
  }, [open]);

  return (
    <div className={styles.recall} ref={line}>
      <strong className={styles.footnoteTag}>小舟陪练 · {dialogue ? "接一句" : "试着用英语说"}</strong>
      <span lang={dialogue ? "en" : "zh-CN"}>{prompt}</span>
      {answer && (
        <>
          <button
            type="button"
            className={styles.textToolBtn}
            aria-expanded={open}
            aria-controls={answerId}
            onClick={() => setOpen(!open)}
          >
            {open ? "收起" : "查看"}{label}
          </button>
          <div id={answerId} className={styles.recallAnswer} hidden={!open}>
            <span lang="en">{answer}</span>
            <button type="button" className={styles.iconBtn} aria-label={`朗读${label}`} onClick={() => onSpeakText(answer)}>
              <Volume2 size={16} aria-hidden />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

type CourseRoomProps = {
  words: readonly WordItem[];
  backHref: string;
  backLabel?: string;
  onSpeakText: (text: string, reading?: WordReading) => void;
};

export function AiCourseRoom(props: CourseRoomProps) {
  const scope = useSyncExternalStore(subscribeAiCourseState, currentLearningScope, () => null);
  if (!scope) return <p role="status">请确认学习账号和浏览器存储权限后重新进入研习。</p>;
  return <ScopedCourseRoom key={scope} {...props} scope={scope} />;
}

function ScopedCourseRoom({
  words, backHref, backLabel = "退出", onSpeakText, scope,
}: CourseRoomProps & { scope: string }) {
  const courseState = useAiCourseState();
  const summary = useMemo(() => summarizeAiCourse(courseState), [courseState]);
  const { ready: aiReady, config: aiConfig } = useByokReady();

  const [wordIdx, setWordIdx] = useState(0);
  const currentWord = words[Math.min(wordIdx, Math.max(0, words.length - 1))];
  const dictState = useDictEntry(currentWord?.id);

  // Live AI generated lesson cache per wordId
  const [liveLessonMap, setLiveLessonMap] = useState<Record<string, AiCourseLesson>>({});
  const [liveGenerating, setLiveGenerating] = useState(false);
  const [liveError, setLiveError] = useState("");

  const lesson = useMemo<AiCourseLesson | null>(() => {
    if (!currentWord || (dictState.loading && !hasCuratedLesson(currentWord.id))) return null;
    if (liveLessonMap[currentWord.id]) return liveLessonMap[currentWord.id];
    return buildAiLessonForWord(
      currentWord,
      dictState.entry?.examples,
      dictState.entry?.collocations,
    );
  }, [currentWord, dictState.loading, dictState.entry?.examples, dictState.entry?.collocations, liveLessonMap]);

  // Modals & utility-bar lookup
  const [configOpen, setConfigOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const journalId = useId();
  const journal = useMotionDialog(archiveOpen, () => setArchiveOpen(false));
  const headerTools = useRef<HTMLSpanElement>(null);
  const deskRef = useRef<HTMLDivElement>(null);
  const reviewRef = useRef<HTMLDivElement>(null);
  const pickedRef = useRef<HTMLButtonElement>(null);
  const [archiveTab, setArchiveTab] = useState<"ability" | "archive" | "mistakes">("ability");
  const [mistakeFilter, setMistakeFilter] = useState<AiMistakeCategory | "all">("all");

  const [lookupQuery, setLookupQuery] = useState("");
  const [showLookup, setShowLookup] = useState(false);
  const lookupBox = useRef<HTMLDivElement>(null);
  const lookupInput = useRef<HTMLInputElement>(null);
  const lookupId = useId();
  const [lookupResult, setLookupResult] = useState<{ query: string; hits: DictionaryHit[]; busy: boolean }>({
    query: "",
    hits: [],
    busy: false,
  });
  const lookupSeqRef = useRef(0);
  const lookupTimerRef = useRef<number | undefined>(undefined);
  const trimmedLookup = lookupQuery.trim();
  const lookupBusy = Boolean(trimmedLookup) && (lookupResult.query !== trimmedLookup || lookupResult.busy);
  const lookupHits = lookupResult.query === trimmedLookup ? lookupResult.hits : [];
  const lookupOpen = showLookup && Boolean(trimmedLookup);

  useEffect(() => {
    if (!lookupOpen) return;
    function dismissOutside(event: Event) {
      // Touch target correction can snap a tap on the margin into the
      // scrollable results. Use the actual contact point for dismissal.
      const target = event instanceof PointerEvent && event.pointerType === "touch"
        ? document.elementFromPoint(event.clientX, event.clientY) ?? event.target
        : event.target;
      if (target instanceof Node && !lookupBox.current?.contains(target)) setShowLookup(false);
    }
    document.addEventListener("pointerdown", dismissOutside, true);
    document.addEventListener("focusin", dismissOutside, true);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside, true);
      document.removeEventListener("focusin", dismissOutside, true);
    };
  }, [lookupOpen]);

  // Per-word interactive stage state
  const [stageIdx, setStageIdx] = useState<StageIndex>(0);
  const [kpCursor, setKpCursor] = useState(0);
  const [unlockedKps, setUnlockedKps] = useState<string[]>([]);

  // Stage 0: 识义 (en-to-zh)
  const [zhInput, setZhInput] = useState("");
  const [enToZhBusy, setEnToZhBusy] = useState(false);
  const [enToZhError, setEnToZhError] = useState("");
  const [enToZhResult, setEnToZhResult] = useState<EnToZhGradeResult | null>(null);
  const zhInputRef = useRef<HTMLInputElement>(null);
  const [zhDraftLessonKey, setZhDraftLessonKey] = useState("");

  // Stage 1: 对答 (dialogue)
  const [dialoguePicked, setDialoguePicked] = useState<number | null>(null);
  const [dialogueWrongSet, setDialogueWrongSet] = useState<number[]>([]);
  const [dialoguePassed, setDialoguePassed] = useState(false);

  // Stage 2: 成句 (ruled word-by-word slots + optional free sentence)
  const [slotValues, setSlotValues] = useState<string[]>([]);
  const [slotStatuses, setSlotStatuses] = useState<("idle" | "ok" | "err")[]>([]);
  const [showSlotAnswer, setShowSlotAnswer] = useState(false);
  const [slotErrorMsg, setSlotErrorMsg] = useState("");
  const [freeMode, setFreeMode] = useState(false);
  const [freeDraft, setFreeDraft] = useState("");
  const [freeBusy, setFreeBusy] = useState(false);
  const [freeError, setFreeError] = useState("");
  const [freeResult, setFreeResult] = useState<ProductionGradeResult | null>(null);
  const slotInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const composingSlotRef = useRef<number | null>(null);
  const imeGuardActiveRef = useRef<boolean>(false);
  const imeGuardTimerRef = useRef<number | undefined>(undefined);
  const slotFocusTimerRef = useRef<number | undefined>(undefined);

  const slots = useMemo(
    () => (lesson ? parseSentenceSlots(lesson.stages[2].targetEn) : []),
    [lesson],
  );

  // Reset stage state cleanly when word or lesson changes
  const resetLessonProgress = useCallback((nextLesson: AiCourseLesson | null) => {
    setStageIdx(0);
    setUnlockedKps(nextLesson ? [nextLesson.stages[0].knowledgePoint] : []);
    setKpCursor(0);
    setZhInput("");
    setZhDraftLessonKey("");
    setEnToZhBusy(false);
    setEnToZhError("");
    setEnToZhResult(null);
    setDialoguePicked(null);
    setDialogueWrongSet([]);
    setDialoguePassed(false);
    const nextSlots = nextLesson ? parseSentenceSlots(nextLesson.stages[2].targetEn) : [];
    setSlotValues(nextSlots.map(() => ""));
    setSlotStatuses(nextSlots.map(() => "idle"));
    setShowSlotAnswer(false);
    setSlotErrorMsg("");
    setFreeMode(false);
    setFreeDraft("");
    setFreeBusy(false);
    setFreeError("");
    setFreeResult(null);
    composingSlotRef.current = null;
    imeGuardActiveRef.current = false;
    window.clearTimeout(imeGuardTimerRef.current);
    window.clearTimeout(slotFocusTimerRef.current);
  }, []);

  const lessonKey = lesson ? `${lesson.wordId}:${lesson.source}:${lesson.stages[2].targetEn}` : "";
  const requests = useRef<AbortController | null>(null);
  useLayoutEffect(() => {
    const controller = new AbortController();
    requests.current = controller;
    return () => controller.abort();
  }, [lessonKey]);
  const prevLessonKeyRef = useRef("");
  useEffect(() => {
    if (lessonKey && lessonKey !== prevLessonKeyRef.current) {
      prevLessonKeyRef.current = lessonKey;
      resetLessonProgress(lesson);
    }
  }, [lessonKey, lesson, resetLessonProgress]);

  // Never combine a fresh lesson with the previous word's graded state.
  const slotsPassed = slotStatuses.length > 0 && slotStatuses.every(status => status === "ok");
  useLayoutEffect(() => {
    if (!currentWord || !lesson) return;
    const sameLesson = prevLessonKeyRef.current === lessonKey;
    return shareCourseContext(courseCompanionContext(lesson, currentWord.partOfSpeech, {
      stage: sameLesson ? stageIdx : 0,
      reviewIndex: kpCursor,
      translationGraded: sameLesson && !!enToZhResult,
      dialoguePassed, slotsPassed, freeMode, freeGraded: !!freeResult,
    }));
  }, [currentWord, lesson, lessonKey, stageIdx, kpCursor, enToZhResult, dialoguePassed, slotsPassed, freeMode, freeResult]);

  // Utility-bar dictionary search
  function handleLookupChange(nextVal: string) {
    setLookupQuery(nextVal);
    window.clearTimeout(lookupTimerRef.current);
    const q = nextVal.trim();
    if (!q) {
      lookupSeqRef.current += 1;
      setLookupResult({ query: "", hits: [], busy: false });
      return;
    }
    const seq = ++lookupSeqRef.current;
    setLookupResult({ query: q, hits: [], busy: true });
    lookupTimerRef.current = window.setTimeout(() => {
      void searchDictionary(q, browserDictionaryLoader, { limit: 6 })
        .then((hits) => {
          if (lookupSeqRef.current === seq) {
            setLookupResult({ query: q, hits, busy: false });
          }
        })
        .catch(() => {
          if (lookupSeqRef.current === seq) {
            setLookupResult({ query: q, hits: [], busy: false });
          }
        });
    }, 150);
  }

  useEffect(() => () => {
    window.clearTimeout(lookupTimerRef.current);
    window.clearTimeout(imeGuardTimerRef.current);
    window.clearTimeout(slotFocusTimerRef.current);
  }, []);

  const unlockKnowledgePoint = useCallback((kp: string) => {
    const trimmed = kp.trim();
    if (!trimmed) return;
    setUnlockedKps((prev) => {
      const existingIdx = prev.indexOf(trimmed);
      if (existingIdx >= 0) {
        setKpCursor(existingIdx);
        return prev;
      }
      const next = [...prev, trimmed];
      setKpCursor(next.length - 1);
      return next;
    });
  }, []);

  const enterStage = useCallback(
    (nextStage: StageIndex) => {
      if (!lesson || !currentWord) return;
      window.clearTimeout(slotFocusTimerRef.current);
      setStageIdx(nextStage);
      if (nextStage === 1) {
        unlockKnowledgePoint(lesson.stages[1].knowledgePoint);
      } else if (nextStage === 2) {
        unlockKnowledgePoint(lesson.stages[2].knowledgePoint);
        // Deferred focus for the 成句 stage: cancelable on stage/lesson change or unmount,
        // retries briefly while slot 0 mounts, and never steals focus if the user already
        // focused any slot input or is inside an IME composition / 100ms guard window.
        function focusFirstSlotWhenReady(attempt = 0) {
          if (attempt >= 10) return;
          slotFocusTimerRef.current = window.setTimeout(() => {
            const activeEl = document.activeElement as HTMLInputElement | null;
            if (activeEl && slotInputRefs.current.includes(activeEl)) return;
            if (composingSlotRef.current !== null || imeGuardActiveRef.current) return;
            const firstSlot = slotInputRefs.current[0];
            if (!firstSlot) {
              focusFirstSlotWhenReady(attempt + 1);
              return;
            }
            firstSlot.focus();
          }, 40);
        }
        focusFirstSlotWhenReady();
      } else if (nextStage === 3) {
        const allKps = [
          lesson.stages[0].knowledgePoint,
          lesson.stages[1].knowledgePoint,
          lesson.stages[2].knowledgePoint,
        ];
        recordAiWordCompleted({
          wordId: currentWord.id,
          word: currentWord.word,
          phonetic: currentWord.phonetic,
          meaning: lesson.briefMeaning,
          knowledgePoints: allKps,
          stagesPassed: 3,
        }, scope);
      }
    },
    [lesson, currentWord, unlockKnowledgePoint, scope],
  );

  // Stage 0: submit Chinese translation
  async function handleEnToZhSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!lesson || !currentWord || enToZhBusy) return;
    const signal = requests.current?.signal;
    if (!signal || signal.aborted || scope !== currentLearningScope()) return;
    if (!zhInput.trim()) {
      setEnToZhError("请先输入你的中文译意。");
      return;
    }
    setEnToZhBusy(true);
    setEnToZhError("");
    try {
      const res = await evaluateEnToZhStage(lesson.stages[0], currentWord.word, zhInput, { signal });
      if (signal.aborted || scope !== currentLearningScope()) return;
      setEnToZhResult(res);
      recordAiStageResult("translation", res.passed, scope);
      recordAiStageResult("meaning", res.passed, scope);
      if (!res.passed) {
        recordAiMistake({
          wordId: currentWord.id,
          word: currentWord.word,
          category: res.mistakeCategory ?? "meaning",
          stageTitle: "语境识义",
          prompt: lesson.stages[0].sentence,
          userAnswer: zhInput.trim(),
          referenceAnswer: res.referenceZh,
          feedback: res.explanation,
        }, scope);
      }
    } catch (err) {
      if (!signal.aborted) setEnToZhError(err instanceof Error ? err.message : "批改未完成，请检查网络或密钥。");
    } finally {
      setEnToZhBusy(false);
    }
  }

  async function handleEnToZhOfflineFallback() {
    if (!lesson || !currentWord || !zhInput.trim()) return;
    const signal = requests.current?.signal;
    if (!signal || signal.aborted || scope !== currentLearningScope()) return;
    const res = await evaluateEnToZhStage(lesson.stages[0], currentWord.word, zhInput, {
      forceLocal: true, signal,
    });
    if (signal.aborted || scope !== currentLearningScope()) return;
    setEnToZhError("");
    setEnToZhResult(res);
    recordAiStageResult("translation", res.passed, scope);
  }

  function handleRetryEnToZh() {
    setEnToZhResult(null);
    setEnToZhError("");
    window.setTimeout(() => {
      zhInputRef.current?.focus();
      zhInputRef.current?.select();
    }, 30);
  }

  // Stage 1: pick dialogue option
  const handlePickDialogue = useCallback(
    (idx: number) => {
      if (!lesson || !currentWord || dialoguePassed) return;
      const opt = lesson.stages[1].options[idx];
      if (!opt) return;
      setDialoguePicked(idx);
      if (opt.correct) {
        setDialoguePassed(true);
        recordAiStageResult("dialogue", true, scope);
        recordAiStageResult("usage", true, scope);
      } else {
        setDialogueWrongSet((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
        recordAiStageResult("dialogue", false, scope);
        recordAiMistake({
          wordId: currentWord.id,
          word: currentWord.word,
          category: "usage",
          stageTitle: "港湾对答",
          prompt: `${lesson.stages[1].speaker}：${lesson.stages[1].speakerLine}`,
          userAnswer: opt.text,
          referenceAnswer: lesson.stages[1].options.find((o) => o.correct)?.text ?? "",
          feedback: opt.feedback,
        }, scope);
      }
    },
    [lesson, currentWord, dialoguePassed, scope],
  );

  // Stage 2: word-by-word slot checking
  const handleCheckSlots = useCallback(() => {
    if (!lesson || !currentWord) return;
    if (slots.length === 0) {
      enterStage(3);
      return;
    }
    const nextStatuses: ("ok" | "err")[] = slots.map((slot, idx) =>
      isSlotCorrect(slotValues[idx] ?? "", slot.word) ? "ok" : "err",
    );
    setSlotStatuses(nextStatuses);

    const wrongIndices = nextStatuses
      .map((s, idx) => (s === "err" ? idx : -1))
      .filter((idx) => idx >= 0);

    if (wrongIndices.length === 0) {
      setSlotErrorMsg("");
      recordAiStageResult("reorder", true, scope);
      recordAiStageResult("translation", true, scope);
      enterStage(3);
      return;
    }

    recordAiStageResult("reorder", false, scope);
    const assembled = slots.map((_, i) => (slotValues[i] ?? "").trim() || "___").join(" ");
    setSlotErrorMsg(`还有 ${wrongIndices.length} 个词需要调整，请看波浪线。改好后可按 Enter 再核对。`);
    recordAiMistake({
      wordId: currentWord.id,
      word: currentWord.word,
      category: "spelling",
      stageTitle: "横线成句",
      prompt: lesson.stages[2].zhPrompt,
      userAnswer: assembled,
      referenceAnswer: lesson.stages[2].targetEn,
      feedback: `第 ${wrongIndices.map((i) => i + 1).join("、")} 个词拼写或词形有误。`,
    }, scope);
    slotInputRefs.current[wrongIndices[0]]?.focus();
  }, [lesson, currentWord, slots, slotValues, enterStage, scope]);

  // 4-layer IME-safe slot change handler: NEVER jumps mid-word or during pinyin composition.
  function handleSlotChange(idx: number, raw: string, isComposingEvent: boolean) {
    if (slotErrorMsg) setSlotErrorMsg("");

    // Layer 1: Active IME composition (e.g. macOS Pinyin inserts syllable spaces like "pa t").
    // Preserve raw text verbatim and never strip spaces or jump focus.
    if (isComposingEvent || composingSlotRef.current === idx) {
      setSlotValues((prev) => {
        const next = [...prev];
        next[idx] = raw;
        return next;
      });
      setSlotStatuses((prev) => {
        const next = [...prev];
        next[idx] = "idle";
        return next;
      });
      return;
    }

    // Layer 2: 100ms guard window after compositionend so trailing IME events never trigger a jump.
    if (imeGuardActiveRef.current) {
      const cleaned = raw.replace(/\s+/g, "");
      setSlotValues((prev) => {
        const next = [...prev];
        next[idx] = cleaned;
        return next;
      });
      setSlotStatuses((prev) => {
        const next = [...prev];
        next[idx] = "idle";
        return next;
      });
      return;
    }

    // Layer 3: Multi-word paste across consecutive slots.
    const pastedTokens = raw.trim().split(/\s+/).filter(Boolean);
    if (pastedTokens.length >= 2) {
      let lastFilled = idx;
      setSlotValues((prev) => {
        const next = [...prev];
        for (let offset = 0; offset < pastedTokens.length && idx + offset < slots.length; offset += 1) {
          const targetSlot = slots[idx + offset];
          const cleaned = stripSlotAffixes(pastedTokens[offset], targetSlot.prefix, targetSlot.suffix);
          next[idx + offset] = cleaned || pastedTokens[offset];
          lastFilled = idx + offset;
        }
        return next;
      });
      setSlotStatuses((prev) => {
        const next = [...prev];
        for (let offset = 0; offset < pastedTokens.length && idx + offset < slots.length; offset += 1) {
          next[idx + offset] = "idle";
        }
        return next;
      });
      slotInputRefs.current[lastFilled]?.focus();
      return;
    }

    // Layer 4: Explicit trailing space after a non-empty word (supports mobile soft keyboards).
    if (/\s$/.test(raw) && raw.trim().length > 0) {
      const singleWord = raw.trim().replace(/\s+/g, "");
      setSlotValues((prev) => {
        const next = [...prev];
        next[idx] = singleWord;
        return next;
      });
      setSlotStatuses((prev) => {
        const next = [...prev];
        next[idx] = "idle";
        return next;
      });
      if (idx + 1 < slots.length) {
        slotInputRefs.current[idx + 1]?.focus();
      }
      return;
    }

    // Regular single-word typing: strip stray whitespace without moving focus.
    const cleaned = raw.replace(/\s+/g, "");
    setSlotValues((prev) => {
      const next = [...prev];
      next[idx] = cleaned;
      return next;
    });
    setSlotStatuses((prev) => {
      const next = [...prev];
      next[idx] = "idle";
      return next;
    });
  }

  function handleSlotCompositionStart(idx: number) {
    composingSlotRef.current = idx;
  }

  function handleSlotCompositionEnd(idx: number, raw: string) {
    composingSlotRef.current = null;
    imeGuardActiveRef.current = true;
    window.clearTimeout(imeGuardTimerRef.current);
    imeGuardTimerRef.current = window.setTimeout(() => {
      imeGuardActiveRef.current = false;
    }, 100);
    const cleaned = raw.replace(/\s+/g, "");
    setSlotValues((prev) => {
      const next = [...prev];
      next[idx] = cleaned;
      return next;
    });
    setSlotStatuses((prev) => {
      const next = [...prev];
      next[idx] = "idle";
      return next;
    });
  }

  function handleSlotKeyDown(idx: number, e: ReactKeyboardEvent<HTMLInputElement>) {
    // Ignore keys belonging to an active IME composition or immediately after compositionend.
    if (
      e.nativeEvent.isComposing ||
      e.keyCode === 229 ||
      composingSlotRef.current === idx ||
      imeGuardActiveRef.current
    ) {
      return;
    }

    if (e.key === " ") {
      e.preventDefault();
      const currentVal = e.currentTarget.value.trim();
      const caretAtEnd = (e.currentTarget.selectionStart ?? 0) >= e.currentTarget.value.length;
      if (currentVal.length > 0 && caretAtEnd && idx + 1 < slots.length) {
        slotInputRefs.current[idx + 1]?.focus();
      }
      return;
    }
    if (e.key === "Backspace" && !slotValues[idx] && idx > 0) {
      e.preventDefault();
      slotInputRefs.current[idx - 1]?.focus();
      return;
    }
    if (e.key === "ArrowLeft" && e.currentTarget.selectionStart === 0 && idx > 0) {
      e.preventDefault();
      slotInputRefs.current[idx - 1]?.focus();
      return;
    }
    if (
      e.key === "ArrowRight" &&
      e.currentTarget.selectionStart === e.currentTarget.value.length &&
      idx + 1 < slots.length
    ) {
      e.preventDefault();
      slotInputRefs.current[idx + 1]?.focus();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      handleCheckSlots();
    }
  }

  // Optional free sentence submission in Stage 2
  async function handleFreeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentWord || freeBusy) return;
    const signal = requests.current?.signal;
    if (!signal || signal.aborted || scope !== currentLearningScope()) return;
    if (!freeDraft.trim()) {
      setFreeError(`请先用 ${currentWord.word} 写一句英文。`);
      return;
    }
    setFreeBusy(true);
    setFreeError("");
    try {
      const challenge = buildProductionChallenge(
        currentWord,
        dictState.entry?.examples,
        dictState.entry?.collocations,
      );
      const graded = await evaluateProductionSubmission({
        challenge,
        kind: "free-sentence",
        userSentence: freeDraft,
        knownForms: dictState.entry?.forms ?? currentWord.forms,
      }, signal);
      if (signal.aborted || scope !== currentLearningScope()) return;
      setFreeResult(graded);
      recordAiStageResult("usage", graded.passed, scope);
      if (!graded.passed) {
        recordAiMistake({
          wordId: currentWord.id,
          word: currentWord.word,
          category: "grammar",
          stageTitle: "自由造句",
          prompt: `用 ${currentWord.word} 造句`,
          userAnswer: freeDraft.trim(),
          referenceAnswer: graded.naturalRewrites[0] ?? challenge.referenceEn,
          feedback: graded.explanation,
        }, scope);
      }
    } catch (err) {
      if (!signal.aborted) setFreeError(err instanceof Error ? err.message : "批改失败，请检查配置或改用横线成句。");
    } finally {
      setFreeBusy(false);
    }
  }

  // Live AI lesson regeneration via DeepSeek / SiliconFlow / Ollama
  async function handleLiveGenerate() {
    if (!currentWord || liveGenerating) return;
    const signal = requests.current?.signal;
    if (!signal || signal.aborted || scope !== currentLearningScope()) return;
    if (!aiReady) {
      setConfigOpen(true);
      return;
    }
    setLiveGenerating(true);
    setLiveError("");
    try {
      const fresh = await generateLiveAiLesson(currentWord, dictState.entry?.examples, signal);
      if (signal.aborted || scope !== currentLearningScope()) return;
      setLiveLessonMap((prev) => ({ ...prev, [currentWord.id]: fresh }));
    } catch (err) {
      if (!signal.aborted) setLiveError(err instanceof Error ? err.message : "AI 出题未完成，请稍后重试。");
    } finally {
      setLiveGenerating(false);
    }
  }

  function handleNextWord() {
    if (wordIdx + 1 < words.length) {
      setWordIdx((i) => i + 1);
    } else {
      resetLessonProgress(lesson);
    }
  }

  // Global keyboard shortcuts (1/2/3 or A/B/C in dialogue, Enter to advance)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (configOpen || archiveOpen || e.defaultPrevented || e.isComposing || e.keyCode === 229
        || e.repeat || e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]")) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest("input, textarea, select, [contenteditable=true], [data-word-tools], [role=dialog], nav, header, aside")) return;
      // A focused control owns Enter, including playback, notes and the end-of-lesson link.
      if (e.key === "Enter" && target?.closest("button, a, summary, [role=button]")) return;

      if (stageIdx === 0 && enToZhResult?.passed && e.key === "Enter") {
        e.preventDefault();
        enterStage(1);
      } else if (stageIdx === 1) {
        const lower = e.key.toLowerCase();
        if (!dialoguePassed) {
          if (e.key === "1" || lower === "a") {
            e.preventDefault();
            handlePickDialogue(0);
          } else if (e.key === "2" || lower === "b") {
            e.preventDefault();
            handlePickDialogue(1);
          } else if (e.key === "3" || lower === "c") {
            e.preventDefault();
            handlePickDialogue(2);
          }
        } else if (e.key === "Enter") {
          e.preventDefault();
          enterStage(2);
        }
      } else if (stageIdx === 3 && e.key === "Enter" && wordIdx + 1 < words.length) {
        e.preventDefault();
        setWordIdx((i) => i + 1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [configOpen, archiveOpen, stageIdx, enToZhResult, dialoguePassed, enterStage, handlePickDialogue, wordIdx, words.length]);

  useLayoutEffect(() => {
    revealFolioBlock(deskRef.current, stageIdx === 0);
  }, [stageIdx, lessonKey]);

  useLayoutEffect(() => {
    revealFolioBlock(reviewRef.current ?? pickedRef.current);
  }, [enToZhResult, dialoguePicked, freeResult]);

  function clearLookup() {
    handleLookupChange("");
    lookupInput.current?.focus({ preventScroll: true });
  }

  function navigateLookup(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (!lookupOpen || event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === "Escape") {
      event.preventDefault();
      clearLookup();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const rows = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("[data-lookup-hit]"));
      if (!rows.length) return;
      event.preventDefault();
      const index = rows.findIndex(row => row === event.target);
      const next = event.key === "ArrowDown" ? index + 1 : index < 0 ? rows.length - 1 : index - 1;
      (rows[next] ?? lookupInput.current)?.focus();
    }
  }

  if (!currentWord || !lesson) {
    return (
      <div className={styles.shell}>
        <div className={styles.utilityBar}>
          <Link className={styles.backLink} href={backHref}>
            <ArrowLeft size={16} aria-hidden />
            <span>{backLabel}</span>
          </Link>
          <StudyTrackSwitch />
        </div>
        <div className={styles.folioSheet}>
          <div className={styles.deskArea}>
            <p className={styles.stageInstruction}>正在摊开深潜研习书页…</p>
          </div>
        </div>
      </div>
    );
  }

  const activeKnowledge =
    unlockedKps[Math.min(kpCursor, Math.max(0, unlockedKps.length - 1))] ?? lesson.stages[0].knowledgePoint;
  const noteCount = stageIdx === 3 ? lesson.stages.length : unlockedKps.length;
  const filteredMistakes =
    mistakeFilter === "all"
      ? courseState.mistakes
      : courseState.mistakes.filter((m) => m.category === mistakeFilter);

  const noteMood = liveGenerating || enToZhBusy || freeBusy ? "thinking"
    : stageIdx === 3 ? "correct"
    : stageIdx === 0 ? (enToZhResult ? (enToZhResult.passed ? "correct" : "wrong") : "idle")
    : stageIdx === 1 ? (dialoguePassed ? "correct" : dialoguePicked !== null ? "wrong" : "idle")
    : freeMode ? (freeResult ? (freeResult.passed ? "correct" : "wrong") : "idle")
    : slotStatuses.includes("err") ? "wrong" : "idle";

  const stageNodes: { id: StageIndex; label: string }[] = [
    { id: 0, label: "识义" },
    { id: 1, label: "对答" },
    { id: 2, label: "成句" },
  ];

  return (
    <div className={styles.shell} data-ai-course-room="true" ref={keepFolioEditorVisible}>
      {/* 1. 静心航标栏 */}
      <header className={styles.utilityBar}>
        <div className={styles.utilityLeft}>
          <Link className={styles.backLink} href={backHref}>
            <ArrowLeft size={15} aria-hidden />
            <span>{backLabel}</span>
          </Link>
          <StudyTrackSwitch />
          <span ref={headerTools} data-study-tools="" />
        </div>

        <div className={styles.utilityRight}>
          <div className={styles.lookupBox} ref={lookupBox} onKeyDown={navigateLookup}>
            <Search size={14} className={styles.lookupIcon} aria-hidden />
            <input
              ref={lookupInput}
              type="text"
              data-folio-lookup=""
              className={styles.lookupInput}
              aria-label="查词或翻译"
              aria-controls={lookupOpen ? lookupId : undefined}
              placeholder="查词或翻译"
              value={lookupQuery}
              onFocus={() => setShowLookup(true)}
              onClick={() => setShowLookup(true)}
              onChange={(e) => {
                setShowLookup(true);
                handleLookupChange(e.target.value);
              }}
            />
            {lookupQuery && (
              <button
                type="button"
                className={styles.lookupClear}
                aria-label="清空查词"
                onClick={clearLookup}
              >
                <X size={13} />
              </button>
            )}
            {lookupOpen && (
              <div key={trimmedLookup} id={lookupId} className={styles.lookupDropdown} role="region" aria-label="快捷查词结果">
                {lookupBusy ? (
                  <div className={styles.lookupRow}>查询中…</div>
                ) : lookupHits.length === 0 ? (
                  <div className={styles.lookupRow}>未查到 “{lookupQuery}”</div>
                ) : (
                  lookupHits.map((hit) => (
                    <button
                      key={hit.id}
                      type="button"
                      data-lookup-hit=""
                      title={`朗读 ${hit.word}`}
                      className={styles.lookupRow}
                      onClick={() => onSpeakText(hit.word, hit)}
                    >
                      <span>
                        <span className={styles.lookupWord} lang="en">{hit.word}</span>
                        {hit.phonetic && <span className={styles.lookupPhonetic} lang="en">{hit.phonetic}</span>}
                        {hit.lemmaNote && <span className={styles.lookupZh}>{hit.lemmaNote}</span>}
                        <span className={styles.lookupZh}>{hit.shortZh}</span>
                      </span>
                      <Volume2 size={14} aria-hidden />
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            className={styles.ledgerBtn}
            aria-label="打开深潜研习航行手札"
            onClick={() => setArchiveOpen(true)}
          >
            <BookOpen size={14} aria-hidden />
            <span>手札<span className={styles.ledgerTotals}> {summary.learnedCount} · 错题 {summary.mistakeCount}</span></span>
          </button>

          <button
            type="button"
            className={`${styles.engineBtn} ${aiReady ? styles.engineReady : ""}`}
            onClick={() => setConfigOpen(true)}
            title={aiReady ? aiConfig?.model : "接入 AI"}
          >
            <KeyRound size={13} aria-hidden />
            <span>{aiReady ? `AI · ${aiConfig?.model}` : "接入 AI"}</span>
          </button>
        </div>
      </header>

      {/* 2. 主书页容器 */}
      <main className={styles.folioSheet} aria-label="词舟深潜研习书页">
        {/* 书页卷首 */}
        <section className={styles.folioMasthead} aria-label="词条卷首">
          <div className={styles.wordHeader}>
            <div className={styles.wordTitleRow}>
              <div className={styles.wordIdentity} lang="en">
                <h1 className={styles.wordTitle} lang="en">{lesson.word}</h1>
                {lesson.phonetic && <span className={styles.wordPhonetic}>{lesson.phonetic}</span>}
              </div>
              <button
                type="button"
                className={styles.iconBtn}
                aria-label={`朗读 ${lesson.word}`}
                onClick={() => onSpeakText(lesson.word, { id: lesson.wordId, phonetic: lesson.phonetic })}
              >
                <Volume2 size={16} />
              </button>
            </div>
            <p className={styles.wordCompassLine}>{lesson.briefMeaning}</p>
          </div>

          <div className={styles.voyageCluster}>
            <ol className={styles.voyageTrack} aria-label="本词研习航程">
              {stageNodes.map((node, i) => {
                const isDone = stageIdx > node.id;
                const isActive = stageIdx === node.id;
                return (
                  <li key={node.id} className={styles.voyageStop}>
                    {i > 0 && (
                      <span
                        aria-hidden
                        className={`${styles.voyageConnector} ${stageIdx >= node.id ? styles.voyageConnectorDone : ""}`}
                      >
                        <svg viewBox="0 0 38 12" width="38" height="12" fill="none" stroke="currentColor" strokeWidth="1.4">
                          <path d="M0 6 Q5 1 10 6 T20 6 T30 6 Q34 2 38 6" />
                          <path d="M0 6 H6 M9 4 V8 M13 2 V10 M17 4 V8 M21 1 V11 M25 4 V8 M29 3 V9 M32 6 H38" />
                        </svg>
                      </span>
                    )}
                    <span
                      aria-current={isActive ? "step" : undefined}
                      className={`${styles.voyageNode} ${
                        isDone ? styles.voyageNodeDone : isActive ? styles.voyageNodeActive : ""
                      }`}
                    >
                      <span className={styles.voyageDot} aria-hidden>
                        {isDone ? <Check size={11} strokeWidth={2.5} /> : i + 1}
                      </span>
                      <span>{node.label}</span>
                    </span>
                  </li>
                );
              })}
            </ol>

            <button
              type="button"
              className={styles.refreshBtn}
              disabled={liveGenerating || enToZhBusy || freeBusy}
              onClick={() => void handleLiveGenerate()}
              title={aiReady ? "由已接入的大模型实时为本词重新定制 3 步新题" : "接入 DeepSeek / 硅基流动等 AI 模型后可动态定制题组"}
            >
              <Sparkles size={13} aria-hidden />
              <span>{liveGenerating ? "出题中…" : "AI 换题"}</span>
            </button>
          </div>
        </section>

        {/* 3. 单焦点研习案台 */}
        <div className={styles.deskArea}>
          <div className={styles.deskInner} ref={deskRef}>
            {liveError && <p className={styles.errorText} role="alert">{liveError}</p>}

            {/* 阶段一 · 识义：语境译读 */}
            {stageIdx === 0 && (
              <section className={styles.translationStage} aria-label="阶段一：语境识义">
                <div className={styles.excerptBlock}>
                  <p className={styles.stageInstruction}>译读这句话</p>
                  <button
                    type="button"
                    className={styles.iconBtn}
                    aria-label="朗读英文例句"
                    onClick={() => onSpeakText(lesson.stages[0].sentence)}
                  >
                    <Volume2 size={18} />
                  </button>
                </div>
                <InteractiveSentence
                  text={lesson.stages[0].sentence}
                  targetWord={lesson.word}
                  className={styles.excerptSentence}
                />

                {!enToZhResult && (
                  <form className={styles.manuscriptForm} onSubmit={(e) => void handleEnToZhSubmit(e)}>
                    <input
                      // WebKit can re-render the room between a native edit and
                      // React's change handler. Let this lesson own its draft.
                      key={lessonKey}
                      ref={zhInputRef}
                      type="text"
                      className={styles.manuscriptInput}
                      aria-label="输入中文译文"
                      placeholder="写下这句话的自然中文意思…"
                      readOnly={enToZhBusy}
                      defaultValue={zhDraftLessonKey === lessonKey ? zhInput : ""}
                      onChange={(e) => {
                        setZhDraftLessonKey(lessonKey);
                        setZhInput(e.target.value);
                        if (enToZhError) setEnToZhError("");
                      }}
                    />
                    <button
                      type="submit"
                      className={styles.primaryAction}
                      aria-label="提交中文译文"
                      disabled={enToZhBusy}
                    >
                      {enToZhBusy ? "核对中…" : "核对译意"}
                    </button>
                    <button
                      type="button"
                      className={styles.quietAction}
                      disabled={enToZhBusy}
                      onClick={() => enterStage(1)}
                    >
                      跳过此步
                    </button>
                  </form>
                )}

                {enToZhError && (
                  <p className={styles.errorText} role="alert">
                    {enToZhError}{" "}
                    {aiReady && zhInput.trim() && (
                      <button
                        type="button"
                        className={styles.textToolBtn}
                        onClick={() => void handleEnToZhOfflineFallback()}
                      >
                        改用本地对照核对
                      </button>
                    )}
                  </p>
                )}

                {enToZhResult && (
                  <div
                    ref={reviewRef}
                    className={`${styles.reviewSheet} ${
                      enToZhResult.passed ? styles.reviewPass : styles.reviewRevise
                    }`}
                    role="status"
                  >
                    <span className={styles.reviewLabel}>
                      {enToZhResult.passed ? (
                        <>
                          <Check size={14} strokeWidth={2.5} aria-hidden />
                          译意贴切
                        </>
                      ) : (
                        <>
                          <RotateCcw size={14} aria-hidden />
                          可再推敲
                        </>
                      )}
                    </span>

                    {enToZhResult.passed ? (
                      <>
                        <p className={`${styles.diffLine} ${styles.diffPassText}`}>{zhInput.trim()}</p>
                        <p className={styles.reviewExplain}>{enToZhResult.explanation}</p>
                        {zhInput.trim() !== enToZhResult.referenceZh.trim() && (
                          <p className={styles.reviewExplain}>参考译意：{enToZhResult.referenceZh}</p>
                        )}
                        <div className={styles.actionBar}>
                          <button
                            type="button"
                            className={styles.primaryAction}
                            onClick={() => enterStage(1)}
                          >
                            继续对答
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className={styles.diffLine} aria-label="你的译文差异对比">
                          <span className={styles.diffLabel}>你的译文</span>
                          {enToZhResult.userDiff.map((seg, i) => (
                            <span key={i} className={seg.matched ? styles.diffNeutral : styles.diffReviseMark}>
                              {seg.text}
                            </span>
                          ))}
                        </p>
                        <p className={styles.diffLine} aria-label="参考译文高亮">
                          <span className={styles.diffLabel}>参考译文</span>
                          {enToZhResult.referenceDiff.map((seg, i) => (
                            <span key={i} className={seg.matched ? styles.diffNeutral : styles.diffRefMark}>
                              {seg.text}
                            </span>
                          ))}
                        </p>
                        <p className={styles.reviewExplain}>{enToZhResult.explanation}</p>
                        {enToZhResult.suggestions[0] && (
                          <p className={styles.reviewExplain}>{enToZhResult.suggestions[0]}</p>
                        )}
                        <div className={styles.actionBar}>
                          <button
                            type="button"
                            className={styles.primaryAction}
                            onClick={handleRetryEnToZh}
                          >
                            <RotateCcw size={14} aria-hidden />
                            重新推敲
                          </button>
                          <button
                            type="button"
                            className={styles.quietAction}
                            disabled={enToZhBusy}
                            onClick={() => enterStage(1)}
                          >
                            跳过此步
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}

              </section>
            )}

            {/* 阶段二 · 对答：纵向书页对白 */}
            {stageIdx === 1 && (
              <section className={styles.exchangeStack} aria-label="阶段二：港湾对答">
                <p className={styles.stageInstruction}>选出最合适的回应<span className={styles.keyHint}>按 1 / 2 / 3 或 A / B / C</span></p>

                <div className={styles.scenarioCard}>
                  <div className={styles.speakerMeta}>
                    <span className={styles.speakerBadge}>
                      <Compass size={14} aria-hidden />
                      {lesson.stages[1].speaker} 对你说
                    </span>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      aria-label="朗读对方对话"
                      onClick={() => onSpeakText(lesson.stages[1].speakerLine)}
                    >
                      <Volume2 size={16} />
                    </button>
                  </div>
                  <InteractiveSentence
                    text={lesson.stages[1].speakerLine}
                    showHint
                    className={styles.scenarioLine}
                  />
                </div>

                <p className={styles.intentPrompt}>{lesson.stages[1].intentZh}</p>

                <div className={styles.choiceLedger}>
                  {lesson.stages[1].options.map((opt, idx) => {
                    const isPicked = dialoguePicked === idx;
                    const isWrongTried = dialogueWrongSet.includes(idx);
                    const showRight = dialoguePassed && opt.correct;
                    const showWrong = isWrongTried && !opt.correct;
                    return (
                      <button
                        key={idx}
                        ref={isPicked ? pickedRef : undefined}
                        type="button"
                        className={`${styles.choiceRow} ${
                          showRight ? styles.choiceRowRight : showWrong ? styles.choiceRowWrong : ""
                        }`}
                        disabled={dialoguePassed}
                        onClick={() => handlePickDialogue(idx)}
                      >
                        <span className={styles.bookmarkKey}>{CHOICE_KEYS[idx] ?? idx + 1}</span>
                        <span>
                          <span className={styles.choiceText} lang="en">{opt.text}</span>
                          {showWrong && (
                            <span className={styles.choiceFeedback} role="status">再想想 · {opt.feedback}</span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {dialoguePassed && dialoguePicked !== null ? (
                  <div ref={reviewRef} className={styles.dialogueReview} role="status">
                    <div>
                      <span className={styles.reviewLabel}><Check size={15} aria-hidden />{CHOICE_KEYS[dialoguePicked]} · 回应贴切</span>
                      <p className={styles.reviewExplain}>{lesson.stages[1].options[dialoguePicked].feedback}</p>
                    </div>
                    <button
                      type="button"
                      className={styles.primaryAction}
                      onClick={() => enterStage(2)}
                    >
                      进入横线成句
                    </button>
                  </div>
                ) : (
                  <div className={styles.actionBar}>
                    <button
                      type="button"
                      className={styles.quietAction}
                      onClick={() => enterStage(2)}
                    >
                      跳过此步
                    </button>
                  </div>
                )}
              </section>
            )}

            {/* 阶段三 · 成句：暖纸手稿横线词格台 */}
            {stageIdx === 2 && (
              <section className={styles.composeStage} aria-label="阶段三：横线成句" data-folio-compose="">
                <div className={styles.composeHeader}>
                  <h2 className={styles.zhPromptText}>
                    {freeMode ? `用 ${lesson.word} 写一句英文` : lesson.stages[2].zhPrompt}
                  </h2>
                  <div className={styles.composeTools}>
                    {!freeMode && (
                      <button
                        type="button"
                        className={styles.textToolBtn}
                        onClick={() => setShowSlotAnswer((v) => !v)}
                      >
                        {showSlotAnswer ? "收起参考原句" : "参考原句"}
                      </button>
                    )}
                    <button
                      type="button"
                      className={styles.textToolBtn}
                      onClick={() => {
                        setFreeMode((v) => !v);
                        setFreeError("");
                      }}
                    >
                      {freeMode ? "切回横线成句" : "自由造句"}
                    </button>
                  </div>
                </div>

                {!freeMode ? (
                  <>
                    {showSlotAnswer && (
                      <div className={styles.answerSheet} role="region" aria-label="参考英文答案">
                        <span lang="en">{lesson.stages[2].targetEn}</span>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          aria-label="朗读参考英文句"
                          onClick={() => onSpeakText(lesson.stages[2].targetEn)}
                        >
                          <Volume2 size={15} />
                        </button>
                      </div>
                    )}

                    <div className={styles.manuscriptBand}>
                      <div className={styles.ruledLine} role="group" aria-label="逐词填空输入框">
                        {slots.map((slot, idx) => {
                          const status = slotStatuses[idx] ?? "idle";
                          const widthCh = Math.max(4.4, slot.letterCount + 1.8);
                          return (
                            <span key={slot.index} className={styles.slotUnit}>
                              {slot.prefix && <span className={styles.slotPunct}>{slot.prefix}</span>}
                              <span className={styles.slotFieldWrap}>
                                <input
                                  ref={(el) => {
                                    slotInputRefs.current[idx] = el;
                                  }}
                                  type="text"
                                  lang="en"
                                  inputMode="text"
                                  autoComplete="off"
                                  autoCorrect="off"
                                  autoCapitalize="off"
                                  spellCheck={false}
                                  aria-label={`第 ${idx + 1} 个单词，共 ${slot.letterCount} 个字母`}
                                  aria-invalid={status === "err" || undefined}
                                  className={`${styles.slotInput} ${
                                    status === "ok" ? styles.slotOk : status === "err" ? styles.slotErr : ""
                                  }`}
                                  style={{ width: `${widthCh}ch` }}
                                  value={slotValues[idx] ?? ""}
                                  onCompositionStart={() => handleSlotCompositionStart(idx)}
                                  onCompositionEnd={(e) => handleSlotCompositionEnd(idx, e.currentTarget.value)}
                                  onChange={(e) =>
                                    handleSlotChange(
                                      idx,
                                      e.target.value,
                                      Boolean((e.nativeEvent as InputEvent).isComposing),
                                    )
                                  }
                                  onKeyDown={(e) => handleSlotKeyDown(idx, e)}
                                />
                                <span className={styles.slotCount} aria-hidden>
                                  {status === "err" && (
                                    <span className={styles.proofMark}>{slotValues[idx]?.trim() ? "有误" : "漏填"}</span>
                                  )}
                                  {slot.letterCount}
                                </span>
                              </span>
                              {slot.suffix && <span className={styles.slotPunct}>{slot.suffix}</span>}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    {slotErrorMsg ? (
                      <p className={styles.errorText} role="alert">{slotErrorMsg}</p>
                    ) : (
                      <p className={styles.slotTip}>词尾按空格换格，回车核对。可粘贴整句。</p>
                    )}

                    <div className={styles.actionBar}>
                      <button
                        type="button"
                        className={styles.primaryAction}
                        onClick={handleCheckSlots}
                      >
                        核对成句
                      </button>
                      <button
                        type="button"
                        className={styles.quietAction}
                        onClick={() => enterStage(3)}
                      >
                        跳过此步
                      </button>
                    </div>
                  </>
                ) : (
                  <form className={styles.freeForm} onSubmit={(e) => void handleFreeSubmit(e)}>
                    <p className={styles.stageInstruction}>
                      参考释义：{lesson.briefMeaning}
                    </p>
                    <textarea
                      className={styles.freeTextarea}
                      aria-label="输入你的英文造句"
                      placeholder={`用 ${lesson.word} 写一句自然的英文…`}
                      value={freeDraft}
                      readOnly={freeBusy}
                      onChange={(e) => {
                        setFreeDraft(e.target.value);
                        if (freeResult) setFreeResult(null);
                        if (freeError) setFreeError("");
                      }}
                    />
                    {freeError && <p className={styles.errorText} role="alert">{freeError}</p>}
                    <div className={styles.actionBar}>
                      <button type="submit" className={styles.primaryAction} disabled={freeBusy}>
                        {freeBusy ? "核对中…" : aiReady ? "AI 实时批改" : "核对造句（本地参考）"}
                      </button>
                      {!freeResult?.passed && (
                        <button type="button" className={styles.quietAction} disabled={freeBusy} onClick={() => enterStage(3)}>
                          收卷完成
                        </button>
                      )}
                    </div>
                    {freeResult && (
                      <div
                        ref={reviewRef}
                        className={`${styles.reviewSheet} ${
                          freeResult.passed ? styles.reviewPass : styles.reviewRevise
                        }`}
                        role="status"
                      >
                        <p className={styles.reviewExplain}>
                          <strong>
                            {freeResult.source === "ai" ? "AI 实时批改" : "本地参考批改"} · {freeResult.score} 分
                          </strong>
                          {" — "}
                          {freeResult.explanation}
                        </p>
                        {freeResult.naturalRewrites[0] && (
                          <p className={styles.reviewExplain}>
                            地道参考：<span lang="en">{freeResult.naturalRewrites[0]}</span>
                          </p>
                        )}
                        {freeResult.passed && (
                          <div className={styles.actionBar}>
                            <button type="button" className={styles.primaryAction} disabled={freeBusy} onClick={() => enterStage(3)}>
                              收卷完成
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </form>
                )}
              </section>
            )}

            {/* 阶段四 · 本词收卷 */}
            {stageIdx === 3 && (
              <section className={styles.doneWrap} aria-label="本词完成总结">
                <h2 className={styles.doneStamp}>
                  <Check size={19} strokeWidth={2.5} aria-hidden />
                  本词研习完成
                </h2>
                <p className={styles.wordCompassLine}><strong lang="en">{lesson.word}</strong> 的批注已收入航行手札</p>
                <ul className={styles.kpSummaryList} aria-label="本词三步批注">
                  {lesson.stages.map((step, index) => (
                    <li key={step.kind}>
                      <strong>{stageNodes[index].label}</strong>
                      <span>{step.knowledgePoint}</span>
                    </li>
                  ))}
                </ul>

                <div className={styles.actionBar}>
                  {wordIdx + 1 < words.length ? (
                    <button
                      type="button"
                      className={styles.primaryAction}
                      onClick={handleNextWord}
                    >
                      研习下一词（{words[wordIdx + 1].word}）
                    </button>
                  ) : (
                    <Link className={styles.primaryAction} href="/study">
                      继续背词（进入下一轮）
                    </Link>
                  )}
                  <button
                    type="button"
                    className={styles.secondaryAction}
                    onClick={() => setArchiveOpen(true)}
                  >
                    打开航行手札
                  </button>
                  <button
                    type="button"
                    className={styles.quietAction}
                    onClick={() => resetLessonProgress(lesson)}
                  >
                    重练本词
                  </button>
                </div>
              </section>
            )}
          </div>
        </div>

        {/* 4. 书页领航注脚 */}
        <footer className={styles.footnoteBar} role="region" aria-label="本词领航批注">
          <div className={styles.footnoteContent}>
            <span className={styles.portrait}>
              <StudyCompanionAnchor toolbar={headerTools} mood={noteMood} combo={summary.learnedCount} />
            </span>
            {stageIdx === 3 ? (
              <LessonRecall key={kpCursor} stage={lesson.stages[kpCursor]} onSpeakText={onSpeakText} />
            ) : (
              <span>
                <strong className={styles.footnoteTag}>小舟批注</strong>
                {activeKnowledge}
              </span>
            )}
          </div>
          <div className={styles.footnotePager} hidden={noteCount < 2}>
            <button
              type="button"
              className={styles.pagerBtn}
              aria-label={stageIdx === 3 ? "上一句陪练" : "上一条批注"}
              disabled={kpCursor <= 0}
              onClick={() => setKpCursor((c) => Math.max(0, c - 1))}
            >
              <ChevronLeft size={14} />
            </button>
            <span aria-live="polite">{kpCursor + 1} / {noteCount}</span>
            <button
              type="button"
              className={styles.pagerBtn}
              aria-label={stageIdx === 3 ? "下一句陪练" : "下一条批注"}
              disabled={kpCursor >= noteCount - 1}
              onClick={() => setKpCursor((c) => Math.min(noteCount - 1, c + 1))}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </footer>
      </main>

      {/* AI 模型配置弹窗 */}
      {configOpen && (
        <InlineByokModal initial={aiConfig} onClose={() => setConfigOpen(false)} />
      )}

      {/* 深潜研习航行手札弹窗 */}
      {archiveOpen && (
        <dialog {...journal.dialogProps} className={styles.modalBackdrop} aria-modal="true" aria-label="深潜研习航行手札">
          <div className={styles.modalCard}>
            <div className={styles.modalHead}>
              <h3>航行手札</h3>
              <button
                type="button"
                className={styles.iconBtn}
                aria-label="关闭航行手札"
                onClick={journal.dismiss}
              >
                <X size={18} />
              </button>
            </div>

            <div
              className={styles.modalTabs}
              role="tablist"
              aria-label="手札目录"
              onKeyDown={(event) => {
                const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
                const index = tabs.findIndex(tab => tab === event.target);
                if (index < 0) return;
                const target = {
                  Home: 0,
                  End: tabs.length - 1,
                  ArrowLeft: (index + tabs.length - 1) % tabs.length,
                  ArrowRight: (index + 1) % tabs.length,
                }[event.key];
                if (target === undefined) return;
                event.preventDefault();
                tabs[target].focus();
                tabs[target].click();
              }}
            >
              <button
                type="button"
                role="tab"
                id={journalId + "-ability"}
                aria-controls={journalId + "-panel"}
                aria-selected={archiveTab === "ability"}
                tabIndex={archiveTab === "ability" ? 0 : -1}
                className={`${styles.modalTab} ${archiveTab === "ability" ? styles.modalTabActive : ""}`}
                onClick={() => setArchiveTab("ability")}
              >
                能力画像
              </button>
              <button
                type="button"
                role="tab"
                id={journalId + "-archive"}
                aria-controls={journalId + "-panel"}
                aria-selected={archiveTab === "archive"}
                tabIndex={archiveTab === "archive" ? 0 : -1}
                className={`${styles.modalTab} ${archiveTab === "archive" ? styles.modalTabActive : ""}`}
                onClick={() => setArchiveTab("archive")}
              >
                词义手札（{summary.learnedCount}）
              </button>
              <button
                type="button"
                role="tab"
                id={journalId + "-mistakes"}
                aria-controls={journalId + "-panel"}
                aria-selected={archiveTab === "mistakes"}
                tabIndex={archiveTab === "mistakes" ? 0 : -1}
                className={`${styles.modalTab} ${archiveTab === "mistakes" ? styles.modalTabActive : ""}`}
                onClick={() => setArchiveTab("mistakes")}
              >
                错题锚点（{summary.mistakeCount}）
              </button>
            </div>

            {archiveTab === "ability" && (
              <div
                id={journalId + "-panel"}
                role="tabpanel"
                aria-labelledby={journalId + "-" + archiveTab}
                tabIndex={0}
                className={styles.abilityGrid}
              >
                {summary.abilityRates.map((item) => (
                  <div key={item.key} className={styles.abilityRow}>
                    <strong>{item.label}</strong>
                    <div className={styles.abilityTrack}>
                      <div
                        className={styles.abilityFill}
                        style={{ width: `${item.rate ?? 0}%` }}
                      />
                    </div>
                    <span>{item.rate === null ? "待测" : `${item.rate}%`}</span>
                  </div>
                ))}
                <p className={styles.slotTip}>
                  深潜研习的航行手札、能力画像与错题锚点同普通卡片轨道分开记录。
                </p>
              </div>
            )}

            {archiveTab === "archive" && (
              <div
                id={journalId + "-panel"}
                role="tabpanel"
                aria-labelledby={journalId + "-" + archiveTab}
                tabIndex={0}
                className={styles.abilityGrid}
              >
                {summary.learnedList.length === 0 ? (
                  <p className={styles.slotTip}>完成任意一个词的三步研习后，它的多义批注会自动收入这里。</p>
                ) : (
                  <div className={styles.ledgerList}>
                    {summary.learnedList.map((entry) => (
                      <div key={entry.wordId} className={styles.archiveRow}>
                        <div className={styles.archiveHead}>
                          <Link
                            href={`/study/${entry.wordId}`}
                            className={styles.archiveWordLink}
                            onClick={journal.dismiss}
                          >
                            {entry.word}
                          </Link>
                          <span className={styles.archiveBrief}>{entry.meaning}</span>
                        </div>
                        <ul className={styles.archivePoints}>
                          {entry.knowledgePoints.map((kp, i) => (
                            <li key={i}>{kp}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {archiveTab === "mistakes" && (
              <div
                id={journalId + "-panel"}
                role="tabpanel"
                aria-labelledby={journalId + "-" + archiveTab}
                tabIndex={0}
                className={styles.abilityGrid}
              >
                <div className={styles.catRow}>
                  <button
                    type="button"
                    className={`${styles.catChip} ${mistakeFilter === "all" ? styles.catChipActive : ""}`}
                    onClick={() => setMistakeFilter("all")}
                  >
                    全部（{courseState.mistakes.length}）
                  </button>
                  {(Object.keys(AI_MISTAKE_LABELS) as AiMistakeCategory[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`${styles.catChip} ${mistakeFilter === cat ? styles.catChipActive : ""}`}
                      onClick={() => setMistakeFilter(cat)}
                    >
                      {AI_MISTAKE_LABELS[cat]}
                    </button>
                  ))}
                </div>

                {filteredMistakes.length === 0 ? (
                  <p className={styles.slotTip}>当前分类暂无错题记录。</p>
                ) : (
                  <div className={styles.ledgerList}>
                    {filteredMistakes.map((m) => (
                      <div key={m.id} className={styles.mistakeRow}>
                        <div className={styles.mistakeMeta}>
                          <span>
                            <strong lang="en">{m.word}</strong> · {m.stageTitle}{" "}
                            <span className={styles.mistakeBadge}>{AI_MISTAKE_LABELS[m.category]}</span>
                          </span>
                          <button
                            type="button"
                            className={styles.iconBtn}
                            aria-label="移出该错题"
                            onClick={() => removeAiMistake(m.id, scope)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                        <div>题面：{m.prompt}</div>
                        <div className={styles.mistakeUserText}>你的作答：{m.userAnswer}</div>
                        <div className={styles.diffPassText}>参考答案：{m.referenceAnswer}</div>
                        <div className={styles.reviewExplain}>{m.feedback}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </dialog>
      )}
    </div>
  );
}
