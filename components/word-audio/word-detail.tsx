"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Layers,
  Sparkles,
  Volume2,
} from "lucide-react";
import { currentAccount, useAccountSync } from "@/lib/account-sync";
import {
  isByokConfigured,
  requestByokExamples,
  subscribeByokConfig,
  type ByokExampleScene,
  type ByokGeneratedExample,
} from "@/lib/byok-ai";
import { isOfficialBookId, isOfficialWordId, TAG_LABELS } from "@/lib/official-catalog";
import { useDictEntry, useOfficialBook } from "@/lib/official-books-client";
import { practiceExample, type DictEntry, type DictExample } from "@/lib/question-builder";
import { contextSense, fitsStudyExample, isOriginalExample, polishReadings } from "@/lib/context-senses";
import { learnerGuide, posLabel, wordClassLabel, wordHref } from "@/lib/learner-gloss";
import { useStoredProgress, useStudyTime } from "@/lib/study-progress";
import { findDictation, findWordDetail } from "@/lib/word-audio-detail";
import type { WordItem, Wordbook } from "@/lib/study-data";
import type { WordProgress } from "@/lib/study-engine";
import {
  localEnglish,
  playWordWithFallback,
  selectVoice,
} from "@/lib/word-audio";
import { ACTIVE_KEY, offlineOwner } from "@/public/offline-store.js";
import { InteractiveSentence } from "../inline-word-lookup";
import { SentencePractice } from "../sentence-practice";
import { SentenceDictation } from "../sentence-dictation";
import { dictationDeck } from "@/lib/sentence-dictation";
import { contrastLabel, findContrast } from "@/lib/confusables";
import { WordMarks } from "../word-tools";
import { Dictation } from "./dictation";
import { PronunciationControls, useVoiceSettings } from "./pronunciation-controls";
import { WordEnrichment } from "./word-enrichment";
import styles from "./word-detail.module.css";

function subscribeOwner(refresh: () => void) {
  const events = ["storage", "lexi-progress-change", "pageshow", "focus"];
  events.forEach((event) => window.addEventListener(event, refresh));
  return () => events.forEach((event) => window.removeEventListener(event, refresh));
}

function readableOwner() {
  const account = currentAccount();
  try {
    if (account) return offlineOwner() === account.id ? account.id : null;
    return localStorage.getItem(ACTIVE_KEY) ? null : "guest";
  } catch {
    return account ? null : "guest";
  }
}

type WordRoute = { wordId: string } | { listenBookId: string };

export function WordDetail(route: WordRoute) {
  const sync = useAccountSync();
  const owner = useSyncExternalStore(subscribeOwner, readableOwner, () => null);
  const progress = useStoredProgress();
  const params = useSearchParams();
  const { bfcacheId } = useRouter();
  const listening = "listenBookId" in route;
  const from = params.get("from");

  const bookToLoad = listening
    ? (isOfficialBookId(route.listenBookId) ? route.listenBookId : undefined)
    : from && isOfficialBookId(from)
      ? from
      : isOfficialBookId(progress.activeWordbook)
        ? progress.activeWordbook
        : undefined;

  const bookState = useOfficialBook(bookToLoad);
  const form = listening ? null : params.get("form");
  const example = params.get("example");
  const visible = sync.phase !== "expired" && owner === (sync.account?.id ?? "guest");
  const detail = visible && (listening
    ? findDictation(progress, route.listenBookId, params.get("item"))
    : findWordDetail(progress, route.wordId, from));

  const lookup = listening ? (example && detail ? detail.word.id : undefined) : route.wordId;
  const dictState = useDictEntry(lookup && isOfficialWordId(lookup) ? lookup : undefined);
  // A book alone can render its default card. An explicit example must
  // wait for the dictionary, including when the book is already cached.
  const needsEntry = !detail || Boolean(form || example);

  if (sync.phase === "loading") return <div className="empty-state" role="status">正在读取词条…</div>;
  if (visible && ((!detail && bookState.loading) || (needsEntry && dictState.loading))) {
    return <div className="empty-state" role="status">正在从词库加载词条…</div>;
  }

  if (visible && ((needsEntry && dictState.error) || (!detail && bookState.error))) {
    const failed = dictState.error ? dictState : bookState;
    return (
      <section className="empty-state">
        <p role="alert">{failed.error}</p>
        <button className="button button-primary" type="button" onClick={failed.retry}>重试加载</button>
      </section>
    );
  }

  if (!detail) {
    return (
      <section className="empty-state">
        <BookOpen className="empty-state-icon" aria-hidden />
        <h2>这个词条暂时不可用</h2>
        <p>请确认已登录原账号，或在“我的词书”中检查词书是否已归档。</p>
        <Link href="/wordbooks" className="button button-primary">查看我的词书</Link>
      </section>
    );
  }

  const requested = practiceExample(dictState.entry, form, example);
  const key = `${bfcacheId}:${owner}:${detail.word.id}:${requested?.context ?? ""}`;
  return listening
    ? <ListeningCard key={key} word={requested ?? detail.word} book={detail.book} />
    : <WordCard key={key} word={detail.word} book={detail.book} record={detail.record}
        dictEntry={dictState.entry} requested={requested?.context} />;
}

function usePageSettings() {
  const params = useSearchParams();
  const settings = useVoiceSettings(params.get("accent"), params.get("rate"));
  const query = `accent=${settings.accent}&rate=${settings.rate}`;
  return { settings, query };
}

function ListeningCard({ word, book }: { word: WordItem; book: Wordbook }) {
  const { settings, query } = usePageSettings();
  const router = useRouter();
  const example = useSearchParams().get("example");
  const backQuery = example && /^[1-9]\d*$/.test(example) ? query + "&example=" + example : query;
  const [round, setRound] = useState(1);
  const [heard, setHeard] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { title.current?.focus(); }, [round]);
  return (
    <article className={styles.page} aria-label="听音默写">
      <button type="button" className={styles.back}
        onClick={() => router.replace(`/words/${word.id}?from=${book.id}&${backQuery}`)}>
        <ArrowLeft size={16} aria-hidden />返回单词详情
      </button>
      <div className={styles.practice}>
        <header className={styles.intro}>
          <h1 ref={title} tabIndex={-1}>听音默写</h1>
          <p>听完再拼写。没听清时，可以重播或调慢语速。</p>
        </header>
        <section className={`panel ${styles.sound}`}>
          <PronunciationControls round={round} settings={settings} word={word.word} reading={word}
            onWordPlayed={() => setHeard(true)} />
        </section>
        <Dictation key={round} word={word} heard={heard} onRetry={() => {
          setHeard(false);
          setRound(round + 1);
        }} />
      </div>
    </article>
  );
}

const AI_SCENES: readonly { id: ByokExampleScene; label: string }[] = [
  { id: "daily", label: "日常" },
  { id: "work", label: "职场" },
  { id: "academic", label: "学术" },
  { id: "tech", label: "外刊" },
];

function readLocalVoicesSafe(): SpeechSynthesisVoice[] {
  try {
    const engine = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    if (!engine || typeof engine.getVoices !== "function") return [];
    return localEnglish(engine.getVoices());
  } catch {
    return [];
  }
}

function useLocalVoices() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    const refresh = () => setVoices(readLocalVoicesSafe());
    const timers = [0, 400, 1600, 4000].map((delay) => window.setTimeout(refresh, delay));
    let engine: SpeechSynthesis | undefined;
    try {
      engine = window.speechSynthesis;
      engine?.addEventListener?.("voiceschanged", refresh);
    } catch {
      // Browser may restrict speechSynthesis access
    }
    window.addEventListener("pageshow", refresh);
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      engine?.removeEventListener?.("voiceschanged", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);
  return voices;
}

function WordCard({
  word,
  book,
  record,
  dictEntry,
  requested,
}: {
  word: WordItem;
  book: Wordbook | null;
  record?: WordProgress;
  dictEntry: DictEntry | null;
  requested?: string;
}) {
  const now = useStudyTime();
  const progress = useStoredProgress();
  const { settings, query } = usePageSettings();
  const byokReady = useSyncExternalStore(subscribeByokConfig, isByokConfigured, () => false);
  const voices = useLocalVoices();

  const [exampleView, setExampleView] = useState<{ wordId: string; index: number; showAll: boolean }>({
    wordId: word.id,
    index: Math.max(0, dictEntry?.examples.filter(ex => fitsStudyExample(word.word, ex.en))
      .findIndex(ex => ex.en === requested) ?? -1),
    showAll: false,
  });
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const stopPlaybackRef = useRef<(() => void) | null>(null);
  const speakSeqRef = useRef(0);

  const [aiScene, setAiScene] = useState<ByokExampleScene>("daily");
  const [aiState, setAiState] = useState<{
    wordId: string;
    loading: boolean;
    items: ByokGeneratedExample[];
    error: string;
  }>({
    wordId: word.id,
    loading: false,
    items: [],
    error: "",
  });
  const aiAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      stopPlaybackRef.current?.();
      stopPlaybackRef.current = null;
      aiAbortRef.current?.abort();
      aiAbortRef.current = null;
    };
  }, [word.id]);

  useEffect(() => {
    if (!byokReady) {
      aiAbortRef.current?.abort();
      aiAbortRef.current = null;
    }
  }, [byokReady]);

  const item = book ? book.wordIds.indexOf(word.id) + 1 : 0;
  const due = record && Date.parse(record.dueAt) <= now;
  const examples: DictExample[] = dictEntry?.examples?.length
    ? dictEntry.examples.filter(ex => fitsStudyExample(word.word, ex.en))
    : word.hasExample !== false
      ? [{ en: word.context, zh: word.contextZh, id: word.tatoebaId }]
      : [];

  const activeExampleIndex =
    exampleView.wordId === word.id
      ? Math.min(exampleView.index, Math.max(0, examples.length - 1))
      : 0;
  const showAllExamples = exampleView.wordId === word.id ? exampleView.showAll : false;
  const practicePrompts = [...examples.slice(activeExampleIndex), ...examples.slice(0, activeExampleIndex)]
    .map(ex => {
      const sense = contextSense(word.id, ex.en, ex.id);
      return { ...ex, target: sense?.word ?? word.word, meaning: sense?.meaning ?? word.meaning };
    });
  function pauseExample() {
    stopPlaybackRef.current?.();
    setSpeakingKey(null);
  }
  const visibleExamples =
    examples.length > 0
      ? showAllExamples
        ? examples.map((ex, idx) => ({ ex, idx }))
        : [{ ex: examples[activeExampleIndex], idx: activeExampleIndex }]
      : [];

  const primarySentence = examples[activeExampleIndex]?.en ?? examples[0]?.en ?? word.context;
  const activeSense = contextSense(word.id, primarySentence, examples[activeExampleIndex]?.id);
  const exampleNumber = activeExampleIndex > 0 && activeSense?.phonetic && examples[activeExampleIndex]?.zh
    ? activeExampleIndex + 1 : undefined;
  const practiceLink = wordHref("study", word.id, activeSense?.word, exampleNumber);
  const original = !examples[activeExampleIndex]?.id && isOriginalExample(word.id, primarySentence);
  const bothReadings = word.id === "dict-polish";
  const guide = learnerGuide(word.id);
  const contrast = word.id.startsWith("dict-") ? findContrast(word.id.slice(5)) : undefined;
  const tagBadges = (dictEntry?.tags ?? word.tags ?? []).map((t) => TAG_LABELS[t] ?? t);
  const forms = dictEntry?.forms ?? word.forms ?? [];
  const collocations = (dictEntry?.collocations ?? []).filter(phrase => phrase?.trim() && fitsStudyExample(word.word, phrase));
  const familyMembers = (dictEntry?.family ?? []).filter(
    ([memberId]) => Boolean(memberId) && memberId !== word.id,
  );
  const zhLines = bothReadings ? Object.values(polishReadings).map(r => `${r.word} ${r.phonetic} · ${r.meaning}`)
    : dictEntry?.zh ? dictEntry.zh.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : [];
  const english = activeSense?.definition ?? dictEntry?.en ?? (original ? undefined : word.enDef);
  const enLines = english?.split(/\r?\n/).map(s => s.trim()).filter(Boolean) ?? [];

  const activeAi =
    aiState.wordId === word.id
      ? aiState
      : { wordId: word.id, loading: false, items: [] as ByokGeneratedExample[], error: "" };

  function speakSnippet(key: string, text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (speakingKey === key) {
      stopPlaybackRef.current?.();
      stopPlaybackRef.current = null;
      setSpeakingKey(null);
      return;
    }
    stopPlaybackRef.current?.();
    const seq = ++speakSeqRef.current;
    const currentVoice = selectVoice(voices.length ? voices : readLocalVoicesSafe(), settings.accent);
    setSpeakingKey(key);
    stopPlaybackRef.current = playWordWithFallback(
      trimmed,
      settings.accent,
      settings.rate,
      currentVoice,
      "local",
      (state) => {
        if (speakSeqRef.current !== seq) return;
        if (state === "ended" || state === "stopped" || state === "error") {
          setSpeakingKey((curr) => (curr === key ? null : curr));
        }
      },
    );
  }

  async function handleGenerateAiExamples() {
    aiAbortRef.current?.abort();
    const controller = new AbortController();
    aiAbortRef.current = controller;
    setAiState({
      wordId: word.id,
      loading: true,
      items: activeAi.items,
      error: "",
    });
    try {
      const generated = await requestByokExamples(
        {
          word: activeSense?.word ?? word.word,
          meaning: activeSense?.meaning ?? word.meaning,
          pos: activeSense?.pos || word.partOfSpeech || dictEntry?.pos || undefined,
          scene: aiScene,
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setAiState({
        wordId: word.id,
        loading: false,
        items: generated,
        error: generated.length === 0 ? "未生成有效例句，请稍后重试。" : "",
      });
    } catch (err) {
      if (controller.signal.aborted || (err instanceof Error && err.name === "AbortError")) {
        return;
      }
      setAiState({
        wordId: word.id,
        loading: false,
        items: [],
        error: err instanceof Error && err.message ? err.message : "例句生成失败，请检查模型配置后重试。",
      });
    }
  }

  return (
    <article className={styles.page} aria-label="单词详情">
      {book ? (
        <Link href={`/wordbooks/${book.id}`} className={styles.back}>
          <ArrowLeft size={16} aria-hidden />返回《{book.name}》
        </Link>
      ) : (
        <Link href="/wordbooks" className={styles.back}>
          <ArrowLeft size={16} aria-hidden />返回分阶段词书
        </Link>
      )}
      <div className={styles.grid}>
        <div className={styles.primaryCol}>
          <section className={`panel ${styles.entry}`}>
            <div className={styles.top}>
              <span>{book ? (word.unit || book.name) : "总词库查词"}</span>
              <span className={record?.mistaken ? styles.mistake : styles.badge}>
                {record?.mistaken ? "待巩固" : record ? "已学" : "未学"}
              </span>
            </div>
            <h1 lang="en" className={word.word.length > 18 ? styles.long : undefined}>{activeSense?.word ?? word.word}</h1>
            <p className={styles.phonetic}>{activeSense?.phonetic || word.phonetic || "暂无音标"}</p>
            <p className={styles.meaning}>
              <span className={styles.posBadge}>{activeSense ? posLabel(activeSense.pos) : wordClassLabel(word) || "核心义"}</span>
              {activeSense?.meaning ?? word.meaning}
            </p>
            {guide && guide.word === (activeSense?.word ?? word.word) && <div className={styles.usage}>
              <span>常用搭配</span>
              <button type="button" aria-label={"朗读搭配 " + guide.collocation}
                aria-pressed={speakingKey === "guide"} onClick={() => speakSnippet("guide", guide.collocation)}>
                <Volume2 size={16} aria-hidden />
                <strong lang="en">{guide.collocation}</strong>
              </button>
              <span>{guide.translation}</span>
            </div>}

            {(tagBadges.length > 0 || dictEntry?.oxford || (dictEntry?.collins ?? 0) > 0) && (
              <div className={styles.metaTags}>
                {tagBadges.map((tag) => <span className={styles.metaTag} key={tag}>{tag}</span>)}
                {dictEntry?.oxford && <span className={styles.metaTag}>牛津核心 3000</span>}
                {dictEntry && dictEntry.collins > 0 && <span className={styles.metaTag}>柯林斯 {dictEntry.collins}★</span>}
              </div>
            )}

            {original && (enLines.length > 0 || zhLines.length > 0) && (
              <details className={styles.dictionaryLookup}>
                <summary>查阅词典释义</summary>
                {zhLines.length > 0 && <ul className={styles.zhLines}>
                  {zhLines.map((line, i) => <li key={i}>{line}</li>)}
                </ul>}
                {enLines.length > 0 && <ul className={styles.enLines}>
                  {enLines.map((line, i) => <li key={i} lang="en">{line}</li>)}
                </ul>}
              </details>
            )}
            {!original && !guide && zhLines.length > 1 && (
              <div className={styles.dictSection}>
                <h2>{bothReadings ? "区分大小写和读音" : "完整中文释义"}</h2>
                <ul className={styles.zhLines}>
                  {zhLines.map((line, i) => <li key={i}>{line}</li>)}
                </ul>
              </div>
            )}

            {!original && enLines.length > 0 && (
              <div className={styles.dictSection}>
                <h2>英文释义</h2>
                <ul className={styles.enLines}>
                  {enLines.map((line, i) => <li key={i} lang="en">{line}</li>)}
                </ul>
              </div>
            )}

            {forms.length > 0 && (
              <div className={styles.dictSection}>
                <h2>{bothReadings ? "小写 polish 的词形变化" : "词形变化"}</h2>
                <div className={styles.formsRow}>
                  {forms.map(([label, form]) => (
                    <span className={styles.formChip} key={`${label}-${form}`}>{label}：{form}</span>
                  ))}
                </div>
              </div>
            )}

            <WordMarks word={word} progress={progress} />

            {contrast && <Link className={styles.compareLink} href={`/confusables?word=${word.id.slice(5)}`} prefetch={false}>
              辨析 {contrastLabel(contrast)} <ArrowRight size={15} aria-hidden />
            </Link>}
            {book && item > 0 ? (
              <Link className={`button button-primary ${styles.start}`}
                href={`/words/listen/${book.id}?item=${item}&${query}${exampleNumber ? "&example=" + exampleNumber : ""}`}>
                <Headphones size={17} aria-hidden />听音默写
              </Link>
            ) : (
              <Link className={`button button-primary ${styles.start}`} href={practiceLink}>
                放进语境里练习<ArrowRight size={16} aria-hidden />
              </Link>
            )}
          </section>

          <section className={`panel ${styles.example}`}>
            <div className={styles.top}>
              <h2>真实语境例句</h2>
              {examples.length > 1 && (
                <span className={styles.exampleCount}>
                  {activeExampleIndex + 1} / {examples.length}
                </span>
              )}
            </div>

            {examples.length > 1 && (
              <div className={styles.exampleSwitcher}>
                <div className={styles.switcherPager} role="group" aria-label="切换例句">
                  <button
                    type="button"
                    className={styles.switcherIconBtn}
                    aria-label="上一条例句"
                    onClick={() =>
                      setExampleView({
                        wordId: word.id,
                        index: (activeExampleIndex - 1 + examples.length) % examples.length,
                        showAll: false,
                      })
                    }
                  >
                    <ChevronLeft size={16} aria-hidden />
                  </button>
                  {examples.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className={`${styles.switcherNum} ${
                        idx === activeExampleIndex && !showAllExamples ? styles.switcherNumActive : ""
                      }`}
                      aria-label={`第 ${idx + 1} 条例句`}
                      aria-pressed={idx === activeExampleIndex && !showAllExamples}
                      onClick={() =>
                        setExampleView({
                          wordId: word.id,
                          index: idx,
                          showAll: false,
                        })
                      }
                    >
                      {idx + 1}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={styles.switcherIconBtn}
                    aria-label="下一条例句"
                    onClick={() =>
                      setExampleView({
                        wordId: word.id,
                        index: (activeExampleIndex + 1) % examples.length,
                        showAll: false,
                      })
                    }
                  >
                    <ChevronRight size={16} aria-hidden />
                  </button>
                </div>

                <div className={styles.switcherActions}>
                  <button
                    type="button"
                    className={`${styles.switcherAction} ${
                      speakingKey === `example-${activeExampleIndex}` ? styles.speakingActive : ""
                    }`}
                    aria-pressed={speakingKey === `example-${activeExampleIndex}`}
                    onClick={() =>
                      speakSnippet(
                        `example-${activeExampleIndex}`,
                        examples[activeExampleIndex]?.en ?? "",
                      )
                    }
                  >
                    <Volume2 size={14} aria-hidden />
                    <span>朗读本句</span>
                  </button>
                  <button
                    type="button"
                    className={styles.switcherToggle}
                    aria-expanded={showAllExamples}
                    onClick={() =>
                      setExampleView({
                        wordId: word.id,
                        index: activeExampleIndex,
                        showAll: !showAllExamples,
                      })
                    }
                  >
                    {showAllExamples ? "仅看当前例句" : "展开全部例句"}
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <SentencePractice compact accent={settings.accent} onStart={pauseExample} sources={practicePrompts} />
              {dictationDeck(practicePrompts, 1).length > 0 && <SentenceDictation compact accent={settings.accent}
                onStart={pauseExample} sources={() => practicePrompts} />}
            </div>
            {visibleExamples.length > 0 ? visibleExamples.map(({ ex, idx }) => (
              <div
                className={`${styles.exampleItem} ${idx === activeExampleIndex ? styles.examplePrimary : ""}`}
                key={idx}
              >
                {showAllExamples && (
                  <div className={styles.exampleItemHead}>
                    <span className={styles.exampleItemLabel}>例句 {idx + 1}</span>
                    <button
                      type="button"
                      className={`${styles.exampleInlineSpeak} ${
                        speakingKey === `example-${idx}` ? styles.speakingActive : ""
                      }`}
                      aria-label={`朗读第 ${idx + 1} 句`}
                      aria-pressed={speakingKey === `example-${idx}`}
                      onClick={() => speakSnippet(`example-${idx}`, ex.en)}
                    >
                      <Volume2 size={13} aria-hidden />
                      <span>朗读</span>
                    </button>
                  </div>
                )}
                <blockquote>
                  <InteractiveSentence
                    text={ex.en}
                    targetWord={word.word}
                    showHint={idx === activeExampleIndex}
                  />
                </blockquote>
                {ex.zh && <p className={styles.exampleZh}>{ex.zh}</p>}
                {ex.id ? (
                  <p className={styles.exampleSource}>
                    公开语料：<a href={`https://tatoeba.org/en/sentences/show/${ex.id}`} target="_blank" rel="noreferrer">Tatoeba #{ex.id} ({ex.zh ? "CC BY 2.0 FR" : "CC0"})</a>
                  </p>
                ) : isOriginalExample(word.id, ex.en) && (
                  <p className={styles.exampleSource}>词舟编写 · 学习例句</p>
                )}
              </div>
            )) : (
              <p className={styles.explanation}>{word.explanation || "当前词条暂无公开语料例句，可结合完整中英文释义记忆。"}</p>
            )}
            {examples.length > 0 && word.explanation && (
              <>
                <h2>词典与语境来源</h2>
                <p className={styles.explanation}>{activeSense
                  ? [posLabel(activeSense.pos), activeSense.meaning, activeSense.definition].filter(Boolean).join(" · ")
                  : word.explanation}</p>
              </>
            )}

            {byokReady && (
              <div className={styles.aiSection} aria-label="AI 场景例句">
                <div className={styles.aiHeader}>
                  <h3 className={styles.aiTitle}>
                    <Sparkles size={15} aria-hidden />AI 场景例句
                  </h3>
                  <Link href={`/ai-coach?word=${word.id}`} className={styles.aiCoachLink}>
                    用该词 AI 造句 →
                  </Link>
                </div>
                <div className={styles.aiControls}>
                  <div className={styles.aiSceneGroup} role="group" aria-label="AI 例句场景">
                    {AI_SCENES.map((sceneItem) => (
                      <button
                        key={sceneItem.id}
                        type="button"
                        className={`${styles.aiScenePill} ${
                          aiScene === sceneItem.id ? styles.aiScenePillActive : ""
                        }`}
                        aria-pressed={aiScene === sceneItem.id}
                        onClick={() => setAiScene(sceneItem.id)}
                      >
                        {sceneItem.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className={styles.aiGenBtn}
                    disabled={activeAi.loading}
                    onClick={() => void handleGenerateAiExamples()}
                  >
                    {activeAi.loading ? "生成中…" : "生成例句"}
                  </button>
                </div>
                {activeAi.error && (
                  <p className={styles.aiError} role="alert">{activeAi.error}</p>
                )}
                {activeAi.items.length > 0 && (
                  <div className={styles.aiResults}>
                    {activeAi.items.map((gen, idx) => {
                      const aiKey = `ai-${idx}`;
                      const aiSpeaking = speakingKey === aiKey;
                      return (
                        <div className={styles.aiResultItem} key={idx}>
                          <div className={styles.aiResultHead}>
                            <p lang="en" className={styles.aiResultEn}>{gen.en}</p>
                            <button
                              type="button"
                              className={`${styles.aiSpeakBtn} ${aiSpeaking ? styles.speakingActive : ""}`}
                              aria-label={`朗读 AI 例句 ${idx + 1}`}
                              aria-pressed={aiSpeaking}
                              onClick={() => speakSnippet(aiKey, gen.en)}
                            >
                              <Volume2 size={14} aria-hidden />
                            </button>
                          </div>
                          {gen.zh && <p className={styles.aiResultZh}>{gen.zh}</p>}
                          {gen.note && <p className={styles.aiResultNote}>{gen.note}</p>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>

          {collocations.length > 0 && (
            <section className={`panel ${styles.detailCluster}`} aria-label="高频搭配">
              <div className={styles.top}>
                <h2>高频搭配</h2>
                <span className={styles.clusterHint}>点击短语朗读</span>
              </div>
              <div className={styles.collocationList}>
                {collocations.map((phrase, idx) => {
                  const collKey = `collocation-${idx}`;
                  const isSpeaking = speakingKey === collKey;
                  return (
                    <button
                      key={`${phrase}-${idx}`}
                      type="button"
                      className={`${styles.collocationChip} ${isSpeaking ? styles.collocationSpeaking : ""}`}
                      aria-pressed={isSpeaking}
                      onClick={() => speakSnippet(collKey, phrase)}
                    >
                      <Volume2 size={14} className={styles.collocationIcon} aria-hidden />
                      <span lang="en">{phrase}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {familyMembers.length > 0 && (
            <section className={`panel ${styles.detailCluster}`} aria-label="同词族词汇">
              <div className={styles.top}>
                <h2><Layers size={16} aria-hidden />同词族词汇</h2>
                <span className={styles.clusterHint}>{familyMembers.length} 个关联词</span>
              </div>
              <div className={styles.familyGrid}>
                {familyMembers.map(([memberId, memberWord, memberPos, memberShortZh]) => (
                  <Link
                    key={memberId}
                    href={`/words/${memberId}${book ? `?from=${book.id}` : ""}`}
                    className={styles.familyChip}
                  >
                    <div className={styles.familyChipHead}>
                      <span lang="en" className={styles.familyWord}>{memberWord}</span>
                      {memberPos && <span className={styles.familyPos}>{posLabel(memberPos)}</span>}
                    </div>
                    {memberShortZh && <span className={styles.familyZh}>{memberShortZh}</span>}
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className={styles.side}>
          <section className={`panel ${styles.sound}`}>
            <PronunciationControls word={activeSense?.word ?? word.word} sentence={primarySentence} settings={settings}
              reading={{ id: word.id, phonetic: activeSense?.phonetic ?? word.phonetic }} />
          </section>
          <section className={`panel ${styles.review}`}>
            <h2><CalendarDays size={17} aria-hidden />复习安排</h2>
            {record ? (
              <>
                <p>已练习 {record.attempts} 次，答对 {record.correct} 次{record.stability ? ` · 记忆稳定度 ${record.stability} 天` : ""}</p>
                <p>{due ? "已到期" : "下次复习"} · <time dateTime={record.dueAt}>
                  {new Date(record.dueAt).toLocaleString("zh-CN", { dateStyle: "medium", timeStyle: "short" })}
                </time></p>
              </>
            ) : <p>完成单词练习后，这里会显示基于遗忘曲线计算的复习时间。</p>}
            <Link className="button button-soft" href={practiceLink}>单词练习<ArrowRight size={16} aria-hidden /></Link>
          </section>
          <WordEnrichment word={word.word} wordId={word.id} />
        </aside>
      </div>
    </article>
  );
}
