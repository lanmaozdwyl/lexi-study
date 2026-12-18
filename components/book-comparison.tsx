"use client";

import Link from "next/link";
import { ArrowLeftRight, ArrowUpRight, ChevronDown, GitCompareArrows, RefreshCw } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { compareBooks, forecastDays, type BookMembership } from "@/lib/book-coverage";
import { differenceBatchSize, differenceHref, type BookPair } from "@/lib/book-difference";
import { DEFAULT_OFFICIAL_BOOK, OFFICIAL_BOOKS, TAG_LABELS, officialBookMeta } from "@/lib/official-catalog";
import { formatCount } from "@/lib/study-data";
import type { StudyProgress } from "@/lib/study-engine";
import type { useBookMembership } from "@/lib/use-book-membership";
import styles from "./book-comparison.module.css";

export function BookComparison({ open, onToggle, membership, progress, linkedPair }: {
  linkedPair?: BookPair | null;
  open: boolean;
  onToggle: () => void;
  membership: ReturnType<typeof useBookMembership>;
  progress: StudyProgress;
}) {
  const panel = useId();
  const { error, index, retry } = membership;
  return (
    <section id="compare" className={styles.card} aria-label="对比词书">
      <button type="button" className={styles.toggle} aria-expanded={open} aria-controls={panel} onClick={onToggle}>
        <GitCompareArrows aria-hidden size={19} />
        <strong>对比词书</strong>
        <span>换本词书，还要学多少新词？</span>
        <ChevronDown aria-hidden size={17} />
      </button>
      {error && <div className={styles.feedback} role="status">
        <span>部分词书的进度和对比暂时无法显示，学习记录已保留。</span>
        <button type="button" className="button button-quiet" onClick={retry}>重新加载跨书进度</button>
      </div>}
      <div id={panel} hidden={!open}>
        {open && !index && !error && <p className={styles.feedback} role="status">正在核对八本词书…</p>}
        {open && index && <Comparison key={progress.activeWordbook} index={index} progress={progress} linkedPair={linkedPair} />}
      </div>
    </section>
  );
}

const batchSize = 6;
function Comparison({ index, progress, linkedPair }: { index: BookMembership; progress: StudyProgress; linkedPair?: BookPair | null }) {
  const [pair, setPair] = useState(() => {
    if (linkedPair) return [linkedPair.source, linkedPair.target];
    const source = officialBookMeta(progress.activeWordbook)?.id ?? DEFAULT_OFFICIAL_BOOK;
    const i = OFFICIAL_BOOKS.findIndex(book => book.id === source);
    return [source, (OFFICIAL_BOOKS[i + 1] ?? OFFICIAL_BOOKS[i - 1]).id];
  });
  const [source, target] = pair;
  const [pace, setPace] = useState(() => String(progress.studyPlan?.newLimit || Math.min(progress.dailyGoal, 100)));
  const [page, setPage] = useState(0);
  const result = useMemo(() => compareBooks(index, source, target, progress.words), [index, source, target, progress.words]);
  if (!result) return null;
  const name = TAG_LABELS[officialBookMeta(target)!.tag];
  const { shared, added, total, learned, unseen, addedUnseen, sharedUnseen } = result;
  const days = forecastDays(unseen, Number(pace));
  const batch = differenceBatchSize(addedUnseen.length, progress);
  const pages = Math.ceil(addedUnseen.length / batchSize);
  const start = pages ? page % pages * batchSize : 0;

  function select(from: string, to: string) {
    setPair(from === to ? [target, source] : [from, to]);
    setPage(0);
  }

  const options = OFFICIAL_BOOKS.map(book => <option key={book.id} value={book.id}>{book.name}</option>);
  return (
    <div className={styles.body}>
      <div className={styles.pair}>
        <label>参照词书<select value={source} onChange={e => select(e.target.value, target)}>{options}</select></label>
        <button type="button" className={styles.swap} aria-label="交换两本词书" onClick={() => select(target, source)}>
          <ArrowLeftRight aria-hidden size={16} />
        </button>
        <label>目标词书<select value={target} onChange={e => select(source, e.target.value)}>{options}</select></label>
      </div>
      <div className={styles.overview} aria-live="polite" aria-atomic="true">
        <div className={styles.numbers}>
          <div><span>两书共有</span><strong>{formatCount(shared)}</strong></div>
          <div><span>{name}独有</span><strong>{formatCount(added)}</strong></div>
          <div><span>{name}已学</span><strong>{formatCount(learned)}</strong></div>
          <div><span>{name}未学</span><strong>{formatCount(unseen)}</strong></div>
        </div>
        <div className={styles.track} aria-hidden>
          <span style={{ width: 100 * shared / total + "%" }} />
        </div>
        <p>{name}共 {formatCount(total)} 词。{unseen
          ? <>未学的词中，{formatCount(sharedUnseen.length)} 个两书共有，{formatCount(addedUnseen.length)} 个只在目标书里。</>
          : "这本词书你已经全部练过了。"}</p>
      </div>
      {unseen > 0 && <div className={styles.forecast}>
        <label>每天新学
          <input type="number" min={1} max={100} step={1} inputMode="numeric" value={pace}
            onChange={e => setPace(e.target.value)} aria-invalid={days === null} />词
        </label>
        <strong role="status">{days === null ? "请输入 1 至 100 的整数" : "约 " + formatCount(days) + " 天学完新词"}</strong>
        <span>只做估算，不含复习，不改学习计划。</span>
      </div>}
      <div className={styles.footer}>
        <strong>{addedUnseen.length ? "先看几个没学过的独有词" : added ? "独有词已全部练过" : "目标书的词都在参照书中"}</strong>
        {pages > 1 && <button type="button" onClick={() => setPage(page + 1)}><RefreshCw aria-hidden size={13} />换一组</button>}
      </div>
      {addedUnseen.length > 0 && <div className={styles.samples} aria-label="未学独有词" role="group">
        {addedUnseen.slice(start, start + batchSize).map(id => (
          <Link key={id} href={"/words/" + id + "?from=" + target} prefetch={false} lang="en">
            {index.words.get(id)!.word} <ArrowUpRight aria-hidden size={13} />
          </Link>
        ))}
      </div>}
      {addedUnseen.length > 0 && <div className={styles.start}>
        {batch > 0 ? <>
          <Link className="button button-primary" prefetch={false} href={differenceHref({ source, target })}>
            只练独有新词 · {batch} 词 <ArrowUpRight size={15} aria-hidden />
          </Link>
          <span>答题计入学习和复习计划，不切换当前词书。</span>
        </> : <>
          <span>今日新词上限已到，明天可以继续练独有词。</span>
          <Link className="text-link" href="/study?mode=review-all" prefetch={false}>去复习到期词</Link>
        </>}
      </div>}
      <div className={styles.note}>
        <span>按词舟这两本词表对比。有答题记录就算已学，跨书共用进度。</span>
        <Link href={"/wordbooks/" + target} prefetch={false}>查看{name}词表 <ArrowUpRight size={14} aria-hidden /></Link>
      </div>
    </div>
  );
}
