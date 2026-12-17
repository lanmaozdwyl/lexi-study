"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, Headphones } from "lucide-react";
import { currentAccount, useAccountSync } from "@/lib/account-sync";
import { useStoredProgress, useStudyTime } from "@/lib/study-progress";
import { findDictation, findWordDetail } from "@/lib/word-audio-detail";
import { exampleFor } from "@/lib/second-example";
import { ExampleTranslation } from "../example-translation";
import { escapePattern } from "@/lib/wordbook-import";
import type { WordItem, Wordbook } from "@/lib/study-data";
import type { WordProgress } from "@/lib/study-engine";
import { ACTIVE_KEY, offlineOwner } from "@/public/offline-store.js";
import { WordMarks } from "../word-tools";
import { Dictation } from "./dictation";
import { PronunciationControls, useVoiceSettings } from "./pronunciation-controls";
import styles from "./word-detail.module.css";

// Removing access in another tab need not change the progress snapshot.
function subscribeOwner(refresh: () => void) {
  const events = ["storage", "lexi-progress-change", "pageshow", "focus"];
  events.forEach(event => window.addEventListener(event, refresh));
  return () => events.forEach(event => window.removeEventListener(event, refresh));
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
  if (sync.phase === "loading") return <div className="empty-state" role="status">正在读取词条…</div>;
  const visible = sync.phase !== "expired" && owner === (sync.account?.id ?? "guest");
  const listening = "listenBookId" in route;
  const detail = visible && (listening
    ? findDictation(progress, route.listenBookId, params.get("item"))
    : findWordDetail(progress, route.wordId, params.get("from")));
  if (!detail) return (
    <section className="empty-state">
      <BookOpen className="empty-state-icon" aria-hidden />
      <h2>这个词条暂时不可用</h2>
      <p>请确认已登录原账号，或在“我的词书”中检查词书是否已归档。</p>
      <Link href="/wordbooks" className="button button-primary">查看我的词书</Link>
    </section>
  );
  const key = `${bfcacheId}:${owner}:${detail.word.id}`;
  return listening
    ? <ListeningCard key={key} word={detail.word} book={detail.book} />
    : <WordCard key={key} {...detail} />;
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

function WordCard({ word, book, record }: { word: WordItem; book: Wordbook; record?: WordProgress }) {
  const now = useStudyTime();
  const progress = useStoredProgress();
  const { settings, query } = usePageSettings();
  const item = book.wordIds.indexOf(word.id) + 1;
  const due = record && Date.parse(record.dueAt) <= now;
  const alternate = exampleFor(book.id, word);
  const [useAlternate, setUseAlternate] = useState(false);
  const sentence = useAlternate && alternate ? alternate.context : word.context;
  const parts = sentence.split(new RegExp(`(?<![a-z])(${escapePattern(word.word)})(?![a-z])`, "gi"));
  return (
    <article className={styles.page} aria-label="单词详情">
      <Link href={`/wordbooks/${book.id}`} className={styles.back}>
        <ArrowLeft size={16} aria-hidden />返回《{book.name}》
      </Link>
      <div className={styles.grid}>
        <section className={`panel ${styles.entry}`}>
          <div className={styles.top}>
            <span>{word.unit || "单词详情"}</span>
            <span className={record?.mistaken ? styles.mistake : styles.badge}>
              {record?.mistaken ? "待巩固" : record ? "已学" : "未学"}
            </span>
          </div>
          <h1 lang="en" className={word.word.length > 18 ? styles.long : undefined}>{word.word}</h1>
          <p className={styles.phonetic}>{word.phonetic || "暂无音标"}</p>
          <p className={styles.meaning}><span>{word.partOfSpeech || "未标词性"}</span>{word.meaning}</p>
          <WordMarks word={word} progress={progress} />
          <Link className={`button button-primary ${styles.start}`}
            href={`/words/listen/${book.id}?item=${item}&${query}`}>
            <Headphones size={17} aria-hidden />听音默写
          </Link>
        </section>
        <section className={`panel ${styles.sound}`}>
          <PronunciationControls word={word.word} sentence={sentence} settings={settings} />
        </section>
        <section className={`panel ${styles.example}`}>
          <div className={styles.top}>
            <h2>{useAlternate ? "第二例句" : "原句"}</h2>
            {alternate && <button className="button button-soft" type="button"
              onClick={() => setUseAlternate(value => !value)}>{useAlternate ? "回到原句" : "换个语境"}</button>}
          </div>
          <blockquote lang="en">
            {parts.map((part, index) => index % 2 ? <mark key={index}>{part}</mark> : part)}
          </blockquote>
          {useAlternate && alternate ? <>
            <p className={styles.explanation}>同一个词义，换一个场景。点「朗读例句」听这句话。</p>
            <ExampleTranslation key={word.id} example={alternate} />
          </> : <>
            <h2>语境解析</h2>
            <p className={styles.explanation}>{word.explanation || "暂无解析"}</p>
          </>}
        </section>
        <aside className={styles.side}>
          <section className={`panel ${styles.review}`}>
            <h2><CalendarDays size={17} aria-hidden />复习安排</h2>
            {record ? (
              <>
                <p>已练习 {record.attempts} 次，答对 {record.correct} 次</p>
                <p>{due ? "已到期" : "下次复习"} · <time dateTime={record.dueAt}>
                  {new Date(record.dueAt).toLocaleString("zh-CN", { dateStyle: "medium", timeStyle: "short" })}
                </time></p>
              </>
            ) : <p>完成单词练习后，这里会显示复习时间。</p>}
            <Link className="button button-soft" href={`/study/${word.id}`}>单词练习<ArrowRight size={16} aria-hidden /></Link>
          </section>
        </aside>
      </div>
    </article>
  );
}
