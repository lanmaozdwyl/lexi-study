"use client";

import { posLabel } from "@/lib/learner-gloss";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  BookOpenText,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Gauge,
  Puzzle,
  RefreshCw,
  Sparkles,
  Square,
  Volume2,
  X,
} from "lucide-react";
import {
  ARTICLE_SPEECH_RATES,
  MIN_ARTICLE_CLOZE_BLANKS,
  articleClozeSummary,
  articleSentencePrompt,
  buildArticleCloze,
  evaluateClozeChoice,
  type ArticleClozeAnswer,
  type ArticleClozeBlank,
  type ArticleSpeechRate,
} from "@/lib/article-cloze";
import { contrastLabel, findContrast } from "@/lib/confusables";
import { dictationDeck } from "@/lib/sentence-dictation";
import { currentAccount, useAccountSync } from "@/lib/account-sync";
import {
  CURATED_ARTICLES,
  analyzeArticleText,
  shouldHighlightStatus,
  splitArticleParagraphs,
  type CuratedArticle,
  type ReaderAnalysis,
  type ReaderHighlightFilter,
  type ReaderParagraph,
  type ReaderTokenStatus,
  type ReaderWordInfo,
} from "@/lib/article-reader";
import {
  browserDictionaryLoader,
  lookupExactToken,
  type DictionaryHit,
} from "@/lib/dictionary-search";
import { isOfficialBookId, isOfficialWordId } from "@/lib/official-catalog";
import { loadDictEntry, readDictEntry, useOfficialBook } from "@/lib/official-books-client";
import type { DictEntry, OfficialWordItem } from "@/lib/question-builder";
import { catalogBookWords, catalogBooks } from "@/lib/study-catalog";
import type { WordItem } from "@/lib/study-data";
import { importWordbook, setActiveWordbook, useStoredProgress } from "@/lib/study-progress";
import {
  buildSmartImportWords,
  extractWordsFromText,
  type ExtractedCandidate,
} from "@/lib/text-word-extractor";
import { localEnglish, localWordText, selectVoice, speakLocal, type WordReading } from "@/lib/word-audio";
import { analyzeWordMorphology } from "@/lib/word-morphology";
import { hasTarget, makeImportedBook, MAX_WORDS } from "@/lib/wordbook-import";
import { FavoriteButton } from "./word-collection/controls";
import { SentenceDictation } from "./sentence-dictation";
import styles from "./article-reader.module.css";

const subscribeNoop = () => () => {};

const CUSTOM_SAMPLE_TITLE = "Resilient Cities and Clean Energy";
const CUSTOM_SAMPLE_BODY = [
  "Modern cities must allocate resources wisely to build resilient infrastructure that protects the local environment. When research teams collaborate on a clear long-term strategy, sustainable innovation becomes practical rather than purely theoretical.",
  "Meanwhile, upgraded power networks balance fluctuating solar and wind output by storing surplus electricity and dispatching reliable backup power during peak hours.",
].join("\n\n");

const HIGHLIGHT_FILTERS: readonly { value: ReaderHighlightFilter; label: string }[] = [
  { value: "all", label: "全部标注" },
  { value: "focus", label: "聚焦生词" },
  { value: "book", label: "当前词书" },
  { value: "clean", label: "纯净阅读" },
];

const STATUS_META: Record<
  ReaderTokenStatus,
  { label: string; badgeClass: string; tokenClass?: string }
> = {
  mistaken: { label: "待巩固", badgeClass: styles.statusMistaken, tokenClass: styles.tokenMistaken },
  "in-book": { label: "当前词书", badgeClass: styles.statusInBook, tokenClass: styles.tokenInBook },
  favorite: { label: "已收藏", badgeClass: styles.statusFavorite, tokenClass: styles.tokenFavorite },
  learned: { label: "已掌握", badgeClass: styles.statusMastered },
  "new-dict": { label: "词库生词", badgeClass: styles.statusNewDict, tokenClass: styles.tokenNewDict },
  stop: { label: "基础常用词", badgeClass: styles.statusNewDict },
  plain: { label: "未收录词形", badgeClass: styles.statusNewDict },
};

const MORPH_KIND_LABELS = {
  prefix: "前缀",
  root: "词根",
  suffix: "后缀",
} as const;

const EXTRACTABLE_STATUSES = new Set<ReaderTokenStatus>([
  "mistaken",
  "in-book",
  "new-dict",
  "favorite",
]);

const EXTRACT_PREVIEW_LIMIT = 12;
const ATTACHED_PUNCT_RE = /^[,.;:!?'"”’)\]]+/;

function inferPosPrefix(raw: string): string {
  const match = raw.trim().match(/^([a-zA-Z.&/]+\.)\s*/);
  return match ? match[1] : "";
}

function normalizeWordKey(word: string): string {
  return word.replace(/’/g, "'").trim().toLowerCase();
}

function firstCleanLine(raw: string | undefined): string {
  if (!raw) return "";
  return (
    raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find(Boolean) ?? ""
  );
}

function speakSingleText(
  text: string,
  rate: ArticleSpeechRate = 1,
  onComplete?: (outcome: "ended" | "stopped" | "error") => void,
  reading?: WordReading,
): () => void {
  const trimmed = text.trim();
  if (!trimmed) {
    onComplete?.("error");
    return () => {};
  }

  let settled = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let utterance: SpeechSynthesisUtterance | undefined;
  let localStop: (() => void) | undefined;

  const finish = (outcome: "ended" | "stopped" | "error") => {
    if (settled) return;
    settled = true;
    if (timer) clearTimeout(timer);
    if (utterance) {
      utterance.onend = utterance.onerror = null;
    }
    onComplete?.(outcome);
  };

  try {
    const engine = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    if (!engine || typeof window.SpeechSynthesisUtterance !== "function" || typeof engine.speak !== "function") {
      finish("error");
      return () => {};
    }

    const voices = typeof engine.getVoices === "function" ? engine.getVoices() : [];
    const voice = selectVoice(localEnglish(voices), "en-US");
    const spoken = reading ? localWordText(trimmed, reading, voice) : trimmed;
    if (voice) {
      localStop = speakLocal(spoken, voice, rate, (state) => {
        if (state === "ended" || state === "stopped" || state === "error") {
          finish(state);
        }
      });
      return () => {
        if (settled) return;
        localStop?.();
        finish("stopped");
      };
    }

    engine.cancel();
    utterance = new SpeechSynthesisUtterance(spoken);
    utterance.lang = "en-US";
    utterance.rate = rate;
    utterance.onend = () => finish("ended");
    utterance.onerror = () => finish("error");
    timer = setTimeout(() => finish("error"), 45_000);
    engine.speak(utterance);
    return () => {
      if (settled) return;
      try {
        engine.cancel();
      } catch {
        // Ignore disconnected speech engine on cleanup.
      }
      finish("stopped");
    };
  } catch {
    finish("error");
    return () => {};
  }
}

type SelectedTokenState = {
  lower: string;
  surface: string;
  sentence: string;
  sentenceIndex: number;
};

type ActiveSource = {
  key: string;
  title: string;
  level: string;
  topic: string;
  summary: string;
  body: string;
};

type ClozeSessionState = {
  sourceKey: string;
  round: number;
  blanks: ArticleClozeBlank[];
  activeIndex: number;
  answers: Record<string, ArticleClozeAnswer>;
  hintedIds: string[];
  excludedLowers: string[];
};

type ClozeTokenEntry = {
  blank: ArticleClozeBlank;
  answer?: ArticleClozeAnswer;
  isActive: boolean;
};

type ParagraphRenderUnit =
  | { kind: "sep"; key: string; text: string }
  | {
      kind: "word";
      key: string;
      tokenIndex: number;
      token: Extract<ReaderParagraph["tokens"][number], { kind: "word" }>;
      attachedPunct: string;
    };

function buildParagraphUnits(tokens: ReaderParagraph["tokens"]): ParagraphRenderUnit[] {
  const units: ParagraphRenderUnit[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.kind === "sep") {
      units.push({ kind: "sep", key: `sep-${i}`, text: token.text });
      continue;
    }

    const next = tokens[i + 1];
    const punctMatch = next && next.kind === "sep" ? next.text.match(ATTACHED_PUNCT_RE) : null;
    if (punctMatch && next && next.kind === "sep") {
      const attachedPunct = punctMatch[0];
      const trailingSep = next.text.slice(attachedPunct.length);
      units.push({
        kind: "word",
        key: `word-${i}`,
        tokenIndex: i,
        token,
        attachedPunct,
      });
      if (trailingSep) {
        units.push({ kind: "sep", key: `sep-${i + 1}`, text: trailingSep });
      }
      i++;
    } else {
      units.push({
        kind: "word",
        key: `word-${i}`,
        tokenIndex: i,
        token,
        attachedPunct: "",
      });
    }
  }
  return units;
}

function ParagraphTokens({
  paragraph,
  analysis,
  filter,
  selectedLower,
  speakingSentenceIndex,
  clozeBlanksByPos,
  onSelectBlank,
  onSelectWord,
}: {
  paragraph: ReaderParagraph;
  analysis: ReaderAnalysis | null;
  filter: ReaderHighlightFilter;
  selectedLower: string | undefined;
  speakingSentenceIndex: number | null;
  clozeBlanksByPos?: ReadonlyMap<string, ClozeTokenEntry>;
  onSelectBlank?: (blankIndex: number) => void;
  onSelectWord: (lower: string, surface: string, sentence: string, sentenceIndex: number) => void;
}) {
  const units = useMemo(() => buildParagraphUnits(paragraph.tokens), [paragraph.tokens]);
  const clozeMode = Boolean(clozeBlanksByPos);

  const renderUnit = (unit: ParagraphRenderUnit) => {
    if (unit.kind === "sep") {
      return <span key={unit.key}>{unit.text}</span>;
    }
    const { token, attachedPunct, tokenIndex } = unit;
    const clozeEntry = clozeBlanksByPos?.get(`${paragraph.index}:${tokenIndex}`);

    let wordButton;
    if (clozeEntry) {
      const { blank, answer, isActive } = clozeEntry;
      if (!answer) {
        wordButton = (
          <button
            key={attachedPunct ? undefined : unit.key}
            type="button"
            className={`${styles.clozeBlank} ${isActive ? styles.clozeBlankActive : ""}`}
            aria-label={`第 ${blank.index + 1} 空，未作答`}
            aria-current={isActive ? "step" : undefined}
            onClick={() => onSelectBlank?.(blank.index)}
          >
            <span className={styles.clozeBlankIdx}>{blank.index + 1}</span>
            <span>____</span>
          </button>
        );
      } else {
        const outcomeClass =
          answer.outcome === "independent"
            ? styles.clozeBlankCorrect
            : answer.outcome === "assisted"
              ? styles.clozeBlankAssisted
              : styles.clozeBlankWrong;
        wordButton = (
          <button
            key={attachedPunct ? undefined : unit.key}
            type="button"
            className={`${styles.clozeBlank} ${styles.clozeBlankFilled} ${outcomeClass} ${
              isActive ? styles.clozeBlankActive : ""
            }`}
            aria-label={`第 ${blank.index + 1} 空，已填 ${blank.surface}`}
            aria-current={isActive ? "step" : undefined}
            onClick={() => {
              onSelectBlank?.(blank.index);
              onSelectWord(token.lower, token.text, token.sentenceText, token.sentenceIndex);
            }}
          >
            {blank.surface}
          </button>
        );
      }
    } else {
      const info = analysis?.wordsByLower[token.lower];
      const highlighted = Boolean(!clozeMode && info && shouldHighlightStatus(info.status, filter));
      const statusClass = highlighted && info ? (STATUS_META[info.status].tokenClass ?? "") : "";
      const isSelected = !clozeMode && selectedLower === token.lower;
      wordButton = (
        <button
          key={attachedPunct ? undefined : unit.key}
          type="button"
          className={`${styles.wordToken} ${statusClass} ${isSelected ? styles.wordTokenSelected : ""}`}
          aria-pressed={isSelected}
          onClick={() =>
            onSelectWord(token.lower, token.text, token.sentenceText, token.sentenceIndex)
          }
        >
          {token.text}
        </button>
      );
    }

    if (attachedPunct) {
      return (
        <span key={unit.key} className={styles.wordCluster}>
          {wordButton}
          {attachedPunct}
        </span>
      );
    }
    return wordButton;
  };

  if (speakingSentenceIndex === null) {
    return <>{units.map(renderUnit)}</>;
  }

  let firstIdx = -1;
  let lastIdx = -1;
  for (let i = 0; i < units.length; i++) {
    const unit = units[i];
    if (unit.kind === "word" && unit.token.sentenceIndex === speakingSentenceIndex) {
      if (firstIdx === -1) firstIdx = i;
      lastIdx = i;
    }
  }

  if (firstIdx === -1) {
    return <>{units.map(renderUnit)}</>;
  }

  return (
    <>
      {units.slice(0, firstIdx).map(renderUnit)}
      <span className={`${styles.sentenceSpan} ${styles.sentenceActive}`}>
        {units.slice(firstIdx, lastIdx + 1).map(renderUnit)}
      </span>
      {units.slice(lastIdx + 1).map(renderUnit)}
    </>
  );
}

function ArticleReaderSkeleton() {
  const article: CuratedArticle = CURATED_ARTICLES[0];
  const { paragraphs } = splitArticleParagraphs(article.body);

  return (
    <div className={styles.readerShell}>
      <header className={styles.readerHeader}>
        <div className={styles.readerHeaderCopy}>
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            语境沉浸阅读 · 词库高亮与一键抽词
          </div>
          <h1>沉浸阅读</h1>
          <p className="page-lede">
            阅读分级短文或粘贴外刊段落，自动标注当前词书目标词与错词，点词即查并可一键抽词成书。
          </p>
        </div>
      </header>

      <section className={styles.sourcePanel} aria-label="文章来源选择">
        <div className={styles.sourceTabs} role="tablist" aria-label="文章来源切换">
          <button type="button" role="tab" aria-selected={true} className={`${styles.sourceTab} ${styles.sourceTabActive}`}>
            <BookOpenText size={16} aria-hidden />
            精选分级短文
          </button>
          <button type="button" role="tab" aria-selected={false} className={styles.sourceTab}>
            <FileText size={16} aria-hidden />
            粘贴自定义文章
          </button>
        </div>
        <div className={styles.articleSelectorGrid}>
          {CURATED_ARTICLES.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              className={`${styles.articleBtn} ${idx === 0 ? styles.articleBtnActive : ""}`}
            >
              <span className={styles.levelTag}>[{item.level}]</span>
              <span className={styles.articleBtnTitle}>{item.title}</span>
            </button>
          ))}
        </div>
      </section>

      <div className={styles.loadingBanner} role="status">
        正在载入词库与学习进度标注…
      </div>

      <section className={styles.workspaceGrid}>
        <article className={styles.articleCard}>
          <div className={styles.articleTop}>
            <div className={styles.articleTitleGroup}>
              <div className={styles.articleMetaRow}>
                <span className={styles.articleBadge}>{article.level}</span>
                <span className={styles.articleTopic}>{article.topic}</span>
              </div>
              <h2 className={styles.articleTitle} lang="en">{article.title}</h2>
            </div>
          </div>
          <div className={styles.proseBody}>
            {paragraphs.map((p) => (
              <p key={p.index} className={styles.proseParagraph} lang="en">
                {p.tokens.map((t) => t.text).join("")}
              </p>
            ))}
          </div>
        </article>

        <aside className={styles.inspectorCard} aria-label="阅读查词卡片">
          <div className={styles.inspectorKicker}>
            <span>阅读查词卡片</span>
          </div>
          <div className={styles.inspectorPlaceholder}>
            点击左侧短文中的任意英文单词，即可在此查看释义、词根拆解、发音与收藏状态。
          </div>
        </aside>
      </section>
    </div>
  );
}

export function ArticleReader() {
  const ready = useSyncExternalStore(subscribeNoop, () => true, () => false);
  if (!ready) return <ArticleReaderSkeleton />;
  return <ArticleReaderClient />;
}

function ArticleReaderClient() {
  const router = useRouter();
  const sync = useAccountSync();
  const progress = useStoredProgress();
  const activeBookId = progress.activeWordbook;
  const officialBookState = useOfficialBook(isOfficialBookId(activeBookId) ? activeBookId : undefined);

  const activeBookWords = useMemo<WordItem[]>(() => {
    if (isOfficialBookId(activeBookId)) {
      return officialBookState.words ?? catalogBookWords(activeBookId, progress);
    }
    return catalogBookWords(activeBookId, progress);
  }, [activeBookId, officialBookState.words, progress]);

  const activeBookName = useMemo(
    () => catalogBooks(progress).find((b) => b.id === activeBookId)?.name ?? "当前词书",
    [progress, activeBookId],
  );

  const [sourceTab, setSourceTab] = useState<"curated" | "custom">("curated");
  const [selectedArticleId, setSelectedArticleId] = useState<string>(CURATED_ARTICLES[0].id);
  const [customTitle, setCustomTitle] = useState("");
  const [customDraft, setCustomDraft] = useState("");
  const [customError, setCustomError] = useState("");
  const [activeCustom, setActiveCustom] = useState<{ id: string; title: string; body: string } | null>(null);
  const customSeqRef = useRef(0);

  const [filter, setFilter] = useState<ReaderHighlightFilter>("all");
  const [selectedToken, setSelectedToken] = useState<SelectedTokenState | null>(null);
  const [lazyHits, setLazyHits] = useState<Record<string, DictionaryHit | null>>({});
  const [lazyLoadingLower, setLazyLoadingLower] = useState<string | null>(null);
  const [dictEntries, setDictEntries] = useState<Record<string, DictEntry>>({});
  const lookupSeqRef = useRef(0);

  const [speakingSentenceIndex, setSpeakingSentenceIndex] = useState<number | null>(null);
  const [isReadingAll, setIsReadingAll] = useState(false);
  const [speechRate, setSpeechRate] = useState<ArticleSpeechRate>(1);
  const speechSessionRef = useRef<{ cancelled: boolean; stopCurrent?: () => void } | null>(null);
  const [clozeSession, setClozeSession] = useState<ClozeSessionState | null>(null);

  const [selectionState, setSelectionState] = useState<{ key: string; selected: Set<string> }>({
    key: "",
    selected: new Set(),
  });
  const [expandedExtractKey, setExpandedExtractKey] = useState<string | null>(null);
  const [buildingBook, setBuildingBook] = useState(false);
  const [buildError, setBuildError] = useState("");

  const stopSpeech = useCallback(() => {
    const active = speechSessionRef.current;
    if (active) {
      active.cancelled = true;
      active.stopCurrent?.();
      speechSessionRef.current = null;
    } else {
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // Ignore unavailable speechSynthesis.
      }
    }
    setIsReadingAll(false);
    setSpeakingSentenceIndex(null);
  }, []);

  useEffect(() => () => stopSpeech(), [stopSpeech]);

  const curatedArticle = useMemo(
    () => CURATED_ARTICLES.find((item) => item.id === selectedArticleId) ?? CURATED_ARTICLES[0],
    [selectedArticleId],
  );

  const activeSource: ActiveSource = useMemo(() => {
    if (sourceTab === "custom" && activeCustom) {
      return {
        key: activeCustom.id,
        title: activeCustom.title,
        level: "自贴",
        topic: "自定义阅读材料",
        summary: "",
        body: activeCustom.body,
      };
    }
    return {
      key: `curated:${curatedArticle.id}`,
      title: curatedArticle.title,
      level: curatedArticle.level,
      topic: curatedArticle.topic,
      summary: curatedArticle.summary,
      body: curatedArticle.body,
    };
  }, [sourceTab, activeCustom, curatedArticle]);

  const progressWordsKey = useMemo(
    () =>
      Object.entries(progress.words)
        .map(([id, w]) => `${id}:${w.mistaken ? 1 : 0}`)
        .sort()
        .join(","),
    [progress.words],
  );

  const progressFavoriteKey = useMemo(
    () =>
      Object.entries(progress.wordCollection ?? {})
        .filter(([, entry]) => entry.favorite?.value === true)
        .map(([id]) => id)
        .sort()
        .join(","),
    [progress.wordCollection],
  );

  const activeBookWordsKey = useMemo(
    () => `${activeBookId}:${activeBookWords.length}:${activeBookWords[0]?.id ?? ""}`,
    [activeBookId, activeBookWords],
  );

  const analysisRunKey = `${activeSource.key}|${activeBookWordsKey}|${progressWordsKey}|${progressFavoriteKey}`;

  const latestInputsRef = useRef({ progress, activeBookWords });
  useEffect(() => {
    latestInputsRef.current = { progress, activeBookWords };
  }, [progress, activeBookWords]);

  const [analysisState, setAnalysisState] = useState<{
    key: string;
    sourceKey: string;
    result: ReaderAnalysis | null;
    error: string;
  }>({
    key: "",
    sourceKey: "",
    result: null,
    error: "",
  });

  useEffect(() => {
    let cancelled = false;
    const { progress: currentProgress, activeBookWords: currentBookWords } = latestInputsRef.current;
    void analyzeArticleText(activeSource.body, {
      progress: currentProgress,
      activeBookWords: currentBookWords,
      loader: browserDictionaryLoader,
    })
      .then((result) => {
        if (!cancelled) {
          setAnalysisState({
            key: analysisRunKey,
            sourceKey: activeSource.key,
            result,
            error: "",
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAnalysisState({
            key: analysisRunKey,
            sourceKey: activeSource.key,
            result: null,
            error: "词库解析失败，请检查网络或稍后重试。",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeSource.body, activeSource.key, analysisRunKey]);

  const isAnalyzing = analysisState.key !== analysisRunKey;
  const analysis = analysisState.sourceKey === activeSource.key ? analysisState.result : null;

  const fallbackParagraphs = useMemo(
    () => (analysis ? analysis.paragraphs : splitArticleParagraphs(activeSource.body).paragraphs),
    [analysis, activeSource.body],
  );

  const activeBookByLower = useMemo(() => {
    const map = new Map<string, WordItem>();
    for (const item of activeBookWords) {
      const key = normalizeWordKey(item.word);
      if (key && !map.has(key)) map.set(key, item);
    }
    return map;
  }, [activeBookWords]);

  const activeBookById = useMemo(() => {
    const map = new Map<string, WordItem>();
    for (const item of activeBookWords) {
      map.set(item.id, item);
    }
    return map;
  }, [activeBookWords]);

  const handleSelectWord = useCallback(
    async (lower: string, surface: string, sentence: string, sentenceIndex: number) => {
      setSelectedToken({ lower, surface, sentence, sentenceIndex });

      const existingInfo = analysis?.wordsByLower[lower];
      let resolvedHit = existingInfo?.hit ?? (Object.hasOwn(lazyHits, lower) ? lazyHits[lower] : undefined);
      const seq = ++lookupSeqRef.current;

      if (resolvedHit === undefined) {
        setLazyLoadingLower(lower);
        try {
          const hit = await lookupExactToken(lower, browserDictionaryLoader);
          if (lookupSeqRef.current !== seq) return;
          setLazyHits((prev) => ({ ...prev, [lower]: hit }));
          resolvedHit = hit;
        } catch {
          if (lookupSeqRef.current !== seq) return;
          setLazyHits((prev) => ({ ...prev, [lower]: null }));
          resolvedHit = null;
        } finally {
          if (lookupSeqRef.current === seq) {
            setLazyLoadingLower(null);
          }
        }
      } else {
        setLazyLoadingLower(null);
      }

      const wordId = existingInfo?.wordId ?? resolvedHit?.id;
      if (wordId && isOfficialWordId(wordId) && !Object.hasOwn(dictEntries, wordId)) {
        void loadDictEntry(wordId)
          .then((entry) => {
            if (entry) {
              setDictEntries((prev) => (prev[wordId] ? prev : { ...prev, [wordId]: entry }));
            }
          })
          .catch(() => undefined);
      }
    },
    [analysis, dictEntries, lazyHits],
  );

  const activeCloze = clozeSession?.sourceKey === activeSource.key ? clozeSession : null;
  const clozePreview = useMemo(
    () => (analysis ? buildArticleCloze(analysis, { round: 1 }) : null),
    [analysis],
  );
  const clozeAvailable = Boolean(clozePreview && clozePreview.blanks.length >= MIN_ARTICLE_CLOZE_BLANKS);
  const clozeSummary = useMemo(
    () => (activeCloze ? articleClozeSummary(activeCloze.blanks, activeCloze.answers) : null),
    [activeCloze],
  );
  const activeBlank = activeCloze ? activeCloze.blanks[activeCloze.activeIndex] ?? activeCloze.blanks[0] : undefined;
  const activeBlankAnswer = activeCloze && activeBlank ? activeCloze.answers[activeBlank.id] : undefined;
  const activeBlankHinted = Boolean(activeCloze && activeBlank && activeCloze.hintedIds.includes(activeBlank.id));

  const clozeBlanksByPos = useMemo(() => {
    if (!activeCloze) return undefined;
    const map = new Map<string, ClozeTokenEntry>();
    for (const blank of activeCloze.blanks) {
      map.set(`${blank.paragraphIndex}:${blank.tokenIndex}`, {
        blank,
        answer: activeCloze.answers[blank.id],
        isActive: blank.index === activeCloze.activeIndex,
      });
    }
    return map;
  }, [activeCloze]);

  const handleCycleSpeechRate = useCallback(() => {
    setSpeechRate((prev) => {
      const idx = ARTICLE_SPEECH_RATES.indexOf(prev);
      return ARTICLE_SPEECH_RATES[(idx + 1) % ARTICLE_SPEECH_RATES.length];
    });
  }, []);

  const handleToggleCloze = useCallback(() => {
    if (activeCloze) {
      stopSpeech();
      setClozeSession(null);
      return;
    }
    if (!analysis) return;
    const built = buildArticleCloze(analysis, { round: 1 });
    if (built.blanks.length < MIN_ARTICLE_CLOZE_BLANKS) return;
    stopSpeech();
    setSelectedToken(null);
    setLazyLoadingLower(null);
    setClozeSession({
      sourceKey: activeSource.key,
      round: built.round,
      blanks: built.blanks,
      activeIndex: 0,
      answers: {},
      hintedIds: [],
      excludedLowers: [],
    });
  }, [activeCloze, activeSource.key, analysis, stopSpeech]);

  const handleExitCloze = useCallback(() => {
    stopSpeech();
    setClozeSession(null);
  }, [stopSpeech]);

  const handleSelectBlank = useCallback(
    (blankIndex: number) => {
      setClozeSession((prev) => {
        if (!prev || prev.sourceKey !== activeSource.key) return prev;
        const clamped = Math.max(0, Math.min(prev.blanks.length - 1, blankIndex));
        return { ...prev, activeIndex: clamped };
      });
    },
    [activeSource.key],
  );

  const handleAnswerBlank = useCallback(
    (blank: ArticleClozeBlank, chosenLower: string) => {
      setClozeSession((prev) => {
        if (!prev || prev.sourceKey !== activeSource.key) return prev;
        if (prev.answers[blank.id]) return prev;
        const hinted = prev.hintedIds.includes(blank.id);
        const answer = evaluateClozeChoice(blank, chosenLower, hinted);
        return {
          ...prev,
          answers: { ...prev.answers, [blank.id]: answer },
        };
      });
    },
    [activeSource.key],
  );

  const handleToggleBlankHint = useCallback(
    (blank: ArticleClozeBlank) => {
      if (!blank.gloss) return;
      setClozeSession((prev) => {
        if (!prev || prev.sourceKey !== activeSource.key) return prev;
        if (prev.answers[blank.id] || prev.hintedIds.includes(blank.id)) return prev;
        return { ...prev, hintedIds: [...prev.hintedIds, blank.id] };
      });
    },
    [activeSource.key],
  );

  const handleJumpNextBlank = useCallback(() => {
    setClozeSession((prev) => {
      if (!prev || prev.sourceKey !== activeSource.key) return prev;
      const total = prev.blanks.length;
      for (let step = 1; step <= total; step++) {
        const candidateIdx = (prev.activeIndex + step) % total;
        if (!prev.answers[prev.blanks[candidateIdx].id]) {
          return { ...prev, activeIndex: candidateIdx };
        }
      }
      return { ...prev, activeIndex: (prev.activeIndex + 1) % total };
    });
  }, [activeSource.key]);

  const handleRetryWeakBlanks = useCallback(() => {
    if (!analysis || !activeCloze || !clozeSummary || clozeSummary.retryLowers.length === 0) return;
    const retry = buildArticleCloze(analysis, {
      round: activeCloze.round + 1,
      onlyLowers: new Set(clozeSummary.retryLowers),
    });
    if (!retry.blanks.length) return;
    stopSpeech();
    setSelectedToken(null);
    setClozeSession({
      sourceKey: activeSource.key,
      round: retry.round,
      blanks: retry.blanks,
      activeIndex: 0,
      answers: {},
      hintedIds: [],
      excludedLowers: activeCloze.excludedLowers,
    });
  }, [activeCloze, activeSource.key, analysis, clozeSummary, stopSpeech]);

  const handleFreshClozeRound = useCallback(() => {
    if (!analysis || !activeCloze) return;
    const mergedExcluded = [
      ...new Set([...activeCloze.excludedLowers, ...activeCloze.blanks.map((b) => b.lower)]),
    ];
    let fresh = buildArticleCloze(analysis, {
      round: activeCloze.round + 1,
      excludeLowers: new Set(mergedExcluded),
    });
    let nextExcluded = mergedExcluded;
    if (fresh.blanks.length < MIN_ARTICLE_CLOZE_BLANKS) {
      fresh = buildArticleCloze(analysis, { round: activeCloze.round + 1 });
      nextExcluded = [];
    }
    if (!fresh.blanks.length) return;
    stopSpeech();
    setSelectedToken(null);
    setClozeSession({
      sourceKey: activeSource.key,
      round: fresh.round,
      blanks: fresh.blanks,
      activeIndex: 0,
      answers: {},
      hintedIds: [],
      excludedLowers: nextExcluded,
    });
  }, [activeCloze, activeSource.key, analysis, stopSpeech]);

  const handleReadAllToggle = useCallback(() => {
    if (activeCloze) return;
    if (isReadingAll) {
      stopSpeech();
      return;
    }
    const sentences = analysis?.sentences ?? splitArticleParagraphs(activeSource.body).sentences;
    if (!sentences.length) return;

    stopSpeech();
    const session: { cancelled: boolean; stopCurrent?: () => void } = { cancelled: false };
    speechSessionRef.current = session;
    setIsReadingAll(true);

    const playAt = (index: number) => {
      if (session.cancelled || speechSessionRef.current !== session) return;
      if (index >= sentences.length) {
        speechSessionRef.current = null;
        setIsReadingAll(false);
        setSpeakingSentenceIndex(null);
        return;
      }
      setSpeakingSentenceIndex(index);
      session.stopCurrent = speakSingleText(sentences[index], speechRate, (outcome) => {
        if (session.cancelled || speechSessionRef.current !== session) return;
        if (outcome === "ended") {
          playAt(index + 1);
        } else {
          speechSessionRef.current = null;
          setIsReadingAll(false);
          setSpeakingSentenceIndex(null);
        }
      });
    };

    playAt(0);
  }, [activeCloze, isReadingAll, stopSpeech, analysis, activeSource.body, speechRate]);

  const handleSpeakSentence = useCallback(
    (sentence: string, sentenceIndex: number) => {
      stopSpeech();
      const session: { cancelled: boolean; stopCurrent?: () => void } = { cancelled: false };
      speechSessionRef.current = session;
      setSpeakingSentenceIndex(sentenceIndex);
      session.stopCurrent = speakSingleText(sentence, speechRate, () => {
        if (speechSessionRef.current === session) {
          speechSessionRef.current = null;
          setSpeakingSentenceIndex(null);
        }
      });
    },
    [stopSpeech, speechRate],
  );

  const handleSpeakWord = useCallback(
    (word: string, reading?: WordReading) => {
      stopSpeech();
      const session: { cancelled: boolean; stopCurrent?: () => void } = { cancelled: false };
      speechSessionRef.current = session;
      session.stopCurrent = speakSingleText(word, speechRate, () => {
        if (speechSessionRef.current === session) {
          speechSessionRef.current = null;
        }
      }, reading);
    },
    [stopSpeech, speechRate],
  );

  useEffect(() => {
    if (!activeCloze) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector("dialog[open]")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        handleExitCloze();
        return;
      }
      if (clozeSummary?.complete || !activeBlank) return;
      const answered = Boolean(activeCloze.answers[activeBlank.id]);
      if (!answered && /^[1-4]$/.test(event.key)) {
        const choice = activeBlank.choices[Number(event.key) - 1];
        if (choice) {
          event.preventDefault();
          handleAnswerBlank(activeBlank, choice.lower);
        }
      } else if (!answered && (event.key === "h" || event.key === "H") && activeBlank.gloss) {
        event.preventDefault();
        handleToggleBlankHint(activeBlank);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        handleSelectBlank(activeCloze.activeIndex - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        handleSelectBlank(activeCloze.activeIndex + 1);
      } else if (event.key === "Enter" && answered) {
        event.preventDefault();
        handleJumpNextBlank();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeBlank,
    activeCloze,
    clozeSummary,
    handleAnswerBlank,
    handleExitCloze,
    handleJumpNextBlank,
    handleSelectBlank,
    handleToggleBlankHint,
  ]);

  const handleSelectCurated = (article: CuratedArticle) => {
    stopSpeech();
    setSourceTab("curated");
    setSelectedArticleId(article.id);
    setSelectedToken(null);
    setLazyLoadingLower(null);
    setCustomError("");
    setBuildError("");
  };

  const handleParseCustom = () => {
    const trimmed = customDraft.trim();
    if (!trimmed || !/[A-Za-z]{2,}/.test(trimmed)) {
      setCustomError("请先粘贴包含英文单词的短文或段落后再解析。");
      return;
    }
    stopSpeech();
    setCustomError("");
    setBuildError("");
    setSelectedToken(null);
    setLazyLoadingLower(null);
    const id = `custom:${++customSeqRef.current}`;
    setActiveCustom({
      id,
      title: customTitle.trim() || "自定义阅读材料",
      body: trimmed,
    });
  };

  const handleFillCustomSample = () => {
    setCustomError("");
    if (!customTitle.trim()) {
      setCustomTitle(CUSTOM_SAMPLE_TITLE);
    }
    setCustomDraft(CUSTOM_SAMPLE_BODY);
  };

  // Bottom extraction pool: up to 30 distinct target/new words
  const extractableWords = useMemo(() => {
    if (!analysis) return [];
    const seen = new Set<string>();
    const list: ReaderWordInfo[] = [];
    for (const item of analysis.orderedWords) {
      if (!EXTRACTABLE_STATUSES.has(item.status)) continue;
      const dedupKey = item.wordId ?? item.displayWord.toLowerCase();
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);
      list.push(item);
      if (list.length >= 30) break;
    }
    return list;
  }, [analysis]);

  const defaultSelectedLowers = useMemo(() => {
    const picked = extractableWords
      .filter(
        (item) =>
          item.status === "mistaken" ||
          item.status === "in-book" ||
          item.status === "new-dict" ||
          !item.wordId ||
          !progress.words[item.wordId],
      )
      .slice(0, 12)
      .map((item) => item.lower);
    return new Set(picked);
  }, [extractableWords, progress.words]);

  const activeSelectedLowers =
    selectionState.key === activeSource.key ? selectionState.selected : defaultSelectedLowers;

  const selectedWords = useMemo(
    () => extractableWords.filter((item) => activeSelectedLowers.has(item.lower)),
    [extractableWords, activeSelectedLowers],
  );

  const showAllExtractable = expandedExtractKey === activeSource.key;
  const hasMoreExtractable = extractableWords.length > EXTRACT_PREVIEW_LIMIT;
  const visibleExtractableWords =
    hasMoreExtractable && !showAllExtractable
      ? extractableWords.slice(0, EXTRACT_PREVIEW_LIMIT)
      : extractableWords;

  const toggleExtractWord = (lower: string) => {
    setBuildError("");
    setSelectionState((prev) => {
      const base = prev.key === activeSource.key ? prev.selected : defaultSelectedLowers;
      const next = new Set(base);
      if (next.has(lower)) {
        next.delete(lower);
      } else if (next.size < MAX_WORDS) {
        next.add(lower);
      }
      return { key: activeSource.key, selected: next };
    });
  };

  const selectDefaultPool = () => {
    setBuildError("");
    setSelectionState({ key: activeSource.key, selected: new Set(defaultSelectedLowers) });
  };

  const selectAllPool = () => {
    setBuildError("");
    setSelectionState({
      key: activeSource.key,
      selected: new Set(extractableWords.slice(0, MAX_WORDS).map((item) => item.lower)),
    });
  };

  const clearPool = () => {
    setBuildError("");
    setSelectionState({ key: activeSource.key, selected: new Set() });
  };

  const handleBuildBook = async () => {
    if (buildingBook) return;
    setBuildError("");

    if (sync.phase === "loading" || sync.phase === "expired") {
      setBuildError(
        sync.phase === "expired"
          ? "登录状态已过期，请先前往账号页重新登录后再生成词书。"
          : "学习空间正在同步中，请稍候片刻再生成词书。",
      );
      return;
    }

    if (selectedWords.length < 4) {
      setBuildError(
        `自动生成四选一词书至少需要 4 个词，当前仅选中 ${selectedWords.length} 个，请多勾选几个生词。`,
      );
      return;
    }

    const expectedOwner = currentAccount()?.id ?? "guest";
    setBuildingBook(true);

    try {
      const rawTokenList = selectedWords.map((item) => item.displayWord).join("\n");
      const extracted = await extractWordsFromText(
        rawTokenList,
        browserDictionaryLoader,
        readDictEntry,
        {
          skipStopWords: false,
          maxCandidates: MAX_WORDS,
        },
      );

      if ((currentAccount()?.id ?? "guest") !== expectedOwner) {
        setBuildError("当前学习空间已切换，请重试。");
        setBuildingBook(false);
        return;
      }

      const selectedByCanonical = new Map<string, ReaderWordInfo>();
      for (const item of selectedWords) {
        selectedByCanonical.set(normalizeWordKey(item.displayWord), item);
      }

      const candidateMap = new Map<string, ExtractedCandidate>();
      for (const cand of extracted.candidates) {
        const key = normalizeWordKey(cand.word);
        const matchInfo = selectedByCanonical.get(key);
        const enrichedSentence =
          matchInfo?.sampleSentence && hasTarget(matchInfo.sampleSentence, cand.word)
            ? matchInfo.sampleSentence
            : cand.sourceSentence ?? matchInfo?.sampleSentence;
        candidateMap.set(key, {
          ...cand,
          ...(enrichedSentence ? { sourceSentence: enrichedSentence } : {}),
        });
      }

      // Preserve any selected active-book custom words that are absent from public dict shards.
      for (const item of selectedWords) {
        const key = normalizeWordKey(item.displayWord);
        if (candidateMap.has(key)) continue;
        const bookWord =
          (item.wordId ? activeBookById.get(item.wordId) : undefined) ??
          activeBookByLower.get(item.lower) ??
          activeBookByLower.get(key);
        if (bookWord) {
          candidateMap.set(key, {
            id: bookWord.id,
            word: bookWord.word,
            phonetic: bookWord.phonetic,
            pos: bookWord.partOfSpeech,
            meaning: bookWord.meaning,
            enDef: (bookWord as OfficialWordItem).enDef ?? "",
            sourceSentence:
              item.sampleSentence && hasTarget(item.sampleSentence, bookWord.word)
                ? item.sampleSentence
                : bookWord.context,
            dictExample: bookWord.context,
            tags: ["当前词书"],
          });
        }
      }

      const candidates = [...candidateMap.values()];
      if (candidates.length < 4) {
        setBuildError(
          `成功匹配词典释义的词汇仅有 ${candidates.length} 个（不足 4 个），请多勾选几个生词后再试。`,
        );
        setBuildingBook(false);
        return;
      }

      const words = buildSmartImportWords(candidates, {
        useSourceSentences: true,
        unit: activeSource.title.slice(0, 35) || "沉浸阅读",
      });
      if (words.length < 4) {
        setBuildError(
          `有效生成词条仅有 ${words.length} 个（不足 4 个），请调整勾选词汇后再试。`,
        );
        setBuildingBook(false);
        return;
      }

      const bookName = `阅读 · ${activeSource.title.slice(0, 22)}`.trim();
      const bookSource = `沉浸阅读摘录 · ${activeSource.title.slice(0, 80)}`.trim();
      const book = makeImportedBook(bookName, bookSource, words, new Date().toISOString());

      importWordbook(book);
      setActiveWordbook(book.id);
      router.push("/study");
    } catch (err) {
      setBuildError((err as Error).message || "生成词书失败，请稍后重试。");
      setBuildingBook(false);
    }
  };

  // Resolve Inspector details for currently clicked word
  const selectedInfo = selectedToken ? analysis?.wordsByLower[selectedToken.lower] : undefined;
  const selectedLazyHit =
    selectedToken && Object.hasOwn(lazyHits, selectedToken.lower)
      ? lazyHits[selectedToken.lower]
      : undefined;
  const resolvedHit = selectedInfo?.hit ?? selectedLazyHit ?? null;
  const matchedBookWord = selectedToken
    ? (selectedInfo?.wordId ? activeBookById.get(selectedInfo.wordId) : undefined) ??
      activeBookByLower.get(selectedToken.lower) ??
      (resolvedHit ? activeBookByLower.get(normalizeWordKey(resolvedHit.word)) : undefined)
    : undefined;
  const selectedWordId = selectedInfo?.wordId ?? matchedBookWord?.id ?? resolvedHit?.id;
  const selectedDictEntry = selectedWordId ? dictEntries[selectedWordId] : undefined;
  // A loaded headword can have unrelated noun senses. Keep the precise
  // inflection only when it belongs to the selected entry.
  const verbHit = resolvedHit?.verbDefinition && resolvedHit.id === selectedWordId ? resolvedHit : undefined;

  const inspectorDisplayWord =
    matchedBookWord?.word ??
    selectedDictEntry?.word ??
    resolvedHit?.word ??
    selectedInfo?.displayWord ??
    selectedToken?.surface ??
    "";
  const inspectorPhonetic =
    verbHit?.phonetic || selectedDictEntry?.phonetic || matchedBookWord?.phonetic || resolvedHit?.phonetic || "";
  const inspectorMeaning =
    verbHit?.shortZh ||
    selectedDictEntry?.shortZh ||
    firstCleanLine(selectedDictEntry?.zh) ||
    matchedBookWord?.meaning ||
    resolvedHit?.shortZh ||
    "";
  const inspectorPos = verbHit ? "verb" :
    selectedDictEntry?.pos ||
    matchedBookWord?.partOfSpeech ||
    inferPosPrefix(resolvedHit?.shortZh ?? "") ||
    "";
  const inspectorEnDef =
    verbHit?.verbDefinition || firstCleanLine(selectedDictEntry?.en) || (matchedBookWord as OfficialWordItem | undefined)?.enDef || "";
  const inspectorStatus: ReaderTokenStatus = selectedInfo?.status ?? (resolvedHit ? "new-dict" : "plain");
  const statusBadge = STATUS_META[inspectorStatus];
  const morphology = selectedToken
    ? analyzeWordMorphology(inspectorDisplayWord) ??
      (normalizeWordKey(inspectorDisplayWord) !== selectedToken.lower
        ? analyzeWordMorphology(selectedToken.lower)
        : null)
    : null;

  const inspectorContrast =
    selectedToken && inspectorDisplayWord ? findContrast(inspectorDisplayWord) : undefined;
  const inspectorDictationPrompt =
    selectedToken?.sentence && inspectorDisplayWord
      ? articleSentencePrompt(selectedToken.sentence, inspectorDisplayWord, inspectorMeaning)
      : null;
  const canDictateInspector = Boolean(
    inspectorDictationPrompt && dictationDeck([inspectorDictationPrompt], 1).length > 0,
  );

  const collectionDisabled = sync.phase === "loading" || sync.phase === "expired";
  const stats = analysis?.stats;
  const targetAndNewCount = stats ? stats.newDictCount + stats.mistakenCount : 0;

  return (
    <div className={styles.readerShell}>
      <header className={styles.readerHeader}>
        <div className={styles.readerHeaderCopy}>
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            语境沉浸阅读 · 词库高亮与一键抽词
          </div>
          <h1>沉浸阅读</h1>
          <p className="page-lede">
            对照「{activeBookName}」实时标注短文中的目标词、错词与生词，点击任意词即时查看音标、词根与收藏，并一键抽取生成专属词书开练。
          </p>
        </div>
        <div className={styles.readerHeaderActions}>
          <Link href="/wordbooks" className="button button-quiet">
            切换对照词书
            <ArrowRight size={15} aria-hidden />
          </Link>
        </div>
      </header>

      <section className={styles.sourcePanel} aria-label="文章来源选择">
        <div className={styles.sourceTabs} role="tablist" aria-label="阅读材料来源">
          <button
            type="button"
            role="tab"
            aria-selected={sourceTab === "curated"}
            className={`${styles.sourceTab} ${sourceTab === "curated" ? styles.sourceTabActive : ""}`}
            onClick={() => {
              if (sourceTab !== "curated") {
                stopSpeech();
                setSourceTab("curated");
                setSelectedToken(null);
                setLazyLoadingLower(null);
                setBuildError("");
              }
            }}
          >
            <BookOpenText size={16} aria-hidden />
            精选分级短文
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sourceTab === "custom"}
            className={`${styles.sourceTab} ${sourceTab === "custom" ? styles.sourceTabActive : ""}`}
            onClick={() => {
              if (sourceTab !== "custom") {
                if (activeCustom) stopSpeech();
                setSourceTab("custom");
                if (activeCustom) {
                  setSelectedToken(null);
                  setLazyLoadingLower(null);
                }
                setBuildError("");
              }
            }}
          >
            <FileText size={16} aria-hidden />
            粘贴自定义文章
          </button>
        </div>

        {sourceTab === "curated" ? (
          <div className={styles.articleSelectorGrid}>
            {CURATED_ARTICLES.map((article) => {
              const active = article.id === curatedArticle.id;
              return (
                <button
                  key={article.id}
                  type="button"
                  aria-pressed={active}
                  className={`${styles.articleBtn} ${active ? styles.articleBtnActive : ""}`}
                  onClick={() => handleSelectCurated(article)}
                >
                  <span className={styles.levelTag}>[{article.level}]</span>
                  <span className={styles.articleBtnTitle}>{article.title}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className={styles.customForm}>
            <input
              type="text"
              className={styles.titleInput}
              aria-label="文章标题（可选）"
              maxLength={60}
              value={customTitle}
              onChange={(event) => setCustomTitle(event.target.value)}
              placeholder="可选：输入文章标题（用于命名生成的生词词书）"
            />
            <textarea
              className={styles.customTextarea}
              aria-label="粘贴英文文章或阅读材料"
              value={customDraft}
              onChange={(event) => {
                setCustomDraft(event.target.value);
                if (customError) setCustomError("");
              }}
              placeholder="粘贴一段英文新闻、外刊或短文，即时高亮词书目标词与生词…"
            />
            {customError && (
              <p className={styles.alertBox} role="alert">
                {customError}
              </p>
            )}
            <div className={styles.customActions}>
              <button
                type="button"
                className="button button-primary"
                onClick={handleParseCustom}
              >
                <Sparkles size={15} aria-hidden />
                解析并开始阅读
              </button>
              <button
                type="button"
                className="button button-soft"
                onClick={handleFillCustomSample}
              >
                填入示例段落
              </button>
            </div>
          </div>
        )}
      </section>

      <section className={styles.kpiGrid} aria-label="本篇词汇统计">
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>总词数</span>
          <strong className={styles.kpiValue}>{stats ? stats.totalWords : "—"}</strong>
          <span className={styles.kpiHint}>
            {stats ? `去重实词 ${stats.uniqueContentWords} 个` : "统计中…"}
          </span>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>预估熟悉度</span>
          <strong className={styles.kpiValue}>{stats ? `${stats.familiarityPercent}%` : "—"}</strong>
          <span className={styles.kpiHint}>
            {stats ? `已学/收藏 ${stats.learnedCount + stats.favoriteCount} 词` : "结合掌握记录"}
          </span>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>当前词书目标词</span>
          <strong className={styles.kpiValue}>{stats ? stats.inBookCount : "—"}</strong>
          <span className={styles.kpiHint}>{activeBookName}</span>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>生词/待巩固</span>
          <strong className={styles.kpiValue}>{stats ? targetAndNewCount : "—"}</strong>
          <span className={styles.kpiHint}>
            {stats ? `待巩固 ${stats.mistakenCount} · 词库生词 ${stats.newDictCount}` : "自动识别"}
          </span>
        </div>
      </section>

      <section className={styles.toolbar} aria-label="阅读标注与朗读控制">
        <div className={styles.filterGroup} role="group" aria-label="词汇高亮模式">
          {HIGHLIGHT_FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              className={styles.filterBtn}
              aria-pressed={filter === item.value}
              onClick={() => setFilter(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className={styles.audioToolbar}>
          <button
            type="button"
            className={styles.speedBtn}
            aria-label={`朗读语速 ${speechRate} 倍，点击切换`}
            onClick={handleCycleSpeechRate}
          >
            <Gauge size={14} aria-hidden />
            {speechRate}×
          </button>
          <button
            type="button"
            className={`${styles.audioBtn} ${isReadingAll ? styles.audioBtnActive : ""}`}
            aria-label="朗读整篇短文"
            aria-pressed={isReadingAll}
            disabled={Boolean(activeCloze)}
            onClick={handleReadAllToggle}
          >
            {isReadingAll ? <Square size={14} aria-hidden /> : <Volume2 size={15} aria-hidden />}
            {isReadingAll ? "停止朗读" : "朗读全文"}
          </button>
          <button
            type="button"
            className={`${styles.audioBtn} ${activeCloze ? styles.audioBtnActive : ""}`}
            aria-pressed={Boolean(activeCloze)}
            disabled={!activeCloze && (isAnalyzing || !clozeAvailable)}
            title={!clozeAvailable && !isAnalyzing ? "当前短文可挖空词汇不足 3 个" : undefined}
            onClick={handleToggleCloze}
          >
            <Sparkles size={14} aria-hidden />
            语境挖空
          </button>
        </div>
      </section>

      {analysisState.error && (
        <p className={styles.alertBox} role="alert">
          {analysisState.error}
        </p>
      )}

      <section className={styles.workspaceGrid}>
        <article className={styles.articleCard}>
          <div className={styles.articleTop}>
            <div className={styles.articleTitleGroup}>
              <div className={styles.articleMetaRow}>
                <span className={styles.articleBadge}>{activeSource.level}</span>
                <span className={styles.articleTopic}>{activeSource.topic}</span>
                {isAnalyzing && (
                  <span className={styles.articleTopic} role="status">
                    正在匹配词库标注…
                  </span>
                )}
              </div>
              <h2 className={styles.articleTitle} lang="en">
                {activeSource.title}
              </h2>
              {activeSource.summary && <p className={styles.articleTopic}>{activeSource.summary}</p>}
            </div>

            <div className={styles.statusLegend} aria-hidden="true">
              <span className={styles.legendItem}>
                <i className={`${styles.legendSwatch} ${styles.swatchMistaken}`} />
                待巩固
              </span>
              <span className={styles.legendItem}>
                <i className={`${styles.legendSwatch} ${styles.swatchInBook}`} />
                当前词书
              </span>
              <span className={styles.legendItem}>
                <i className={`${styles.legendSwatch} ${styles.swatchFavorite}`} />
                已收藏
              </span>
              <span className={styles.legendItem}>
                <i className={`${styles.legendSwatch} ${styles.swatchNewDict}`} />
                词库生词
              </span>
            </div>
          </div>

          {activeCloze && clozeSummary && (
            <section className={styles.clozeTray} aria-label="语境挖空精读">
              <div className={styles.clozeTrayHead}>
                <div className={styles.clozeTrayTitle}>
                  <strong>语境挖空精读</strong>
                  <span>
                    已填 {clozeSummary.answered} / {clozeSummary.total}
                  </span>
                </div>
                <button
                  type="button"
                  className={styles.clozeMiniBtn}
                  onClick={handleExitCloze}
                >
                  <X size={14} aria-hidden />
                  退出挖空
                </button>
              </div>
              <div className={styles.clozeProgressTrack} aria-hidden="true">
                <span
                  className={styles.clozeProgressBar}
                  style={{
                    width: `${clozeSummary.total ? (clozeSummary.answered / clozeSummary.total) * 100 : 0}%`,
                  }}
                />
              </div>

              {clozeSummary.complete ? (
                <div className={styles.clozeSummary} role="status">
                  <div className={styles.clozeSummaryStats}>
                    <span>
                      独立答对 <strong>{clozeSummary.independent} / {clozeSummary.total}</strong>
                    </span>
                    <span>提示后答对 {clozeSummary.assisted}</span>
                    <span>答错 {clozeSummary.missed}</span>
                  </div>
                  <div className={styles.clozeActions}>
                    {clozeSummary.retryLowers.length > 0 && (
                      <button
                        type="button"
                        className="button button-primary"
                        onClick={handleRetryWeakBlanks}
                      >
                        <RefreshCw size={14} aria-hidden />
                        只重测这 {clozeSummary.retryLowers.length} 个薄弱空
                      </button>
                    )}
                    <button
                      type="button"
                      className="button button-soft"
                      onClick={handleFreshClozeRound}
                    >
                      <Sparkles size={14} aria-hidden />
                      换一组新空
                    </button>
                    <button
                      type="button"
                      className="button button-quiet"
                      onClick={handleExitCloze}
                    >
                      退出挖空
                    </button>
                  </div>
                </div>
              ) : activeBlank ? (
                <div className={styles.clozePanelBody}>
                  <div className={styles.clozeNavRow}>
                    <span className={styles.clozeBlankCounter}>
                      第 {activeBlank.index + 1} 空 / 共 {activeCloze.blanks.length} 空
                    </span>
                    <div className={styles.clozeNavBtns}>
                      <button
                        type="button"
                        className={styles.clozeMiniBtn}
                        disabled={activeBlank.index === 0}
                        onClick={() => handleSelectBlank(activeBlank.index - 1)}
                      >
                        <ChevronLeft size={14} aria-hidden />
                        上一空
                      </button>
                      <button
                        type="button"
                        className={styles.clozeMiniBtn}
                        disabled={activeBlank.index >= activeCloze.blanks.length - 1}
                        onClick={() => handleSelectBlank(activeBlank.index + 1)}
                      >
                        下一空
                        <ChevronRight size={14} aria-hidden />
                      </button>
                    </div>
                  </div>

                  {!activeBlankAnswer ? (
                    <>
                      <div className={styles.clozeChoices} role="group" aria-label={`第 ${activeBlank.index + 1} 空选项`}>
                        {activeBlank.choices.map((choice, idx) => (
                          <button
                            key={choice.lower}
                            type="button"
                            className={styles.clozeChoiceBtn}
                            onClick={() => handleAnswerBlank(activeBlank, choice.lower)}
                          >
                            <kbd className={styles.clozeKbd}>{idx + 1}</kbd>
                            <span lang="en">{choice.label}</span>
                          </button>
                        ))}
                      </div>
                      {activeBlank.gloss && (
                        <div className={styles.clozeHintRow}>
                          {activeBlankHinted ? (
                            <p className={styles.clozeHintBox} role="status">
                              提示：{activeBlank.gloss}
                            </p>
                          ) : (
                            <button
                              type="button"
                              className={styles.clozeMiniBtn}
                              onClick={() => handleToggleBlankHint(activeBlank)}
                            >
                              中文提示
                              <kbd className={styles.clozeKbd}>H</kbd>
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className={styles.clozeFeedback}>
                      <p
                        className={`${styles.clozeVerdict} ${
                          activeBlankAnswer.outcome === "independent"
                            ? styles.clozeVerdictOk
                            : activeBlankAnswer.outcome === "assisted"
                              ? styles.clozeVerdictAssisted
                              : styles.clozeVerdictWrong
                        }`}
                        role="status"
                      >
                        {activeBlankAnswer.outcome === "independent"
                          ? `独立答对 · ${activeBlank.surface}`
                          : activeBlankAnswer.outcome === "assisted"
                            ? `提示后答对 · ${activeBlank.surface}`
                            : `选错：你选了 ${activeBlankAnswer.chosenLower}，正确为 ${activeBlank.surface}`}
                      </p>
                      {activeBlank.gloss && (
                        <p className={styles.clozeGlossLine}>{activeBlank.gloss}</p>
                      )}
                      <div className={styles.clozeActions}>
                        <button
                          type="button"
                          className={styles.inspectorBtn}
                          onClick={() =>
                            handleSpeakSentence(activeBlank.sentenceText, activeBlank.sentenceIndex)
                          }
                        >
                          <Volume2 size={14} aria-hidden />
                          朗读所在句
                        </button>
                        {activeBlank.wordId && (
                          <FavoriteButton
                            word={{ id: activeBlank.wordId, word: activeBlank.surface }}
                            entry={progress.wordCollection?.[activeBlank.wordId]}
                            ownerId={sync.account?.id ?? null}
                            disabled={collectionDisabled}
                          />
                        )}
                        <button
                          type="button"
                          className="button button-primary"
                          onClick={handleJumpNextBlank}
                        >
                          下一空
                          <ArrowRight size={14} aria-hidden />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </section>
          )}

          <div className={styles.proseBody}>
            {fallbackParagraphs.map((paragraph) => (
              <p key={paragraph.index} className={styles.proseParagraph} lang="en">
                <ParagraphTokens
                  paragraph={paragraph}
                  analysis={analysis}
                  filter={filter}
                  selectedLower={selectedToken?.lower}
                  speakingSentenceIndex={speakingSentenceIndex}
                  clozeBlanksByPos={clozeBlanksByPos}
                  onSelectBlank={handleSelectBlank}
                  onSelectWord={handleSelectWord}
                />
              </p>
            ))}
          </div>
        </article>

        <aside className={styles.inspectorCard} aria-label="阅读查词卡片">
          <div className={styles.inspectorKicker}>
            <span>阅读查词卡片</span>
            {selectedToken && (
              <span className={`${styles.statusBadge} ${statusBadge.badgeClass}`}>
                {statusBadge.label}
              </span>
            )}
          </div>

          {!selectedToken ? (
            <div className={styles.inspectorPlaceholder}>
              点击左侧短文中的任意英文单词，即可在此查看音标、词性、中英释义、词根拆解与朗读发音，并可直接收藏或跳往单词详情与单题练。
            </div>
          ) : (
            <>
              <div className={styles.inspectorHead}>
                <div>
                  <h3 className={styles.inspectorWord} lang="en">
                    {inspectorDisplayWord}
                  </h3>
                  <div className={styles.inspectorMeta}>
                    {inspectorPhonetic && <span>{inspectorPhonetic}</span>}
                    {inspectorPos && <span className={styles.posChip}>{posLabel(inspectorPos)}</span>}
                    {resolvedHit?.lemmaNote && (
                      <span className={styles.lemmaChip}>{resolvedHit.lemmaNote}</span>
                    )}
                  </div>
                </div>
              </div>

              {lazyLoadingLower === selectedToken.lower ? (
                <p className={styles.inspectorMeaning} role="status">
                  正在检索词库释义…
                </p>
              ) : inspectorMeaning ? (
                <p className={styles.inspectorMeaning}>{inspectorMeaning}</p>
              ) : (
                <p className={styles.inspectorMeaning}>
                  词库暂未收录该词形或专有名词，仍可朗读当前句子加深语境印象。
                </p>
              )}

              {inspectorEnDef && (
                <p className={styles.inspectorEnDef} lang="en">
                  {inspectorEnDef}
                </p>
              )}

              {morphology && (
                <div className={styles.morphSection}>
                  <span className={styles.morphTitle}>
                    <Puzzle size={14} aria-hidden />
                    词根词缀拆解
                  </span>
                  <div className={styles.morphPills}>
                    {morphology.segments.map((seg, idx) => (
                      <span
                        key={`${seg.kind}-${seg.part}-${idx}`}
                        className={`${styles.morphPill} ${seg.kind === "root" ? styles.morphPillRoot : ""}`}
                      >
                        <span className={styles.morphKind}>{MORPH_KIND_LABELS[seg.kind]}</span>
                        <strong lang="en">{seg.part}</strong>
                        <span>{seg.meaning.split("（")[0]}</span>
                      </span>
                    ))}
                  </div>
                  <p className={styles.morphSummary}>{morphology.summary}</p>
                </div>
              )}

              {selectedToken.sentence && (
                <div className={styles.inspectorContext}>
                  <span className={styles.inspectorContextLabel}>文章所在句</span>
                  <p className={styles.inspectorContextText} lang="en">
                    {selectedToken.sentence}
                  </p>
                </div>
              )}

              <div className={styles.inspectorActions}>
                <button
                  type="button"
                  className={styles.inspectorBtn}
                  onClick={() => handleSpeakWord(inspectorDisplayWord, verbHit)}
                >
                  <Volume2 size={14} aria-hidden />
                  朗读单词
                </button>
                <button
                  type="button"
                  className={styles.inspectorBtn}
                  onClick={() =>
                    handleSpeakSentence(selectedToken.sentence, selectedToken.sentenceIndex)
                  }
                >
                  <Volume2 size={14} aria-hidden />
                  朗读所在句
                </button>
                {canDictateInspector && inspectorDictationPrompt && (
                  <SentenceDictation
                    compact
                    onStart={stopSpeech}
                    sources={() => [inspectorDictationPrompt]}
                  />
                )}
                {selectedWordId && (
                  <FavoriteButton
                    word={{ id: selectedWordId, word: inspectorDisplayWord }}
                    entry={progress.wordCollection?.[selectedWordId]}
                    ownerId={sync.account?.id ?? null}
                    disabled={collectionDisabled}
                  />
                )}
              </div>

              {(selectedWordId || inspectorContrast) && (
                <div className={styles.inspectorLinks}>
                  {selectedWordId && (
                    <>
                      <Link href={`/words/${selectedWordId}`} className={styles.inspectorLink}>
                        单词详情
                        <ArrowRight size={13} aria-hidden />
                      </Link>
                      <Link href={`/study/${selectedWordId}`} className={styles.inspectorLink}>
                        单题练
                        <ArrowRight size={13} aria-hidden />
                      </Link>
                    </>
                  )}
                  {inspectorContrast && (
                    <Link
                      href={`/confusables?word=${encodeURIComponent(inspectorDisplayWord)}`}
                      className={styles.inspectorLink}
                    >
                      辨析 {contrastLabel(inspectorContrast)}
                      <ArrowRight size={13} aria-hidden />
                    </Link>
                  )}
                </div>
              )}
            </>
          )}
        </aside>
      </section>

      <section className={styles.extractPanel} aria-label="本篇生词提取与建书">
        <div className={styles.extractHeader}>
          <div>
            <h2>本篇生词提取与建书</h2>
            <p className={styles.extractSub}>
              已按「待巩固 → 当前词书 → 已收藏 → 词库生词」提取最多 30 个重点词，默认预选未学及待巩固词汇。
            </p>
          </div>
          <div className={styles.extractTools}>
            <span className={styles.selectedCounter}>已选 {selectedWords.length} 个词</span>
            <button type="button" className={styles.quickBtn} onClick={selectDefaultPool}>
              默认生词
            </button>
            <button type="button" className={styles.quickBtn} onClick={selectAllPool}>
              全选本批
            </button>
            <button type="button" className={styles.quickBtn} onClick={clearPool}>
              清空
            </button>
          </div>
        </div>

        {extractableWords.length > 0 ? (
          <>
            <div className={styles.wordSelectGrid}>
              {visibleExtractableWords.map((item) => {
                const checked = activeSelectedLowers.has(item.lower);
                const badge = STATUS_META[item.status];
                const bookMatch =
                  (item.wordId ? activeBookById.get(item.wordId) : undefined) ??
                  activeBookByLower.get(item.lower);
                const gloss = item.hit?.shortZh || bookMatch?.meaning || "点击文中单词查看详情";
                return (
                  <button
                    key={item.lower}
                    type="button"
                    aria-pressed={checked}
                    className={styles.selectWordBtn}
                    onClick={() => toggleExtractWord(item.lower)}
                  >
                    <div className={styles.selectWordCopy}>
                      <strong lang="en">{item.displayWord}</strong>
                      <span>{gloss}</span>
                    </div>
                    <div style={{ display: "grid", justifyItems: "end", gap: 6, flexShrink: 0 }}>
                      <span className={`${styles.statusBadge} ${badge.badgeClass}`}>{badge.label}</span>
                      {checked && <Check size={14} color="var(--green)" aria-hidden />}
                    </div>
                  </button>
                );
              })}
            </div>
            {hasMoreExtractable && (
              <div className={styles.wordSelectMore}>
                <button
                  type="button"
                  className={styles.expandWordsBtn}
                  aria-expanded={showAllExtractable}
                  onClick={() =>
                    setExpandedExtractKey((prev) =>
                      prev === activeSource.key ? null : activeSource.key,
                    )
                  }
                >
                  {showAllExtractable
                    ? "收起可学词汇"
                    : `展开全部 ${extractableWords.length} 个可学词汇`}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className={styles.inspectorPlaceholder}>
            {isAnalyzing
              ? "正在分析本文词汇与词书匹配情况…"
              : "本篇内容中的词库词汇均已掌握或未提取到目标词。"}
          </div>
        )}

        {buildError && (
          <p className={styles.alertBox} role="alert">
            {buildError}
          </p>
        )}

        <div className={styles.extractFooter}>
          <span className={styles.extractSub}>
            将自动补全音标、释义与原文语境，并设为当前词书直接开练（至少需选 4 词）。
          </span>
          <button
            type="button"
            className={styles.generateBtn}
            disabled={buildingBook || isAnalyzing}
            onClick={() => void handleBuildBook()}
          >
            <Sparkles size={15} aria-hidden />
            {buildingBook ? "正在生成词书…" : "将已选词生成专属词书并开练"}
          </button>
        </div>
      </section>
    </div>
  );
}
