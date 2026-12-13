"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, Headphones } from "lucide-react";
import { currentAccount, useAccountSync } from "@/lib/account-sync";
import { useStoredProgress, useStudyTime } from "@/lib/study-progress";
import { findWordDetail } from "@/lib/word-audio-detail";
import { escapePattern } from "@/lib/wordbook-import";
import type { WordItem, Wordbook } from "@/lib/study-data";
import type { WordProgress } from "@/lib/study-engine";
import { ACTIVE_KEY, offlineOwner } from "@/public/offline-store.js";
import { Dictation } from "./dictation";
import { PronunciationControls } from "./pronunciation-controls";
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

export function WordDetail({ wordId }: { wordId: string }) {
  const sync = useAccountSync();
  const owner = useSyncExternalStore(subscribeOwner, readableOwner, () => null);
  const progress = useStoredProgress();
  const from = useSearchParams().get("from");
  const { bfcacheId } = useRouter();
  if (sync.phase === "loading") return <div className="empty-state" role="status">正在读取词条…</div>;
  const visible = sync.phase !== "expired" && owner === (sync.account?.id ?? "guest");
  const detail = visible && findWordDetail(progress, wordId, from);
  if (!detail) return (
    <section className="empty-state">
      <BookOpen className="empty-state-icon" aria-hidden />
      <h2>这个词条暂时不可用</h2>
      <p>请确认已登录原账号，或在“我的词书”中检查词书是否已归档。</p>
      <Link href="/wordbooks" className="button button-primary">查看我的词书</Link>
    </section>
  );
  return <WordCard key={`${bfcacheId}:${owner}:${wordId}`} {...detail} />;
}

function WordCard({ word, book, record }: { word: WordItem; book: Wordbook; record?: WordProgress }) {
  const now = useStudyTime();
  const [round, setRound] = useState(0);
  const [heard, setHeard] = useState(false);
  const start = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const wasPracticing = useRef(false);
  useLayoutEffect(() => {
    if (round) title.current?.focus();
    else if (wasPracticing.current) start.current?.focus();
    wasPracticing.current = !!round;
  }, [round]);
  function changeRound(next: number) {
    setHeard(false);
    setRound(next);
  }
  const due = record && Date.parse(record.dueAt) <= now;
  const parts = word.context.split(new RegExp(`(?<![a-z])(${escapePattern(word.word)})(?![a-z])`, "gi"));
  return (
    <article className={styles.page} aria-label={round ? "听音默写" : "单词详情"}>
      {round ? (
        <button type="button" className={styles.back} onClick={() => changeRound(0)}>
          <ArrowLeft size={16} aria-hidden />返回单词详情
        </button>
      ) : (
        <Link href={`/wordbooks/${book.id}`} className={styles.back}>
          <ArrowLeft size={16} aria-hidden />返回《{book.name}》
        </Link>
      )}
      <div className={round ? styles.practice : styles.grid}>
        {round ? (
          <header className={styles.intro}>
            <h1 ref={title} tabIndex={-1}>听音默写</h1>
            <p>点击“朗读单词”开始。可以重听，也可以调慢语速。</p>
          </header>
        ) : (
          <section className={`panel ${styles.entry}`}>
            <div className={styles.top}>
              <span>{word.unit || "单词详情"}</span>
              <span className={record?.mistaken ? styles.mistake : styles.badge}>
                {record?.mistaken ? "待巩固" : record ? "已学" : "未学"}
              </span>
            </div>
            <h1 lang="en">{word.word}</h1>
            <p className={styles.phonetic}>{word.phonetic || "暂无音标"}</p>
            <p className={styles.meaning}><span>{word.partOfSpeech || "未标词性"}</span>{word.meaning}</p>
            <button type="button" className={`button button-primary ${styles.start}`} ref={start} onClick={() => changeRound(1)}>
              <Headphones size={17} aria-hidden />听音默写
            </button>
          </section>
        )}
        <section className={`panel ${styles.sound}`}>
          <PronunciationControls round={round} word={word.word} sentence={round ? undefined : word.context}
            onWordPlayed={round ? () => setHeard(true) : undefined} />
        </section>
        {round ? (
          <Dictation key={round} word={word} heard={heard} onRetry={() => changeRound(round + 1)} />
        ) : <>
          <section className={`panel ${styles.example}`}>
            <h2>原句</h2>
            <blockquote lang="en">
              {parts.map((part, index) => index % 2 ? <mark key={index}>{part}</mark> : part)}
            </blockquote>
            <h2>语境解析</h2>
            <p className={styles.explanation}>{word.explanation || "暂无解析"}</p>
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
        </>}
      </div>
    </article>
  );
}
