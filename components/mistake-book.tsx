"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, Bookmark, ChevronDown, RotateCcw, Sparkles } from "lucide-react";
import { usePracticeOwner } from "./focus-practice/session";
import { FavoriteButton, ratings } from "./word-collection/controls";
import { useAccountSync } from "@/lib/account-sync";
import { filterMistakes, type MistakeFilters } from "@/lib/mistake-filter";
import { useStoredProgress } from "@/lib/study-progress";
import { familiarityLabels } from "@/lib/word-collection";
import styles from "./mistake-filter/list.module.css";

const batch = 12;
const initial = { bookId: "", rating: "", limit: batch };

export function MistakeBook() {
  const sync = useAccountSync();
  const owner = usePracticeOwner();
  const ownerId = sync.account?.id ?? null;
  if (sync.phase === "loading") return <p role="status">正在打开错题本…</p>;
  if (sync.phase === "expired" || owner !== (ownerId ?? "guest")) {
    return (
      <section className="empty-state">
        <h1>请重新登录</h1>
        <p>登录原账号后可继续查看错题本。</p>
        <Link href="/account" prefetch={false} className="button button-primary">前往账号与同步</Link>
      </section>
    );
  }
  return <Mistakes key={ownerId ?? "guest"} ownerId={ownerId} />;
}

function Mistakes({ ownerId }: { ownerId: string | null }) {
  const progress = useStoredProgress();
  const [filters, setFilters] = useState(initial);
  const { bookId, rating, limit } = filters;
  const { books, total, matches, missingBook } = filterMistakes(progress, filters);
  const shown = matches.slice(0, limit);
  const remaining = matches.length - shown.length;
  const filtered = !!(bookId || rating);

  const bookSelect = useRef<HTMLSelectElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const firstNew = useRef<number | null>(null);
  const focused = useRef<HTMLElement | null>(null);
  const summary = useRef<HTMLParagraphElement>(null);

  // Next keeps hidden routes mounted. Discard selections on both kinds of navigation.
  useLayoutEffect(() => {
    const clear = () => {
      firstNew.current = null;
      focused.current = null;
      setFilters(initial);
    };
    window.addEventListener("pagehide", clear);
    return () => {
      window.removeEventListener("pagehide", clear);
      clear();
    };
  }, []);

  useLayoutEffect(() => {
    if (firstNew.current !== null) {
      const next = list.current?.querySelectorAll("article")[firstNew.current];
      firstNew.current = null;
      (next ?? summary.current)?.focus();
    } else if (focused.current && !focused.current.isConnected) {
      // Another tab can remove the focused result or the last "more" button.
      focused.current = null;
      if (document.activeElement === document.body) summary.current?.focus();
    }
  });

  function change(next: MistakeFilters) {
    setFilters({ ...next, limit: batch });
  }

  return (
    <div className={`mistake-page ${styles.page}`}>
      <section className="page-intro-row">
        <div>
          <span className="section-kicker">错误驱动复习</span>
          <h1>错题本</h1>
          <p className="page-lede">正式练习答对后，词条就会移出错题本。专项练习保留错题。</p>
        </div>
        <div className="mistake-count">
          <span className="mistake-count-icon"><RotateCcw size={17} /></span>
          <span><strong>{total}</strong> 个待巩固</span>
        </div>
      </section>
      {total > 0 && (
        <div className={`mistake-practice-all ${styles.practice}`}>
          <Link href="/study?mode=mistakes" prefetch={false} className="button button-primary">
            巩固全部错题<ArrowRight size={15} />
          </Link>
          <Link href="/practice?scope=mistaken" prefetch={false} className="button button-soft">错词专项 · 不计分</Link>
          <p>两种练习都从全部 {total} 个待巩固词中出题，列表筛选只影响下方显示。</p>
        </div>
      )}
      <div className="mistake-tabs">
        <span className="mistake-tab active">待巩固 <span>{total}</span></span>
        <Link className="mistake-tab" prefetch={false} href="/collection"><Bookmark size={14} />生词本</Link>
      </div>
      <section aria-label="筛选待巩固词" className={styles.filters}>
        <label>词书
          <select ref={bookSelect} value={bookId} autoComplete="off"
            onChange={event => change({ bookId: event.target.value, rating })}>
            <option value="">全部在用词书</option>
            {missingBook && <option value={bookId} disabled>所选词书已不可用</option>}
            {books.map(book => <option key={book.id} value={book.id}>{book.name}</option>)}
          </select>
        </label>
        <label>熟悉程度
          <select value={rating} autoComplete="off" onChange={event => change({ bookId, rating: event.target.value })}>
            <option value="">全部程度</option>
            {ratings.map(value => <option key={value} value={value}>{familiarityLabels[value]}</option>)}
          </select>
        </label>
        <button type="button" className="button button-quiet" disabled={!filtered}
          onClick={() => { setFilters(initial); bookSelect.current?.focus(); }}>
          <RotateCcw size={14} aria-hidden />清除筛选
        </button>
        <p className={styles.summary} role="status" aria-atomic="true" tabIndex={-1} ref={summary}>
          <strong>命中 {matches.length} 个</strong> / 共 {total} 个待巩固
          {remaining > 0 && <span>已显示 {shown.length} 个</span>}
        </p>
      </section>
      {shown.length ? (
        <div className="mistake-list" ref={list}
          onFocus={event => { focused.current = event.target; }}
          onBlur={event => { if (event.relatedTarget) focused.current = null; }}>
          {shown.map(({ word, rating: current }) => (
            <article className={`mistake-card ${styles.card}`} key={word.id} tabIndex={-1}>
              <div className="mistake-card-word">
                <span className="mistake-flag"><RotateCcw size={14} /></span>
                <div>
                  <h2 lang="en">{word.word}</h2>
                  <p>{word.phonetic}<span>{word.partOfSpeech}</span></p>
                </div>
                <span className={styles.rating} data-rating={current}>{familiarityLabels[current]}</span>
              </div>
              <p className={styles.books}>{books.filter(book => book.wordIds.includes(word.id)).map(book => book.name).join(" · ")}</p>
              <div className="mistake-card-meaning"><span>核心含义</span><strong>{word.meaning}</strong></div>
              <div className="mistake-card-context"><span>例句</span><p lang="en">{word.context}</p></div>
              <div className="mistake-card-actions flex-wrap">
                <FavoriteButton word={word} entry={progress.wordCollection?.[word.id]} ownerId={ownerId} />
                <Link className="button button-primary" href={`/study/${word.id}`} prefetch={false}>
                  再练一次<ArrowRight size={15} />
                </Link>
              </div>
            </article>
          ))}
          {remaining > 0 && (
            <button className={`button button-soft ${styles.more}`} type="button"
              onClick={() => { firstNew.current = shown.length; setFilters({ ...filters, limit: limit + batch }); }}>
              再显示 {Math.min(batch, remaining)} 个<ChevronDown size={16} aria-hidden />
            </button>
          )}
        </div>
      ) : missingBook || (filtered && total > 0) ? (
        <section className={`empty-state ${styles.empty}`}>
          <h2>{missingBook ? "所选词书已不可用" : "没有符合条件的待巩固词"}</h2>
          <p>{missingBook ? "可恢复原词书、改选其他词书或清除筛选。" : "换一本词书、调整熟悉程度或清除筛选试试。"}</p>
        </section>
      ) : (
        <section className="empty-state">
          <div className="empty-state-icon"><Sparkles size={23} /></div>
          <h2>这里暂时很清爽</h2>
          <p>学习中答错的词会自动放进来。再遇见它们时，试试回忆语境里的线索。</p>
          <Link href="/study" prefetch={false} className="button button-primary">去做一组语境练习<ArrowRight size={15} /></Link>
        </section>
      )}
      <div className="mistake-tip"><Sparkles size={16} /><div><strong>错题不是退步，是下一次练习的线索。</strong><p>答错后先看解释，再换一个时间重新提取，让记忆更牢靠。</p></div></div>
    </div>
  );
}
