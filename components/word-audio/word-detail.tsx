"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, Headphones } from "lucide-react";
import { currentAccount, useAccountSync } from "@/lib/account-sync";
import { isOfficialBookId, isOfficialWordId, TAG_LABELS } from "@/lib/official-catalog";
import { useDictEntry, useOfficialBook } from "@/lib/official-books-client";
import type { DictEntry, DictExample } from "@/lib/question-builder";
import { useStoredProgress, useStudyTime } from "@/lib/study-progress";
import { findDictation, findWordDetail } from "@/lib/word-audio-detail";
import type { WordItem, Wordbook } from "@/lib/study-data";
import type { WordProgress } from "@/lib/study-engine";
import { ACTIVE_KEY, offlineOwner } from "@/public/offline-store.js";
import { InteractiveSentence } from "../inline-word-lookup";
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
  const dictState = useDictEntry(!listening && isOfficialWordId(route.wordId) ? route.wordId : undefined);

  if (sync.phase === "loading") return <div className="empty-state" role="status">正在读取词条…</div>;
  const visible = sync.phase !== "expired" && owner === (sync.account?.id ?? "guest");
  const detail = visible && (listening
    ? findDictation(progress, route.listenBookId, params.get("item"))
    : findWordDetail(progress, route.wordId, from));

  if (visible && !detail && (bookState.loading || dictState.loading)) {
    return <div className="empty-state" role="status">正在从词库加载词条…</div>;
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

  const key = `${bfcacheId}:${owner}:${detail.word.id}`;
  return listening
    ? <ListeningCard key={key} word={detail.word} book={detail.book} />
    : <WordCard key={key} word={detail.word} book={detail.book} record={detail.record} dictEntry={dictState.entry} />;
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
  const [round, setRound] = useState(1);
  const [heard, setHeard] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { title.current?.focus(); }, [round]);
  return (
    <article className={styles.page} aria-label="听音默写">
      <button type="button" className={styles.back}
        onClick={() => router.replace(`/words/${word.id}?from=${book.id}&${query}`)}>
        <ArrowLeft size={16} aria-hidden />返回单词详情
      </button>
      <div className={styles.practice}>
        <header className={styles.intro}>
          <h1 ref={title} tabIndex={-1}>听音默写</h1>
          <p>听完再拼写。没听清时，可以重播或调慢语速。</p>
        </header>
        <section className={`panel ${styles.sound}`}>
          <PronunciationControls round={round} settings={settings} word={word.word}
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

function WordCard({
  word,
  book,
  record,
  dictEntry,
}: {
  word: WordItem;
  book: Wordbook | null;
  record?: WordProgress;
  dictEntry: DictEntry | null;
}) {
  const now = useStudyTime();
  const progress = useStoredProgress();
  const { settings, query } = usePageSettings();
  const item = book ? book.wordIds.indexOf(word.id) + 1 : 0;
  const due = record && Date.parse(record.dueAt) <= now;
  const examples: DictExample[] = dictEntry?.examples?.length
    ? dictEntry.examples
    : word.hasExample !== false
      ? [{ en: word.context, zh: word.contextZh, id: word.tatoebaId }]
      : [];
  const primarySentence = examples[0]?.en ?? word.context;
  const tagBadges = (dictEntry?.tags ?? word.tags ?? []).map((t) => TAG_LABELS[t] ?? t);
  const forms = dictEntry?.forms ?? word.forms ?? [];
  const zhLines = dictEntry?.zh ? dictEntry.zh.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : [];
  const enLines = dictEntry?.en
    ? dictEntry.en.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
    : word.enDef
      ? word.enDef.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
      : [];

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
            <h1 lang="en" className={word.word.length > 18 ? styles.long : undefined}>{word.word}</h1>
            <p className={styles.phonetic}>{word.phonetic || "暂无音标"}</p>
            <p className={styles.meaning}>
              <span className={styles.posBadge}>{word.partOfSpeech || "核心义"}</span>
              {word.meaning}
            </p>

            {(tagBadges.length > 0 || dictEntry?.oxford || (dictEntry?.collins ?? 0) > 0) && (
              <div className={styles.metaTags}>
                {tagBadges.map((tag) => <span className={styles.metaTag} key={tag}>{tag}</span>)}
                {dictEntry?.oxford && <span className={styles.metaTag}>牛津核心 3000</span>}
                {dictEntry && dictEntry.collins > 0 && <span className={styles.metaTag}>柯林斯 {dictEntry.collins}★</span>}
              </div>
            )}

            {zhLines.length > 1 && (
              <div className={styles.dictSection}>
                <h2>完整中文释义</h2>
                <ul className={styles.zhLines}>
                  {zhLines.map((line, i) => <li key={i}>{line}</li>)}
                </ul>
              </div>
            )}

            {enLines.length > 0 && (
              <div className={styles.dictSection}>
                <h2>英文释义</h2>
                <ul className={styles.enLines}>
                  {enLines.map((line, i) => <li key={i} lang="en">{line}</li>)}
                </ul>
              </div>
            )}

            {forms.length > 0 && (
              <div className={styles.dictSection}>
                <h2>词形变化</h2>
                <div className={styles.formsRow}>
                  {forms.map(([label, form]) => (
                    <span className={styles.formChip} key={`${label}-${form}`}>{label}：{form}</span>
                  ))}
                </div>
              </div>
            )}

            <WordMarks word={word} progress={progress} />

            {book && item > 0 ? (
              <Link className={`button button-primary ${styles.start}`}
                href={`/words/listen/${book.id}?item=${item}&${query}`}>
                <Headphones size={17} aria-hidden />听音默写
              </Link>
            ) : (
              <Link className={`button button-primary ${styles.start}`} href={`/study/${word.id}`}>
                放进语境里练习<ArrowRight size={16} aria-hidden />
              </Link>
            )}
          </section>

          <section className={`panel ${styles.example}`}>
            <div className={styles.top}>
              <h2>真实语境例句</h2>
            </div>
            {examples.length > 0 ? examples.map((ex, idx) => (
              <div
                className={`${styles.exampleItem} ${idx === 0 ? styles.examplePrimary : ""}`}
                key={idx}
              >
                <blockquote>
                  <InteractiveSentence text={ex.en} targetWord={word.word} showHint={idx === 0} />
                </blockquote>
                {ex.zh && <p className={styles.exampleZh}>{ex.zh}</p>}
                {ex.id && (
                  <p className={styles.exampleSource}>
                    公开语料：<a href={`https://tatoeba.org/en/sentences/show/${ex.id}`} target="_blank" rel="noreferrer">Tatoeba #{ex.id} ({ex.zh ? "CC BY 2.0 FR" : "CC0"})</a>
                  </p>
                )}
              </div>
            )) : (
              <p className={styles.explanation}>{word.explanation || "当前词条暂无公开语料例句，可结合完整中英文释义记忆。"}</p>
            )}
            {examples.length > 0 && word.explanation && (
              <>
                <h2>词典与语境来源</h2>
                <p className={styles.explanation}>{word.explanation}</p>
              </>
            )}
          </section>
        </div>

        <aside className={styles.side}>
          <section className={`panel ${styles.sound}`}>
            <PronunciationControls word={word.word} sentence={primarySentence} settings={settings} />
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
            <Link className="button button-soft" href={`/study/${word.id}`}>单词练习<ArrowRight size={16} aria-hidden /></Link>
          </section>
          <WordEnrichment word={word.word} wordId={word.id} />
        </aside>
      </div>
    </article>
  );
}
