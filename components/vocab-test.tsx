"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, BookmarkPlus, Check, Compass, Download, History, Image as ImageIcon, RotateCcw, Sparkles, Volume2 } from "lucide-react";
import { useAccountSync } from "@/lib/account-sync";
import { formatCount } from "@/lib/study-data";
import { setActiveWordbook, useStoredProgress } from "@/lib/study-progress";
import { downloadCanvasPng, renderVocabPosterCanvas } from "@/lib/vocab-poster";
import {
  VOCAB_HISTORY_KEY,
  VOCAB_TEST_LENGTH,
  VOCAB_TEST_START_BAND,
  estimateVocabResult,
  extractBlindSpots,
  nextAdaptiveBand,
  pickNextQuestion,
  readVocabHistory,
  saveVocabHistory,
  type VocabAnswer,
  type VocabQuestion,
  type VocabTestHistoryEntry,
  type VocabTestPool,
} from "@/lib/vocab-test";
import { updateCollection } from "@/lib/word-collection-client";
import { localEnglish, selectVoice, speakLocal } from "@/lib/word-audio";
import { AnimatedNumber } from "./animated-number";
import { FavoriteButton } from "./word-collection/controls";
import styles from "./vocab-test.module.css";

const EMPTY_HISTORY: VocabTestHistoryEntry[] = [];
const BLIND_SPOT_PREVIEW_LIMIT = 8;
let cachedHistoryRaw: string | null = null;
let cachedHistoryList: VocabTestHistoryEntry[] = EMPTY_HISTORY;

function subscribeHistory(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (e: StorageEvent) => {
    if (!e.key || e.key === VOCAB_HISTORY_KEY) onStoreChange();
  };
  window.addEventListener("lexi-vocab-history-change", onStoreChange);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener("lexi-vocab-history-change", onStoreChange);
    window.removeEventListener("storage", handleStorage);
  };
}

function getHistorySnapshot(): VocabTestHistoryEntry[] {
  if (typeof window === "undefined") return EMPTY_HISTORY;
  try {
    const raw = window.localStorage.getItem(VOCAB_HISTORY_KEY);
    if (raw === cachedHistoryRaw) return cachedHistoryList;
    cachedHistoryRaw = raw;
    cachedHistoryList = readVocabHistory();
    return cachedHistoryList;
  } catch {
    return cachedHistoryList;
  }
}

function getServerHistorySnapshot(): VocabTestHistoryEntry[] {
  return EMPTY_HISTORY;
}

function formatHistoryTime(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return iso;
  try {
    return new Intl.DateTimeFormat("zh-CN", {
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(ts));
  } catch {
    return iso.slice(0, 10);
  }
}

function formatTodayDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function speakSampleWord(word: string) {
  try {
    const engine = window.speechSynthesis;
    if (typeof window.SpeechSynthesisUtterance !== "function" || typeof engine?.speak !== "function") return;
    const voice = selectVoice(localEnglish(engine.getVoices()), "en-US");
    if (voice) {
      speakLocal(word, voice, 1, () => {});
    } else {
      engine.cancel();
      const u = new SpeechSynthesisUtterance(word);
      u.lang = "en-US";
      engine.speak(u);
    }
  } catch {
    // Ignore blocked synthesis environments
  }
}

export function VocabTest() {
  const router = useRouter();
  const sync = useAccountSync();
  const progress = useStoredProgress();
  const history = useSyncExternalStore(subscribeHistory, getHistorySnapshot, getServerHistorySnapshot);
  const [pool, setPool] = useState<VocabTestPool | null>(null);
  const [loadingPool, setLoadingPool] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [phase, setPhase] = useState<"intro" | "quiz" | "result">("intro");
  const [question, setQuestion] = useState<VocabQuestion | null>(null);
  const [answers, setAnswers] = useState<VocabAnswer[]>([]);
  const [posterUrl, setPosterUrl] = useState("");
  const [bulkSaved, setBulkSaved] = useState(false);
  const [showAllBlindSpots, setShowAllBlindSpots] = useState(false);
  const usedIdsRef = useRef<Set<string>>(new Set());
  const posterCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/dict/vocab-test-pool.json", { cache: "force-cache" })
      .then(async (res) => {
        if (!res.ok) throw new Error("词库题池加载失败。");
        return (await res.json()) as VocabTestPool;
      })
      .then((data) => {
        if (!cancelled) {
          setPool(data);
          setLoadingPool(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError((err as Error).message || "加载题池失败，请稍后重试。");
          setLoadingPool(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const startTest = useCallback(() => {
    if (!pool) return;
    usedIdsRef.current = new Set();
    const first = pickNextQuestion(pool, VOCAB_TEST_START_BAND, usedIdsRef.current);
    if (!first) return;
    usedIdsRef.current.add(first.word.id);
    posterCanvasRef.current = null;
    setPosterUrl("");
    setBulkSaved(false);
    setShowAllBlindSpots(false);
    setAnswers([]);
    setQuestion(first);
    setPhase("quiz");
  }, [pool]);

  const submitChoice = useCallback(
    (choiceIndex: number | null) => {
      if (phase !== "quiz" || !question || !pool) return;
      const unknown = choiceIndex === null;
      const correct = !unknown && choiceIndex === question.answerIndex;
      const record: VocabAnswer = {
        band: question.band,
        wordId: question.word.id,
        word: question.word.word,
        meaning: question.word.meaning,
        phonetic: question.word.phonetic,
        pos: question.word.pos,
        correct,
        unknown,
      };
      const nextAnswers = [...answers, record];
      setAnswers(nextAnswers);

      const finalize = () => {
        const evaluated = estimateVocabResult(nextAnswers, pool);
        const spots = extractBlindSpots(nextAnswers, pool);
        saveVocabHistory({
          at: new Date().toISOString(),
          estimatedVocab: evaluated.estimatedVocab,
          levelLabel: evaluated.levelLabel,
          recommendedBookId: evaluated.recommendedBook.id,
          recommendedBookName: evaluated.recommendedBook.name,
          blindSpotCount: spots.length,
        });
        setPhase("result");
        setQuestion(null);
      };

      if (nextAnswers.length >= VOCAB_TEST_LENGTH) {
        finalize();
        return;
      }

      const nextBand = nextAdaptiveBand(question.band, correct, nextAnswers.length);
      const nextQ = pickNextQuestion(pool, nextBand, usedIdsRef.current);
      if (!nextQ) {
        finalize();
        return;
      }
      usedIdsRef.current.add(nextQ.word.id);
      setQuestion(nextQ);
    },
    [phase, question, pool, answers],
  );

  useEffect(() => {
    if (phase !== "quiz" || !question) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
      if (/^[1-4]$/.test(e.key)) {
        e.preventDefault();
        submitChoice(Number(e.key) - 1);
      } else if (e.key === "5") {
        e.preventDefault();
        submitChoice(null);
      } else if (e.key.toLowerCase() === "r") {
        e.preventDefault();
        speakSampleWord(question!.word.word);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, question, submitChoice]);

  if (loadingPool) {
    return (
      <div className={styles.wrap}>
        <div className={styles.introCard} role="status">正在准备分级测评词库…</div>
      </div>
    );
  }

  if (loadError || !pool) {
    return (
      <div className={styles.wrap}>
        <div className={styles.introCard}>
          <h1>暂时无法打开词汇量测试</h1>
          <p>{loadError || "词库题池未就绪。"}</p>
          <Link href="/wordbooks" className="button button-primary">前往分阶段词书</Link>
        </div>
      </div>
    );
  }

  if (phase === "intro") {
    return (
      <div className={styles.wrap}>
        <Link href="/wordbooks" className="back-link"><ArrowLeft size={15} />返回分阶段词书</Link>
        <section className={styles.introCard} aria-label="词汇量自测介绍">
          <span className={styles.kicker}><Compass size={15} />免登录 · 阶梯自适应测评</span>
          <h1>2 分钟摸底你的英语词汇量</h1>
          <p>
            系统会在 10 个词频梯度中动态出题：答对自动升级更难词汇，答错或选“不认识”则回落校准，约 30 题估算当前词汇规模与各阶段考纲覆盖率，并为你推荐最匹配的官方词书。
          </p>
          <div className={styles.highlights}>
            <div className={styles.highlightBox}>
              <strong>30 题</strong>
              <span>平均耗时约 1.5–2 分钟</span>
            </div>
            <div className={styles.highlightBox}>
              <strong>10 个词频阶梯</strong>
              <span>覆盖 Top 500 至 30,000 词</span>
            </div>
            <div className={styles.highlightBox}>
              <strong>8 大阶段评估</strong>
              <span>中考至 GRE 一键衔接词书</span>
            </div>
          </div>
          <div className={styles.resultActions}>
            <button type="button" className="button button-primary" onClick={startTest}>
              开始测试<ArrowRight size={15} />
            </button>
            <Link href="/study" className="button button-quiet">跳过，直接去学习</Link>
          </div>
        </section>

        {history.length > 0 && (
          <section className={styles.historyCard} aria-label="最近自测记录">
            <div className={styles.historyHead}>
              <h2><History size={16} aria-hidden />最近自测记录</h2>
              <span>保留最近 {history.length} 次测评</span>
            </div>
            <ul className={styles.historyList}>
              {history.map((entry, idx) => (
                <li key={`${entry.at}-${idx}`} className={styles.historyItem}>
                  <div className={styles.historyScore}>
                    <strong>{formatCount(entry.estimatedVocab)} 词</strong>
                    <span>{entry.levelLabel}</span>
                  </div>
                  <div className={styles.historyMeta}>
                    <span>推荐《{entry.recommendedBookName}》</span>
                    <span>盲区 {entry.blindSpotCount} 词</span>
                    <time dateTime={entry.at}>{formatHistoryTime(entry.at)}</time>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    );
  }

  if (phase === "quiz" && question) {
    const step = answers.length + 1;
    return (
      <div className={styles.wrap}>
        <section className={styles.quizCard} aria-label="词汇量自适应测试进行中">
          <div className={styles.quizTop}>
            <span className={styles.kicker}><Sparkles size={14} />第 {step} / {VOCAB_TEST_LENGTH} 题</span>
            <span className={styles.bandChip}>当前词频梯度 · Band {question.band + 1} / 10</span>
          </div>
          <div className={styles.progressTrack}>
            <span style={{ width: `${(step / VOCAB_TEST_LENGTH) * 100}%` }} />
          </div>

          <div key={question.word.id} className={styles.quizBody}>
            <div className={styles.wordHeader}>
              <h2 lang="en">{question.word.word}</h2>
              <div className={styles.wordMeta}>
                {question.word.phonetic && <span>{question.word.phonetic}</span>}
                {question.word.pos && <span>{question.word.pos}</span>}
                <button
                  type="button"
                  className={styles.speakBtn}
                  onClick={() => speakSampleWord(question.word.word)}
                  aria-label={`朗读 ${question.word.word}`}
                >
                  <Volume2 size={14} aria-hidden />发音
                </button>
              </div>
            </div>

            <div className={styles.options}>
              {question.choices.map((choice, idx) => (
                <button
                  key={`${question.word.id}-${idx}`}
                  type="button"
                  className={styles.optionBtn}
                  onClick={() => submitChoice(idx)}
                >
                  <span className={styles.optionLetter}>{idx + 1}</span>
                  <span>{choice}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              className={styles.unknownBtn}
              onClick={() => submitChoice(null)}
            >
              不认识这个词（诚实跳过，不猜题 · 按 5）
            </button>

            <p className={styles.quizHint}>快捷键：1–4 选择释义，5 选“不认识”，R 朗读单词</p>
          </div>
        </section>
      </div>
    );
  }

  const result = estimateVocabResult(answers, pool);
  const blindSpots = extractBlindSpots(answers, pool);
  const hasHiddenBlindSpots = blindSpots.length > BLIND_SPOT_PREVIEW_LIMIT;
  const visibleBlindSpots =
    hasHiddenBlindSpots && !showAllBlindSpots
      ? blindSpots.slice(0, BLIND_SPOT_PREVIEW_LIMIT)
      : blindSpots;
  const ownerId = sync.account?.id ?? null;
  const collectionDisabled = sync.phase === "loading" || sync.phase === "expired";
  const allSaved =
    blindSpots.length > 0 &&
    blindSpots.every((item) => progress.wordCollection?.[item.wordId]?.favorite?.value === true);

  function handleGeneratePoster() {
    const canvas = renderVocabPosterCanvas(result, blindSpots.length, formatTodayDate());
    posterCanvasRef.current = canvas;
    setPosterUrl(canvas.toDataURL("image/png"));
  }

  function handleDownloadPoster() {
    const canvas =
      posterCanvasRef.current ??
      renderVocabPosterCanvas(result, blindSpots.length, formatTodayDate());
    posterCanvasRef.current = canvas;
    downloadCanvasPng(canvas, `cizhou-vocab-${result.estimatedVocab}.png`);
  }

  function handleBulkFavorite() {
    let savedAny = false;
    for (const item of blindSpots) {
      if (!progress.wordCollection?.[item.wordId]?.favorite?.value) {
        if (updateCollection(ownerId, { wordId: item.wordId, field: "favorite", value: true })) {
          savedAny = true;
        }
      }
    }
    if (savedAny || allSaved) setBulkSaved(true);
  }

  return (
    <div className={styles.wrap}>
      <section className={styles.resultCard} aria-label="词汇量测评结果">
        <span className={styles.kicker}><Compass size={15} />词汇量评估报告</span>
        <h1>你的预估词汇量约为 {formatCount(result.estimatedVocab)} 词</h1>

        <div className={styles.scoreHero}>
          <div className={styles.scoreNumber}>
            <strong>
              <AnimatedNumber value={result.estimatedVocab} formatter={formatCount} durationMs={600} />
            </strong>
            <span>{result.levelLabel}</span>
          </div>
          <div className={styles.scoreMeta}>
            <span>答对 {result.correctCount} / {result.totalCount}</span>
            <span>跳过 {result.unknownCount} 题</span>
            <span>稳态阶梯 Band {result.abilityBand + 1}</span>
          </div>
        </div>

        <div>
          <h2>各阶段考纲参考覆盖度</h2>
          <div className={styles.coverageList}>
            {result.coverages.map((cov) => (
              <div className={styles.coverageRow} key={cov.bookId}>
                <span className={styles.coverageLabel}>{cov.name}</span>
                <div className={styles.coverageTrack}>
                  <span style={{ width: `${cov.coveragePercent}%` }} />
                </div>
                <span className={styles.coveragePct}>{cov.coveragePercent}%</span>
              </div>
            ))}
          </div>
        </div>

        <div className={styles.recommendBox}>
          <div>
            <span className="section-kicker">为你推荐下一本词书</span>
            <h3>《{result.recommendedBook.name}》（{formatCount(result.recommendedBook.wordCount)} 词）</h3>
            <p>{result.recommendedBook.subtitle} · 共 {result.recommendedBook.unitCount} 单元</p>
          </div>
          <button
            type="button"
            className="button button-primary"
            onClick={() => {
              setActiveWordbook(result.recommendedBook.id);
              router.push("/study");
            }}
          >
            设为当前词书并开始学习<ArrowRight size={15} />
          </button>
        </div>

        <div className={styles.resultActions}>
          <button type="button" className="button button-soft" onClick={handleGeneratePoster}>
            <ImageIcon size={15} aria-hidden />生成战绩海报
          </button>
          <button type="button" className="button button-soft" onClick={startTest}>
            <RotateCcw size={15} />再测一次
          </button>
          <Link href="/wordbooks" className="button button-quiet">浏览全部阶段词书</Link>
        </div>

        {posterUrl && (
          <div className={styles.posterPreview} aria-live="polite">
            <div className={styles.posterPreviewHead}>
              <span>战绩海报已生成</span>
              <button type="button" className="button button-primary" onClick={handleDownloadPoster}>
                <Download size={15} aria-hidden />下载 PNG 海报
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={posterUrl} alt="词汇量战绩海报预览" className={styles.posterImage} />
          </div>
        )}
      </section>

      <section className={styles.blindSpotSection} aria-label="本次盲区词清单">
        <div className={styles.blindSpotHeader}>
          <div>
            <h2>本次盲区词清单</h2>
            <p className={styles.blindSpotSub}>
              {blindSpots.length > 0
                ? `本次共发现 ${blindSpots.length} 个未掌握或跳过的词，已按词频阶梯由易到难排序。`
                : "本次测试全部答对，暂无盲区词需要巩固。"}
            </p>
          </div>
          {blindSpots.length > 0 && (
            <button
              type="button"
              className="button button-soft"
              disabled={collectionDisabled || allSaved || bulkSaved}
              onClick={handleBulkFavorite}
            >
              {allSaved || bulkSaved ? (
                <>
                  <Check size={15} aria-hidden />已全部收藏到生词本 ✓
                </>
              ) : (
                <>
                  <BookmarkPlus size={15} aria-hidden />一键全部收藏到生词本
                </>
              )}
            </button>
          )}
        </div>

        {blindSpots.length > 0 && (
          <>
            <div className={styles.blindSpotGrid}>
              {visibleBlindSpots.map((item) => (
                <article key={item.wordId} className={styles.blindSpotCard}>
                  <div className={styles.blindSpotTop}>
                    <div className={styles.blindSpotWordGroup}>
                      <Link href={`/words/${item.wordId}`} className={styles.blindSpotWord} lang="en">
                        {item.word}
                      </Link>
                      <div className={styles.blindSpotMeta}>
                        {item.phonetic && <span>{item.phonetic}</span>}
                        {item.pos && <span>{item.pos}</span>}
                      </div>
                    </div>
                    <div className={styles.blindSpotTags}>
                      <span className={styles.bandTag}>Band {item.band + 1}</span>
                      {item.unknown && <span className={styles.unknownTag}>不认识</span>}
                    </div>
                  </div>
                  <p className={styles.blindSpotMeaning}>{item.meaning || "点击词条查看完整释义"}</p>
                  <div className={styles.blindSpotFoot}>
                    <Link href={`/words/${item.wordId}`} className={styles.detailLink}>
                      查看词条详情<ArrowRight size={13} aria-hidden />
                    </Link>
                    <FavoriteButton
                      word={{ id: item.wordId, word: item.word }}
                      entry={progress.wordCollection?.[item.wordId]}
                      ownerId={ownerId}
                      disabled={collectionDisabled}
                    />
                  </div>
                </article>
              ))}
            </div>
            {hasHiddenBlindSpots && (
              <div className={styles.blindSpotToggleRow}>
                <button
                  type="button"
                  className={styles.blindSpotToggleBtn}
                  aria-expanded={showAllBlindSpots}
                  onClick={() => setShowAllBlindSpots((prev) => !prev)}
                >
                  {showAllBlindSpots
                    ? "收起盲区词"
                    : `展开全部 ${blindSpots.length} 个盲区词`}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
