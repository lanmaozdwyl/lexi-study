"use client";

import Link from "next/link";
import { choiceOrder } from "@/public/offline-store.js";
import { TURN_EVENT } from "@/lib/day-night";
import { StudyCompanionAnchor } from "./companion-slot";
import { InteractiveSentence } from "./inline-word-lookup";
import { StudyWordTools } from "./word-tools";
import { keepStudyEditorVisible } from "./study-editor";
import { RecallPractice } from "./recall-practice";
import { SentencePractice } from "./sentence-practice";
import { sentenceFromWord } from "@/lib/sentence-practice";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore, type CSSProperties, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronDown, ChevronsRight, CircleHelp, Maximize2, Minimize2, MousePointerClick, RotateCcw, Settings2, Shuffle, Volume2, VolumeX, X } from "lucide-react";
import { studyRoundReview } from "@/lib/study-round-review";
import { answerOutcome, countSpellLetters, recordCardAnswer, startStudyRound, studyRoundReducer, type ConsolidationPlan } from "@/lib/study-round";
import { wordCollocations } from "@/lib/collocations";
import { otherCommonSenses } from "@/lib/polysemy";
import { saveStudyTrack } from "@/lib/study-ai-lesson";
import dynamic from "next/dynamic";
import { StudyTrackSwitch, useStudyTrack } from "./study-ai-step";
import {
  buildConsolidationWord,
  consolidationMaxStage,
  consolidationModeForStage,
  consolidationStageBadge,
  readConsolidationLevel,
  subscribeConsolidationLevel,
  type ConsolidationLevel,
} from "@/lib/study-consolidation";
import { practiceExample } from "@/lib/question-builder";
import { contextSense, fitsStudyExample, isOriginalExample } from "@/lib/context-senses";
import styles from "./study-room.module.css";
import { clearCompanionContext, setCompanionContext } from "@/lib/companion-personas";
import {
  EASY_FLOOR_OPTIONS,
  excludeEasyWord,
  floorShortLabel,
  ORDER_MODE_OPTIONS,
  reshuffleStudyDeck,
  restoreExcludedWord,
  saveStudyDeckSettings,
  summarizeBookWithDeck,
  type EasyWordFloor,
  type StudyDeckSettings,
} from "@/lib/study-deck";
import { useStudyDeckSettings } from "@/lib/use-study-deck";
import { useMotionDialog } from "./use-motion-dialog";
import { ExcludeWordButton } from "./exclude-word-button";
import { StudyModeBar } from "./study-mode-bar";
import modeStyles from "./study-mode-bar.module.css";
import {
  buildEnglishOptions,
  buildSpellHint,
  isSpellMatch,
  studyCue,
  REQUEUE_STORAGE_KEY,
  STUDY_EXERCISE_MODES,
  STUDY_MODE_STORAGE_KEY,
  type StudyExerciseMode,
} from "@/lib/study-modes";
import type { WordItem } from "@/lib/study-data";
import { isOfficialBookId, isOfficialWordId } from "@/lib/official-catalog";
import { useDictEntry, useEnsureOfficialWords, useHydrateProgressCatalog, useOfficialBook } from "@/lib/official-books-client";
import { catalogWords, catalogBooks, getLoadedOfficialWord, getLoadedOfficialWords } from "@/lib/study-catalog";
import { freshWordCount, isCrossBookStudy, totalDueCount, type QueueDeckOption } from "@/lib/study-planner";
import { learnerGuide, posLabel, wordClassLabel } from "@/lib/learner-gloss";
import { getStudyQueue, type ReviewRating, type StudyMode, type StudyProgress } from "@/lib/study-engine";
import { recordAnswer, useStoredProgress } from "@/lib/study-progress";
import {
  localEnglish,
  playWordWithFallback,
  readAudioSource,
  saveAudioSource,
  selectVoice,
  subscribeAudioSource,
  type Accent,
  type AudioSource,
  type WordReading,
} from "@/lib/word-audio";
import { WordEnrichment } from "./word-audio/word-enrichment";
import { useAccountSync } from "@/lib/account-sync";
import { comparisonHref, differenceBatch, pairName, type BookPair } from "@/lib/book-difference";
import { useBookMembership } from "@/lib/use-book-membership";
import { usePracticeOwner } from "./focus-practice/session";
import {
  playSoundEffect,
  readSoundFxEnabled,
  saveSoundFxEnabled,
  subscribeSoundFx,
} from "@/lib/sound-effects";
import {
  readFocusMode,
  setFocusMode,
  subscribeFocusMode,
  toggleFocusMode,
} from "@/lib/focus-mode";
import { ConfettiBurst } from "./confetti-burst";

const AiCourseRoom = dynamic(() => import("./ai-course-room").then(module => module.AiCourseRoom), {
  loading: () => <p role="status">正在摊开深潜研习书页…</p>,
});

const subscribe = () => () => {};
const AUTO_SPEAK_KEY = "lexi-auto-speak-v1";
const ACCENT_KEY = "lexi-study-accent-v1";
const modeLabels = { learn: "今日学习", review: "到期复习", "review-all": "到期复习", "review-overnight": "隔日复习", extra: "新词加练", mistakes: "错题巩固" };
let activeSentenceCleanup: ((notify?: boolean) => void) | null = null;

function stopStudySentence(notify = true) {
  const current = activeSentenceCleanup;
  activeSentenceCleanup = null;
  current?.(notify);
}

function playStudySentence(sentence: string, accent: Accent, onEnd?: () => void): boolean {
  const text = sentence.trim();
  if (!text) {
    onEnd?.();
    return false;
  }
  stopStudySentence(true);
  try {
    const engine = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    if (
      !engine ||
      typeof window.SpeechSynthesisUtterance !== "function" ||
      typeof engine.speak !== "function"
    ) {
      onEnd?.();
      return false;
    }
    const voices = typeof engine.getVoices === "function" ? engine.getVoices() : [];
    const voice = selectVoice(localEnglish(voices), accent);
    if (typeof engine.cancel === "function") {
      engine.cancel();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    if (voice) {
      utterance.lang = voice.lang;
      try {
        utterance.voice = voice;
      } catch {
        // Mocked or cross-realm voice objects may not be native SpeechSynthesisVoice instances
      }
    } else {
      utterance.lang = accent;
    }
    utterance.rate = 0.95;

    let done = false;
    let fallbackTimer: number | undefined;

    const finish = () => {
      if (done) return;
      done = true;
      if (fallbackTimer !== undefined) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = undefined;
      }
      utterance.onend = null;
      utterance.onerror = null;
      if (activeSentenceCleanup === cleanup) {
        activeSentenceCleanup = null;
      }
      onEnd?.();
    };

    const cleanup = (notify = true) => {
      if (done) return;
      done = true;
      if (fallbackTimer !== undefined) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = undefined;
      }
      utterance.onend = null;
      utterance.onerror = null;
      if (activeSentenceCleanup === cleanup) {
        activeSentenceCleanup = null;
      }
      try {
        if (typeof engine.cancel === "function") engine.cancel();
      } catch {
        // Ignore disconnected speech engine
      }
      if (notify) onEnd?.();
    };

    activeSentenceCleanup = cleanup;
    utterance.onend = finish;
    utterance.onerror = finish;

    const estimatedMs = Math.min(30_000, Math.max(6_000, text.length * 140));
    fallbackTimer = window.setTimeout(finish, estimatedMs);

    engine.speak(utterance);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}

function playStudyWord(text: string, accent: Accent, source: AudioSource = "local", reading?: WordReading) {
  stopStudySentence(true);
  try {
    const engine = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    const voice = engine && typeof engine.getVoices === "function"
      ? selectVoice(localEnglish(engine.getVoices()), accent)
      : undefined;
    activeSentenceCleanup = playWordWithFallback(text, accent, 1, voice, source, () => {}, reading);
  } catch {
    // Browser may block speech synthesis
  }
}

type DifferenceRound = {
  pair: BookPair;
  items: WordItem[];
  remaining: number;
  total: number;
};

// Build the visual slots from the masked hint only. The real spelling must
// stay out of the rendered question until the learner asks for it.
function SpellingHint({ id, hint }: { id: string; hint: string }) {
  const groups = hint.split("   ").map(group => group.split(" "));
  const columns = groups.reduce((total, group) => total + group.length, groups.length - 1);
  return (
    <span id={id} className={`${modeStyles.spellMask} ${styles.letterHint}`} aria-live="polite" aria-atomic="true" lang="en">
      <span className={styles.srOnly}>{hint}</span>
      <span className={modeStyles.slots} aria-hidden style={{ "--letters": Math.max(1, columns) } as CSSProperties}>
        {groups.map((letters, index) => (
          <span className={modeStyles.segment} key={index}>
            {letters.map((letter, position) => (
              <span key={position} className={modeStyles.letter} data-revealed={letter !== "_" || undefined}>
                {letter !== "_" && letter}
              </span>
            ))}
          </span>
        ))}
      </span>
    </span>
  );
}

export function StudyRoom({ initialWordId, mode = "learn", difference }: {
  initialWordId?: string;
  mode?: StudyMode;
  difference?: BookPair | null;
}) {
  if (difference === null) return (
    <section className="empty-state">
      <h2>请选择两本不同的阶段词书</h2>
      <p>这条练习链接缺少有效的参照词书或目标词书。</p>
      <Link className="button button-primary" href="/wordbooks">回到词书页</Link>
    </section>
  );
  if (difference) return <DifferenceRoom key={difference.source + ":" + difference.target} pair={difference} />;
  return <RegularRoom initialWordId={initialWordId} mode={mode} />;
}

function DifferenceRoom({ pair }: { pair: BookPair }) {
  const progress = useStoredProgress();
  const sync = useAccountSync();
  const owner = usePracticeOwner();
  const { bfcacheId } = useRouter();
  const [round, setRound] = useState(0);
  const membership = useBookMembership(true);
  const deckSettings = useStudyDeckSettings();
  const book = useOfficialBook(pair.target);
  if (sync.phase === "loading") return <p className="empty-state" role="status">正在核对学习记录…</p>;
  if (sync.phase === "expired" || owner !== (sync.account?.id ?? "guest")) {
    return <section className="empty-state">
      <h2>学习账号已变化</h2>
      <p>请确认当前账号后重新进入练习。</p>
      <Link className="button button-primary" href="/account" prefetch={false}>前往账号与同步</Link>
    </section>;
  }
  if (book.error || membership.error) return (
    <section className="empty-state" role="alert">
      <h2>独有词暂时没能加载</h2>
      <p>请检查网络连接，当前词书和进度会保留。</p>
      <button className="button button-primary" type="button" onClick={() => {
        if (book.error) book.retry();
        if (membership.error) membership.retry();
      }}>重试加载独有词</button>
      <Link className="button button-soft" href={comparisonHref(pair)}>返回词书对比</Link>
    </section>
  );
  if (!membership.index || !book.words) return <p className="empty-state" role="status">正在筛选未学的独有词…</p>;
  const batch = differenceBatch(membership.index, pair, progress);
  const ids = membership.index.byBook.get(pair.target);
  // Avoid grading the wrong queue if an older wordbook is still in an HTTP cache.
  if (!batch || !ids || ids.length !== book.words.length || book.words.some((word, i) => word.id !== ids[i])) {
    return <section className="empty-state" role="alert">
      <h2>词书正在更新</h2>
      <p>词表与索引版本不一致，请稍后刷新再试。</p>
      <Link className="button button-soft" href={comparisonHref(pair)}>返回词书对比</Link>
    </section>;
  }
  const selected = new Set(batch.ids);
  const items = book.words.filter(word => selected.has(word.id));
  return <StudySession
    key={round + "-" + bfcacheId + "-" + owner}
    initialProgress={progress}
    deckOption={{ settings: deckSettings, membership: membership.index }}
    difference={{ pair, items, remaining: batch.remaining, total: batch.total }}
    mode="extra"
    signedIn={Boolean(sync.account)}
    onNextRound={() => setRound(value => value + 1)}
  />;
}

function RegularRoom({ initialWordId, mode }: { initialWordId?: string; mode: StudyMode }) {
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const progress = useStoredProgress();
  useHydrateProgressCatalog(progress, !initialWordId);
  const sync = useAccountSync();
  const { bfcacheId } = useRouter();
  const [round, setRound] = useState(0);
  const [sessionModeState, setSessionModeState] = useState<{ base: StudyMode; current: StudyMode }>({
    base: mode,
    current: mode,
  });
  const params = useSearchParams();
  const trackParam = params.get("track");
  useEffect(() => {
    if (trackParam === "ai" || trackParam === "normal") {
      saveStudyTrack(trackParam);
    }
  }, [trackParam]);
  const form = params.get("form");
  const example = params.get("example");
  const selection = useDictEntry((form || example) ? initialWordId : undefined);
  const initialCard = practiceExample(selection.entry, form, example);
  const activeMode = sessionModeState.base === mode ? sessionModeState.current : mode;

  const handleContinueMore = useCallback(() => {
    setSessionModeState({ base: mode, current: "extra" });
    setRound((value) => value + 1);
  }, [mode]);

  const bookToLoad = !initialWordId && isOfficialBookId(progress.activeWordbook) ? progress.activeWordbook : undefined;
  const bookState = useOfficialBook(bookToLoad);
  const deckSettings = useStudyDeckSettings();
  const membership = useBookMembership(Boolean(bookToLoad));
  const now = new Date();
  const deckOption = { settings: deckSettings, membership: membership.index };
  const excluded = new Set(deckSettings.excludedWordIds);
  const idsToEnsure = initialWordId
    ? [initialWordId]
    : !bookState.loading && isCrossBookStudy(activeMode)
      ? Object.keys(progress.words).filter(id => !excluded.has(id) && (activeMode === "mistakes"
        ? progress.words[id].mistaken
        : Date.parse(progress.words[id].dueAt) <= now.getTime()))
      : [];
  const wordState = useEnsureOfficialWords(selection.isDict ? [] : idsToEnsure);

  if (!ready || sync.phase === "loading") {
    return <div className="empty-state" role="status">正在准备你的学习计划…</div>;
  }

  if (initialWordId) {
    const hasWord = catalogWords(progress, false).some((w) => w.id === initialWordId) || !!getLoadedOfficialWord(initialWordId);
    if (selection.loading || (!hasWord && wordState.loading)) {
      return <div className="empty-state" role="status">正在从总词库加载该单词…</div>;
    }
    if (selection.error || !hasWord) {
      return (
        <section className="empty-state">
          <h2>这个单词暂时不可用</h2>
          {selection.error || wordState.missing ? <>
            <p>未能加载词条，请检查网络或确认词条链接。</p>
            <button className="button button-soft" type="button" onClick={selection.error ? selection.retry : wordState.retry}>重试加载</button>
          </> : <p>词书可能已归档。请在我的词书中恢复，或确认已登录收录它的账号。</p>}
          <Link href="/wordbooks" className="button button-primary">查看我的词书</Link>
        </section>
      );
    }
  } else {
    const activeNeedsLoad = isOfficialBookId(progress.activeWordbook) && !getLoadedOfficialWords(progress.activeWordbook) && bookState.loading;
    const membershipNeedsLoad = Boolean(bookToLoad) && (activeMode === "learn" || activeMode === "extra") && !membership.index && !membership.error;
    if (activeNeedsLoad || wordState.loading || membershipNeedsLoad) {
      return <div className="empty-state" role="status">正在加载词书词汇…</div>;
    }
    if (wordState.missing && !getStudyQueue(progress, activeMode, now, deckOption).length) {
      return (
        <section className="empty-state">
          <h2>还有 {wordState.missing} 个词暂时没能加载</h2>
          <p>复习记录仍然保留，请检查网络后重试。</p>
          <button className="button button-primary" type="button" onClick={wordState.retry}>重试加载</button>
          <Link href="/app" className="button button-soft">返回学习首页</Link>
        </section>
      );
    }
    if (bookState.error && isOfficialBookId(progress.activeWordbook) && !getLoadedOfficialWords(progress.activeWordbook)) {
      return (
        <section className="empty-state">
          <h2>词书加载失败</h2>
          <p>{bookState.error}</p>
          <button className="button button-primary" type="button" onClick={bookState.retry}>重试加载</button>
          <Link href="/wordbooks" className="button button-soft">返回词书列表</Link>
        </section>
      );
    }
  }

  return (
    <StudySession
      key={`${round}-${bfcacheId}-${sync.account?.id ?? "guest"}-${activeMode}-${initialWordId ?? progress.activeWordbook}-${initialCard?.context ?? ""}-${deckSettings.orderMode}-${deckSettings.skipFloor}-${deckSettings.shuffleSeed}`}
      initialProgress={progress}
      initialWordId={initialWordId}
      initialCard={initialCard}
      deckOption={deckOption}
      mode={activeMode}
      signedIn={Boolean(sync.account)}
      onNextRound={() => setRound((value) => value + 1)}
      onContinueMore={handleContinueMore}
    />
  );
}

function StudySession({
  initialProgress,
  initialWordId,
  initialCard,
  difference,
  deckOption,
  mode,
  signedIn,
  onNextRound,
  onContinueMore,
}: {
  initialProgress: StudyProgress;
  initialWordId?: string;
  initialCard?: WordItem;
  difference?: DifferenceRound;
  deckOption: QueueDeckOption;
  mode: StudyMode;
  signedIn: boolean;
  onNextRound: () => void;
  onContinueMore?: () => void;
}) {
  // Freeze this round's queue: saving an answer must not remove the current card.
  const [round, dispatch] = useReducer(studyRoundReducer, null, () => {
    if (difference) return startStudyRound(difference.items);
    if (initialCard) return startStudyRound([initialCard]);
    if (initialWordId) return startStudyRound(catalogWords(initialProgress, false).filter(word => word.id === initialWordId));
    return startStudyRound(getStudyQueue(initialProgress, mode, undefined, deckOption));
  });
  const {
    queue, index, answer, skippedUndo, answers, combo, bestCombo,
    retriedPassed, retriedAssisted, consolidatedPassed, consolidatedWords,
  } = round;
  const selected = answer?.selected ?? null;
  const ratingUsed = answer?.rating;
  const dueAt = answer?.dueAt;
  const stability = answer?.stability;
  const currentItem = queue[index];
  const word = currentItem?.word;
  const finished = index === queue.length;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { dialogProps, dismiss } = useMotionDialog(settingsOpen, () => setSettingsOpen(false));
  const [preferredMode, setExerciseMode] = useState<StudyExerciseMode>(() => {
    try {
      const saved = window.localStorage.getItem(STUDY_MODE_STORAGE_KEY);
      if (STUDY_EXERCISE_MODES.some((item) => item.id === saved)) {
        return saved as StudyExerciseMode;
      }
    } catch {
      // Ignore private storage limitations
    }
    return "context";
  });
  // Undo can put a different card before a pending correction. Resume that
  // correction in spelling mode even if the restored card changed mode.
  const consolidationStage = currentItem?.consolidationStage;
  const consolidationTotal = currentItem?.consolidationTotal;
  const isConsolidationCard = Boolean(consolidationStage);
  const selectedMode = currentItem?.firstMiss
    ? "spell"
    : currentItem?.forcedMode ?? preferredMode;
  const cue = useMemo(() => studyCue(word), [word]);
  // Reuse all the reveal and audio rules for meaning-to-English questions.
  // The next card can still use the originally selected cloze mode.
  const exerciseMode = selectedMode === "cloze" && !cue.cloze ? "zh-to-en" : selectedMode;
  const [requeueEnabled, setRequeueEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(REQUEUE_STORAGE_KEY);
      if (saved === "0" || saved === "false") return false;
      if (saved === "1" || saved === "true") return true;
    } catch {
      // Ignore private storage limitations
    }
    return true;
  });
  const [recalling, setRecalling] = useState<"all" | "wrong" | "focus" | null>(null);
  const panelRef = useRef<HTMLElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDetailsElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const listeningPosId = useId();
  const spellingHintId = useId();
  // A previous answer or its extended notes may have scrolled far down.
  useLayoutEffect(() => {
    if (recalling) return;
    panelRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [index, word?.id, finished, recalling]);
  const [spellInput, setSpellInput] = useState("");
  const spellHintsUsed = currentItem?.hints ?? 1;
  const [spellNotice, setSpellNotice] = useState("");
  const [speakingSentence, setSpeakingSentence] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(AUTO_SPEAK_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [accent, setAccent] = useState<Accent>(() => {
    try {
      return window.localStorage.getItem(ACCENT_KEY) === "en-GB" ? "en-GB" : "en-US";
    } catch {
      return "en-US";
    }
  });
  const audioSource = useSyncExternalStore(subscribeAudioSource, readAudioSource, () => "local" as AudioSource);
  const savedStudyTrack = useStudyTrack();
  // Grade this round through formal recall without overwriting the saved track.
  const overnight = mode === "review-overnight";
  const studyTrack = overnight ? "normal" : savedStudyTrack;
  const consolidationLevel = useSyncExternalStore(
    subscribeConsolidationLevel,
    readConsolidationLevel,
    () => "deep" as ConsolidationLevel,
  );
  const focusMode = useSyncExternalStore(subscribeFocusMode, readFocusMode, () => false);
  const soundFxEnabled = useSyncExternalStore(subscribeSoundFx, readSoundFxEnabled, () => true);

  const collocationTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => {
    setFocusMode(false);
    stopStudySentence(false);
    if (collocationTimerRef.current !== undefined) {
      window.clearTimeout(collocationTimerRef.current);
      collocationTimerRef.current = undefined;
    }
  }, []);

  useEffect(() => {
    if (finished) {
      setFocusMode(false);
    }
  }, [finished]);

  const locked = useRef(false);
  const spellInputRef = useRef<HTMLInputElement>(null);
  const dictState = useDictEntry(isOfficialWordId(word?.id) ? word.id : undefined);
  const cardKey = word ? `${index}-${word.id}` : "";
  useLayoutEffect(() => { window.dispatchEvent(new Event(TURN_EVENT)); }, [cardKey, finished]);
  const [readingCard, setReadingCard] = useState<string | null>(null);
  const [exampleCycle, setExampleCycle] = useState<{ key: string; offset: number }>({
    key: "",
    offset: 0,
  });
  const [speakingCollocation, setSpeakingCollocation] = useState<string | null>(null);
  const isRetryCard = currentItem?.isRetry === true;
  const resolved = selected !== null;
  const showWord = resolved || exerciseMode === "context" || exerciseMode === "flash";
  const awaitingCorrection = !resolved && Boolean(currentItem?.firstMiss);
  const spellMessage = spellNotice || (awaitingCorrection ? "上次拼写有误，请再试一次。" : "");
  useLayoutEffect(() => {
    if (awaitingCorrection) locked.current = false;
    if (!resolved) return;
    nextRef.current?.focus({ preventScroll: true });
    feedbackRef.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [resolved, awaitingCorrection]);
  const correct = selected === word?.answerIndex;
  const uncertain = exerciseMode === "flash" && ratingUsed === "hard";
  const needsReview = !correct || uncertain;
  const outcome = resolved && currentItem ? answerOutcome(currentItem, selected) : null;
  const assisted = outcome === "hinted" || outcome === "corrected";
  const otherExamples = resolved && word
    ? (dictState.entry?.examples ?? []).filter(ex => ex.en !== word.context && fitsStudyExample(word.word, ex.en))
    : [];
  const exampleCount = otherExamples.length + 1;
  const canCycleExamples = otherExamples.length > 0;
  const exampleCycleOffset =
    canCycleExamples && exampleCycle.key === cardKey
      ? exampleCycle.offset % exampleCount
      : 0;
  const activeDictExample = otherExamples[exampleCycleOffset - 1];
  const activeContext = activeDictExample?.en || cue.sentence;
  const spokenText = activeContext || cue.definition;
  const activeContextZh =
    activeDictExample !== undefined ? activeDictExample.zh : word?.contextZh;
  // A new example can also resize the already graded question above the reader.
  useLayoutEffect(() => {
    if (readingCard === cardKey && moreRef.current?.open) {
      moreRef.current.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, [cardKey, readingCard, exampleCycleOffset]);
  // A post-answer example may use a different sense. Keep the graded card
  // untouched while the explanation, sentence practice and tutor follow it.
  const exampleSense = useMemo(
    () => word && activeDictExample
      ? contextSense(word.id, activeDictExample.en, activeDictExample.id)
      : undefined,
    [word, activeDictExample],
  );
  const examplePhonetic = exampleSense?.phonetic ?? word?.phonetic;
  const activeWord = exampleSense?.word ?? word?.word;
  const playActiveWord = useCallback((selectedAccent: Accent, selectedSource: AudioSource) => {
    if (word && activeWord) {
      playStudyWord(activeWord, selectedAccent, selectedSource, { id: word.id, phonetic: examplePhonetic });
    }
  }, [word, activeWord, examplePhonetic]);
  const reviewedCollocations = useMemo(
    () => (resolved && word ? wordCollocations(word, dictState.entry?.collocations, 4) : []),
    [resolved, word, dictState.entry?.collocations],
  );
  const inlineCollocations = reviewedCollocations.slice(0, 3);
  const otherSenses = useMemo(
    () => (resolved && word ? otherCommonSenses(word, dictState.entry?.examples, 2) : []),
    [resolved, word, dictState.entry?.examples],
  );
  const topFamily = resolved
    ? (dictState.entry?.family ?? [])
        .filter(([memberId]) => Boolean(memberId) && memberId !== word?.id)
        .slice(0, 4)
    : [];
  const companionMood = resolved || awaitingCorrection
    ? uncertain ? "encourage" : resolved && correct
      ? !isRetryCard && !isConsolidationCard && !currentItem?.firstMiss && combo > 0 && combo % 3 === 0
        ? "streak"
        : "correct"
      : "wrong"
    : focusMode
      ? "focus"
      : "idle";
  const books = catalogBooks(initialProgress);
  const book = books.find((item) => item.id === (difference?.pair.target ?? initialProgress.activeWordbook)) ?? books[0];
  const canAdjustDeck = !difference && !initialWordId && (mode === "learn" || mode === "extra");
  const canExclude = !difference && !initialWordId && !awaitingCorrection && !isConsolidationCard;
  const deckSummary = canAdjustDeck && book
    ? summarizeBookWithDeck(book.id, book.wordCount ?? book.wordIds.length, deckOption.settings, deckOption.membership)
    : null;

  const markCompanionHint = useCallback(() => {
    if (word) dispatch({ type: "companion-hint", index, wordId: word.id });
  }, [index, word]);

  useEffect(() => {
    if (studyTrack === "ai") return;
    if (!word || finished) {
      clearCompanionContext();
      return;
    }
    setCompanionContext({
      word: activeWord,
      wordId: word.id,
      wordHidden: !showWord,
      resolved,
      onHint: overnight && !resolved ? markCompanionHint : undefined,
      exerciseMode,
      phonetic: examplePhonetic,
      pos: exampleSense?.pos ?? word.partOfSpeech,
      meaning: resolved || exerciseMode === "zh-to-en" || exerciseMode === "spell"
        ? exampleSense?.meaning ?? word.meaning : undefined,
      context: activeContext || undefined,
      contextZh: activeContext ? activeContextZh : undefined,
      bookName: book?.name,
      routeLabel: "背词页",
    });
  }, [studyTrack, overnight, markCompanionHint, word, activeWord, finished, resolved, showWord, exerciseMode, activeContext, activeContextZh, exampleSense, examplePhonetic, book?.name]);

  useEffect(() => () => clearCompanionContext(), []);

  const resetCard = useCallback(() => {
    locked.current = false;
    stopStudySentence(false);
    setSpeakingSentence(false);
    if (collocationTimerRef.current !== undefined) {
      window.clearTimeout(collocationTimerRef.current);
      collocationTimerRef.current = undefined;
    }
    setSpeakingCollocation(null);
    setExampleCycle({ key: "", offset: 0 });
    setSpellInput("");
    setSpellNotice("");
  }, []);

  function handleSkipConsolidation() {
    if (!word || locked.current || resolved || !isConsolidationCard) return;
    resetCard();
    dispatch({ type: "skip-consolidation" });
  }

  function handleExcludeEasyWord() {
    if (!word || locked.current || resolved || !canExclude) return;
    excludeEasyWord(word.id);
    resetCard();
    dispatch({ type: "exclude" });
  }

  function handleUndoExcludeEasyWord() {
    if (!skippedUndo) return;
    restoreExcludedWord(skippedUndo.word.id);
    resetCard();
    dispatch({ type: "undo" });
  }

  const source = word && book && !book.wordIds.includes(word.id)
    ? books.find((item) => item.wordIds.includes(word.id)) ?? null
    : book ?? null;
  const englishPool = useMemo(() => catalogWords(initialProgress, false), [initialProgress]);
  const englishOptions = useMemo(
    () => (word ? buildEnglishOptions(word, englishPool) : []),
    [word, englishPool],
  );
  const unavailable = !!word && !englishPool.some((item) => item.id === word.id);
  // A follow-up deliberately revisits a word already removed from the
  // unseen batch. Only a new first attempt must still qualify for that batch.
  const staleDifference = Boolean(difference && word && !finished && !resolved && !awaitingCorrection && !isRetryCard && !isConsolidationCard &&
    !difference.items.some(item => item.id === word.id));
  useEffect(() => {
    if (studyTrack === "ai") return;
    if (!word || finished || resolved) return;
    if (exerciseMode === "zh-to-en") return;
    if (!autoSpeak && exerciseMode !== "listen") return;
    playActiveWord(accent, audioSource);
  }, [studyTrack, word, autoSpeak, exerciseMode, accent, audioSource, finished, resolved, playActiveWord]);

  const speakCue = useCallback(() => {
    if (!spokenText) return;
    let settled = false;
    const started = playStudySentence(spokenText, accent, () => {
      settled = true;
      setSpeakingSentence(false);
    });
    if (started && !settled) {
      setSpeakingSentence(true);
    } else {
      setSpeakingSentence(false);
    }
  }, [spokenText, accent]);

  const handleExerciseModeChange = (nextMode: StudyExerciseMode) => {
    if (resolved || awaitingCorrection || locked.current) return;
    setSettingsOpen(false);
    resetCard();
    setExerciseMode(nextMode);
    try {
      window.localStorage.setItem(STUDY_MODE_STORAGE_KEY, nextMode);
    } catch {
      // Ignore private storage limitations
    }
  };

  const handleRequeueChange = (enabled: boolean) => {
    setRequeueEnabled(enabled);
    try {
      window.localStorage.setItem(REQUEUE_STORAGE_KEY, enabled ? "1" : "0");
    } catch {
      // Ignore private storage limitations
    }
  };

  const toggleAutoSpeak = () => {
    const nextVal = !autoSpeak;
    setAutoSpeak(nextVal);
    try {
      window.localStorage.setItem(AUTO_SPEAK_KEY, nextVal ? "1" : "0");
    } catch {
      // Ignore private storage limitations
    }
    if (nextVal && word && (exerciseMode !== "zh-to-en" || resolved)) playActiveWord(accent, audioSource);
  };

  const toggleAccent = () => {
    const nextAcc: Accent = accent === "en-US" ? "en-GB" : "en-US";
    setAccent(nextAcc);
    try {
      window.localStorage.setItem(ACCENT_KEY, nextAcc);
    } catch {
      // Ignore
    }
    if (word && (exerciseMode !== "zh-to-en" || resolved)) playActiveWord(nextAcc, audioSource);
  };

  const toggleAudioSource = () => {
    const nextSource: AudioSource = audioSource === "online" ? "local" : "online";
    saveAudioSource(nextSource);
    if (word && (exerciseMode !== "zh-to-en" || resolved)) playActiveWord(accent, nextSource);
  };

  const toggleSoundFx = () => {
    const nextVal = !soundFxEnabled;
    saveSoundFxEnabled(nextVal);
    if (nextVal) {
      playSoundEffect("tap");
    }
  };

  const currentMaxStage = useMemo(() => {
    if (!word) return 1 as const;
    const prior = initialProgress.words[word.id];
    return consolidationMaxStage(consolidationLevel, {
      sessionMode: mode,
      preferredMode,
      isSingleWord: Boolean(initialWordId),
      priorStability: prior?.stability,
      priorMistaken: prior?.mistaken,
      priorAttempts: prior?.attempts,
    });
  }, [word, initialProgress.words, consolidationLevel, mode, preferredMode, initialWordId]);

  const choose = useCallback(
    (answerIndex: number, rating?: ReviewRating) => {
      if (locked.current || resolved || !word || finished || unavailable || staleDifference) return;
      locked.current = true;
      let consolidation: ConsolidationPlan | undefined;
      if (!currentItem.consolidationStage && currentMaxStage >= 2) {
        const built = buildConsolidationWord(word, 2, dictState.entry?.examples);
        consolidation = {
          maxStage: currentMaxStage,
          nextWord: built.word,
          nextMode: consolidationModeForStage(2, preferredMode, built.word),
          freshContext: built.isFreshSentence,
        };
      } else if (currentItem.consolidationStage === 2 && (currentItem.consolidationTotal ?? 2) >= 3) {
        const base = currentItem.baseWord ?? word;
        const avoid = [...(currentItem.usedContexts ?? [base.context]), word.context];
        const built = buildConsolidationWord(base, 3, dictState.entry?.examples, avoid);
        consolidation = {
          maxStage: 3,
          nextWord: built.word,
          nextMode: consolidationModeForStage(3, preferredMode, built.word),
          freshContext: built.isFreshSentence,
        };
      }
      dispatch({
        type: "answer",
        answer: recordCardAnswer(currentItem, answerIndex, rating, recordAnswer),
        requeue: requeueEnabled && !initialWordId,
        selfRated: exerciseMode === "flash",
        consolidation,
      });
      playSoundEffect(exerciseMode === "flash" || rating === "easy" ? "tap" : answerIndex === word.answerIndex ? "correct" : "wrong");
    },
    [
      word, currentItem, finished, unavailable, staleDifference, resolved, requeueEnabled,
      initialWordId, currentMaxStage, dictState.entry?.examples, preferredMode, exerciseMode,
    ],
  );

  const next = useCallback(() => {
    if (!locked.current || !resolved || finished) return;
    if (index + 1 === queue.length) playSoundEffect("complete");
    resetCard();
    dispatch({ type: "next" });
  }, [finished, index, queue.length, resetCard, resolved]);

  const handleRevealLetter = () => {
    if (!word || resolved || locked.current) return;
    const maxHints = countSpellLetters(word.word);
    if (spellHintsUsed >= maxHints) {
      setSpellNotice("已展示全部字母线索，请直接输入或点击看答案。");
    } else {
      dispatch({ type: "spell-hint" });
      setSpellNotice("已增加字母提示，答对后单独统计。");
    }
    spellInputRef.current?.focus();
  };

  const handleSpellSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!word || resolved || locked.current || finished || unavailable || staleDifference) return;
    if (!spellInput.trim()) {
      setSpellNotice("请先输入英文单词拼写。");
      spellInputRef.current?.focus();
      return;
    }
    if (isSpellMatch(spellInput, word.word)) {
      setSpellNotice("");
      choose(word.answerIndex);
      return;
    }
    if (!awaitingCorrection) {
      // Commit the independent attempt now, even if the user leaves before
      // correcting it. The second submission only resolves this card.
      locked.current = true;
      dispatch({
        type: "spell-miss",
        answer: recordCardAnswer(currentItem, (word.answerIndex + 1) % 4, "again", recordAnswer),
      });
      setSpellInput("");
      playSoundEffect("wrong");
      const hint = spellHintsUsed < countSpellLetters(word.word) ? "已多提示 1 个字母" : "请再试一次";
      setSpellNotice(`拼写还有偏差，${hint}。`);
      spellInputRef.current?.focus();
      return;
    }
    setSpellNotice("");
    choose((word.answerIndex + 1) % 4, "again");
  };

  useEffect(() => {
    if (studyTrack === "ai") return;
    function handleKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        finished ||
        document.querySelector("dialog[open]") ||
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        target?.closest?.("input, textarea, select, [contenteditable=true], [data-word-tools], dialog, [role=dialog], nav, header, aside, .study-companion-anchor")
      ) {
        return;
      }
      if (event.key === "Enter" && target?.closest?.("button, a, summary")) return;
      if (event.key === "Escape" && moreRef.current?.open) {
        event.preventDefault();
        moreRef.current.open = false;
        return;
      }
      if (event.key.toLowerCase() === "f") {
        event.preventDefault();
        toggleFocusMode();
        return;
      }
      if (
        event.key === "Escape" &&
        readFocusMode() &&
        !document.activeElement?.closest?.("dialog, [data-word-tools]")
      ) {
        event.preventDefault();
        setFocusMode(false);
        return;
      }
      if (!resolved && word) {
        if (exerciseMode === "flash") {
          if (event.key === "1" || event.key === "5") {
            event.preventDefault();
            choose((word.answerIndex + 1) % 4, "again");
            return;
          }
          if (event.key === "2") {
            event.preventDefault();
            choose(word.answerIndex, "hard");
            return;
          }
          if (event.key === "3") {
            event.preventDefault();
            choose(word.answerIndex, "good");
            return;
          }
          if (event.key.toLowerCase() === "e") {
            event.preventDefault();
            choose(word.answerIndex, "easy");
            return;
          }
          if (event.key === "4") {
            return;
          }
        } else if (exerciseMode !== "spell") {
          if (/^[1-4]$/.test(event.key)) {
            event.preventDefault();
            if (exerciseMode === "cloze" || exerciseMode === "zh-to-en") {
              const option = englishOptions[Number(event.key) - 1];
              if (option) choose(option.choiceIndex);
            } else {
              choose(choiceOrder(word.id)[Number(event.key) - 1]);
            }
            return;
          }
          if (event.key === "5") {
            event.preventDefault();
            choose((word.answerIndex + 1) % 4, "again");
            return;
          }
          if (event.key.toLowerCase() === "e") {
            event.preventDefault();
            choose(word.answerIndex, "easy");
            return;
          }
        }
      }

      if (event.key.toLowerCase() === "r" && word && (exerciseMode !== "zh-to-en" || resolved)) {
        event.preventDefault();
        playActiveWord(accent, audioSource);
      } else if (
        event.key.toLowerCase() === "s" &&
        word &&
        (exerciseMode === "context" || exerciseMode === "flash" || resolved)
      ) {
        event.preventDefault();
        speakCue();
      } else if (resolved && event.key === "Enter") {
        event.preventDefault();
        next();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [studyTrack, choose, next, speakCue, playActiveWord, resolved, finished, word, accent, audioSource, exerciseMode, englishOptions]);

  if (difference && (staleDifference || !queue.length)) {
    const capped = difference.remaining > 0 && !difference.items.length;
    return <section className="empty-state">
      <span className="section-kicker">{pairName(difference.pair)} · 独有新词</span>
      <h2>{capped ? "今天的新词额度已用完" : !difference.remaining
        ? difference.total ? "目标书独有词已全部练过" : "这本词书没有独有词"
        : "学习进度已更新"}</h2>
      <p>{capped ? "可先复习到期词，或到学习首页调整计划。" :
        difference.remaining ? "根据最新学习记录继续，跳过已经练过的词。" : "可以复习到期词，也可以对比其他词书。"}</p>
      {difference.items.length > 0
        ? <button type="button" className="button button-primary" onClick={onNextRound}>更新本轮</button>
        : <Link className="button button-primary" href="/study?mode=review-all">复习到期词</Link>}
      <Link className="button button-soft" href={comparisonHref(difference.pair)}>返回词书对比</Link>
    </section>;
  }

  if (unavailable || (initialWordId && !queue.length)) {
    return (
      <section className="empty-state">
        <h2>这个单词暂时不可用</h2>
        <p>请确认已登录收录这个词的账号，或回到词书选择其他内容。</p>
        <Link href="/wordbooks" className="button button-primary">查看我的词书</Link>
      </section>
    );
  }

  const undoBanner = skippedUndo && (
    <div className={styles.undo} role="status">
      <span>已将「{skippedUndo.word.word}」移出学习计划</span>
      <button type="button" onClick={handleUndoExcludeEasyWord}>撤销移出</button>
    </div>
  );

  if (!queue.length) {
    const freshCount = freshWordCount(initialProgress, deckOption);
    const extra = getStudyQueue(initialProgress, "extra", undefined, deckOption).length;
    const pending = skippedUndo ? getStudyQueue(initialProgress, mode, undefined, deckOption).length : 0;
    const canContinue = mode === "learn" && extra > 0;
    const capped = canAdjustDeck && freshCount > 0 && !extra;
    return (
      <div className="study-page">
        <Link className="back-link" href="/app"><ArrowLeft size={15} />返回学习首页</Link>
        {undoBanner}
        <section className="empty-state" ref={panelRef} tabIndex={-1}>
          <div className="empty-state-icon"><Check size={24} /></div>
          <h2>
            {skippedUndo ? "本轮没有待答的词" : mode === "mistakes"
              ? "当前没有待巩固的错题"
              : mode === "review-overnight" ? "现在没有隔日待巩固的词"
              : mode === "review" || mode === "review-all"
                ? "现在没有到期的复习"
                : capped
                  ? "今天的新词额度已用完"
                  : freshCount
                    ? "今天的目标已完成"
                    : "当前词书没有待学新词"}
          </h2>
          <p>{skippedUndo
            ? "移出不计入作答。你可以撤销移出，或在词书设置中恢复。"
            : mode === "mistakes" ? "继续学习新词，或等下一次复习。"
            : "学过的词会在到期后自动出现在复习计划里。你也可以换一本词书继续积累。"}</p>
          <div className="finish-actions">
            <Link href="/stats" className="button button-soft">查看复习日历</Link>
            {pending ? (
              <button type="button" className="button button-primary" onClick={onNextRound}>继续学习 {pending} 词</button>
            ) : capped ? (
              <Link href="/app" className="button button-primary">调整学习计划</Link>
            ) : canContinue ? (
              <Link href="/study?mode=extra" className="button button-primary">再学 {extra} 个新词<ArrowRight size={15} /></Link>
            ) : (
              <Link href="/wordbooks" className="button button-primary">挑选词书</Link>
            )}
          </div>
        </section>
      </div>
    );
  }

  if (studyTrack === "ai") {
    const aiWords = queue.filter((q) => !q.consolidationStage).map((q) => q.word);
    return (
      <AiCourseRoom
        words={aiWords.length ? aiWords : [queue[0].word]}
        backHref={difference ? comparisonHref(difference.pair) : "/app"}
        backLabel={difference ? "返回词书对比" : "退出"}
        onSpeakText={(text, reading) => {
          if (text.includes(" ") && text.split(/\s+/).length >= 4) {
            playStudySentence(text, accent);
          } else {
            playStudyWord(text, accent, audioSource, reading);
          }
        }}
      />
    );
  }

  if (finished) {
    const unassisted = answers.filter(a => a.outcome === "independent");
    const correctCount = unassisted.length;
    const selfRated = answers.filter(answer => answer.selfRating).length;
    const independentlyCorrect = unassisted.filter(answer => !answer.selfRating).length;
    const retryCorrections = answers.filter(answer => answer.retry?.outcome === "corrected").length;
    const retryHints = retriedAssisted - retryCorrections;
    const wrongAnswers = answers.filter(a => a.outcome !== "independent");
    const prompted = wrongAnswers.filter(a => a.outcome === "hinted").length;
    const corrected = wrongAnswers.filter(a => a.outcome === "corrected").length;
    const visible = new Set(catalogWords(initialProgress, false).map((item) => item.id));
    const now = new Date();
    const remaining = totalDueCount(initialProgress, now, deckOption);
    const bookBatch = mode === "review" ? getStudyQueue(initialProgress, "review", now, deckOption).length : 0;
    const nextMode = bookBatch ? "review" : "review-all";
    const batch = nextMode === "review-all" ? Math.min(remaining, initialProgress.studyPlan?.reviewLimit ?? remaining)
      : bookBatch;
    const nextLabel = (nextMode === "review" ? "本书下一轮 " : "跨书下一轮 ") + batch + " 词 →";
    const extraBatch = !difference && !initialWordId && (mode === "learn" || mode === "extra") && remaining === 0
      ? getStudyQueue(initialProgress, "extra", now, deckOption).length
      : 0;
    const canContinueMore = extraBatch > 0 && Boolean(onContinueMore);
    if (!initialWordId) {
      for (const id of deckOption.settings.excludedWordIds) visible.delete(id);
    }
    const available = answers.filter(answer => visible.has(answer.word.id));
    const review = studyRoundReview(available);
    const hasFocus = review.focus.length > 0;
    const targeted = hasFocus && review.focus.length < available.length;
    const continueClass = `button ${hasFocus ? "button-soft" : "button-primary"} ${modeStyles.continueRound}`;
    const recallPrimary = !targeted && (hasFocus || (!canContinueMore && !difference?.items.length));
    const focusLabel = review.focus.length === 1
      ? (review.focus[0].word.length <= 9 ? `先练 ${review.focus[0].word}` : "先练这个词")
      : `先练这 ${review.focus.length} 个词`;
    const items = available.map(answer => answer.word);
    const errors = wrongAnswers.map(answer => answer.word).filter(item => visible.has(item.id));
    const reviewLink = (item: WordItem) => (
      <Link prefetch={false} href={`/study/${item.id}`} key={item.id}><span lang="en">{item.word}</span><ArrowRight size={12} aria-hidden /></Link>
    );
    const recallItems = recalling === "wrong" ? errors : recalling === "focus" ? review.focus : items;
    if (recalling && recallItems.length) return <RecallPractice key={recalling + recallItems.length} words={recallItems} onExit={() => setRecalling(null)} />;
    return (
      <div className={`study-page ${modeStyles.resultPage}`}>
        <ConfettiBurst active={answers.length > 0 && independentlyCorrect / answers.length >= 0.6} />
        <Link className="back-link" href={difference ? comparisonHref(difference.pair) : "/app"}>
          <ArrowLeft size={15} />{difference ? "返回词书对比" : "返回学习首页"}
        </Link>
        {undoBanner}
        <section ref={panelRef} tabIndex={-1} aria-label="本轮结果" className={`finish-card ${modeStyles.results} ${modeStyles.step}`}>
          <h1 className={modeStyles.completed}>
            <Check size={21} aria-hidden />本轮完成 {answers.length} 词
          </h1>
          {overnight && <p role="status">本组首次独立答对 {independentlyCorrect} / {answers.length} 词</p>}
          {review.rows.length > 0 && (
            <dl className={modeStyles.wordReview} aria-label="逐词回顾">
              {review.rows.map(row => (
                <div key={row.key} data-practice={row.practice || undefined} data-self={row.key === "familiar" || undefined}>
                  <dt>{row.label}{"note" in row && <small>{row.note}</small>}</dt>
                  <dd>
                    {row.words.slice(0, 3).map(reviewLink)}
                    {row.words.length === 1 && (
                      <span className={modeStyles.reviewMeaning}>{row.words[0].choices[row.words[0].answerIndex]}</span>
                    )}
                    {row.words.length > 3 && (
                      <details className={modeStyles.moreMistakes}>
                        <summary>其余 {row.words.length - 3} 词 <ChevronDown size={15} aria-hidden /></summary>
                        <div>{row.words.slice(3).map(reviewLink)}</div>
                      </details>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {difference && <p>{pairName(difference.pair)} · {difference.remaining
            ? `还剩 ${difference.remaining} 个独有词未学${difference.items.length ? "。" : "，今日新词额度已用完。"}`
            : "独有词已全部练过。"} 当前词书未切换。</p>}
          {remaining > 0 && (
            <p>
              全部词书还有 {remaining} 词到期。
              {mode === nextMode ? (
                <button className="button button-soft" type="button" onClick={onNextRound}>{nextLabel}</button>
              ) : (
                <Link className="text-link" href="/study?mode=review-all">{nextLabel}</Link>
              )}
            </p>
          )}
          <div className="finish-actions">
            {targeted && (
              <button type="button" className={`button button-primary ${modeStyles.continueRound}`} onClick={() => setRecalling("focus")}>
                {focusLabel}
                <ArrowRight size={15} aria-hidden />
              </button>
            )}
            {difference && difference.items.length > 0 && (
              <button type="button" className={continueClass} onClick={onNextRound}>
                继续练 {difference.items.length} 个独有词 <ArrowRight size={15} />
              </button>
            )}
            {canContinueMore && onContinueMore && (
              <button type="button" className={continueClass} onClick={onContinueMore}>
                继续加练新词 <ArrowRight size={15} aria-hidden />
              </button>
            )}
            {items.length > 0 && (
              <button
                type="button"
                className={recallPrimary ? "button button-primary" : "button button-soft"}
                onClick={() => setRecalling("all")}
              >
                语境填空自测<ArrowRight size={15} />
              </button>
            )}
            <SentencePractice accent={accent} label="本轮拼句" sources={[...wrongAnswers, ...unassisted]
              .filter(a => visible.has(a.word.id)).map(a => sentenceFromWord(a.word))} />
            {items.length > 0 && <p className={modeStyles.practiceHint}>填空和拼句不影响首答成绩与复习时间</p>}
            <details className={modeStyles.resultMenu} onToggle={event => {
              if (event.currentTarget.open) event.currentTarget.scrollIntoView({ block: "nearest", behavior: "instant" });
            }}>
              <summary>更多练习与记录 <ChevronDown size={16} aria-hidden /></summary>
              <div className={`finish-stats ${modeStyles.finishStats}`}>
                <span><strong>{answers.length}</strong>完成练习</span>
                <span><strong>{correctCount}</strong>{selfRated ? "首答记为通过" : "首答正确"}</span>
                <span><strong>{answers.length ? Math.round((correctCount / answers.length) * 100) : 0}%</strong>{selfRated ? "记录通过率" : "首答正确率"}</span>
              </div>
              <p className={modeStyles.practiceHint}>
                {selfRated > 0 && `首答记录含 ${selfRated} 词自评，独立答对 ${independentlyCorrect} 词。`}重测和巩固不重复计分。
              </p>
              <div className={modeStyles.finishNotes}>
                {prompted > 0 && <p className={modeStyles.finishRetryNote}>首答提示后答对 {prompted} 词</p>}
                {corrected > 0 && <p className={modeStyles.finishRetryNote}>首次拼错后改对 {corrected} 词</p>}
                {bestCombo >= 2 && (
                  <p className={modeStyles.finishComboNote}>最高连对 {bestCombo} 词</p>
                )}
                {consolidatedPassed > 0 && (
                  <p className={modeStyles.finishRetryNote}>
                    巩固答对 {consolidatedPassed} 题{consolidatedWords.length > 0 && ` · 完成全部巩固 ${consolidatedWords.length} 词`}
                  </p>
                )}
                {retriedPassed > 0 && (
                  <p className={modeStyles.finishRetryNote}>重测独立答对 {retriedPassed} 词</p>
                )}
                {retryHints > 0 && <p className={modeStyles.finishRetryNote}>重测提示后答对 {retryHints} 词</p>}
                {retryCorrections > 0 && <p className={modeStyles.finishRetryNote}>重测拼错后改对 {retryCorrections} 词</p>}
              </div>
              {errors.length > 0 && errors.length < items.length && (
                <button type="button" className={modeStyles.onlyMissed} onClick={() => setRecalling("wrong")}>
                  {prompted + corrected ? "重练首答未独立答对的词" : "只练首答错词"} <ArrowRight size={13} aria-hidden />
                </button>
              )}
              <nav aria-label="其他练习和学习记录" className={modeStyles.resultLinks}>
                <div>
                  {errors.length > 0 && <Link href="/study?mode=mistakes" prefetch={false}>巩固错题</Link>}
                  {errors.length > 0 && <Link href="/mistakes" prefetch={false}>筛选错题</Link>}
                  <Link href={errors.length ? "/practice?scope=mistaken" : "/practice?scope=all"} prefetch={false}>
                    {errors.length ? "待巩固词专项" : "换个题型练习"}
                  </Link>
                  <Link href="/collection" prefetch={false}>筛选生词练习</Link>
                </div>
                <div>
                  <Link href="/stats#spelling" prefetch={false}>查看拼写分组</Link>
                  <Link href="/stats#review" prefetch={false}>查看到期明细</Link>
                  <Link href="/reports" prefetch={false}>每日回顾</Link>
                  <Link href="/stats" prefetch={false}>学习统计</Link>
                  <Link href="/app">回到首页</Link>
                </div>
              </nav>
            </details>
          </div>
        </section>
      </div>
    );
  }

  const guide = learnerGuide(word.id);
  const readingDefinition = exampleSense ? exampleSense.definition : cue.definition || word.enDef?.split("\n")[0];
  const sourceId = activeDictExample ? activeDictExample.id : word.tatoebaId;
  const listening = !resolved && exerciseMode === "listen";
  const progressLabel = difference ? pairName(difference.pair)
    : isCrossBookStudy(mode) ? "全部词书"
    : initialWordId ? (isOfficialWordId(word.id) ? undefined : word.unit) : book?.name;
  const modeLabel = exerciseMode === "context" && !cue.sentence ? "看词选义"
    : STUDY_EXERCISE_MODES.find((item) => item.id === exerciseMode)?.label;
  const englishChoices = exerciseMode === "cloze" || exerciseMode === "zh-to-en";
  // Revealing a sentence should not push the chosen answer away from the pointer.
  const exampleAfterOptions = exerciseMode === "listen" || exerciseMode === "zh-to-en";
  const readLabel = activeContext ? "朗读例句" : "朗读释义";
  const example = showWord && spokenText && (
    <div className={`sentence-box ${styles.example}`}>
      <InteractiveSentence text={spokenText} targetWord={activeWord} className={styles.english} />
      <div className={styles.sentenceTools}>
        {resolved && activeContext && activeContextZh
          ? <p className={styles.translation}>{activeContextZh}</p>
          : <span><MousePointerClick size={14} aria-hidden />点词查义</span>}
        <button type="button" aria-label={readLabel} aria-keyshortcuts="S" title={readLabel + " (S)"} onClick={speakCue}>
          <Volume2 size={16} aria-hidden /><span>{speakingSentence ? "朗读中…" : readLabel}</span>
        </button>
      </div>
    </div>
  );
  const options = englishChoices
    ? englishOptions
    : choiceOrder(word.id).map(choiceIndex => ({ choiceIndex, label: word.choices[choiceIndex] }));
  // On short phones a half-row fits about five Han characters per line.
  // Leave long English words and extended definitions the full width.
  const shortOptions = options.every(({ label }) => label.length <= (englishChoices ? 10 : 15));
  const compactHeading = englishChoices || (exerciseMode === "context" && !shortOptions);
  const showAudio = exerciseMode !== "zh-to-en" || resolved;
  const showCorrection = !correct && (exerciseMode === "context" || exerciseMode === "listen");
  // The mode selector already names the default task. Keep custom prompts visible.
  const standardPrompt = (isOfficialWordId(word.id) && word.hasExample === false)
    || word.prompt === `结合例句语境，${word.word} 最接近哪项释义？`
    || word.prompt === `结合上下文，${word.word} 在句中最接近什么意思？`;
  const splitLayout = !exampleSense && exerciseMode !== "spell" && (exerciseMode !== "context" || standardPrompt);
  const completed = index + Number(resolved);
  const excludeButton = canExclude && (
    <ExcludeWordButton key={cardKey} className={styles.exclude}
      word={showWord ? activeWord : undefined} onConfirm={handleExcludeEasyWord} />
  );
  const easyHint = spellHintsUsed > 1 ? "已用提示" : isConsolidationCard ? "结束巩固" : isRetryCard ? "仅本轮自评" : "延后复习";

  return (
    <div className={`study-page ${styles.room}`}>
      <div className="study-top">
        <Link className="back-link" href={difference ? comparisonHref(difference.pair) : "/app"}>
          <ArrowLeft size={18} aria-hidden /><span>{difference ? "返回词书对比" : "退出本轮"}</span>
        </Link>
        <div className="study-top-controls">
          <span className={styles.topTrackWrap}>
            {!overnight && <StudyTrackSwitch />}
          </span>
          <button
            type="button"
            className="study-tool-pill"
            aria-label="学习设置"
            title="学习设置"
            aria-haspopup="dialog"
            aria-expanded={settingsOpen}
            onClick={() => setSettingsOpen(true)}
          >
            <Settings2 size={16} aria-hidden />
            <span>{modeLabel}</span>
            <ChevronDown size={14} aria-hidden />
          </button>
          <button
            type="button"
            className="study-tool-pill"
            aria-label="切换专注模式"
            aria-pressed={focusMode}
            onClick={() => toggleFocusMode()}
            title={focusMode ? "退出专注模式 (F / Esc)" : "进入专注模式 (F)"}
          >
            {focusMode ? <Minimize2 size={16} aria-hidden /> : <Maximize2 size={16} aria-hidden />}
            <span className={styles.focusLabel}>{focusMode ? "退出专注" : "专注"}</span>
          </button>
          <StudyCompanionAnchor mood={companionMood} combo={combo} />
        </div>
      </div>

      {settingsOpen && (
        <dialog {...dialogProps} className={styles.settings} aria-label="学习设置">
          <header>
            <h2>学习设置</h2>
            <button type="button" aria-label="关闭学习设置" onClick={dismiss}><X size={19} /></button>
          </header>
          <section>
            <h3>学习模式</h3>
            <p>普通模式用卡片认词、填空和拼写。深潜研习分为识义、对答、成句三步，进度单独记录在航行手札里。</p>
            {!overnight && <StudyTrackSwitch />}
          </section>
          <section>
            <h3>练习题型</h3>
            {resolved && <p>本题已作答，进入下一题后可以更换题型。</p>}
            {awaitingCorrection && <p>请先改正拼写或查看答案，下一题可更换题型。</p>}
            {selectedMode !== exerciseMode && <p>这道题没有可填空的例句，暂用「看中选英」。有合适的例句时会自动恢复填空。</p>}
            <StudyModeBar
              mode={selectedMode}
              onModeChange={handleExerciseModeChange}
              requeueEnabled={requeueEnabled}
              onRequeueChange={handleRequeueChange}
              disabled={resolved || awaitingCorrection}
            />
          </section>
          <section>
            <h3>朗读和音效</h3>
            <div className={styles.audioSettings}>
              <button type="button" onClick={toggleAccent} aria-label="切换英美发音">
                {accent === "en-GB" ? "英式发音" : "美式发音"}
              </button>
              <button type="button" onClick={toggleAudioSource} aria-label="切换发音来源">
                {audioSource === "online" ? "在线人声" : "本机离线"}
              </button>
              <label>
                <input type="checkbox" checked={autoSpeak} onChange={toggleAutoSpeak} />
                自动发音
              </label>
              <button type="button" aria-label="切换答题音效" aria-pressed={soundFxEnabled} onClick={toggleSoundFx}>
                {soundFxEnabled ? <Volume2 size={15} aria-hidden /> : <VolumeX size={15} aria-hidden />}
                {soundFxEnabled ? "音效已开" : "音效已关"}
              </button>
            </div>
            {audioSource === "online" && <p>在线发音不可用时会自动使用本机语音。</p>}
          </section>
          {canAdjustDeck && (
            <section aria-label="乱序与精简设置">
              <h3>乱序与精简</h3>
              <p>调整后会重新组题，已记录的学习进度会保留。</p>
              <div className={styles.deckSettings}>
                <select
                  aria-label="切换背诵顺序"
                  value={deckOption.settings.orderMode}
                  onChange={(event) => saveStudyDeckSettings({ orderMode: event.target.value as StudyDeckSettings["orderMode"] })}
                >
                  {ORDER_MODE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>{opt.label}</option>
                  ))}
                </select>
                <select
                  aria-label="切换简单词过滤"
                  value={deckOption.settings.skipFloor}
                  onChange={(event) => saveStudyDeckSettings({ skipFloor: event.target.value as EasyWordFloor })}
                >
                  {EASY_FLOOR_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>{opt.shortLabel}</option>
                  ))}
                </select>
                <button type="button" onClick={() => reshuffleStudyDeck()} title="重新生成乱序序列">
                  <Shuffle size={14} aria-hidden />重排
                </button>
              </div>
              {deckSummary && deckSummary.skippedEasy > 0 && (
                <p>本书已精简 {deckSummary.skippedEasy.toLocaleString("zh-CN")} 个{floorShortLabel(deckSummary.effectiveFloor)}基础词。</p>
              )}
            </section>
          )}
          <section>
            <h3>练习提示</h3>
            <p>1–4 选择答案，5 不认识，E 太简单，R 朗读单词，{spokenText && `S ${readLabel}，`}F 切换专注模式，Enter 检查拼写或进入下一题。</p>
            <p>{signedIn ? "进度自动同步到账号。" : "进度保存在当前浏览器。"}每日目标只统计当天练过的不同单词。</p>
            <Link className={styles.privacy} href="/privacy" prefetch={false}>隐私与许可说明</Link>
          </section>
        </dialog>
      )}

      <div className="study-progress-row">
        <div className={styles.progressLabel}>
          <span className="session-label" title={progressLabel}>
            {difference ? "独有新词" : initialWordId ? "单词练习" : modeLabels[mode]}
            {progressLabel && ` · ${progressLabel}`}
          </span>
          <div className={styles.badges} aria-live="polite">
            {consolidationStage && (
              <span className={styles.stageBadge}>
                {consolidationStageBadge(consolidationStage, consolidationTotal ?? 2, exerciseMode, currentItem?.freshContext)}
              </span>
            )}
            {isRetryCard && <span className="retry-badge">本轮重测</span>}
            {combo >= 2 && (!isRetryCard || !resolved) && (
              <span className={modeStyles.comboBadge}>连对 {combo}</span>
            )}
          </div>
        </div>
        <div
          className="study-progress-track"
          role="progressbar"
          aria-label="本轮已作答"
          aria-valuenow={completed}
          aria-valuemin={0}
          aria-valuemax={queue.length}
          aria-valuetext={`已答 ${completed} 题，共 ${queue.length} 题`}
        >
          <span style={{ width: (completed / queue.length) * 100 + "%" }}>
            <svg className={styles.boat} viewBox="0 0 24 18" fill="none" aria-hidden>
              <path d="m6 10 5-8 6 8" fill="#ffcf70" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
              <path d="m2 7 10 3 10-3-5 8H7Z" fill="var(--paper)" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
              <path d="m7 15 15-8-5 8Z" fill="currentColor" />
            </svg>
          </span>
        </div>
        <span className={styles.counter}>{index + 1} / {queue.length}</span>
      </div>
      {undoBanner}

      <section
        key={cardKey}
        ref={panelRef}
        tabIndex={-1}
        className={`question-card ${modeStyles.step}`}
        data-quiz={exampleAfterOptions || exerciseMode === "cloze" ? exerciseMode : undefined}
        data-spelling={(exerciseMode === "spell" && !resolved) || undefined}
        data-compact-heading={compactHeading ? (showAudio ? "audio" : "text") : undefined}
        data-split={splitLayout ? exerciseMode : undefined}
        aria-label={showWord ? `练习 ${word.word}` : "词汇练习题目"}
      >
        <div className="word-display" data-listening={listening || undefined}>
          <h1
            className={showWord ? styles.headword : listening ? styles.srOnly : styles.prompt}
            lang={showWord ? "en" : undefined}
            data-length={showWord && word.word.length > 11 ? (word.word.length > 17 ? "long" : "medium") : undefined}
          >
            {showWord ? activeWord
              : exerciseMode === "cloze" ? "补全例句"
              : exerciseMode === "zh-to-en" || exerciseMode === "spell" ? word.meaning
              : "请听发音辨词"}
          </h1>
          <div className="word-meta">
            {showAudio && (
              <button
                type="button"
                className="study-audio-btn"
                onClick={() => playActiveWord(accent, audioSource)}
                aria-label={showWord ? `朗读 ${activeWord}` : "朗读当前单词"}
                aria-describedby={listening && word.partOfSpeech ? listeningPosId : undefined}
                title="朗读发音 (R)"
                aria-keyshortcuts="R"
              >
                {listening ? (
                  <>
                    <span className={styles.listenSymbol} aria-hidden><Volume2 size={28} /></span>
                    <span className={styles.listenCopy}>
                      <span>朗读发音 <kbd aria-hidden>R</kbd></span>
                      {word.partOfSpeech && <small id={listeningPosId}>{wordClassLabel(word)}</small>}
                    </span>
                  </>
                ) : (
                  <>
                    <Volume2 size={18} aria-hidden />
                    <span className={styles.srOnly}>朗读发音 (R)</span>
                  </>
                )}
              </button>
            )}
            {(showWord || exerciseMode === "spell") && examplePhonetic && <span>{examplePhonetic}</span>}
            {exampleSense
              ? <span>{posLabel(exampleSense.pos)} · {exampleSense.meaning}</span>
              : !listening && word.partOfSpeech && <span>{wordClassLabel(word)}</span>}
          </div>
        </div>

        {!exampleAfterOptions && example}
        {!resolved && (exerciseMode === "cloze" || exerciseMode === "spell") && cue.cloze && (
          <div className={`sentence-box ${exerciseMode === "cloze" ? styles.example : ""}`}>
            <p lang="en" className="cloze-sentence">
              {cue.cloze.split(/(______)/).map((part, index) =>
                part === "______"
                  ? <span key={index} className={styles.blank} role="img" aria-label="填空处">{part}</span>
                  : part)}
            </p>
            {exerciseMode === "cloze" && (
              <h2 className={styles.clozePrompt}>选择填入空缺处的英文单词：</h2>
            )}
          </div>
        )}
        {!resolved && exerciseMode === "spell" && cue.spellingDefinition && (
          <div className="sentence-box" role="group" aria-label="英文释义">
            <p lang="en">{cue.spellingDefinition}</p>
          </div>
        )}

        {exerciseMode === "flash" ? (
          !resolved && (
            <div className={`${modeStyles.flashWrap} ${styles.flashChoices}`}>
              <h2 className="question-title">回忆这个词的含义，快速评估掌握度：</h2>
              <div className="flash-actions">
                <button
                  type="button"
                  className={`${modeStyles.flashBtn} ${modeStyles.flashBtnAgain}`}
                  onClick={() => choose((word.answerIndex + 1) % 4, "again")}
                >
                  不认识 <kbd>(1 / 5)</kbd>
                </button>
                <button
                  type="button"
                  className={modeStyles.flashBtn}
                  onClick={() => choose(word.answerIndex, "hard")}
                >
                  模糊 <kbd>(2)</kbd>
                </button>
                <button
                  type="button"
                  className={`${modeStyles.flashBtn} ${modeStyles.flashBtnGood}`}
                  onClick={() => choose(word.answerIndex, "good")}
                >
                  认识 <kbd>(3)</kbd>
                </button>
                <button
                  type="button"
                  className={`${modeStyles.flashBtn} ${modeStyles.flashBtnEasy}`}
                  title={easyHint + " (E)"}
                  aria-label="太简单 (E)"
                  aria-describedby="study-easy-hint"
                  onClick={() => choose(word.answerIndex, "easy")}
                >
                  太简单 <kbd>(E)</kbd>
                  <small id="study-easy-hint">{easyHint}</small>
                </button>
              </div>
            </div>
          )
        ) : exerciseMode === "spell" ? (
          !resolved && (
            <>
              <h2 className={styles.srOnly}>根据释义与语境提示，拼写英文单词</h2>
              <SpellingHint id={spellingHintId} hint={buildSpellHint(word.word, spellHintsUsed)} />
              <form className={modeStyles.spellForm} onSubmit={handleSpellSubmit} ref={keepStudyEditorVisible}>
                <div className={modeStyles.spellField}>
                  <input
                    ref={spellInputRef}
                    type="text"
                    className={modeStyles.spellInput}
                    aria-label="输入目标英文单词"
                    aria-describedby={spellingHintId}
                    autoComplete="off"
                    autoCapitalize="off"
                    autoCorrect="off"
                    enterKeyHint="done"
                    spellCheck={false}
                    placeholder="输入完整拼写"
                    value={spellInput}
                    onChange={(event) => {
                      setSpellInput(event.target.value);
                      if (spellNotice) setSpellNotice("");
                    }}
                  />
                  <span className={modeStyles.letterCount}>
                    <span className={styles.srOnly}>已输入字母数</span>
                    {spellInput.replace(/[^a-z]/gi, "").length} / {countSpellLetters(word.word)}
                  </span>
                </div>
                {spellMessage && (
                  <p className={modeStyles.spellNotice} role="status">
                    {spellMessage}
                  </p>
                )}
                <div className={modeStyles.spellActions}>
                  <button type="submit" className="button button-primary">
                    检查拼写
                  </button>
                  <button
                    type="button"
                    className="button button-soft"
                    onClick={handleRevealLetter}
                  >
                    提示一个字母
                  </button>
                  <button
                    type="button"
                    className="button button-quiet"
                    aria-label="不会，看答案"
                    onClick={() => choose((word.answerIndex + 1) % 4, "again")}
                  >
                    <span><span className={modeStyles.skipPrefix}>不会，</span>看答案</span>
                  </button>
                </div>
              </form>
            </>
          )
        ) : (
          <>
            {!resolved && exerciseMode !== "cloze" && (
              <h2 className={exampleAfterOptions || standardPrompt ? styles.srOnly : "question-title"}>
                {exerciseMode === "zh-to-en" ? "选择最匹配的英文单词："
                  : exerciseMode === "listen" ? "听读音，选择最匹配的中文释义："
                  : standardPrompt && !cue.sentence ? "选择最匹配的中文释义"
                  : word.prompt}
              </h2>
            )}
            {exampleSense && <h2 className="question-title">原题作答</h2>}
            <div className="answer-list" data-short={shortOptions || undefined}>
              {options.map(({ choiceIndex, label }, position) => {
                const right = resolved && choiceIndex === word.answerIndex;
                const wrong = resolved && !right && choiceIndex === selected;
                return (
                  <button
                    className={`answer-option${right ? " answer-correct" : wrong ? " answer-wrong" : ""}`}
                    type="button"
                    key={choiceIndex}
                    aria-keyshortcuts={String(position + 1)}
                    onClick={() => choose(choiceIndex)}
                    disabled={resolved}
                  >
                    <span className="answer-letter">
                      {right ? <Check size={17} className="answer-check" aria-hidden />
                        : wrong ? <X size={17} aria-hidden /> : position + 1}
                      {(right || wrong) && <span className={styles.srOnly}>{right ? "正确答案" : "错选"}</span>}
                    </span>
                    <span className="answer-text" lang={englishChoices ? "en" : undefined} title={label}>{label}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {exampleAfterOptions && example}
        {!resolved && (
          <div className="quick-rating-row">
            {exerciseMode !== "flash" && exerciseMode !== "spell" && (
              <>
                <button
                  type="button"
                  className="quick-rating-btn"
                  aria-label="不认识"
                  aria-describedby="study-miss-hint"
                  title="查看讲解 (5)"
                  onClick={() => choose((word.answerIndex + 1) % 4, "again")}
                >
                  <CircleHelp size={16} aria-hidden />
                  <span>不认识<small id="study-miss-hint">看讲解</small></span>
                </button>
                <button
                  type="button"
                  className="quick-rating-btn"
                  aria-label="太简单"
                  aria-describedby="study-easy-hint"
                  title={easyHint + " (E)"}
                  onClick={() => choose(word.answerIndex, "easy")}
                >
                  <ChevronsRight size={17} aria-hidden />
                  <span>太简单<small id="study-easy-hint">{easyHint}</small></span>
                </button>
              </>
            )}
            {excludeButton}
            {isConsolidationCard && (
              <button
                type="button"
                className={styles.exclude}
                title="已完全掌握此词，跳过本次巩固练习"
                onClick={handleSkipConsolidation}
              >
                <ChevronsRight size={16} aria-hidden />跳过本词巩固
              </button>
            )}
          </div>
        )}

        {resolved && (
          <>
            <div
              ref={feedbackRef}
              className={needsReview ? "feedback-box feedback-review" : "feedback-box feedback-good"}
              data-correction={(showCorrection && !isRetryCard) || undefined}
              role="status"
            >
              <span className="feedback-icon">{needsReview ? <RotateCcw size={16} /> : <Check size={17} />}</span>
              <div>
                <strong>
                  {assisted ? (outcome === "corrected" ? "已改对拼写" : "提示后答对")
                    : uncertain ? "已自评模糊"
                    : exerciseMode === "flash" && ratingUsed === "good" ? "已自评认识"
                    : ratingUsed === "easy" && (isConsolidationCard || isRetryCard)
                      ? "已自评熟悉，复习时间不变"
                    : isConsolidationCard
                      ? (correct
                        ? (consolidationStage === 2 && (consolidationTotal ?? 2) >= 3 && ratingUsed !== "easy"
                          ? "巩固通过 · 稍后拼写输出"
                          : "本词多阶巩固完成！")
                        : "巩固未通过，稍后再练一次")
                    : isRetryCard ? (correct ? "本轮重测通过！" : "还没记牢，已保留在错题本。")
                    : ratingUsed === "easy" ? "太简单，已延长复习间隔"
                    : correct ? "回答正确" : "再记一次"}
                </strong>
                {showCorrection && (
                  <span className={styles.correction}>
                    <span lang="en">{word.word}</span>
                    <span aria-hidden> · </span>
                    <span className={styles.definition}>{word.choices[word.answerIndex]}</span>
                  </span>
                )}
                {(exerciseMode !== "context" && exerciseMode !== "listen") && (
                  <span className={styles.meaning}>{exampleSense && "原题释义 · "}{word.meaning}</span>
                )}
                <p>
                  <span>{isConsolidationCard ? "本轮巩固" : isRetryCard ? "重测已完成" : "本题已记录"}</span>
                  {isConsolidationCard ? " · 不重复计入首答与复习时间"
                    : isRetryCard ? " · 不改变原复习时间"
                    : assisted ? " · 稍后再巩固，首答成绩保留"
                    : !correct ? <><span aria-hidden> · </span>10 分钟后再复习</>
                    : <>
                        {dueAt ? ` · 下次复习：${new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(dueAt))}` : null}
                        {ratingUsed !== "easy" && currentMaxStage >= 2 && " · 稍后换句巩固"}
                      </>}
                </p>
              </div>
            </div>

            {(inlineCollocations.length > 0 || otherSenses.length > 0) && (
              <div className={styles.inlineCollocations} role="region" aria-label="常见搭配">
                <span className={styles.inlineCollocLabel}>常见搭配</span>
                <div className={styles.inlineCollocList}>
                  {inlineCollocations.map((item, collIdx) => (
                    <button
                      key={`${item.phrase}-${collIdx}`}
                      type="button"
                      aria-pressed={speakingCollocation === item.phrase}
                      onClick={() => {
                        window.clearTimeout(collocationTimerRef.current);
                        setSpeakingCollocation(item.phrase);
                        playStudyWord(item.phrase, accent, audioSource);
                        collocationTimerRef.current = window.setTimeout(() => {
                          setSpeakingCollocation(null);
                          collocationTimerRef.current = undefined;
                        }, 1200);
                      }}
                    >
                      <Volume2 size={13} aria-hidden />
                      <span lang="en">{item.phrase}</span>
                      {item.zh && <small>{item.zh}</small>}
                    </button>
                  ))}
                  {otherSenses[0] && (
                    <span className={styles.mobilePolysemyChip}>
                      另一义：{otherSenses[0].posZh} · {otherSenses[0].meaning}
                    </span>
                  )}
                </div>
              </div>
            )}

            <details
              ref={moreRef}
              className={styles.more}
              onToggle={(event) => {
                setReadingCard(event.currentTarget.open ? cardKey : null);
                if (!event.currentTarget.open) {
                  event.currentTarget.querySelector("summary")?.focus({ preventScroll: true });
                  window.scrollTo({ top: 0, behavior: "instant" });
                }
              }}
            >
              <summary>
                <span className={styles.expandLabel}>词义与用法</span>
                <span className={styles.readingWord} lang="en">{activeWord}</span>
                <span className={styles.collapseLabel}>收起</span>
                <ChevronDown size={16} aria-hidden />
              </summary>
              <div className={styles.moreBody}>
                <div className={styles.explanation}>
                  {isOfficialWordId(word.id) ? (
                    <>
                      <p>
                        {activeDictExample && !exampleSense && "原题释义 · "}
                        {exampleSense ? posLabel(exampleSense.pos) : wordClassLabel(word)}
                        <strong> {exampleSense?.meaning ?? word.meaning}</strong>
                      </p>
                      {readingDefinition && <p lang="en">{readingDefinition}</p>}
                    </>
                  ) : <p>{word.explanation}</p>}
                  {guide && guide.word === word.word && !exampleSense && <p>
                    <strong lang="en">{guide.collocation}</strong> · {guide.translation}
                  </p>}
                </div>
                {readingCard === cardKey && activeContext && (word.hasExample || canCycleExamples) && (
                  <div className={styles.readingExample} role="group" aria-label="当前例句">
                    <InteractiveSentence text={activeContext} targetWord={activeWord} className={styles.english} />
                    {activeContextZh && <p>{activeContextZh}</p>}
                    {sourceId ? <small>例句来自 Tatoeba · #{sourceId}</small>
                      : isOriginalExample(word.id, activeContext) && <small>词舟编写 · 学习例句</small>}
                  </div>
                )}
                <div className={styles.sentenceExtras}>
                  <SentencePractice compact label="练习拼句" accent={accent} key={cardKey}
                    onStart={() => { stopStudySentence(false); setSpeakingSentence(false); }}
                    sources={[activeDictExample
                      ? { ...activeDictExample, target: activeWord ?? word.word, meaning: exampleSense?.meaning ?? word.meaning }
                      : sentenceFromWord(word)]} />
                  {canCycleExamples && (
                    <button
                      type="button"
                      onClick={() => {
                        stopStudySentence(false);
                        setSpeakingSentence(false);
                        setExampleCycle({
                          key: cardKey,
                          offset: (exampleCycleOffset + 1) % exampleCount,
                        });
                      }}
                    >
                      <RotateCcw size={13} aria-hidden />
                      换一条例句 ({exampleCycleOffset + 1}/{exampleCount})
                    </button>
                  )}
                </div>
                <StudyWordTools
                  word={word}
                  book={source}
                  progress={initialProgress}
                  resolved={resolved}
                  sentence={activeContext}
                  stability={stability}
                />
                {(reviewedCollocations.length > 0 || topFamily.length > 0 || otherSenses.length > 0) && (
                  <section aria-label="搭配与词族拓展" className={styles.vocabulary}>
                    {otherSenses.length > 0 && (
                      <>
                        <h3>常用另一义 · 熟词生义</h3>
                        <div>
                          {otherSenses.map((sense, sIdx) => (
                            <span key={`sense-${sIdx}`} className={styles.moreSenseCard}>
                              <strong>{sense.posZh} · {sense.meaning}</strong>
                              {sense.en && <span lang="en"> — {sense.en}</span>}
                              {sense.zh && <span>（{sense.zh}）</span>}
                            </span>
                          ))}
                        </div>
                      </>
                    )}
                    {reviewedCollocations.length > 0 && (
                      <>
                        <h3>高频搭配</h3>
                        <div>
                          {reviewedCollocations.map((item, collIdx) => (
                            <button
                              key={`${item.phrase}-${collIdx}`}
                              type="button"
                              aria-pressed={speakingCollocation === item.phrase}
                              onClick={() => {
                                window.clearTimeout(collocationTimerRef.current);
                                setSpeakingCollocation(item.phrase);
                                playStudyWord(item.phrase, accent, audioSource);
                                collocationTimerRef.current = window.setTimeout(() => {
                                  setSpeakingCollocation(null);
                                  collocationTimerRef.current = undefined;
                                }, 1200);
                              }}
                            >
                              <Volume2 size={14} aria-hidden />
                              <span lang="en">{item.phrase}</span>
                              {item.zh && <span>· {item.zh}</span>}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                    {topFamily.length > 0 && (
                      <>
                        <h3>同词族词汇</h3>
                        <div>
                          {topFamily.map(([memberId, memberWord, , memberShortZh]) => (
                            <Link key={memberId} href={`/words/${memberId}`}>
                              <strong lang="en">{memberWord}</strong>
                              {memberShortZh && <span>· {memberShortZh}</span>}
                            </Link>
                          ))}
                        </div>
                      </>
                    )}
                  </section>
                )}
                <WordEnrichment word={word.word} wordId={word.id} compact />
              </div>
            </details>
            <div className="question-footer">
              <button className={styles.backToCard} type="button" onClick={() => {
                if (moreRef.current) moreRef.current.open = false;
              }}>
                <ArrowLeft size={16} aria-hidden />回到题卡
              </button>
              <button ref={nextRef} className="button button-primary" type="button" onClick={next}>
                {index + 1 === queue.length ? "查看本轮结果" : "下一题"}
                <ArrowRight size={17} />
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
