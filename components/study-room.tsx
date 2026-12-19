"use client";

import Link from "next/link";
import { choiceOrder } from "@/public/offline-store.js";
import { InteractiveSentence } from "./inline-word-lookup";
import { StudyWordTools } from "./word-tools";
import { RecallPractice } from "./recall-practice";
import { SentencePractice } from "./sentence-practice";
import { sentenceFromWord } from "@/lib/sentence-practice";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, CircleHelp, Maximize2, Minimize2, MinusCircle, RotateCcw, Shuffle, Sparkles, Volume2, VolumeX } from "lucide-react";
import type { BookMembership } from "@/lib/book-coverage";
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
import deckStyles from "./study-deck-controls.module.css";
import { StudyModeBar } from "./study-mode-bar";
import modeStyles from "./study-mode-bar.module.css";
import {
  buildEnglishOptions,
  buildSpellHint,
  insertRequeueItem,
  isSpellMatch,
  maskWordInSentence,
  REQUEUE_STORAGE_KEY,
  STUDY_EXERCISE_MODES,
  STUDY_MODE_STORAGE_KEY,
  type StudyExerciseMode,
} from "@/lib/study-modes";
import type { WordItem } from "@/lib/study-data";
import { isOfficialBookId, isOfficialWordId } from "@/lib/official-catalog";
import { useDictEntry, useEnsureOfficialWords, useHydrateProgressCatalog, useOfficialBook } from "@/lib/official-books-client";
import { catalogWords, catalogBooks, catalogBookWords, getLoadedOfficialWord, getLoadedOfficialWords } from "@/lib/study-catalog";
import { dueWords, totalDueCount } from "@/lib/study-planner";
import { learnerGuide, wordClassLabel } from "@/lib/learner-gloss";
import { getStudyQueue, type ReviewRating, type StudyMode, type StudyProgress } from "@/lib/study-engine";
import { recordAnswer, useStoredProgress } from "@/lib/study-progress";
import {
  localEnglish,
  playWordWithFallback,
  readAudioSource,
  saveAudioSource,
  selectVoice,
  speakLocal,
  subscribeAudioSource,
  type Accent,
  type AudioSource,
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
import { StudyCompanion, type StudyCompanionMood } from "./study-companion";

const subscribe = () => () => {};
const AUTO_SPEAK_KEY = "lexi-auto-speak-v1";
const ACCENT_KEY = "lexi-study-accent-v1";
const modeLabels = { learn: "今日学习", review: "到期复习", "review-all": "到期复习", extra: "新词加练", mistakes: "错题巩固" };
const kickerLabels: Record<StudyExerciseMode, string> = {
  context: "语境猜词",
  cloze: "例句填空",
  "zh-to-en": "看中选英",
  listen: "听音辨义",
  flash: "极速刷词",
  spell: "拼写填空",
};
type QueueEntry = { word: WordItem; isRetry?: boolean };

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

function countSpellLetters(text: string): number {
  return (text.match(/[a-zA-Z]/g) ?? []).length || Math.max(1, text.length);
}

function playStudyWord(text: string, accent: Accent, source: AudioSource = "local") {
  stopStudySentence(true);
  try {
    const engine = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    const voice = engine && typeof engine.getVoices === "function"
      ? selectVoice(localEnglish(engine.getVoices()), accent)
      : undefined;
    if (source === "online") {
      playWordWithFallback(text, accent, 1, voice, "online", () => {});
      return;
    }
    if (typeof window.SpeechSynthesisUtterance !== "function" || typeof engine?.speak !== "function") return;
    if (voice) {
      speakLocal(text, voice, 1, () => {});
    } else {
      engine.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = accent;
      engine.speak(u);
    }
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
  const activeMode = sessionModeState.base === mode ? sessionModeState.current : mode;

  const handleContinueMore = useCallback(() => {
    setSessionModeState({ base: mode, current: "extra" });
    setRound((value) => value + 1);
  }, [mode]);

  const bookToLoad = !initialWordId && isOfficialBookId(progress.activeWordbook) ? progress.activeWordbook : undefined;
  const bookState = useOfficialBook(bookToLoad);
  const deckSettings = useStudyDeckSettings();
  const membership = useBookMembership(Boolean(bookToLoad));
  const now = new Date().getTime();
  const idsToEnsure = initialWordId
    ? [initialWordId]
    : !bookState.loading && (activeMode === "mistakes" || activeMode === "review-all")
      ? Object.keys(progress.words).filter(id => activeMode === "mistakes"
        ? progress.words[id].mistaken
        : Date.parse(progress.words[id].dueAt) <= now)
      : [];
  const wordState = useEnsureOfficialWords(idsToEnsure);
  const wordsLoading = wordState.loading;

  if (!ready || sync.phase === "loading") {
    return <div className="empty-state" role="status">正在准备你的学习计划…</div>;
  }

  if (initialWordId) {
    const hasWord = catalogWords(progress, false).some((w) => w.id === initialWordId) || !!getLoadedOfficialWord(initialWordId);
    if (!hasWord && wordsLoading) {
      return <div className="empty-state" role="status">正在从总词库加载该单词…</div>;
    }
    if (!hasWord) {
      return (
        <section className="empty-state">
          <h2>这个单词暂时不可用</h2>
          {wordState.missing ? <>
            <p>未能加载词条，请检查网络或确认词条链接。</p>
            <button className="button button-soft" type="button" onClick={wordState.retry}>重试加载</button>
          </> : <p>词书可能已归档。请在我的词书中恢复，或确认已登录收录它的账号。</p>}
          <Link href="/wordbooks" className="button button-primary">查看我的词书</Link>
        </section>
      );
    }
  } else {
    const activeNeedsLoad = isOfficialBookId(progress.activeWordbook) && !getLoadedOfficialWords(progress.activeWordbook) && bookState.loading;
    const membershipNeedsLoad = Boolean(bookToLoad) && (activeMode === "learn" || activeMode === "extra") && !membership.index && !membership.error;
    if (activeNeedsLoad || wordsLoading || membershipNeedsLoad) {
      return <div className="empty-state" role="status">正在加载词书词汇…</div>;
    }
    if (wordState.missing && !getStudyQueue(progress, activeMode).length) {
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
      key={`${round}-${bfcacheId}-${sync.account?.id ?? "guest"}-${activeMode}-${initialWordId ?? progress.activeWordbook}-${deckSettings.orderMode}-${deckSettings.skipFloor}-${deckSettings.shuffleSeed}`}
      initialProgress={progress}
      initialWordId={initialWordId}
      deckOption={!initialWordId ? { settings: deckSettings, membership: membership.index } : undefined}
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
  difference,
  deckOption,
  mode,
  signedIn,
  onNextRound,
  onContinueMore,
}: {
  initialProgress: StudyProgress;
  initialWordId?: string;
  difference?: DifferenceRound;
  deckOption?: { settings: StudyDeckSettings; membership?: BookMembership };
  mode: StudyMode;
  signedIn: boolean;
  onNextRound: () => void;
  onContinueMore?: () => void;
}) {
  // Freeze this round's queue: saving an answer must not remove the current card.
  const [queue, setQueue] = useState<QueueEntry[]>(() =>
    (difference?.items ?? (initialWordId
      ? catalogWords(initialProgress, false).filter((word) => word.id === initialWordId)
      : getStudyQueue(initialProgress, mode, undefined, deckOption)
    )).map((word) => ({ word })),
  );
  const [skippedUndo, setSkippedUndo] = useState<{ word: WordItem; index: number; entry: QueueEntry } | null>(null);
  const [exerciseMode, setExerciseMode] = useState<StudyExerciseMode>(() => {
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
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [ratingUsed, setRatingUsed] = useState<ReviewRating | null>(null);
  const [recalling, setRecalling] = useState<"all" | "wrong" | null>(null);
  const [finished, setFinished] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  // The previous answer may have been near the bottom of a long card.
  // Keep the first question's controls visible, then bring each prompt into view.
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel || recalling) return;
    if (!finished && index === 0) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    panel.focus({ preventScroll: true });
    panel.scrollIntoView({ block: "start", behavior: "instant" });
  }, [index, finished, recalling]);
  const [answers, setAnswers] = useState<{ word: WordItem; correct: boolean }[]>([]);
  const [retriedPassed, setRetriedPassed] = useState(0);
  const [dueAt, setDueAt] = useState("");
  const [stability, setStability] = useState<number | undefined>(undefined);
  const [spellInput, setSpellInput] = useState("");
  const [spellHintsUsed, setSpellHintsUsed] = useState(1);
  const [spellAttempts, setSpellAttempts] = useState(0);
  const [spellNotice, setSpellNotice] = useState("");
  const [speakingSentence, setSpeakingSentence] = useState(false);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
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
  const currentItem = queue[index];
  const word = currentItem?.word;
  const dictState = useDictEntry(isOfficialWordId(word?.id) ? word.id : undefined);
  const cardKey = word ? `${index}-${word.id}` : "";
  const [exampleCycle, setExampleCycle] = useState<{ key: string; offset: number }>({
    key: "",
    offset: 0,
  });
  const [speakingCollocation, setSpeakingCollocation] = useState<string | null>(null);
  const isRetryCard = currentItem?.isRetry === true;
  const resolved = selected !== null;
  const correct = selected === word?.answerIndex;
  const dictExamples = dictState.entry?.examples ?? [];
  const canCycleExamples = resolved && dictExamples.length > 1;
  const exampleCycleOffset =
    canCycleExamples && exampleCycle.key === cardKey
      ? exampleCycle.offset % dictExamples.length
      : 0;
  const activeDictExample =
    exampleCycleOffset > 0 ? dictExamples[exampleCycleOffset] : undefined;
  const activeContext = activeDictExample?.en || word?.context || "";
  const activeContextZh =
    activeDictExample !== undefined ? activeDictExample.zh : word?.contextZh;
  const topCollocations = resolved
    ? (dictState.entry?.collocations ?? []).filter((phrase) => Boolean(phrase?.trim())).slice(0, 3)
    : [];
  const topFamily = resolved
    ? (dictState.entry?.family ?? [])
        .filter(([memberId]) => Boolean(memberId) && memberId !== word?.id)
        .slice(0, 4)
    : [];
  const companionMood: StudyCompanionMood = resolved
    ? correct
      ? combo >= 3
        ? "streak"
        : "correct"
      : "wrong"
    : focusMode
      ? "focus"
      : "idle";
  const books = catalogBooks(initialProgress);
  const book = books.find((item) => item.id === (difference?.pair.target ?? initialProgress.activeWordbook)) ?? books[0];
  const deckSummary = deckOption && book
    ? summarizeBookWithDeck(book.id, book.wordCount ?? book.wordIds.length, deckOption.settings, deckOption.membership)
    : null;

  useEffect(() => {
    if (!word || finished) {
      clearCompanionContext();
      return;
    }
    setCompanionContext({
      word: word.word,
      wordId: word.id,
      phonetic: word.phonetic,
      pos: word.partOfSpeech,
      meaning: resolved || exerciseMode === "zh-to-en" ? word.meaning : undefined,
      context: activeContext,
      bookName: book?.name,
      routeLabel: "背词页",
    });
  }, [word, finished, resolved, exerciseMode, activeContext, book?.name]);

  useEffect(() => () => clearCompanionContext(), []);

  function handleExcludeEasyWord() {
    if (!word || resolved || initialWordId) return;
    const removedEntry = queue[index];
    excludeEasyWord(word.id);
    setSkippedUndo({ word, index, entry: removedEntry });
    stopStudySentence(false);
    setSpeakingSentence(false);
    setSpellInput("");
    setSpellHintsUsed(1);
    setSpellAttempts(0);
    setSpellNotice("");
    const nextQueue = queue.filter((_, i) => i !== index);
    if (nextQueue.length === 0) {
      setQueue([]);
      setFinished(true);
      return;
    }
    setQueue(nextQueue);
    if (index >= nextQueue.length) {
      setIndex(Math.max(0, nextQueue.length - 1));
    }
  }

  function handleUndoExcludeEasyWord() {
    if (!skippedUndo) return;
    restoreExcludedWord(skippedUndo.word.id);
    const insertAt = Math.min(skippedUndo.index, queue.length);
    const nextQueue = [...queue];
    nextQueue.splice(insertAt, 0, skippedUndo.entry);
    setQueue(nextQueue);
    setIndex(insertAt);
    setFinished(false);
    setSkippedUndo(null);
  }
  const source = word && book && !book.wordIds.includes(word.id)
    ? books.find((item) => item.wordIds.includes(word.id)) ?? null
    : book ?? null;
  const correctCount = answers.filter((answer) => answer.correct).length;
  const wrongAnswers = answers.filter((answer) => !answer.correct);

  const englishPool = useMemo(() => catalogWords(initialProgress, false), [initialProgress]);
  const englishOptions = useMemo(
    () => (word ? buildEnglishOptions(word, englishPool) : []),
    [word, englishPool],
  );
  const unavailable = !!word && !englishPool.some((item) => item.id === word.id);
  const staleDifference = Boolean(difference && word && !finished && !resolved && !isRetryCard &&
    !difference.items.some(item => item.id === word.id));
  const maskedSentenceState = word && (exerciseMode === "cloze" || exerciseMode === "spell")
    ? maskWordInSentence(word.context, word.word)
    : null;

  useEffect(() => {
    if (!word || finished || resolved) return;
    if (exerciseMode === "zh-to-en") return;
    if (!autoSpeak && exerciseMode !== "listen") return;
    playStudyWord(word.word, accent, audioSource);
  }, [word, autoSpeak, exerciseMode, accent, audioSource, finished, resolved]);

  const speakCurrentSentence = useCallback(() => {
    if (!activeContext) return;
    let settled = false;
    const started = playStudySentence(activeContext, accent, () => {
      settled = true;
      setSpeakingSentence(false);
    });
    if (started && !settled) {
      setSpeakingSentence(true);
    } else {
      setSpeakingSentence(false);
    }
  }, [activeContext, accent]);

  const handleExerciseModeChange = (nextMode: StudyExerciseMode) => {
    if (resolved) return;
    stopStudySentence(false);
    setSpeakingSentence(false);
    setSpellInput("");
    setSpellHintsUsed(1);
    setSpellAttempts(0);
    setSpellNotice("");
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
    if (nextVal && word && (exerciseMode !== "zh-to-en" || resolved)) playStudyWord(word.word, accent, audioSource);
  };

  const toggleAccent = () => {
    const nextAcc: Accent = accent === "en-US" ? "en-GB" : "en-US";
    setAccent(nextAcc);
    try {
      window.localStorage.setItem(ACCENT_KEY, nextAcc);
    } catch {
      // Ignore
    }
    if (word && (exerciseMode !== "zh-to-en" || resolved)) playStudyWord(word.word, nextAcc, audioSource);
  };

  const toggleAudioSource = () => {
    const nextSource: AudioSource = audioSource === "online" ? "local" : "online";
    saveAudioSource(nextSource);
    if (word && (exerciseMode !== "zh-to-en" || resolved)) playStudyWord(word.word, accent, nextSource);
  };

  const toggleSoundFx = () => {
    const nextVal = !soundFxEnabled;
    saveSoundFxEnabled(nextVal);
    if (nextVal) {
      playSoundEffect("tap");
    }
  };

  const choose = useCallback(
    (answerIndex: number, rating?: ReviewRating) => {
      if (locked.current || !word || finished || unavailable || staleDifference) return;
      locked.current = true;
      const isCorrect = answerIndex === word.answerIndex;
      setRatingUsed(rating ?? (isCorrect ? "good" : "again"));
      setSelected(answerIndex);
      playSoundEffect(isCorrect ? "correct" : "wrong");
      // Retries are practice. The score and streak both use first answers.
      if (isRetryCard) {
        if (isCorrect) setRetriedPassed(count => count + 1);
        return;
      }
      if (isCorrect) {
        const nextCombo = combo + 1;
        setCombo(nextCombo);
        setBestCombo((best) => Math.max(best, nextCombo));
      } else {
        setCombo(0);
      }
      const saved = recordAnswer(word.id, answerIndex, rating);
      setDueAt(saved?.dueAt ?? "");
      setStability(saved?.stability);
      setAnswers((current) => [...current, { word, correct: isCorrect }]);
      if (!isCorrect && requeueEnabled && !initialWordId) {
        setQueue((current) => insertRequeueItem(current, index, word, 1));
      }
    },
    [word, finished, unavailable, staleDifference, isRetryCard, requeueEnabled, initialWordId, index, combo],
  );

  const next = useCallback(() => {
    if (!locked.current) return;
    stopStudySentence(false);
    setSpeakingSentence(false);
    if (collocationTimerRef.current !== undefined) {
      window.clearTimeout(collocationTimerRef.current);
      collocationTimerRef.current = undefined;
    }
    setSpeakingCollocation(null);
    setExampleCycle({ key: "", offset: 0 });
    if (index + 1 >= queue.length) {
      playSoundEffect("complete");
      setFinished(true);
      return;
    }
    locked.current = false;
    setIndex((current) => current + 1);
    setSelected(null);
    setRatingUsed(null);
    setDueAt("");
    setStability(undefined);
    setSpellInput("");
    setSpellHintsUsed(1);
    setSpellAttempts(0);
    setSpellNotice("");
  }, [index, queue.length]);

  const handleRevealLetter = () => {
    if (!word || resolved) return;
    const maxHints = countSpellLetters(word.word);
    if (spellHintsUsed >= maxHints) {
      setSpellNotice("已展示全部字母线索，请直接输入或点击看答案。");
    } else {
      setSpellHintsUsed((current) => Math.min(maxHints, current + 1));
      setSpellNotice("");
    }
    spellInputRef.current?.focus();
  };

  const handleSpellSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!word || resolved || finished || unavailable) return;
    if (!spellInput.trim()) {
      setSpellNotice("请先输入英文单词拼写。");
      spellInputRef.current?.focus();
      return;
    }
    if (isSpellMatch(spellInput, word.word)) {
      setSpellNotice("");
      choose(word.answerIndex, spellHintsUsed > 1 || spellAttempts > 0 ? "hard" : "good");
      return;
    }
    if (spellAttempts === 0) {
      const maxHints = countSpellLetters(word.word);
      setSpellAttempts(1);
      setSpellHintsUsed((current) => Math.min(maxHints, current + 1));
      playSoundEffect("wrong");
      setSpellNotice("拼写还有偏差，已多提示 1 个字母，可再试一次或看答案。");
      spellInputRef.current?.focus();
      return;
    }
    setSpellNotice("");
    choose((word.answerIndex + 1) % 4, "again");
  };

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        finished ||
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        target?.closest?.("input, textarea, select, [contenteditable=true], [data-word-tools], dialog, nav, header, aside")
      ) {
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
        !document.querySelector("dialog[open]") &&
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
        playStudyWord(word.word, accent, audioSource);
      } else if (
        event.key.toLowerCase() === "s" &&
        word &&
        (exerciseMode === "context" || exerciseMode === "flash" || resolved)
      ) {
        event.preventDefault();
        speakCurrentSentence();
      } else if (resolved && event.key === "Enter") {
        event.preventDefault();
        next();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [choose, next, speakCurrentSentence, resolved, finished, word, accent, audioSource, exerciseMode, englishOptions]);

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

  if (unavailable || (initialWordId && !word)) {
    return (
      <section className="empty-state">
        <h2>这个单词暂时不可用</h2>
        <p>请确认已登录收录这个词的账号，或回到词书选择其他内容。</p>
        <Link href="/wordbooks" className="button button-primary">查看我的词书</Link>
      </section>
    );
  }

  if (!queue.length) {
    const freshCount = book ? catalogBookWords(book.id, initialProgress).filter((item) => !initialProgress.words[item.id]).length : 0;
    const extra = getStudyQueue(initialProgress, "extra").length;
    const canContinue = mode === "learn" && extra > 0;
    const capped = freshCount > 0 && !extra;
    return (
      <div className="study-page">
        <Link className="back-link" href="/app"><ArrowLeft size={15} />返回学习首页</Link>
        <section className="empty-state">
          <div className="empty-state-icon"><Check size={24} /></div>
          <h2>
            {mode === "mistakes"
              ? "错题已经全部巩固"
              : mode === "review" || mode === "review-all"
                ? "现在没有到期的复习"
                : capped
                  ? "今天的新词额度已用完"
                  : freshCount
                    ? "今天的目标已完成"
                    : "这本词书已全部学过"}
          </h2>
          <p>{mode === "mistakes" ? "继续学习新词，或等下一次复习。" : "学过的词会在到期后自动出现在复习计划里。你也可以换一本词书继续积累。"}</p>
          <div className="finish-actions">
            <Link href="/stats" className="button button-soft">查看复习日历</Link>
            {capped ? (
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

  if (finished) {
    const visible = new Set(catalogWords(initialProgress, false).map((item) => item.id));
    const now = new Date();
    const remaining = totalDueCount(initialProgress, now);
    const nextMode = mode === "review" && dueWords(initialProgress, now).length ? "review" : "review-all";
    const batch = nextMode === "review-all" ? Math.min(remaining, initialProgress.studyPlan?.reviewLimit ?? remaining)
      : getStudyQueue(initialProgress, nextMode, now).length;
    const nextLabel = (nextMode === "review" ? "本书下一轮 " : "跨书下一轮 ") + batch + " 词 →";
    const extraBatch = !difference && !initialWordId && (mode === "learn" || mode === "extra") && remaining === 0
      ? getStudyQueue(initialProgress, "extra", now).length
      : 0;
    const canContinueMore = extraBatch > 0 && Boolean(onContinueMore);
    const items = answers.map((answer) => answer.word).filter((item) => visible.has(item.id));
    const errors = wrongAnswers.map(answer => answer.word).filter(item => visible.has(item.id));
    const recallItems = recalling === "wrong" ? errors : items;
    if (recalling && recallItems.length) return <RecallPractice key={recalling + recallItems.length} words={recallItems} onExit={() => setRecalling(null)} />;
    return (
      <div className="study-page">
        <ConfettiBurst active={answers.length > 0 && correctCount / answers.length >= 0.6} />
        <Link className="back-link" href={difference ? comparisonHref(difference.pair) : "/app"}>
          <ArrowLeft size={15} />{difference ? "返回词书对比" : "返回学习首页"}
        </Link>
        <section ref={panelRef} tabIndex={-1} aria-label="本轮结果" className={`finish-card ${modeStyles.results} ${modeStyles.step}`}>
          <div className="finish-icon"><Check size={28} /></div>
          <span className="section-kicker">这一轮完成</span>
          <h1>{wrongAnswers.length ? `还有 ${wrongAnswers.length} 个词需要巩固` : `这一轮的 ${answers.length} 个词都答对了`}</h1>
          <p>{wrongAnswers.length ? "已加入错题本，重测结果单独统计。" : "已按本轮作答安排下次复习。"}</p>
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
          <div className={`finish-stats ${modeStyles.finishStats}`}>
            <span><strong>{answers.length}</strong>完成练习</span>
            <span><strong>{correctCount}</strong>首答正确</span>
            <span><strong>{answers.length ? Math.round((correctCount / answers.length) * 100) : 0}%</strong>首答正确率</span>
          </div>
          {(bestCombo >= 2 || retriedPassed > 0) && (
            <div className={modeStyles.finishNotes}>
              {bestCombo >= 2 && (
                <p className={modeStyles.finishComboNote}>最高连对 {bestCombo} 词</p>
              )}
              {retriedPassed > 0 && (
                <p className={modeStyles.finishRetryNote}>本轮重测巩固通过 {retriedPassed} 词</p>
              )}
            </div>
          )}
          {errors.length > 0 && (
            <div className="session-mistakes">
              <span>待巩固</span>
              {errors.map(word => (
                <Link prefetch={false} href={`/study/${word.id}`} key={word.id}>{word.word}<ArrowRight size={12} /></Link>
              ))}
              {errors.length < items.length && <button type="button" className={modeStyles.onlyMissed} onClick={() => setRecalling("wrong")}>
                只练本轮错词 <ArrowRight size={13} aria-hidden />
              </button>}
            </div>
          )}
          <div className="finish-actions">
            {difference && difference.items.length > 0 && (
              <button type="button" className="button button-primary" onClick={onNextRound}>
                继续练 {difference.items.length} 个独有词 <ArrowRight size={15} />
              </button>
            )}
            {canContinueMore && onContinueMore && (
              <button type="button" className="button button-primary" onClick={onContinueMore}>
                继续加练新词 →
              </button>
            )}
            {items.length > 0 && (
              <button
                type="button"
                className={canContinueMore || difference?.items.length ? "button button-soft" : "button button-primary"}
                onClick={() => setRecalling("all")}
              >
                语境填空自测<ArrowRight size={15} />
              </button>
            )}
            <SentencePractice accent={accent} label="本轮拼句" sources={[...wrongAnswers, ...answers.filter(a => a.correct)]
              .filter(a => visible.has(a.word.id)).map(a => sentenceFromWord(a.word))} />
            {items.length > 0 && <p className={modeStyles.practiceHint}>填空与拼句只做练习，不改首答成绩和复习时间。</p>}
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
          </div>
        </section>
      </div>
    );
  }

  const guide = learnerGuide(word.id);
  const renderSentenceHead = (label: string) => (
    <div className={modeStyles.sentenceHead}>
      <span className="sentence-label">{label}</span>
      <div style={{ display: "inline-flex", alignItems: "center", flexWrap: "wrap", gap: "6px" }}>
        {resolved && <SentencePractice compact label="练习拼句" accent={accent} key={cardKey}
          onStart={() => { stopStudySentence(false); setSpeakingSentence(false); }}
          sources={[activeDictExample
            ? { ...activeDictExample, target: word.word, meaning: word.meaning }
            : sentenceFromWord(word)]} />}
        {canCycleExamples && (
          <button
            type="button"
            className={modeStyles.sentenceAudioBtn}
            onClick={() => {
              stopStudySentence(false);
              setSpeakingSentence(false);
              setExampleCycle({
                key: cardKey,
                offset: (exampleCycleOffset + 1) % dictExamples.length,
              });
            }}
          >
            <RotateCcw size={12} aria-hidden />
            <span>换一条例句</span>
            <span>({exampleCycleOffset + 1}/{dictExamples.length})</span>
          </button>
        )}
        <button
          type="button"
          className={modeStyles.sentenceAudioBtn}
          aria-label="朗读例句"
          onClick={speakCurrentSentence}
        >
          <Volume2 size={13} aria-hidden />
          {speakingSentence ? "朗读中…" : "朗读例句 (S)"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="study-page">
      <div className="study-top">
        <Link className="back-link" href={difference ? comparisonHref(difference.pair) : "/app"}>
          <ArrowLeft size={15} />{difference ? "返回词书对比" : "退出本轮"}
        </Link>
        <div className="session-label">
          <Sparkles size={14} />
          {difference ? "独有新词" : initialWordId ? "单词练习" : modeLabels[mode]}
          <span>·</span>
          {difference ? pairName(difference.pair) : mode === "mistakes" || mode === "review-all" ? "全部词书" : initialWordId ? word.unit || "总词库" : book?.name}
        </div>
        <div className="study-top-controls">
          <button
            type="button"
            className="study-tool-pill"
            aria-label="切换专注模式"
            aria-pressed={focusMode}
            onClick={() => toggleFocusMode()}
            title={focusMode ? "退出专注模式 (F / Esc)" : "进入专注模式 (F)"}
          >
            {focusMode ? <Minimize2 size={14} aria-hidden /> : <Maximize2 size={14} aria-hidden />}
            <span>{focusMode ? "退出专注" : "专注"}</span>
          </button>
          <button
            type="button"
            className="study-tool-pill"
            aria-label="切换答题音效"
            aria-pressed={soundFxEnabled}
            onClick={toggleSoundFx}
            title={soundFxEnabled ? "关闭答题音效" : "开启答题音效"}
          >
            {soundFxEnabled ? <Volume2 size={14} aria-hidden /> : <VolumeX size={14} aria-hidden />}
            <span>{soundFxEnabled ? "音效" : "静音"}</span>
          </button>
          <details className="study-help">
            <summary aria-label="查看练习提示"><CircleHelp size={18} /></summary>
            <p>读句子上下文，再选择或拼写最合适的词义。快捷键：1–4 作答，5 不认识，E 太简单，R 朗读单词，S 朗读例句，F 专注模式，Enter 提交或下一题。点句中任意英文词可即时查词。</p>
          </details>
        </div>
      </div>

      <StudyModeBar
        mode={exerciseMode}
        onModeChange={handleExerciseModeChange}
        requeueEnabled={requeueEnabled}
        onRequeueChange={handleRequeueChange}
        disabled={resolved}
      />

      <div className="study-progress-row">
        <span>第 {index + 1} 题</span>
        <div className="study-progress-track">
          <span style={{ width: ((index + Number(resolved)) / queue.length) * 100 + "%" }} />
        </div>
        <span>{index + 1} / {queue.length}</span>
      </div>

      {skippedUndo && (
        <div className={deckStyles.undoBanner} role="status">
          <span>已将「{skippedUndo.word.word}」移出后续背诵队列，不再重复出现。</span>
          <button type="button" className="button button-soft" onClick={handleUndoExcludeEasyWord}>
            撤销移出
          </button>
        </div>
      )}

      {deckOption && !difference && (
        <div className={deckStyles.studyStrip} aria-label="乱序与精简设置">
          <div className={deckStyles.studyStripMeta}>
            <span className={deckStyles.bandPill + " " + deckStyles.band1}>
              <Shuffle size={11} aria-hidden />{" "}
              {ORDER_MODE_OPTIONS.find((item) => item.id === deckOption.settings.orderMode)?.shortLabel ?? "分级乱序"}
            </span>
            {deckSummary && deckSummary.skippedEasy > 0 && (
              <span>已滤除 {deckSummary.skippedEasy.toLocaleString("zh-CN")} 个{floorShortLabel(deckSummary.effectiveFloor)}基础词</span>
            )}
          </div>
          <div className={deckStyles.studyStripActions}>
            <select
              aria-label="切换背诵顺序"
              className={deckStyles.select}
              value={deckOption.settings.orderMode}
              onChange={(event) => saveStudyDeckSettings({ orderMode: event.target.value as StudyDeckSettings["orderMode"] })}
            >
              {ORDER_MODE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
            <select
              aria-label="切换简单词过滤"
              className={deckStyles.select}
              value={deckOption.settings.skipFloor}
              onChange={(event) => saveStudyDeckSettings({ skipFloor: event.target.value as EasyWordFloor })}
            >
              {EASY_FLOOR_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>{opt.shortLabel}</option>
              ))}
            </select>
            <button
              type="button"
              className={deckStyles.excludeBtn}
              onClick={() => reshuffleStudyDeck()}
              title="重新生成乱序序列"
            >
              <Shuffle size={12} aria-hidden />重排
            </button>
          </div>
        </div>
      )}

      <section
        key={`${index}-${word.id}`}
        ref={panelRef}
        tabIndex={-1}
        className={`question-card ${modeStyles.step}`}
        aria-label={resolved || exerciseMode === "context" || exerciseMode === "flash" ? `练习 ${word.word}` : "词汇练习题目"}
      >
        <div className={`question-kicker ${modeStyles.kicker}`}>
          <span className="question-dot" />
          {kickerLabels[exerciseMode]}
          {isRetryCard && <span className="retry-badge">本轮重测</span>}
          <StudyCompanion mood={companionMood} combo={combo} />
          {combo >= 2 && (!isRetryCard || !resolved) && (
            <span className={modeStyles.comboBadge} aria-live="polite">
              连对 {combo}
            </span>
          )}
        </div>
        <div className="word-display">
          <span className="word-label">
            {resolved || exerciseMode === "context" || exerciseMode === "flash"
              ? "目标词"
              : exerciseMode === "cloze"
                ? "例句填空"
                : exerciseMode === "zh-to-en"
                  ? "中文释义"
                  : exerciseMode === "spell"
                    ? "键盘拼写"
                    : "听音辨义"}
          </span>
          <h1>
            {resolved || exerciseMode === "context" || exerciseMode === "flash"
              ? word.word
              : exerciseMode === "cloze"
                ? "______"
                : exerciseMode === "zh-to-en"
                  ? word.meaning
                  : exerciseMode === "spell"
                    ? (
                      <span className={modeStyles.spellMask} aria-live="polite">
                        {buildSpellHint(word.word, Math.min(spellHintsUsed, Math.max(1, word.word.length)))}
                      </span>
                    )
                    : "请听发音辨词"}
          </h1>
          {(exerciseMode === "spell" || (exerciseMode === "zh-to-en" && resolved)) && (
            <p className={modeStyles.meaningSub}>{word.meaning}</p>
          )}
          <div className="word-meta">
            <span>
              {resolved || exerciseMode === "context" || exerciseMode === "flash"
                ? word.phonetic || "暂无音标"
                : exerciseMode === "cloze"
                  ? "拼写与语境匹配"
                  : exerciseMode === "zh-to-en"
                    ? "选择匹配英文"
                    : exerciseMode === "spell"
                      ? word.phonetic || "根据释义与例句拼写"
                      : "先听发音再选释义"}
            </span>
            {word.partOfSpeech && <span>{wordClassLabel(word)}</span>}
          </div>
          {(exerciseMode !== "zh-to-en" || resolved) && (
            <div className="study-audio-bar">
              <button
                type="button"
                className={
                  exerciseMode === "listen" && !resolved
                    ? `study-audio-btn ${modeStyles.listenHeroBtn}`
                    : "study-audio-btn"
                }
                onClick={() => playStudyWord(word.word, accent, audioSource)}
                aria-label={
                  resolved || exerciseMode === "context" || exerciseMode === "flash"
                    ? `朗读 ${word.word}`
                    : "朗读当前单词"
                }
              >
                <Volume2 size={exerciseMode === "listen" && !resolved ? 17 : 15} aria-hidden />
                {exerciseMode === "listen" && !resolved ? "朗读发音 (R) · 听音辨义" : "朗读发音 (R)"}
              </button>
              <button
                type="button"
                className="study-accent-pill"
                onClick={toggleAccent}
                aria-label="切换英美发音"
              >
                {accent === "en-GB" ? "英式" : "美式"}
              </button>
              <button
                type="button"
                className="study-accent-pill"
                onClick={toggleAudioSource}
                aria-label="切换发音来源"
                title={audioSource === "online" ? "当前使用在线词典人声（失败自动回落本机）" : "当前使用本机离线语音"}
              >
                {audioSource === "online" ? "在线人声" : "本机离线"}
              </button>
              <label className="study-autospeak">
                <input type="checkbox" checked={autoSpeak} onChange={toggleAutoSpeak} />
                <span>自动发音</span>
              </label>
            </div>
          )}
        </div>

        {resolved ? (
          <StudyWordTools
            word={word}
            book={source}
            progress={initialProgress}
            resolved={resolved}
            sentence={activeContext}
          />
        ) : null}

        {(exerciseMode === "context" || exerciseMode === "flash") && (
          <div className="sentence-box">
            {renderSentenceHead("读句子，找线索")}
            <InteractiveSentence text={activeContext} targetWord={word.word} showHint />
            {resolved && activeContextZh && <p className={modeStyles.contextZh}>{activeContextZh}</p>}
          </div>
        )}

        {(exerciseMode === "cloze" || exerciseMode === "spell") && (
          <div className={`sentence-box ${modeStyles.clozeSentenceWrap}`}>
            {resolved ? (
              <>
                {renderSentenceHead(exerciseMode === "spell" ? "例句语境" : "读句子，找线索")}
                <InteractiveSentence text={activeContext} targetWord={word.word} showHint />
                {activeContextZh && <p className={modeStyles.contextZh}>{activeContextZh}</p>}
              </>
            ) : (
              <>
                <span className="sentence-label">
                  {exerciseMode === "spell" ? "结合例句上下文拼写目标词" : "读句子，选出填入空缺处的单词"}
                </span>
                {maskedSentenceState?.matched ? (
                  <p lang="en" className="cloze-sentence">{maskedSentenceState.masked}</p>
                ) : (
                  <p className={modeStyles.clozeFallback}>中文提示：{word.meaning}</p>
                )}
              </>
            )}
          </div>
        )}

        {(exerciseMode === "zh-to-en" || exerciseMode === "listen") && resolved && (
          <div className="sentence-box">
            {renderSentenceHead("例句语境")}
            <InteractiveSentence text={activeContext} targetWord={word.word} showHint />
            {activeContextZh && <p className={modeStyles.contextZh}>{activeContextZh}</p>}
          </div>
        )}

        {exerciseMode === "flash" ? (
          <>
            {!resolved ? (
              <>
                <h2 className="question-title">回忆这个词的含义，快速评估掌握度：</h2>
                <div className={modeStyles.flashWrap}>
                  <div className="flash-actions">
                    <button
                      type="button"
                      className={`${modeStyles.flashBtn} ${modeStyles.flashBtnAgain}`}
                      onClick={() => choose((word.answerIndex + 1) % 4, "again")}
                    >
                      不认识 (1 / 5)
                    </button>
                    <button
                      type="button"
                      className={modeStyles.flashBtn}
                      onClick={() => choose(word.answerIndex, "hard")}
                    >
                      模糊 (2)
                    </button>
                    <button
                      type="button"
                      className={`${modeStyles.flashBtn} ${modeStyles.flashBtnGood}`}
                      onClick={() => choose(word.answerIndex, "good")}
                    >
                      认识 (3)
                    </button>
                    <button
                      type="button"
                      className={`${modeStyles.flashBtn} ${modeStyles.flashBtnEasy}`}
                      onClick={() => choose(word.answerIndex, "easy")}
                    >
                      太简单 (E)
                    </button>
                    {!initialWordId && (
                      <button
                        type="button"
                        className={deckStyles.excludeBtn}
                        onClick={handleExcludeEasyWord}
                      >
                        <MinusCircle size={13} aria-hidden />移出简单词
                      </button>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className={modeStyles.flashMeaningReveal}>
                <span>完整释义</span>
                <strong>{word.meaning}</strong>
              </div>
            )}
          </>
        ) : exerciseMode === "spell" ? (
          !resolved && (
            <>
              <h2 className="question-title">根据释义与语境提示，拼写英文单词：</h2>
              <form className={modeStyles.spellForm} onSubmit={handleSpellSubmit}>
                <input
                  ref={spellInputRef}
                  type="text"
                  className={modeStyles.spellInput}
                  aria-label="输入目标英文单词"
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="输入英文拼写，按 Enter 检查…"
                  value={spellInput}
                  onChange={(event) => {
                    setSpellInput(event.target.value);
                    if (spellNotice) setSpellNotice("");
                  }}
                />
                {spellNotice && (
                  <p className={modeStyles.spellNotice} role="status">
                    {spellNotice}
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
                    onClick={() => choose((word.answerIndex + 1) % 4, "again")}
                  >
                    不会，看答案
                  </button>
                </div>
              </form>
            </>
          )
        ) : (
          <>
            <h2 className="question-title">
              {exerciseMode === "cloze"
                ? "选择填入空缺处的英文单词："
                : exerciseMode === "zh-to-en"
                  ? "选择最匹配的英文单词："
                  : exerciseMode === "listen"
                    ? "听读音，选择最匹配的中文释义："
                    : word.prompt}
            </h2>
            <div className="answer-list">
              {exerciseMode === "cloze" || exerciseMode === "zh-to-en"
                ? englishOptions.map((option, position) => {
                    let state = "";
                    if (resolved && option.choiceIndex === word.answerIndex) state = " answer-correct";
                    else if (resolved && option.choiceIndex === selected) state = " answer-wrong";
                    return (
                      <button
                        className={"answer-option" + state}
                        type="button"
                        key={`${option.choiceIndex}-${option.label}`}
                        onClick={() => choose(option.choiceIndex)}
                        disabled={resolved}
                      >
                        <span className="answer-letter">{String.fromCharCode(65 + position)}</span>
                        <span className="answer-text" title={option.label}>{option.label}</span>
                        {resolved && option.choiceIndex === word.answerIndex && <Check size={17} className="answer-check" />}
                      </button>
                    );
                  })
                : choiceOrder(word.id).map((choiceIndex, position) => {
                    const choice = word.choices[choiceIndex];
                    let state = "";
                    if (resolved && choiceIndex === word.answerIndex) state = " answer-correct";
                    else if (resolved && choiceIndex === selected) state = " answer-wrong";
                    return (
                      <button
                        className={"answer-option" + state}
                        type="button"
                        key={choice}
                        onClick={() => choose(choiceIndex)}
                        disabled={resolved}
                      >
                        <span className="answer-letter">{String.fromCharCode(65 + position)}</span>
                        <span className="answer-text" title={choice}>{choice}</span>
                        {resolved && choiceIndex === word.answerIndex && <Check size={17} className="answer-check" />}
                      </button>
                    );
                  })}
            </div>
          </>
        )}

        {!resolved && exerciseMode !== "flash" && exerciseMode !== "spell" && (
          <div className="quick-rating-row">
            <button
              type="button"
              className="quick-rating-btn"
              onClick={() => choose((word.answerIndex + 1) % 4, "again")}
            >
              不认识（看解析 · 5）
            </button>
            <button
              type="button"
              className="quick-rating-btn"
              onClick={() => choose(word.answerIndex, "easy")}
            >
              太简单（拉长间隔 · E）
            </button>
            {!initialWordId && (
              <button
                type="button"
                className={deckStyles.excludeBtn}
                onClick={handleExcludeEasyWord}
              >
                <MinusCircle size={13} aria-hidden />移出简单词
              </button>
            )}
          </div>
        )}

        {resolved && (
          <div className={correct ? "feedback-box feedback-good" : "feedback-box feedback-review"} role="status">
            <span className="feedback-icon">{correct ? <Check size={17} /> : <RotateCcw size={16} />}</span>
            <div>
              <strong>
                {isRetryCard
                  ? correct
                    ? "本轮重测通过！该词仍保留在 10 分钟后复习计划中，加深巩固。"
                    : "还没记牢，已保留在错题本中，稍后可继续巩固。"
                  : ratingUsed === "easy"
                    ? "已标记为“太简单”，已为你大幅拉长复习间隔。"
                    : correct
                      ? "回答正确，抓住了语境线索。"
                      : "这道题先记入错题复习。"}
              </strong>
              <p>{word.explanation}</p>
              {guide && <p className={modeStyles.usage}>
                <strong lang="en">{guide.collocation}</strong> · {guide.translation}
              </p>}
              {!isRetryCard && (
                <p>
                  {correct && dueAt
                    ? `${stability ? `记忆稳定度 ${stability} 天 · ` : ""}下次复习：${new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(dueAt))}`
                    : "已安排 10 分钟后再复习，也可以从错题本立即重练。"}
                </p>
              )}
            </div>
          </div>
        )}

        {resolved && (topCollocations.length > 0 || topFamily.length > 0) && (
          <section
            aria-label="搭配与词族拓展"
            style={{
              marginTop: "12px",
              padding: "12px 14px",
              border: "1px solid var(--line)",
              borderRadius: "12px",
              background: "var(--surface-subtle, #f6f8f5)",
              display: "grid",
              gap: "10px",
              minWidth: 0,
            }}
          >
            {topCollocations.length > 0 && (
              <div style={{ display: "grid", gap: "6px", minWidth: 0 }}>
                <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--green-dark)" }}>
                  高频搭配
                </span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", minWidth: 0 }}>
                  {topCollocations.map((phrase, collIdx) => {
                    const active = speakingCollocation === phrase;
                    return (
                      <button
                        key={`${phrase}-${collIdx}`}
                        type="button"
                        onClick={() => {
                          if (collocationTimerRef.current !== undefined) {
                            window.clearTimeout(collocationTimerRef.current);
                          }
                          setSpeakingCollocation(phrase);
                          playStudyWord(phrase, accent, audioSource);
                          collocationTimerRef.current = window.setTimeout(() => {
                            setSpeakingCollocation((curr) => (curr === phrase ? null : curr));
                            collocationTimerRef.current = undefined;
                          }, 1200);
                        }}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          minHeight: "36px",
                          maxWidth: "100%",
                          padding: "5px 11px",
                          borderRadius: "999px",
                          border: active ? "1px solid var(--green)" : "1px solid var(--line)",
                          background: active ? "var(--green-soft)" : "var(--paper)",
                          color: active ? "var(--green-dark)" : "var(--ink)",
                          fontSize: "12.5px",
                          fontWeight: 600,
                          cursor: "pointer",
                          overflowWrap: "anywhere",
                          textAlign: "left",
                        }}
                      >
                        <Volume2 size={13} aria-hidden style={{ flexShrink: 0, color: "var(--green)" }} />
                        <span lang="en">{phrase}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {topFamily.length > 0 && (
              <div style={{ display: "grid", gap: "6px", minWidth: 0 }}>
                <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--green-dark)" }}>
                  同词族词汇
                </span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", minWidth: 0 }}>
                  {topFamily.map(([memberId, memberWord, , memberShortZh]) => (
                    <Link
                      key={memberId}
                      href={`/words/${memberId}`}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "5px",
                        minHeight: "36px",
                        maxWidth: "100%",
                        padding: "5px 11px",
                        borderRadius: "999px",
                        border: "1px solid var(--line)",
                        background: "var(--paper)",
                        color: "var(--ink)",
                        fontSize: "12.5px",
                        textDecoration: "none",
                        overflowWrap: "anywhere",
                      }}
                    >
                      <strong lang="en" style={{ color: "var(--green-dark)", fontWeight: 700 }}>
                        {memberWord}
                      </strong>
                      {memberShortZh && (
                        <span style={{ color: "var(--muted)" }}>· {memberShortZh}</span>
                      )}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {resolved && (
          <div className={modeStyles.enrichmentWrap}>
            <WordEnrichment word={word.word} wordId={word.id} compact />
          </div>
        )}

        <div className="question-footer">
          <span className={modeStyles.footerStatus}>
            <span>
              {resolved
                ? isRetryCard
                  ? "重测已完成"
                  : "本题已记录"
                : exerciseMode === "spell"
                  ? "输入完整英文拼写后检查"
                  : "选中最符合语境的一项"}
            </span>
            {resolved && (
              <span className={`muted ${modeStyles.footerHint}`}>
                <kbd>Enter</kbd>
                <span>{index + 1 === queue.length ? "查看结果" : "下一题"}</span>
              </span>
            )}
          </span>
          {resolved ? (
            <button className="button button-primary" type="button" onClick={next}>
              {index + 1 === queue.length ? "查看本轮结果" : "下一题"}
              <ArrowRight size={15} />
            </button>
          ) : (
            <span className={`muted ${modeStyles.shortcutHints}`}>
              {exerciseMode === "flash" ? (
                <>
                  <span className={modeStyles.shortcutItem}><kbd>1</kbd> 不认识</span>
                  <span className={modeStyles.shortcutItem}><kbd>2</kbd> 模糊</span>
                  <span className={modeStyles.shortcutItem}><kbd>3</kbd> 认识</span>
                  <span className={modeStyles.shortcutItem}><kbd>E</kbd> 太简单</span>
                  <span className={modeStyles.shortcutItem}><kbd>R</kbd> 朗读</span>
                  <span className={modeStyles.shortcutItem}><kbd>S</kbd> 例句</span>
                </>
              ) : exerciseMode === "spell" ? (
                <>
                  <span className={modeStyles.shortcutItem}><kbd>Enter</kbd> 检查拼写</span>
                  <span className={modeStyles.shortcutItem}><kbd>R</kbd> 朗读</span>
                </>
              ) : exerciseMode === "zh-to-en" ? (
                <>
                  <span className={modeStyles.shortcutItem}><kbd>1</kbd>-<kbd>4</kbd> 选择</span>
                  <span className={modeStyles.shortcutItem}><kbd>5</kbd> 不认识</span>
                  <span className={modeStyles.shortcutItem}><kbd>E</kbd> 太简单</span>
                </>
              ) : exerciseMode === "context" ? (
                <>
                  <span className={modeStyles.shortcutItem}><kbd>1</kbd>-<kbd>4</kbd> 选择</span>
                  <span className={modeStyles.shortcutItem}><kbd>5</kbd> 不认识</span>
                  <span className={modeStyles.shortcutItem}><kbd>E</kbd> 太简单</span>
                  <span className={modeStyles.shortcutItem}><kbd>R</kbd> 朗读</span>
                  <span className={modeStyles.shortcutItem}><kbd>S</kbd> 例句</span>
                </>
              ) : (
                <>
                  <span className={modeStyles.shortcutItem}><kbd>1</kbd>-<kbd>4</kbd> 选择</span>
                  <span className={modeStyles.shortcutItem}><kbd>5</kbd> 不认识</span>
                  <span className={modeStyles.shortcutItem}><kbd>E</kbd> 太简单</span>
                  <span className={modeStyles.shortcutItem}><kbd>R</kbd> 朗读</span>
                </>
              )}
            </span>
          )}
        </div>
      </section>
      <p className="study-disclaimer">语境练习 · {signedIn ? "进度自动同步到账号" : "进度保存在当前浏览器"} · 每日目标按当天练过的不同单词计数</p>
    </div>
  );
}
