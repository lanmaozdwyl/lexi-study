"use client";

import { wordClassLabel } from "@/lib/learner-gloss";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  EyeOff,
  Headphones,
  ListMusic,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
} from "lucide-react";
import { useAccountSync } from "@/lib/account-sync";
import { bookTopics } from "@/lib/book-topics";
import {
  buildListenPlaylist,
  formatSleepCountdown,
  formatZhForSpeech,
  hasSpokenExample,
  LISTEN_PAUSES,
  LISTEN_RATES,
  LISTEN_SCOPE_LABELS,
  LISTEN_STEP_LABELS,
  readListenSettings,
  saveListenSettings,
  selectChineseVoice,
  shufflePlaylistWithSeed,
  SLEEP_OPTIONS,
  stepSequenceForSettings,
  type ListenScope,
  type ListenSettings,
  type ListenStep,
  type SleepMinutes,
} from "@/lib/listen-player";
import { useHydrateProgressCatalog, useOfficialBook } from "@/lib/official-books-client";
import { isOfficialBookId } from "@/lib/official-catalog";
import { bookTotalCount, catalogBooks, catalogBookWords } from "@/lib/study-catalog";
import type { WordItem } from "@/lib/study-data";
import { useStoredProgress, useStudyTime } from "@/lib/study-progress";
import {
  localEnglish,
  playWordWithFallback,
  type WordReading,
  readAudioSource,
  saveAudioSource,
  selectVoice,
  subscribeAudioSource,
  type Accent,
  type AudioSource,
} from "@/lib/word-audio";
import { updateCollection } from "@/lib/word-collection-client";
import { usePracticeOwner } from "./focus-practice/session";
import { SentenceDictation } from "./sentence-dictation";
import { listeningExamples } from "@/lib/sentence-dictation";
import styles from "./listen-player.module.css";

const subscribeNoop = () => () => {};
const SCOPES: readonly ListenScope[] = ["book", "due", "collection", "mistakes"];
const QUEUE_PAGE_SIZE = 20;

const STEP_SHORT_LABELS: Record<ListenStep, string> = {
  word: "单词",
  pause: "停顿",
  zh: "中文",
  example: "例句",
};

function parseScopeParam(raw: string | null): ListenScope {
  if (raw === "book" || raw === "due" || raw === "collection" || raw === "mistakes") {
    return raw;
  }
  return "book";
}

function readSystemVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined") return [];
  try {
    const engine = window.speechSynthesis;
    if (!engine || typeof engine.getVoices !== "function") return [];
    return engine.getVoices();
  } catch {
    return [];
  }
}

function useSystemVoices() {
  const [voiceState, setVoiceState] = useState<{ ready: boolean; list: SpeechSynthesisVoice[] }>({
    ready: false,
    list: [],
  });

  const refresh = useCallback((markReady = true) => {
    const list = readSystemVoices();
    setVoiceState((prev) => ({
      ready: markReady || prev.ready || list.length > 0,
      list,
    }));
  }, []);

  useEffect(() => {
    const immediate = window.setTimeout(() => refresh(false), 0);
    const timers = [400, 1600, 4000].map((delay) => window.setTimeout(() => refresh(true), delay));
    let engine: SpeechSynthesis | undefined;
    const onVoicesChanged = () => refresh(true);
    try {
      engine = window.speechSynthesis;
      engine?.addEventListener?.("voiceschanged", onVoicesChanged);
    } catch {
      // Ignore speechSynthesis access restrictions
    }
    const onPageShow = () => refresh(true);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.clearTimeout(immediate);
      timers.forEach((id) => window.clearTimeout(id));
      engine?.removeEventListener?.("voiceschanged", onVoicesChanged);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [refresh]);

  return {
    voices: voiceState.list,
    voicesReady: voiceState.ready,
    refresh: () => refresh(true),
  };
}

function ListenPlayerSkeleton() {
  return (
    <div className={styles.listenStudio} aria-busy="true" aria-label="正在打开磨耳朵播放器">
      <div className={styles.introRow}>
        <div className={styles.introCopy}>
          <span className="section-kicker">磨耳朵自动连播</span>
          <h1>磨耳朵</h1>
          <p className="page-lede">正在准备词表与语音播放引擎…</p>
        </div>
      </div>
      <section className={styles.stageSurface}>
        <div className={styles.wordHero}>
          <div className={styles.equalizerRing} aria-hidden="true">
            <Headphones size={22} />
          </div>
          <p className="page-lede">正在加载本地播放设置与词表…</p>
        </div>
      </section>
    </div>
  );
}

export function ListenPlayer() {
  const ready = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const owner = usePracticeOwner();
  const sync = useAccountSync();
  if (!ready || sync.phase === "loading") return <ListenPlayerSkeleton />;
  if (sync.phase === "expired" || owner !== (sync.account?.id ?? "guest")) {
    return <section className="empty-state"><h1>请确认学习账号</h1>
      <p>重新登录后可以继续使用自己的播放列表。</p>
      <Link href="/account" className="button button-primary" prefetch={false}>前往账号与同步</Link>
    </section>;
  }
  return <ListenPlayerClient key={owner} />;
}

function ListenPlayerClient() {
  const searchParams = useSearchParams();
  const sync = useAccountSync();
  const progress = useStoredProgress();
  const now = useStudyTime();

  const [scope, setScope] = useState<ListenScope>(() => parseScopeParam(searchParams.get("scope")));
  const [selectedBookId, setSelectedBookId] = useState<string | null>(() => {
    const paramBook = searchParams.get("book");
    if (paramBook !== null) return paramBook;
    const paramScope = parseScopeParam(searchParams.get("scope"));
    return paramScope === "book" ? null : "";
  });
  const [selectedUnit, setSelectedUnit] = useState<string>(() => searchParams.get("unit") ?? "");
  const [settings, setSettings] = useState<ListenSettings>(() => readListenSettings());
  const [shuffleSeed, setShuffleSeed] = useState(1);
  const [cursorIndex, setCursorIndex] = useState(0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [dictating, setDictating] = useState(false);
  const [activeStep, setActiveStep] = useState<ListenStep | null>(null);
  const [peekWordId, setPeekWordId] = useState<string | null>(null);
  const [playbackNotice, setPlaybackNotice] = useState("");
  const [sleepMinutes, setSleepMinutes] = useState<SleepMinutes>(0);
  const [sleepDeadline, setSleepDeadline] = useState<number | null>(null);
  const [sleepNow, setSleepNow] = useState<number>(() => Date.now());
  const [queueOpen, setQueueOpen] = useState(true);
  const [queueLimit, setQueueLimit] = useState(QUEUE_PAGE_SIZE);

  const audioSource = useSyncExternalStore<AudioSource>(
    subscribeAudioSource,
    readAudioSource,
    () => "local",
  );
  const { voices, voicesReady, refresh: refreshVoices } = useSystemVoices();

  const books = useMemo(() => catalogBooks(progress, false), [progress]);
  const effectiveBookId = selectedBookId === null ? progress.activeWordbook : selectedBookId;
  useHydrateProgressCatalog(progress, !effectiveBookId);
  const officialBookState = useOfficialBook(isOfficialBookId(effectiveBookId) ? effectiveBookId : undefined);
  const activeBook = useMemo(
    () => books.find((book) => book.id === effectiveBookId) ?? null,
    [books, effectiveBookId],
  );
  const missingBook = Boolean(effectiveBookId) && !activeBook;

  const bookUnits = useMemo(() => {
    if (!effectiveBookId) return new Map<string, number>();
    return bookTopics(catalogBookWords(effectiveBookId, progress, false));
  }, [effectiveBookId, progress]);

  const effectiveUnit =
    effectiveBookId && selectedUnit && (bookUnits.size === 0 || bookUnits.has(selectedUnit))
      ? selectedUnit
      : "";

  const scopeCounts = useMemo(() => {
    const filterOpts = { bookId: effectiveBookId, unit: effectiveUnit };
    const bookLen = buildListenPlaylist(progress, now, { scope: "book", ...filterOpts }).length;
    const expectedBookLen =
      effectiveBookId && !effectiveUnit && bookLen === 0 && officialBookState.loading
        ? bookTotalCount(effectiveBookId, progress)
        : bookLen;
    return {
      book: expectedBookLen,
      due: buildListenPlaylist(progress, now, { scope: "due", ...filterOpts }).length,
      collection: buildListenPlaylist(progress, now, { scope: "collection", ...filterOpts }).length,
      mistakes: buildListenPlaylist(progress, now, { scope: "mistakes", ...filterOpts }).length,
    };
  }, [progress, now, effectiveBookId, effectiveUnit, officialBookState.loading]);

  const basePlaylist = useMemo(
    () =>
      buildListenPlaylist(progress, now, {
        scope,
        bookId: effectiveBookId,
        unit: effectiveUnit,
      }),
    [progress, now, scope, effectiveBookId, effectiveUnit],
  );

  const orderedPlaylist = useMemo<WordItem[]>(() => {
    if (!settings.shuffle) return basePlaylist;
    return shufflePlaylistWithSeed(basePlaylist, shuffleSeed);
  }, [basePlaylist, settings.shuffle, shuffleSeed]);

  const safeIndex = orderedPlaylist.length === 0 ? 0 : Math.min(cursorIndex, orderedPlaylist.length - 1);
  const currentWord = orderedPlaylist[safeIndex] ?? null;
  const allBooksCountForScope = useMemo(() => {
    if (!effectiveBookId) return basePlaylist.length;
    return buildListenPlaylist(progress, now, { scope, bookId: "", unit: null }).length;
  }, [effectiveBookId, basePlaylist.length, progress, now, scope]);

  const hasLocalEnglish = useMemo(() => localEnglish(voices).length > 0, [voices]);
  const ownerId = sync.account?.id ?? null;
  const isFavorite = Boolean(currentWord && progress.wordCollection?.[currentWord.id]?.favorite?.value);
  const canFavorite = Boolean(currentWord) && sync.phase !== "loading" && sync.phase !== "expired";

  // Mutable refs kept synced via effects for imperative async playback loop
  const playbackTokenRef = useRef(0);
  const activeStopRef = useRef<(() => void) | null>(null);
  const activeTimerRef = useRef<number | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const isPlayingRef = useRef(false);
  const settingsRef = useRef<ListenSettings>(settings);
  const playlistRef = useRef<WordItem[]>(orderedPlaylist);
  const sleepMinutesRef = useRef<SleepMinutes>(sleepMinutes);
  const safeIndexRef = useRef(safeIndex);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    playlistRef.current = orderedPlaylist;
  }, [orderedPlaylist]);

  useEffect(() => {
    sleepMinutesRef.current = sleepMinutes;
  }, [sleepMinutes]);

  useEffect(() => {
    safeIndexRef.current = safeIndex;
  }, [safeIndex]);

  const releaseWakeLock = useCallback(() => {
    const sentinel = wakeLockRef.current;
    wakeLockRef.current = null;
    if (sentinel && typeof sentinel.release === "function") {
      void sentinel.release().catch(() => {});
    }
  }, []);

  const acquireWakeLock = useCallback(async () => {
    if (typeof navigator === "undefined" || !("wakeLock" in navigator) || !navigator.wakeLock) return;
    if (wakeLockRef.current) return;
    try {
      const sentinel = await navigator.wakeLock.request("screen");
      if (!isPlayingRef.current) {
        void sentinel.release?.().catch(() => {});
        return;
      }
      sentinel.addEventListener?.("release", () => {
        if (wakeLockRef.current === sentinel) {
          wakeLockRef.current = null;
        }
      });
      wakeLockRef.current = sentinel;
    } catch {
      // Ignore wake lock rejections (battery saver, background tab, or unsupported permissions)
    }
  }, []);

  const stopPlayback = useCallback(
    (clearNotice = false) => {
      playbackTokenRef.current += 1;
      if (activeTimerRef.current !== null) {
        window.clearTimeout(activeTimerRef.current);
        activeTimerRef.current = null;
      }
      const stopFn = activeStopRef.current;
      activeStopRef.current = null;
      if (stopFn) {
        try {
          stopFn();
        } catch {
          // Ignore audio teardown failures
        }
      }
      isPlayingRef.current = false;
      setIsPlaying(false);
      setActiveStep(null);
      releaseWakeLock();
      if (clearNotice) {
        setPlaybackNotice("");
      }
    },
    [releaseWakeLock],
  );

  const waitStep = useCallback((ms: number, token: number): Promise<boolean> => {
    if (playbackTokenRef.current !== token) return Promise.resolve(false);
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        if (activeTimerRef.current !== null) {
          window.clearTimeout(activeTimerRef.current);
          activeTimerRef.current = null;
        }
        if (activeStopRef.current === cancel) {
          activeStopRef.current = null;
        }
        resolve(ok);
      };
      const cancel = () => done(false);
      activeStopRef.current = cancel;
      activeTimerRef.current = window.setTimeout(() => done(true), ms);
    });
  }, []);

  const playEnglishStep = useCallback(
    (
      text: string,
      curSettings: ListenSettings,
      isWord: boolean,
      token: number,
      reading?: WordReading,
    ): Promise<"ok" | "stopped" | "no-voice" | "error"> => {
      if (playbackTokenRef.current !== token) return Promise.resolve("stopped");
      const clean = text.trim();
      if (!clean) return Promise.resolve("error");

      // An unpunctuated example can be short enough to look like a word.
      // The external pronunciation provider is only for individual words.
      const source = isWord ? readAudioSource() : "local";
      const allVoices = readSystemVoices();
      const enVoice = selectVoice(allVoices, curSettings.accent);

      return new Promise((resolve) => {
        let settled = false;
        let guardTimer: number | null = null;

        const finish = (outcome: "ok" | "stopped" | "no-voice" | "error") => {
          if (settled) return;
          settled = true;
          if (guardTimer !== null) {
            window.clearTimeout(guardTimer);
            guardTimer = null;
          }
          if (activeStopRef.current === cancel) {
            activeStopRef.current = null;
          }
          resolve(outcome);
        };

        let cancel = () => {
          finish("stopped");
        };

        const maxWaitMs = isWord
          ? 12_000
          : Math.min(28_000, Math.max(8_000, clean.length * 160));

        const delegateStop = playWordWithFallback(
          clean,
          curSettings.accent,
          curSettings.rate,
          enVoice,
          source,
          (state) => {
            if (settled) return;
            if (state === "ended") {
              finish("ok");
            } else if (state === "stopped") {
              finish("stopped");
            } else if (state === "error") {
              if (isWord && source === "local" && !enVoice) {
                finish("no-voice");
              } else {
                finish("error");
              }
            }
          },
          reading,
        );

        cancel = () => {
          try {
            delegateStop();
          } catch {
            // Ignore cleanup failures
          }
          finish("stopped");
        };

        if (!settled) {
          activeStopRef.current = cancel;
          guardTimer = window.setTimeout(() => {
            try {
              delegateStop();
            } catch {
              // Ignore
            }
            finish("error");
          }, maxWaitMs);
        }
      });
    },
    [],
  );

  const playChineseStep = useCallback(
    (meaning: string, rate: number, token: number): Promise<"ok" | "stopped" | "error"> => {
      if (playbackTokenRef.current !== token) return Promise.resolve("stopped");
      const clean = formatZhForSpeech(meaning);
      if (!clean) return Promise.resolve("error");

      return new Promise((resolve) => {
        let settled = false;
        let startTimer: number | null = null;
        let totalTimer: number | null = null;
        let utterance: SpeechSynthesisUtterance | undefined;
        let engine: SpeechSynthesis | undefined;

        const finish = (outcome: "ok" | "stopped" | "error") => {
          if (settled) return;
          settled = true;
          if (startTimer !== null) {
            window.clearTimeout(startTimer);
            startTimer = null;
          }
          if (totalTimer !== null) {
            window.clearTimeout(totalTimer);
            totalTimer = null;
          }
          if (utterance) {
            utterance.onstart = utterance.onend = utterance.onerror = null;
          }
          if (activeStopRef.current === cancel) {
            activeStopRef.current = null;
          }
          resolve(outcome);
        };

        const cancel = () => {
          try {
            engine?.cancel?.();
          } catch {
            // Ignore disconnected speech synthesis
          }
          finish("stopped");
        };

        activeStopRef.current = cancel;

        try {
          engine = typeof window !== "undefined" ? window.speechSynthesis : undefined;
          if (
            !engine ||
            typeof window.SpeechSynthesisUtterance !== "function" ||
            typeof engine.speak !== "function"
          ) {
            finish("error");
            return;
          }

          const allVoices = typeof engine.getVoices === "function" ? engine.getVoices() : [];
          const zhVoice = selectChineseVoice(allVoices);
          try {
            engine.cancel?.();
          } catch {
            // Ignore pre-cancel errors
          }

          utterance = new SpeechSynthesisUtterance(clean);
          utterance.lang = zhVoice ? zhVoice.lang : "zh-CN";
          if (zhVoice) {
            try {
              utterance.voice = zhVoice;
            } catch {
              // Mocked or cross-realm voices may fail native setter checks
            }
          }
          utterance.rate = rate;

          utterance.onstart = () => {
            if (settled) return;
            if (startTimer !== null) {
              window.clearTimeout(startTimer);
              startTimer = null;
            }
          };
          utterance.onend = () => finish("ok");
          utterance.onerror = () => finish("error");

          // Guard against headless/silent Chrome speech synthesis hanging indefinitely
          startTimer = window.setTimeout(() => {
            if (!settled && !engine?.speaking && !engine?.pending) {
              try {
                engine?.cancel?.();
              } catch {
                // Ignore
              }
              finish("error");
            }
          }, 2800);

          const maxTotalMs = Math.min(18_000, Math.max(5_000, clean.length * 350));
          totalTimer = window.setTimeout(() => {
            try {
              engine?.cancel?.();
            } catch {
              // Ignore
            }
            finish("error");
          }, maxTotalMs);

          engine.speak(utterance);
        } catch {
          finish("error");
        }
      });
    },
    [],
  );

  const startPlaybackFrom = useCallback(
    (startIndex: number) => {
      const list = playlistRef.current;
      if (!list.length) return;

      stopPlayback(true);
      const token = ++playbackTokenRef.current;
      let idx = Math.max(0, Math.min(startIndex, list.length - 1));

      isPlayingRef.current = true;
      setIsPlaying(true);
      setCursorIndex(idx);
      setPeekWordId(null);
      void acquireWakeLock();

      void (async () => {
        let consecutiveWordErrors = 0;

        while (playbackTokenRef.current === token) {
          const activeList = playlistRef.current;
          if (!activeList.length || idx < 0 || idx >= activeList.length) {
            break;
          }

          const word = activeList[idx];
          setCursorIndex(idx);
          setPeekWordId(null);

          const curSettings = settingsRef.current;
          const steps = stepSequenceForSettings(curSettings, hasSpokenExample(word));

          for (let s = 0; s < steps.length; s++) {
            if (playbackTokenRef.current !== token) return;
            const step = steps[s];
            setActiveStep(step);

            if (step === "word") {
              const res = await playEnglishStep(word.word, settingsRef.current, true, token, word);
              if (playbackTokenRef.current !== token || res === "stopped") return;
              if (res === "no-voice") {
                setPlaybackNotice("未检测到本机英语语音，可切换为「在线人声」或安装系统语音后重试。");
                stopPlayback(false);
                return;
              }
              if (res === "error") {
                consecutiveWordErrors++;
                if (consecutiveWordErrors >= 3) {
                  setPlaybackNotice("连续朗读受阻，请检查设备音量、播放权限或切换音源。");
                  stopPlayback(false);
                  return;
                }
                const okWait = await waitStep(420, token);
                if (!okWait || playbackTokenRef.current !== token) return;
              } else {
                consecutiveWordErrors = 0;
                if (steps[s + 1] === "word") {
                  const okRepeatGap = await waitStep(320, token);
                  if (!okRepeatGap || playbackTokenRef.current !== token) return;
                }
              }
            } else if (step === "pause") {
              const okPause = await waitStep(settingsRef.current.pauseMs, token);
              if (!okPause || playbackTokenRef.current !== token) return;
            } else if (step === "zh") {
              await playChineseStep(word.meaning, settingsRef.current.rate, token);
              if (playbackTokenRef.current !== token) return;
            } else if (step === "example") {
              await playEnglishStep(word.context, settingsRef.current, false, token);
              if (playbackTokenRef.current !== token) return;
            }
          }

          if (playbackTokenRef.current !== token) return;

          const latestList = playlistRef.current;
          const nextIdx = idx + 1;
          if (nextIdx >= latestList.length) {
            if (sleepMinutesRef.current === "round") {
              setSleepMinutes(0);
              sleepMinutesRef.current = 0;
              setSleepDeadline(null);
              stopPlayback(false);
              setPlaybackNotice("本组词条已播完，已按计划自动停止。");
              return;
            }
            if (!settingsRef.current.loop) {
              stopPlayback(false);
              setPlaybackNotice("本组词条已全部播完。");
              return;
            }
            idx = 0;
          } else {
            idx = nextIdx;
          }

          const okBetweenWords = await waitStep(360, token);
          if (!okBetweenWords || playbackTokenRef.current !== token) return;
        }

        if (playbackTokenRef.current === token) {
          stopPlayback(false);
        }
      })();
    },
    [acquireWakeLock, playChineseStep, playEnglishStep, stopPlayback, waitStep],
  );

  const togglePlayPause = useCallback(() => {
    if (isPlayingRef.current) {
      stopPlayback(true);
    } else {
      startPlaybackFrom(safeIndexRef.current);
    }
  }, [startPlaybackFrom, stopPlayback]);

  const handleStepNav = useCallback(
    (delta: -1 | 1) => {
      const list = playlistRef.current;
      if (!list.length) return;
      const cur = Math.min(safeIndexRef.current, list.length - 1);
      const next = cur + delta;
      const wrapped =
        next < 0
          ? settingsRef.current.loop
            ? list.length - 1
            : 0
          : next >= list.length
            ? settingsRef.current.loop
              ? 0
              : list.length - 1
            : next;

      setPeekWordId(null);
      if (isPlayingRef.current) {
        startPlaybackFrom(wrapped);
      } else {
        setCursorIndex(wrapped);
      }
    },
    [startPlaybackFrom],
  );

  const handleReplayWord = useCallback(() => {
    if (!playlistRef.current.length) return;
    startPlaybackFrom(safeIndexRef.current);
  }, [startPlaybackFrom]);

  const handleSelectQueueIndex = useCallback(
    (index: number) => {
      const list = playlistRef.current;
      if (index < 0 || index >= list.length) return;
      setPeekWordId(null);
      if (isPlayingRef.current) {
        startPlaybackFrom(index);
      } else {
        setCursorIndex(index);
      }
    },
    [startPlaybackFrom],
  );

  const updateSettings = useCallback((patch: Partial<ListenSettings>) => {
    setSettings((prev) => {
      const next = saveListenSettings({ ...prev, ...patch });
      settingsRef.current = next;
      return next;
    });
  }, []);

  const handleToggleBlindMode = useCallback(() => {
    setSettings((prev) => {
      const next = saveListenSettings({ ...prev, blindMode: !prev.blindMode });
      settingsRef.current = next;
      return next;
    });
    setPeekWordId(null);
  }, []);

  const handleToggleShuffle = useCallback(() => {
    const wasPlaying = isPlayingRef.current;
    if (wasPlaying) {
      stopPlayback(true);
    }
    setSettings((prev) => {
      const next = saveListenSettings({ ...prev, shuffle: !prev.shuffle });
      settingsRef.current = next;
      return next;
    });
    setShuffleSeed((seed) => seed + 1);
    setCursorIndex(0);
    setPeekWordId(null);
  }, [stopPlayback]);

  const handleSelectSleep = useCallback((minutes: SleepMinutes) => {
    setSleepMinutes(minutes);
    sleepMinutesRef.current = minutes;
    if (typeof minutes === "number" && minutes > 0) {
      const nowTs = Date.now();
      setSleepNow(nowTs);
      setSleepDeadline(nowTs + minutes * 60_000);
    } else {
      setSleepDeadline(null);
    }
    setPlaybackNotice("");
  }, []);

  const handleChangeScope = useCallback(
    (nextScope: ListenScope) => {
      stopPlayback(true);
      setScope(nextScope);
      setCursorIndex(0);
      setPeekWordId(null);
      setQueueLimit(QUEUE_PAGE_SIZE);
    },
    [stopPlayback],
  );

  const handleChangeBook = useCallback(
    (nextBookId: string) => {
      stopPlayback(true);
      setSelectedBookId(nextBookId);
      setSelectedUnit("");
      setCursorIndex(0);
      setPeekWordId(null);
      setQueueLimit(QUEUE_PAGE_SIZE);
    },
    [stopPlayback],
  );

  const handleChangeUnit = useCallback(
    (nextUnit: string) => {
      stopPlayback(true);
      setSelectedUnit(nextUnit);
      setCursorIndex(0);
      setPeekWordId(null);
      setQueueLimit(QUEUE_PAGE_SIZE);
    },
    [stopPlayback],
  );

  // Sleep timer countdown ticker
  useEffect(() => {
    if (sleepDeadline === null) return;
    const interval = window.setInterval(() => {
      const nowTs = Date.now();
      if (nowTs >= sleepDeadline) {
        window.clearInterval(interval);
        setSleepDeadline(null);
        setSleepMinutes(0);
        sleepMinutesRef.current = 0;
        if (isPlayingRef.current) {
          stopPlayback(false);
          setPlaybackNotice("睡眠定时已到，已自动暂停连播。");
        }
        return;
      }
      setSleepNow(nowTs);
    }, 500);
    return () => window.clearInterval(interval);
  }, [sleepDeadline, stopPlayback]);

  // Keyboard shortcuts (Space, ArrowLeft, ArrowRight, R, B) skipping inputs
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        target?.closest?.("input, textarea, select, [contenteditable='true'], [contenteditable=''], dialog, nav, header, aside") ||
        ((event.code === "Space" || event.key === " ") && target?.closest?.("button, a"))
      ) {
        return;
      }

      if (event.code === "Space" || event.key === " ") {
        if (target?.closest?.("button, a, summary, [role='button'], [role='link']")) {
          return;
        }
        event.preventDefault();
        togglePlayPause();
        return;
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        handleStepNav(-1);
        return;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        handleStepNav(1);
        return;
      }

      const lower = event.key.toLowerCase();
      if (lower === "r") {
        event.preventDefault();
        handleReplayWord();
        return;
      }

      if (lower === "b") {
        event.preventDefault();
        handleToggleBlindMode();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleReplayWord, handleStepNav, handleToggleBlindMode, togglePlayPause]);

  // MediaSession integration for commuting lock-screen / headphone controls
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator) || !navigator.mediaSession) {
      return;
    }
    const ms = navigator.mediaSession;
    try {
      ms.metadata = currentWord && !dictating && typeof MediaMetadata === "function"
        ? new MediaMetadata({
            title: settings.blindMode ? `盲听 · 第 ${safeIndex + 1} 词` : currentWord.word,
            artist: settings.blindMode ? "词舟磨耳朵" : [currentWord.phonetic, currentWord.meaning].filter(Boolean).join(" · "),
            album: activeBook ? `词舟磨耳朵 · ${activeBook.name}` : "词舟磨耳朵",
          })
        : null;
      ms.playbackState = isPlaying ? "playing" : "paused";
    } catch {
      // Ignore playbackState restrictions
    }
    return () => { try { ms.metadata = null; } catch { /* Unsupported browser. */ } };
  }, [activeBook, currentWord, isPlaying, settings.blindMode, safeIndex, dictating]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator) || !navigator.mediaSession) {
      return;
    }
    const ms = navigator.mediaSession;
    const bindAction = (action: MediaSessionAction, handler: (() => void) | null) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Action unsupported in current browser
      }
    };
    if (dictating) return;
    bindAction("play", () => startPlaybackFrom(safeIndexRef.current));
    bindAction("pause", () => stopPlayback(true));
    bindAction("previoustrack", () => handleStepNav(-1));
    bindAction("nexttrack", () => handleStepNav(1));

    return () => {
      bindAction("play", null);
      bindAction("pause", null);
      bindAction("previoustrack", null);
      bindAction("nexttrack", null);
      try {
        ms.playbackState = "none";
      } catch {
        // Ignore
      }
    };
  }, [handleStepNav, startPlaybackFrom, stopPlayback, dictating]);

  // Cleanly stop audio & release Wake Lock on route unmount / pagehide
  useEffect(() => {
    const onPageHide = () => stopPlayback(false);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      stopPlayback(false);
    };
  }, [stopPlayback]);

  const sleepRemainingMs = sleepDeadline !== null ? Math.max(0, sleepDeadline - sleepNow) : null;
  const sleepCountdown = formatSleepCountdown(sleepRemainingMs);
  const currentSteps = currentWord ? stepSequenceForSettings(settings, hasSpokenExample(currentWord)) : [];
  const isPeeked = Boolean(currentWord && peekWordId === currentWord.id);
  const isContentBlurred = settings.blindMode && !isPeeked;
  const showVoiceHint = audioSource === "local" && voicesReady && !hasLocalEnglish;
  const queueStart = safeIndex <= 1 ? 0 : safeIndex - 1;
  const queueEnd = Math.min(orderedPlaylist.length, queueStart + queueLimit);
  const visibleQueue = orderedPlaylist.slice(queueStart, queueEnd);
  const remainingAfterQueue = Math.max(0, orderedPlaylist.length - queueEnd);

  return (
    <div className={styles.listenStudio}>
      <div className={styles.introRow}>
        <div className={styles.introCopy}>
          <span className="section-kicker">通勤免视听说</span>
          <h1>磨耳朵自动连播</h1>
          <p>按词书、错题或生词连播。开启盲听隐藏答案，也可以每次精听 5 句，逐词核对。</p>
        </div>
        <div className={styles.introActions}>
          {currentWord && <SentenceDictation accent={settings.accent}
            sources={() => listeningExamples(orderedPlaylist, safeIndex)}
            onStart={() => { stopPlayback(true); setPeekWordId(null); setDictating(true); }}
            onExit={() => setDictating(false)} />}
          <button
            type="button"
            className={styles.sourceChip}
            onClick={() => saveAudioSource(audioSource === "local" ? "online" : "local")}
            title="点击切换英文单词发音来源"
          >
            <Volume2 size={14} aria-hidden />
            <span>{audioSource === "online" ? "音源：在线人声" : "音源：本机离线"}</span>
          </button>
          <Link href="/study" className={styles.quickLink}>
            <span>回到刷词</span>
            <ArrowRight size={14} aria-hidden />
          </Link>
        </div>
      </div>

      {/* Scope & Book / Unit Selector Bar */}
      <section className={styles.scopeSection} aria-label="播放范围与词书筛选">
        <div className={styles.scopePills} role="group" aria-label="收听范围">
          {SCOPES.map((item) => {
            const active = scope === item;
            return (
              <button
                key={item}
                type="button"
                className={`${styles.scopeBtn} ${active ? styles.scopeBtnActive : ""}`}
                aria-pressed={active}
                onClick={() => handleChangeScope(item)}
              >
                <span className={styles.scopeLabel}>{LISTEN_SCOPE_LABELS[item]}</span>
                <span className={styles.scopeCount}>{scopeCounts[item]}</span>
              </button>
            );
          })}
        </div>

        <div className={styles.selectorRow}>
          <label className={styles.selectorField}>
            <span>词书范围</span>
            <select
              aria-label="选择词书"
              value={effectiveBookId}
              onChange={(event) => handleChangeBook(event.target.value)}
            >
              <option value="">全部在用词书</option>
              {missingBook && (
                <option disabled value={effectiveBookId}>
                  所选词书已不可用
                </option>
              )}
              {books.map((book) => (
                <option key={book.id} value={book.id}>
                  {book.name}
                </option>
              ))}
            </select>
          </label>

          <label className={styles.selectorField}>
            <span>单元筛选</span>
            <select
              aria-label="选择单元"
              value={effectiveUnit}
              disabled={!effectiveBookId || bookUnits.size === 0}
              onChange={(event) => handleChangeUnit(event.target.value)}
            >
              <option value="">
                {!effectiveBookId
                  ? "选择单本词书后可按单元筛选"
                  : bookUnits.size === 0
                    ? "正在加载单元…"
                    : `全部单元 (${bookUnits.size})`}
              </option>
              {Array.from(bookUnits, ([unitName, count]) => (
                <option key={unitName || "__empty__"} value={unitName}>
                  {unitName || "未分组"} · {count} 词
                </option>
              ))}
            </select>
          </label>
        </div>

        {(playbackNotice || (showVoiceHint && orderedPlaylist.length > 0)) && (
          <div className={styles.noticeBanner} role="status">
            <span>
              {playbackNotice ||
                "未检测到本机英语离线语音，播放单词可能无声。可切换「在线人声」或安装系统语音。"}
            </span>
            <div className="flex flex-wrap gap-2">
              {showVoiceHint && (
                <button
                  type="button"
                  className={styles.noticeAction}
                  onClick={() => {
                    saveAudioSource("online");
                    setPlaybackNotice("");
                  }}
                >
                  切为在线人声
                </button>
              )}
              {showVoiceHint && (
                <button type="button" className={styles.noticeAction} onClick={refreshVoices}>
                  重新检测语音
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Main Stage Focus Card or Empty/Loading State */}
      {officialBookState.error && !orderedPlaylist.length ? (
        <section className={styles.emptyBox} role="alert">
          <h2>这本词书暂时没有加载成功</h2>
          <p>{officialBookState.error}</p>
          <button type="button" className="button button-primary" onClick={officialBookState.retry}>重新加载词书</button>
        </section>
      ) : officialBookState.loading && !orderedPlaylist.length ? (
        <section className={styles.emptyBox} role="status">
          <div className={styles.emptyIcon}>
            <Headphones size={22} aria-hidden />
          </div>
          <h2>正在加载《{activeBook?.name ?? "词书"}》词表…</h2>
          <p>官方词书按需获取，完成后即可自动连续播报。</p>
        </section>
      ) : !currentWord ? (
        <section className={styles.emptyBox} role="status">
          <div className={styles.emptyIcon}>
            <ListMusic size={22} aria-hidden />
          </div>
          <h2>
            {scope === "due"
              ? "当前筛选下暂无待复习词"
              : scope === "collection"
                ? "生词本里还没有收藏词条"
                : scope === "mistakes"
                  ? "当前没有待巩固错题"
                  : "当前筛选下暂无可播报词条"}
          </h2>
          <p>
            {scope === "due"
              ? "可以切换到「当前词书」先听新词，或扩大词书范围查看其他已学词的到期复习。"
              : scope === "collection"
                ? "在刷词、阅读或播放器内点亮收藏后，这里会自动汇总你的生词连播队列。"
                : scope === "mistakes"
                  ? "保持得很棒！练习中答错的词会自动收进错题本，随时回来磨耳朵巩固。"
                  : "请更换词书、清除单元筛选，或先到词书库选择在用词书。"}
          </p>
          <div className={styles.emptyActions}>
            {effectiveBookId && allBooksCountForScope > 0 && (
              <button
                type="button"
                className="button button-primary"
                onClick={() => handleChangeBook("")}
              >
                收听全部在用词书（{allBooksCountForScope} 词）
              </button>
            )}
            {effectiveUnit && (
              <button
                type="button"
                className="button button-quiet"
                onClick={() => handleChangeUnit("")}
              >
                查看本词书全部单元
              </button>
            )}
            {scope !== "book" && (
              <button
                type="button"
                className="button button-soft"
                onClick={() => handleChangeScope("book")}
              >
                切到当前词书
              </button>
            )}
            <Link href="/wordbooks" className="button button-quiet">
              管理词书
            </Link>
          </div>
        </section>
      ) : (
        <section className={styles.stageSurface} aria-label="当前播报词条">
          <div className={styles.stageTop}>
            <div className={styles.stageBadges}>
              <span className={styles.progressBadge}>
                {safeIndex + 1} / {orderedPlaylist.length}
              </span>
              <span
                role="status"
                className={`${styles.stepBadge} ${isPlaying ? styles.stepBadgePlaying : ""}`}
              >
                {isPlaying && activeStep
                  ? LISTEN_STEP_LABELS[activeStep]
                  : settings.blindMode
                    ? "盲听就绪"
                    : "已暂停 · 准备就绪"}
              </span>
              {currentWord.unit && <span className={styles.unitBadge}>{currentWord.unit}</span>}
            </div>

            <div className={styles.stageTools}>
              <button
                type="button"
                className={styles.toolBtn}
                aria-pressed={settings.blindMode}
                title="盲听模式（快捷键 B）隐藏拼写、音标、释义和例句"
                onClick={handleToggleBlindMode}
              >
                {settings.blindMode ? <EyeOff size={15} aria-hidden /> : <Eye size={15} aria-hidden />}
                <span>盲听模式</span>
              </button>

              <button
                type="button"
                className={styles.favoriteBtn}
                aria-pressed={isFavorite}
                disabled={!canFavorite}
                aria-label={`${isFavorite ? "取消收藏" : "收藏"} ${isContentBlurred ? "当前词" : currentWord.word}`}
                onClick={() => {
                  updateCollection(ownerId, {
                    wordId: currentWord.id,
                    field: "favorite",
                    value: !isFavorite,
                  });
                }}
              >
                <Bookmark size={15} fill={isFavorite ? "currentColor" : "none"} aria-hidden />
                <span>{isFavorite ? "已收藏" : "收藏"}</span>
              </button>

              {!isContentBlurred && <Link
                href={`/words/${currentWord.id}${effectiveBookId ? `?from=${encodeURIComponent(effectiveBookId)}` : ""}`}
                className={styles.detailAnchor}
                prefetch={false}
              >
                <span>单词详情</span>
                <ArrowRight size={14} aria-hidden />
              </Link>}
            </div>
          </div>

          <div className={styles.wordHero}>
            <div
              className={`${styles.equalizerRing} ${isPlaying ? styles.equalizerRingActive : ""}`}
              aria-hidden="true"
            >
              <div className={styles.eqBars}>
                <span className={styles.eqBar} />
                <span className={styles.eqBar} />
                <span className={styles.eqBar} />
                <span className={styles.eqBar} />
                <span className={styles.eqBar} />
              </div>
            </div>

            <h2 className={isContentBlurred ? styles.listeningHeading : styles.wordHeading} lang={isContentBlurred ? "zh" : "en"}>
              {isContentBlurred ? "听一听，这是哪个词？" : currentWord.word}
            </h2>

            {!isContentBlurred && (currentWord.phonetic || currentWord.partOfSpeech) && (
              <div className={styles.wordMeta}>
                {currentWord.phonetic && (
                  <span className={styles.phoneticText}>{currentWord.phonetic}</span>
                )}
                {currentWord.partOfSpeech && (
                  <span className={styles.posPill}>{wordClassLabel(currentWord)}</span>
                )}
              </div>
            )}
          </div>

          <div className={styles.meaningArea}>
            {!isContentBlurred && <div className={styles.meaningContent}>
              <div>
                <div className={styles.meaningTitle}>中文释义</div>
                <p className={styles.meaningText}>{currentWord.meaning}</p>
              </div>
              {currentWord.context && (
                <>
                  <div className={styles.exampleDivider} />
                  <div>
                    <div className={styles.meaningTitle}>
                      {currentWord.hasExample === false ? "英文释义" : "语境例句"}
                    </div>
                    <p className={styles.exampleEn} lang="en">
                      {currentWord.context}
                    </p>
                    {currentWord.contextZh && (
                      <p className={styles.exampleZh}>{currentWord.contextZh}</p>
                    )}
                  </div>
                </>
              )}
              {settings.blindMode && isPeeked && (
                <div className={styles.rehideRow}>
                  <button
                    type="button"
                    className={styles.rehideBtn}
                    onClick={() => setPeekWordId(null)}
                  >
                    重新遮盖
                  </button>
                </div>
              )}
            </div>}

            {isContentBlurred && (
              <div className={styles.blindVeil}>
                <button
                  type="button"
                  className={styles.peekBtn}
                  onClick={() => setPeekWordId(currentWord.id)}
                >
                  <Eye size={16} aria-hidden />
                  <span>轻触偷看</span>
                </button>
              </div>
            )}
          </div>

          <div className={styles.stepPipeline} aria-label="单词播报流程">
            {currentSteps.map((step, index) => {
              const active = isPlaying && activeStep === step;
              return (
                <span
                  key={`${step}-${index}`}
                  className={`${styles.pipelineChip} ${active ? styles.pipelineChipActive : ""}`}
                >
                  {STEP_SHORT_LABELS[step]}
                </span>
              );
            })}
          </div>
        </section>
      )}

      {/* Thumb-Friendly Transport Controls */}
      <section className={styles.transportSection} aria-label="播放控制">
        <div className={styles.primaryTransport}>
          <button
            type="button"
            className={styles.navStepBtn}
            disabled={!orderedPlaylist.length}
            onClick={() => handleStepNav(-1)}
          >
            <SkipBack size={18} aria-hidden />
            <span>上一词</span>
          </button>

          <button
            type="button"
            className={styles.playPrimaryBtn}
            disabled={!orderedPlaylist.length}
            onClick={togglePlayPause}
          >
            {isPlaying ? <Pause size={20} aria-hidden /> : <Play size={20} aria-hidden />}
            <span>{isPlaying ? "暂停连播" : "开始连播"}</span>
          </button>

          <button
            type="button"
            className={styles.navStepBtn}
            disabled={!orderedPlaylist.length}
            onClick={() => handleStepNav(1)}
          >
            <span>下一词</span>
            <SkipForward size={18} aria-hidden />
          </button>
        </div>

        <div className={styles.secondaryTransport}>
          <button
            type="button"
            className={styles.modeToggleBtn}
            disabled={!orderedPlaylist.length}
            onClick={handleReplayWord}
          >
            <RotateCcw size={15} aria-hidden />
            <span>重听本词</span>
          </button>

          <button
            type="button"
            className={styles.modeToggleBtn}
            aria-pressed={settings.shuffle}
            disabled={!orderedPlaylist.length}
            onClick={handleToggleShuffle}
          >
            <Shuffle size={15} aria-hidden />
            <span>随机乱序</span>
          </button>

          <button
            type="button"
            className={styles.modeToggleBtn}
            aria-pressed={settings.loop}
            disabled={!orderedPlaylist.length}
            onClick={() => updateSettings({ loop: !settings.loop })}
          >
            <Repeat size={15} aria-hidden />
            <span>循环本组</span>
          </button>
        </div>

        <div className={styles.shortcutBar} aria-hidden="true">
          <span>
            <kbd>Space</kbd> 播放/暂停
          </span>
          <span>
            <kbd>←</kbd> <kbd>→</kbd> 上/下一词
          </span>
          <span>
            <kbd>R</kbd> 重听本词
          </span>
          <span>
            <kbd>B</kbd> 盲听模式
          </span>
        </div>
      </section>

      {/* Settings & Sleep Timer Strip */}
      <section className={styles.settingsSection} aria-label="播报偏好与睡眠定时">
        <div className={styles.settingsHeader}>
          <h2>播报节奏与定时设置</h2>
          {sleepCountdown ? (
            <span className={styles.sleepStatusPill} role="status">
              <Clock size={13} aria-hidden />
              <span>定时剩余 {sleepCountdown}</span>
            </span>
          ) : sleepMinutes === "round" ? (
            <span className={styles.sleepStatusPill} role="status">
              <Clock size={13} aria-hidden />
              <span>播完本组后自动停止</span>
            </span>
          ) : null}
        </div>

        <div className={styles.settingsGrid}>
          <div className={styles.settingGroup}>
            <span className={styles.settingLabel}>单词朗读遍数</span>
            <div className={styles.pillGroup} role="group" aria-label="单词朗读遍数">
              {([1, 2] as const).map((count) => (
                <button
                  key={count}
                  type="button"
                  className={styles.optionPill}
                  aria-pressed={settings.repeatCount === count}
                  onClick={() => updateSettings({ repeatCount: count })}
                >
                  {count} 遍
                </button>
              ))}
            </div>
          </div>

          <div className={styles.settingGroup}>
            <span className={styles.settingLabel}>跟读停顿</span>
            <div className={styles.pillGroup} role="group" aria-label="跟读停顿">
              {LISTEN_PAUSES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={styles.optionPill}
                  aria-pressed={settings.pauseMs === item.value}
                  onClick={() => updateSettings({ pauseMs: item.value })}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.settingGroup}>
            <span className={styles.settingLabel}>朗读语速</span>
            <div className={styles.pillGroup} role="group" aria-label="朗读语速">
              {LISTEN_RATES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={styles.optionPill}
                  aria-pressed={settings.rate === item.value}
                  onClick={() => updateSettings({ rate: item.value })}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.settingGroup}>
            <span className={styles.settingLabel}>英语口音</span>
            <div className={styles.pillGroup} role="group" aria-label="英语口音">
              {([
                { id: "en-US", label: "美式" },
                { id: "en-GB", label: "英式" },
              ] as const satisfies readonly { id: Accent; label: string }[]).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={styles.optionPill}
                  aria-pressed={settings.accent === item.id}
                  onClick={() => updateSettings({ accent: item.id })}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.settingGroup}>
            <span className={styles.settingLabel}>播报内容</span>
            <div className={styles.pillGroup} role="group" aria-label="播报内容">
              <button
                type="button"
                className={styles.optionPill}
                aria-pressed={settings.playZh}
                onClick={() => updateSettings({ playZh: !settings.playZh })}
              >
                朗读中文释义
              </button>
              <button
                type="button"
                className={styles.optionPill}
                aria-pressed={settings.playExample}
                onClick={() => updateSettings({ playExample: !settings.playExample })}
              >
                朗读英文例句
              </button>
            </div>
          </div>

          <div className={styles.settingGroup}>
            <span className={styles.settingLabel}>定时停止</span>
            <div className={styles.pillGroup} role="group" aria-label="定时停止">
              {SLEEP_OPTIONS.map((item) => (
                <button
                  key={String(item.value)}
                  type="button"
                  className={styles.optionPill}
                  aria-pressed={sleepMinutes === item.value}
                  onClick={() => handleSelectSleep(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Collapsible Queue Panel */}
      {orderedPlaylist.length > 0 && (
        <section className={styles.queueSection} aria-label="播放队列">
          <button
            type="button"
            className={styles.queueToggle}
            aria-expanded={queueOpen}
            onClick={() => setQueueOpen((open) => !open)}
          >
            <span>播放队列</span>
            <span className={styles.queueToggleMeta}>
              <span>
                第 {safeIndex + 1} / {orderedPlaylist.length} 词
              </span>
              {queueOpen ? <ChevronUp size={17} aria-hidden /> : <ChevronDown size={17} aria-hidden />}
            </span>
          </button>

          {queueOpen && (
            <div className={styles.queueBody}>
              {queueStart > 0 && (
                <button
                  type="button"
                  className={styles.queueMore}
                  onClick={() => handleSelectQueueIndex(0)}
                >
                  回到队列第 1 词（已跳过前面 {queueStart} 词）
                </button>
              )}
              {visibleQueue.map((item, offset) => {
                const idx = queueStart + offset;
                const active = idx === safeIndex;
                return (
                  <button
                    key={`${item.id}-${idx}`}
                    type="button"
                    className={`${styles.queueItem} ${active ? styles.queueItemActive : ""}`}
                    aria-current={active ? "true" : undefined}
                    onClick={() => handleSelectQueueIndex(idx)}
                  >
                    <span className={styles.queueIndex}>{idx + 1}</span>
                    <span className={styles.queueCopy}>
                      <span className={styles.queueWord} lang={settings.blindMode ? "zh" : "en"}>
                        {settings.blindMode ? `第 ${idx + 1} 词` : item.word}
                      </span>
                      <span className={styles.queueMeaning}>
                        {settings.blindMode ? "盲听中" : item.meaning}
                      </span>
                    </span>
                    {active && (
                      <span className={styles.queueNowTag}>
                        {isPlaying ? "正在播报" : "当前词"}
                      </span>
                    )}
                  </button>
                );
              })}

              {remainingAfterQueue > 0 && (
                <button
                  type="button"
                  className={styles.queueMore}
                  onClick={() => setQueueLimit((limit) => limit + QUEUE_PAGE_SIZE)}
                >
                  展开更多词条（还有 {remainingAfterQueue} 词）
                </button>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
