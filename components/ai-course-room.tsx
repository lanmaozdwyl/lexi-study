"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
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
import { setCompanionContext } from "@/lib/companion-personas";
import { browserDictionaryLoader, searchDictionary, type DictionaryHit } from "@/lib/dictionary-search";
import { useDictEntry } from "@/lib/official-books-client";
import {
  buildProductionChallenge,
  evaluateProductionSubmission,
  type ProductionGradeResult,
} from "@/lib/study-ai-lesson";
import type { WordItem } from "@/lib/study-data";
import { StudyCompanionAnchor } from "./companion-slot";
import { InteractiveSentence } from "./inline-word-lookup";
import { InlineByokModal, StudyTrackSwitch, useByokReady } from "./study-ai-step";
import styles from "./ai-course-room.module.css";

const EMPTY_COURSE_STATE = createEmptyAiCourseState();

function useAiCourseState() {
  return useSyncExternalStore(
    subscribeAiCourseState,
    readAiCourseState,
    () => EMPTY_COURSE_STATE,
  );
}

type StageIndex = 0 | 1 | 2 | 3; // 0: en-to-zh, 1: dialogue, 2: zh-to-en-slots, 3: done

export function AiCourseRoom({
  words,
  backHref,
  backLabel = "退出",
  onSpeakText,
}: {
  words: readonly WordItem[];
  backHref: string;
  backLabel?: string;
  onSpeakText: (text: string) => void;
}) {
  const courseState = useAiCourseState();
  const summary = useMemo(() => summarizeAiCourse(courseState), [courseState]);
  const { ready: aiReady, config: aiConfig } = useByokReady();

  const [wordIdx, setWordIdx] = useState(0);
  const currentWord = words[Math.min(wordIdx, Math.max(0, words.length - 1))];
  const dictState = useDictEntry(currentWord?.id);

  // Allow live AI override lesson per wordId
  const [liveLessonMap, setLiveLessonMap] = useState<Record<string, AiCourseLesson>>({});
  const [liveGenerating, setLiveGenerating] = useState(false);
  const [liveError, setLiveError] = useState("");

  const lesson = useMemo<AiCourseLesson | null>(() => {
    if (!currentWord) return null;
    if (liveLessonMap[currentWord.id]) return liveLessonMap[currentWord.id];
    return buildAiLessonForWord(
      currentWord,
      dictState.entry?.examples,
      dictState.entry?.collocations,
    );
  }, [currentWord, dictState.entry?.examples, dictState.entry?.collocations, liveLessonMap]);

  // Modals & top-bar lookup
  const [configOpen, setConfigOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveTab, setArchiveTab] = useState<"ability" | "archive" | "mistakes">("ability");
  const [mistakeFilter, setMistakeFilter] = useState<AiMistakeCategory | "all">("all");

  const [lookupQuery, setLookupQuery] = useState("");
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

  // Per-word interactive stage state
  const [stageIdx, setStageIdx] = useState<StageIndex>(0);
  const [kpCursor, setKpCursor] = useState(0);
  const [unlockedKps, setUnlockedKps] = useState<string[]>([]);

  // Stage 1: en-to-zh
  const [zhInput, setZhInput] = useState("");
  const [enToZhBusy, setEnToZhBusy] = useState(false);
  const [enToZhError, setEnToZhError] = useState("");
  const [enToZhResult, setEnToZhResult] = useState<EnToZhGradeResult | null>(null);
  const zhInputRef = useRef<HTMLInputElement>(null);

  // Stage 2: dialogue
  const [dialoguePicked, setDialoguePicked] = useState<number | null>(null);
  const [dialogueWrongSet, setDialogueWrongSet] = useState<number[]>([]);
  const [dialoguePassed, setDialoguePassed] = useState(false);

  // Stage 3: zh-to-en word-by-word slots (+ optional free sentence toggle)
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
  }, []);

  const lessonKey = lesson ? `${lesson.wordId}:${lesson.source}:${lesson.stages[2].targetEn}` : "";
  const prevLessonKeyRef = useRef("");
  useEffect(() => {
    if (lessonKey && lessonKey !== prevLessonKeyRef.current) {
      prevLessonKeyRef.current = lessonKey;
      resetLessonProgress(lesson);
    }
  }, [lessonKey, lesson, resetLessonProgress]);

  // Keep companion XiaoZhou aware of the exact current stage sentence!
  useEffect(() => {
    if (!currentWord || !lesson) return;
    const activeSentence =
      stageIdx === 0
        ? lesson.stages[0].sentence
        : stageIdx === 1
          ? lesson.stages[1].speakerLine
          : lesson.stages[2].targetEn;
    setCompanionContext({
      wordId: currentWord.id,
      word: currentWord.word,
      wordHidden: false,
      resolved: true,
      phonetic: currentWord.phonetic,
      pos: currentWord.partOfSpeech,
      meaning: lesson.briefMeaning,
      context: activeSentence,
      contextZh:
        stageIdx === 0
          ? lesson.stages[0].referenceZh
          : stageIdx === 1
            ? lesson.stages[1].intentZh
            : lesson.stages[2].zhPrompt,
      routeLabel: "AI 沉浸小课",
    });
  }, [currentWord, lesson, stageIdx]);

  // Top-bar dictionary search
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

  useEffect(() => () => window.clearTimeout(lookupTimerRef.current), []);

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
      setStageIdx(nextStage);
      if (nextStage === 1) {
        unlockKnowledgePoint(lesson.stages[1].knowledgePoint);
      } else if (nextStage === 2) {
        unlockKnowledgePoint(lesson.stages[2].knowledgePoint);
        window.setTimeout(() => slotInputRefs.current[0]?.focus(), 40);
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
        });
      }
    },
    [lesson, currentWord, unlockKnowledgePoint],
  );

  // Stage 1: submit Chinese translation
  async function handleEnToZhSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!lesson || !currentWord || enToZhBusy) return;
    if (!zhInput.trim()) {
      setEnToZhError("请先输入你的中文译文。");
      return;
    }
    setEnToZhBusy(true);
    setEnToZhError("");
    try {
      const res = await evaluateEnToZhStage(lesson.stages[0], currentWord.word, zhInput);
      setEnToZhResult(res);
      recordAiStageResult("translation", res.passed);
      recordAiStageResult("meaning", res.passed);
      if (!res.passed) {
        recordAiMistake({
          wordId: currentWord.id,
          word: currentWord.word,
          category: res.mistakeCategory ?? "meaning",
          stageTitle: "语境英译中",
          prompt: lesson.stages[0].sentence,
          userAnswer: zhInput.trim(),
          referenceAnswer: res.referenceZh,
          feedback: res.explanation,
        });
      }
    } catch (err) {
      setEnToZhError(err instanceof Error ? err.message : "批改未完成，请检查网络或密钥。");
    } finally {
      setEnToZhBusy(false);
    }
  }

  async function handleEnToZhOfflineFallback() {
    if (!lesson || !currentWord || !zhInput.trim()) return;
    const res = await evaluateEnToZhStage(lesson.stages[0], currentWord.word, zhInput, {
      forceLocal: true,
    });
    setEnToZhError("");
    setEnToZhResult(res);
    recordAiStageResult("translation", res.passed);
  }

  function handleRetryEnToZh() {
    setEnToZhResult(null);
    setEnToZhError("");
    window.setTimeout(() => {
      zhInputRef.current?.focus();
      zhInputRef.current?.select();
    }, 30);
  }

  // Stage 2: pick dialogue option
  const handlePickDialogue = useCallback(
    (idx: number) => {
      if (!lesson || !currentWord || dialoguePassed) return;
      const opt = lesson.stages[1].options[idx];
      if (!opt) return;
      setDialoguePicked(idx);
      if (opt.correct) {
        setDialoguePassed(true);
        recordAiStageResult("dialogue", true);
        recordAiStageResult("usage", true);
      } else {
        setDialogueWrongSet((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
        recordAiStageResult("dialogue", false);
        recordAiMistake({
          wordId: currentWord.id,
          word: currentWord.word,
          category: "usage",
          stageTitle: "情景对话回应",
          prompt: `${lesson.stages[1].speaker}：${lesson.stages[1].speakerLine}`,
          userAnswer: opt.text,
          referenceAnswer: lesson.stages[1].options.find((o) => o.correct)?.text ?? "",
          feedback: opt.feedback,
        });
      }
    },
    [lesson, currentWord, dialoguePassed],
  );

  // Stage 3: word-by-word slot checking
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
      recordAiStageResult("reorder", true);
      recordAiStageResult("translation", true);
      enterStage(3);
      return;
    }

    recordAiStageResult("reorder", false);
    const assembled = slots.map((_, i) => (slotValues[i] ?? "").trim() || "___").join(" ");
    setSlotErrorMsg(`还有 ${wrongIndices.length} 个词需要调整（标红格子），可按空格切换或点「显示答案」核对。`);
    recordAiMistake({
      wordId: currentWord.id,
      word: currentWord.word,
      category: "spelling",
      stageTitle: "补全英文句子",
      prompt: lesson.stages[2].zhPrompt,
      userAnswer: assembled,
      referenceAnswer: lesson.stages[2].targetEn,
      feedback: `第 ${wrongIndices.map((i) => i + 1).join("、")} 个词拼写或词形有误。`,
    });
    slotInputRefs.current[wrongIndices[0]]?.focus();
  }, [lesson, currentWord, slots, slotValues, enterStage]);

  function handleSlotChange(idx: number, raw: string) {
    // If user types a space inside a slot, advance to next slot seamlessly
    if (raw.includes(" ")) {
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
      if (idx + 1 < slots.length) {
        slotInputRefs.current[idx + 1]?.focus();
      }
      return;
    }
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
    if (slotErrorMsg) setSlotErrorMsg("");
  }

  function handleSlotKeyDown(idx: number, e: ReactKeyboardEvent<HTMLInputElement>) {
    if (e.key === " " && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (idx + 1 < slots.length) {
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
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleCheckSlots();
    }
  }

  // Optional free sentence submission in Stage 3
  async function handleFreeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentWord || freeBusy) return;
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
      });
      setFreeResult(graded);
      recordAiStageResult("usage", graded.passed);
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
        });
      }
    } catch (err) {
      setFreeError(err instanceof Error ? err.message : "批改失败，请检查配置或改用逐词补全。");
    } finally {
      setFreeBusy(false);
    }
  }

  // Live AI lesson regeneration via DeepSeek / SiliconFlow / Ollama
  async function handleLiveGenerate() {
    if (!currentWord || liveGenerating) return;
    if (!aiReady) {
      setConfigOpen(true);
      return;
    }
    setLiveGenerating(true);
    setLiveError("");
    try {
      const fresh = await generateLiveAiLesson(currentWord, dictState.entry?.examples);
      setLiveLessonMap((prev) => ({ ...prev, [currentWord.id]: fresh }));
    } catch (err) {
      setLiveError(err instanceof Error ? err.message : "AI 出题未完成，请稍后重试。");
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

  // Global keyboard shortcuts for crisp ClingAI flow (1/2/3 in dialogue, Enter to advance)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (configOpen || archiveOpen || e.defaultPrevented || e.isComposing) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (stageIdx === 0 && enToZhResult?.passed && e.key === "Enter") {
        e.preventDefault();
        enterStage(1);
      } else if (stageIdx === 1) {
        if (!dialoguePassed && (e.key === "1" || e.key === "2" || e.key === "3")) {
          e.preventDefault();
          handlePickDialogue(Number(e.key) - 1);
        } else if (dialoguePassed && e.key === "Enter") {
          e.preventDefault();
          enterStage(2);
        }
      } else if (stageIdx === 3 && e.key === "Enter") {
        e.preventDefault();
        if (wordIdx + 1 < words.length) {
          setWordIdx((i) => i + 1);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [configOpen, archiveOpen, stageIdx, enToZhResult, dialoguePassed, enterStage, handlePickDialogue, wordIdx, words.length]);

  if (!currentWord || !lesson) {
    return (
      <div className={styles.shell}>
        <div className={styles.topbar}>
          <Link className={styles.backBtn} href={backHref}>
            <ArrowLeft size={16} aria-hidden />
            <span>{backLabel}</span>
          </Link>
          <StudyTrackSwitch />
        </div>
        <div className={styles.stageCanvas}>
          <p className={styles.promptLabel}>正在准备 AI 语境小课…</p>
        </div>
      </div>
    );
  }

  const activeKnowledge = unlockedKps[Math.min(kpCursor, Math.max(0, unlockedKps.length - 1))] ?? lesson.stages[0].knowledgePoint;
  const filteredMistakes = mistakeFilter === "all"
    ? courseState.mistakes
    : courseState.mistakes.filter((m) => m.category === mistakeFilter);

  return (
    <div className={styles.shell} data-ai-course-room="true">
      {/* Top Bar */}
      <header className={styles.topbar}>
        <div className={styles.topLeft}>
          <Link className={styles.backBtn} href={backHref}>
            <ArrowLeft size={15} aria-hidden />
            <span>{backLabel}</span>
          </Link>

          <StudyTrackSwitch />

          <div className={styles.lookupBox}>
            <Search size={14} className={styles.lookupIcon} aria-hidden />
            <input
              type="text"
              className={styles.lookupInput}
              aria-label="查词或翻译"
              placeholder="查词或翻译"
              value={lookupQuery}
              onChange={(e) => handleLookupChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  handleLookupChange("");
                }
              }}
            />
            {lookupQuery && (
              <button
                type="button"
                className={styles.lookupClear}
                aria-label="清空查词"
                onClick={() => handleLookupChange("")}
              >
                <X size={13} />
              </button>
            )}
            {lookupQuery.trim() && (
              <div className={styles.lookupDropdown} role="region" aria-label="快捷查词结果">
                {lookupBusy ? (
                  <div className={styles.lookupRow}>查询中…</div>
                ) : lookupHits.length === 0 ? (
                  <div className={styles.lookupRow}>未查到 “{lookupQuery}”</div>
                ) : (
                  lookupHits.map((hit) => (
                    <button
                      key={hit.id}
                      type="button"
                      className={styles.lookupRow}
                      onClick={() => onSpeakText(hit.word)}
                    >
                      <span>
                        <span className={styles.lookupWord} lang="en">{hit.word}</span>
                        {hit.phonetic && <span className={styles.lookupPhonetic} lang="en">{hit.phonetic}</span>}
                        <span className={styles.lookupZh}>{hit.shortZh}</span>
                      </span>
                      <Volume2 size={14} aria-hidden />
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        <div className={styles.topCenter}>
          <div className={styles.wordMeta}>
            <div className={styles.wordHeadRow}>
              <h1 className={styles.wordTitle} lang="en">{lesson.word}</h1>
              <button
                type="button"
                className={styles.wordAudioBtn}
                aria-label={`朗读 ${lesson.word}`}
                onClick={() => onSpeakText(lesson.word)}
              >
                <Volume2 size={15} />
              </button>
            </div>
            <span className={styles.wordBrief} title={lesson.briefMeaning}>
              {lesson.briefMeaning}
            </span>
          </div>

          <button
            type="button"
            className={styles.statCluster}
            aria-label="打开单词档案与能力诊断"
            onClick={() => setArchiveOpen(true)}
          >
            <span className={styles.statItem}>
              <strong>{summary.learnedCount}</strong>
              <span>已学</span>
            </span>
            <span className={styles.statItem}>
              <strong>{summary.mistakeCount}</strong>
              <span>错题</span>
            </span>
            <BookOpen size={15} aria-hidden />
          </button>
        </div>

        <div className={styles.topRight}>
          <button
            type="button"
            className={`${styles.aiPillBtn} ${aiReady ? styles.aiPillReady : ""}`}
            onClick={() => setConfigOpen(true)}
          >
            <KeyRound size={13} aria-hidden />
            <span>{aiReady ? `AI · ${aiConfig?.model}` : "接入 DeepSeek / AI"}</span>
          </button>
          <StudyCompanionAnchor
            mood={stageIdx === 3 ? "streak" : enToZhResult?.passed === false ? "wrong" : "focus"}
            combo={summary.learnedCount}
          />
        </div>
      </header>

      {/* Dynamic Gold Knowledge Banner (exact ClingAI signature) */}
      <div className={styles.knowledgeBanner} role="region" aria-label="本词知识点">
        <div className={styles.knowledgeText}>
          <span className={styles.knowledgeBadge}>知识点</span>
          <span>{activeKnowledge}</span>
        </div>
        <div className={styles.knowledgePager} aria-label="切换知识点">
          <button
            type="button"
            className={styles.pagerBtn}
            aria-label="上一条知识点"
            disabled={kpCursor <= 0}
            onClick={() => setKpCursor((c) => Math.max(0, c - 1))}
          >
            <ChevronLeft size={14} />
          </button>
          <span>
            {Math.min(kpCursor + 1, Math.max(1, unlockedKps.length))}/{Math.max(1, unlockedKps.length)}
          </span>
          <button
            type="button"
            className={styles.pagerBtn}
            aria-label="下一条知识点"
            disabled={kpCursor >= unlockedKps.length - 1}
            onClick={() => setKpCursor((c) => Math.min(unlockedKps.length - 1, c + 1))}
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {/* Single-Focus Interactive Stage */}
      <main className={styles.stageCanvas} aria-label="AI 沉浸小课闯关区">
        <div className={styles.stageHeader}>
          <div className={styles.stepPills} role="list" aria-label="本词关卡进度">
            {[
              { id: 0, label: "1 语境英译中" },
              { id: 1, label: "2 情景对话回应" },
              { id: 2, label: "3 补全英文句子" },
            ].map((step) => {
              const isDone = stageIdx > step.id;
              const isActive = stageIdx === step.id;
              return (
                <span
                  key={step.id}
                  role="listitem"
                  className={`${styles.stepPill} ${
                    isDone ? styles.stepPillDone : isActive ? styles.stepPillActive : ""
                  }`}
                >
                  {isDone ? "✓ " : ""}
                  {step.label}
                </span>
              );
            })}
          </div>

          <button
            type="button"
            className={styles.liveGenBtn}
            disabled={liveGenerating}
            onClick={() => void handleLiveGenerate()}
            title={aiReady ? "由已接入的大模型实时为本词重新定制 3 道新关卡" : "接入 DeepSeek / 硅基流动等 AI 模型后可动态定制关卡"}
          >
            <Sparkles size={13} aria-hidden />
            <span>{liveGenerating ? "AI 出题中…" : "AI 实时换题"}</span>
          </button>
        </div>

        {liveError && <p className={styles.errorText} role="alert">{liveError}</p>}

        {/* STAGE 1: EN -> ZH Translation with red/green diff & retry */}
        {stageIdx === 0 && (
          <section className={styles.stageBody} aria-label="关卡一：语境英译中">
            <p className={styles.promptLabel}>把下面的英文译成自然中文。</p>

            <div className={styles.heroSentenceRow}>
              <InteractiveSentence
                text={lesson.stages[0].sentence}
                targetWord={lesson.word}
                className={styles.heroSentence}
              />
              <button
                type="button"
                className={styles.wordAudioBtn}
                aria-label="朗读英文例句"
                onClick={() => onSpeakText(lesson.stages[0].sentence)}
              >
                <Volume2 size={18} />
              </button>
            </div>

            {!enToZhResult && (
              <form className={styles.pillForm} onSubmit={(e) => void handleEnToZhSubmit(e)}>
                <input
                  ref={zhInputRef}
                  type="text"
                  className={styles.pillInput}
                  aria-label="输入中文译文"
                  placeholder="输入你的中文译文…"
                  value={zhInput}
                  onChange={(e) => {
                    setZhInput(e.target.value);
                    if (enToZhError) setEnToZhError("");
                  }}
                />
                <button
                  type="submit"
                  className={styles.pillSubmit}
                  aria-label="提交中文译文"
                  disabled={enToZhBusy}
                >
                  <ArrowUp size={18} />
                </button>
              </form>
            )}

            {enToZhError && (
              <p className={styles.errorText} role="alert">
                {enToZhError}{" "}
                {aiReady && zhInput.trim() && (
                  <button
                    type="button"
                    className={styles.modeSwitchLink}
                    onClick={() => void handleEnToZhOfflineFallback()}
                  >
                    改用本地对照批改
                  </button>
                )}
              </p>
            )}

            {enToZhResult && (
              <div
                className={`${styles.diffCard} ${
                  enToZhResult.passed ? styles.diffCardPass : styles.diffCardFail
                }`}
                role="status"
              >
                {enToZhResult.passed ? (
                  <>
                    <p className={`${styles.diffUserLine} ${styles.diffPassText}`}>{zhInput.trim()}</p>
                    <p className={styles.diffExplain}>{enToZhResult.explanation}</p>
                    <p className={styles.diffExplain}>
                      参考译法：{enToZhResult.referenceZh}
                    </p>
                    <div className={styles.actionRow}>
                      <button
                        type="button"
                        className="button button-primary"
                        onClick={() => enterStage(1)}
                      >
                        进入下一关（情景回应）
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className={styles.diffUserLine} aria-label="你的译文差异对比">
                      {enToZhResult.userDiff.map((seg, i) => (
                        <span key={i} className={seg.matched ? styles.diffNeutral : styles.diffWrong}>
                          {seg.text}
                        </span>
                      ))}
                    </p>
                    <p className={styles.diffRefLine} aria-label="参考译文高亮">
                      {enToZhResult.referenceDiff.map((seg, i) => (
                        <span key={i} className={seg.matched ? styles.diffNeutral : styles.diffGood}>
                          {seg.text}
                        </span>
                      ))}
                    </p>
                    <p className={styles.diffExplain}>{enToZhResult.explanation}</p>
                    {enToZhResult.suggestions[0] && (
                      <p className={styles.diffExplain}>{enToZhResult.suggestions[0]}</p>
                    )}
                    <div className={styles.actionRow}>
                      <button
                        type="button"
                        className="button button-primary"
                        onClick={handleRetryEnToZh}
                      >
                        <RotateCcw size={14} aria-hidden /> 重新尝试
                      </button>
                      <button
                        type="button"
                        className="button button-quiet"
                        onClick={() => enterStage(1)}
                      >
                        跳过此步
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {!enToZhResult && (
              <button
                type="button"
                className="button button-quiet"
                onClick={() => enterStage(1)}
              >
                跳过此步
              </button>
            )}
          </section>
        )}

        {/* STAGE 2: Situational Dialogue Response */}
        {stageIdx === 1 && (
          <section className={styles.stageBody} aria-label="关卡二：情景对话回应">
            <p className={styles.promptLabel}>根据对话情境选择最自然的回应。</p>

            <div className={styles.dialogueGrid}>
              <div className={styles.speakerBubble}>
                <div className={styles.speakerTag}>
                  <span>{lesson.stages[1].speaker} 对你说</span>
                  <button
                    type="button"
                    className={styles.wordAudioBtn}
                    aria-label="朗读对方对话"
                    onClick={() => onSpeakText(lesson.stages[1].speakerLine)}
                  >
                    <Volume2 size={15} />
                  </button>
                </div>
                <InteractiveSentence
                  text={lesson.stages[1].speakerLine}
                  showHint
                  className={styles.speakerText}
                />
              </div>

              <div className={styles.optionsCol}>
                <p className={styles.intentText}>{lesson.stages[1].intentZh}</p>
                {lesson.stages[1].options.map((opt, idx) => {
                  const isPicked = dialoguePicked === idx;
                  const isWrongTried = dialogueWrongSet.includes(idx);
                  const showRight = dialoguePassed && opt.correct;
                  const showWrong = isWrongTried && !opt.correct;
                  return (
                    <button
                      key={idx}
                      type="button"
                      className={`${styles.dialogueOpt} ${
                        showRight ? styles.dialogueOptRight : showWrong ? styles.dialogueOptWrong : ""
                      }`}
                      disabled={dialoguePassed}
                      onClick={() => handlePickDialogue(idx)}
                    >
                      <span className={styles.optNum}>{idx + 1}</span>
                      <span>
                        <span lang="en">{opt.text}</span>
                        {(isPicked || showWrong || showRight) && (
                          <span className={styles.optFeedback}>{opt.feedback}</span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={styles.actionRow}>
              {dialoguePassed ? (
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => enterStage(2)}
                >
                  进入下一关（补全英文句子）
                </button>
              ) : (
                <button
                  type="button"
                  className="button button-quiet"
                  onClick={() => enterStage(2)}
                >
                  跳过此步
                </button>
              )}
            </div>
          </section>
        )}

        {/* STAGE 3: Word-by-word Chinese-to-English Slot Fill (ClingAI signature!) */}
        {stageIdx === 2 && (
          <section className={styles.stageBody} aria-label="关卡三：补全英文句子">
            <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap", justifyContent: "center" }}>
              <p className={styles.promptLabel}>
                {freeMode ? "用新学的词自由造一句英文" : "根据中文，补全英文句子"}
              </p>
              <button
                type="button"
                className={styles.modeSwitchLink}
                onClick={() => {
                  setFreeMode((v) => !v);
                  setFreeError("");
                }}
              >
                {freeMode ? "切回逐词补全" : "改做自由造句（AI 批改）"}
              </button>
            </div>

            {!freeMode ? (
              <>
                <div className={styles.zhPromptRow}>
                  <h2 className={styles.zhPromptText}>{lesson.stages[2].zhPrompt}</h2>
                  <button
                    type="button"
                    className={styles.showAnswerBtn}
                    onClick={() => setShowSlotAnswer((v) => !v)}
                  >
                    {showSlotAnswer ? "隐藏答案" : "显示答案"}
                  </button>
                </div>

                {showSlotAnswer && (
                  <div className={styles.answerRevealBox} role="region" aria-label="参考英文答案">
                    <span lang="en">{lesson.stages[2].targetEn}</span>
                    <button
                      type="button"
                      className={styles.wordAudioBtn}
                      aria-label="朗读参考英文句"
                      onClick={() => onSpeakText(lesson.stages[2].targetEn)}
                    >
                      <Volume2 size={15} />
                    </button>
                  </div>
                )}

                <div className={styles.slotsWrap} role="group" aria-label="逐词填空输入框">
                  {slots.map((slot, idx) => {
                    const status = slotStatuses[idx] ?? "idle";
                    const widthCh = Math.max(4.6, slot.letterCount + 2.4);
                    return (
                      <span key={slot.index} className={styles.slotUnit}>
                        {slot.prefix && <span className={styles.slotPunct}>{slot.prefix}</span>}
                        <span className={styles.slotFieldWrap}>
                          <input
                            ref={(el) => {
                              slotInputRefs.current[idx] = el;
                            }}
                            type="text"
                            autoComplete="off"
                            autoCorrect="off"
                            autoCapitalize="off"
                            spellCheck={false}
                            aria-label={`第 ${idx + 1} 个单词，共 ${slot.letterCount} 个字母`}
                            className={`${styles.slotInput} ${
                              status === "ok" ? styles.slotOk : status === "err" ? styles.slotErr : ""
                            }`}
                            style={{ width: `${widthCh}ch` }}
                            value={slotValues[idx] ?? ""}
                            onChange={(e) => handleSlotChange(idx, e.target.value)}
                            onKeyDown={(e) => handleSlotKeyDown(idx, e)}
                          />
                          <span className={styles.slotGuide} aria-hidden>
                            <span className={styles.slotDashes}>
                              {"-".repeat(Math.min(10, slot.letterCount))}
                            </span>
                            <span>{slot.letterCount}</span>
                          </span>
                        </span>
                        {slot.suffix && <span className={styles.slotPunct}>{slot.suffix}</span>}
                      </span>
                    );
                  })}
                </div>

                {slotErrorMsg && <p className={styles.errorText} role="alert">{slotErrorMsg}</p>}
                <p className={styles.slotHintLine}>按空格跳到下一个单词，按 Enter 提交检查</p>

                <div className={styles.actionRow}>
                  <button
                    type="button"
                    className="button button-primary"
                    onClick={handleCheckSlots}
                  >
                    检查并完成
                  </button>
                  <button
                    type="button"
                    className="button button-quiet"
                    onClick={() => enterStage(3)}
                  >
                    跳过此步
                  </button>
                </div>
              </>
            ) : (
              <form className={styles.freeBox} onSubmit={(e) => void handleFreeSubmit(e)}>
                <p className={styles.intentText}>
                  请用 <strong lang="en">{lesson.word}</strong>（{lesson.briefMeaning}）写一个完整的英文句子：
                </p>
                <textarea
                  className={styles.freeTextarea}
                  aria-label="输入你的英文造句"
                  placeholder={`用 ${lesson.word} 写一句自然的英文…`}
                  value={freeDraft}
                  onChange={(e) => {
                    setFreeDraft(e.target.value);
                    if (freeError) setFreeError("");
                  }}
                />
                {freeError && <p className={styles.errorText} role="alert">{freeError}</p>}
                <div className={styles.actionRow}>
                  <button type="submit" className="button button-primary" disabled={freeBusy}>
                    {freeBusy ? "正在批改…" : aiReady ? "AI 实时批改" : "提交批改（本地参考）"}
                  </button>
                  <button type="button" className="button button-quiet" onClick={() => enterStage(3)}>
                    完成本词
                  </button>
                </div>
                {freeResult && (
                  <div
                    className={`${styles.diffCard} ${
                      freeResult.passed ? styles.diffCardPass : styles.diffCardFail
                    }`}
                    role="status"
                  >
                    <p className={styles.diffExplain}>
                      <strong>
                        {freeResult.source === "ai" ? "AI 实时批改" : "本地参考批改"} · {freeResult.score} 分
                      </strong>
                      {" — "}
                      {freeResult.explanation}
                    </p>
                    {freeResult.naturalRewrites[0] && (
                      <p className={styles.diffExplain}>
                        地道参考：<span lang="en">{freeResult.naturalRewrites[0]}</span>
                      </p>
                    )}
                    {freeResult.passed && (
                      <div className={styles.actionRow}>
                        <button type="button" className="button button-primary" onClick={() => enterStage(3)}>
                          完成本词
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </form>
            )}
          </section>
        )}

        {/* STAGE 4: Word Complete Screen */}
        {stageIdx === 3 && (
          <section className={styles.doneWrap} aria-label="本词完成总结">
            <div className={styles.doneCircle} aria-hidden>
              <Check size={28} />
            </div>
            <h2 className={styles.doneTitle}>
              <span lang="en">{lesson.word}</span> 本轮完成
            </h2>
            <p className={styles.promptLabel}>{lesson.briefMeaning}</p>

            <div className={styles.kpArchiveList}>
              <h4>已沉淀到「单词档案」的本词知识点</h4>
              <ul>
                <li>{lesson.stages[0].knowledgePoint}</li>
                <li>{lesson.stages[1].knowledgePoint}</li>
                <li>{lesson.stages[2].knowledgePoint}</li>
              </ul>
            </div>

            <div className={styles.actionRow}>
              {wordIdx + 1 < words.length ? (
                <button
                  type="button"
                  className="button button-primary"
                  onClick={handleNextWord}
                >
                  继续下一个词（{words[wordIdx + 1].word}）
                </button>
              ) : (
                <Link className="button button-primary" href="/study">
                  继续背词（进入下一轮）
                </Link>
              )}
              <button
                type="button"
                className="button button-soft"
                onClick={() => setArchiveOpen(true)}
              >
                查看单词档案与错题本
              </button>
              <button
                type="button"
                className="button button-quiet"
                onClick={() => resetLessonProgress(lesson)}
              >
                重练本词
              </button>
            </div>
          </section>
        )}
      </main>

      {/* AI Model Configuration Modal */}
      {configOpen && (
        <InlineByokModal initial={aiConfig} onClose={() => setConfigOpen(false)} />
      )}

      {/* Word Archive / Ability Diagnosis / Mistake Book Modal */}
      {archiveOpen && (
        <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-label="AI 小课学习档案">
          <div className={styles.modalCard}>
            <div className={styles.modalHead}>
              <h3>AI 小课档案 · 独立进度与错题本</h3>
              <button
                type="button"
                className={styles.wordAudioBtn}
                aria-label="关闭学习档案"
                onClick={() => setArchiveOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalTabs} role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={archiveTab === "ability"}
                className={`${styles.modalTab} ${archiveTab === "ability" ? styles.modalTabActive : ""}`}
                onClick={() => setArchiveTab("ability")}
              >
                能力诊断
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={archiveTab === "archive"}
                className={`${styles.modalTab} ${archiveTab === "archive" ? styles.modalTabActive : ""}`}
                onClick={() => setArchiveTab("archive")}
              >
                单词档案（{summary.learnedCount}）
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={archiveTab === "mistakes"}
                className={`${styles.modalTab} ${archiveTab === "mistakes" ? styles.modalTabActive : ""}`}
                onClick={() => setArchiveTab("mistakes")}
              >
                AI 错题本（{summary.mistakeCount}）
              </button>
            </div>

            {archiveTab === "ability" && (
              <div className={styles.abilityGrid}>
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
                <p className={styles.slotHintLine}>
                  AI 小课的进度、知识点档案与错题本与普通卡片轨道完全分开记录。
                </p>
              </div>
            )}

            {archiveTab === "archive" && (
              <div className={styles.abilityGrid}>
                {summary.learnedList.length === 0 ? (
                  <p className={styles.slotHintLine}>完成任意一个单词的 3 关小课后，它的多义知识点会自动沉淀到这里。</p>
                ) : (
                  summary.learnedList.map((entry) => (
                    <div key={entry.wordId} className={styles.archiveCard}>
                      <div className={styles.archiveHead}>
                        <Link
                          href={`/study/${entry.wordId}`}
                          className={styles.archiveWordLink}
                          onClick={() => setArchiveOpen(false)}
                        >
                          {entry.word}
                        </Link>
                        <span className={styles.wordBrief}>{entry.meaning}</span>
                      </div>
                      <ul style={{ margin: "4px 0 0", paddingLeft: "18px", fontSize: "13px", lineHeight: 1.5 }}>
                        {entry.knowledgePoints.map((kp, i) => (
                          <li key={i}>{kp}</li>
                        ))}
                      </ul>
                    </div>
                  ))
                )}
              </div>
            )}

            {archiveTab === "mistakes" && (
              <div className={styles.abilityGrid}>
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
                  <p className={styles.slotHintLine}>当前分类暂无错题记录。</p>
                ) : (
                  filteredMistakes.map((m) => (
                    <div key={m.id} className={styles.mistakeItem}>
                      <div className={styles.mistakeMeta}>
                        <span>
                          <strong lang="en">{m.word}</strong> · {m.stageTitle}{" "}
                          <span className={styles.mistakeBadge}>{AI_MISTAKE_LABELS[m.category]}</span>
                        </span>
                        <button
                          type="button"
                          className={styles.wordAudioBtn}
                          aria-label="移出该错题"
                          onClick={() => removeAiMistake(m.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div>题面：{m.prompt}</div>
                      <div className={styles.diffWrong}>你的作答：{m.userAnswer}</div>
                      <div className={styles.diffPassText}>参考答案：{m.referenceAnswer}</div>
                      <div className={styles.diffExplain}>{m.feedback}</div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
