import Link from "next/link";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { PenLine } from "lucide-react";
import { useAccountSync } from "@/lib/account-sync";
import { catalogWords } from "@/lib/study-catalog";
import { spellingTotals, type SpellingOutcome } from "@/lib/spelling-progress";
import { spellingReview } from "@/lib/spelling-review";
import type { StudyProgress } from "@/lib/study-engine";
import { ACTIVE_KEY, offlineOwner } from "@/public/offline-store.js";
import { RecallPractice } from "./recall-practice";
import { SpellingSwitch } from "./spelling-switch";
import { SpellingReviewControls, type ReviewFilters } from "./spelling-review/review-controls";
import styles from "./spelling-records.module.css";

const labels: Record<SpellingOutcome, string> = {
  correct: "独立拼对", wrong: "首次拼错", corrected: "提示后纠正", shown: "主动揭晓", shownAfterWrong: "拼错后揭晓",
};

// A different tab can revoke offline access before sync.phase changes.
function subscribeOwner(refresh: () => void) {
  const events = ["storage", "lexi-progress-change", "pageshow", "focus"];
  events.forEach(event => window.addEventListener(event, refresh));
  return () => events.forEach(event => window.removeEventListener(event, refresh));
}

function readableOwner() {
  try { return localStorage.getItem(ACTIVE_KEY) ? offlineOwner() : "guest"; }
  catch { return "guest"; }
}

export function SpellingRecords({ progress }: { progress: StudyProgress }) {
  const sync = useAccountSync();
  const owner = useSyncExternalStore(subscribeOwner, readableOwner, () => null);
  if (sync.phase === "expired" || owner !== (sync.account?.id ?? "guest")) {
    return <section id="spelling" className={"panel " + styles.report}>
      <h2>拼写记录</h2>
      <p role="status">登录状态已变化，本轮拼写练习已结束。请重新登录后查看记录。</p>
      <Link href="/account" className="text-link">前往账号与同步</Link>
    </section>;
  }
  return <SpellingSession key={owner} progress={progress} />;
}

function SpellingSession({ progress }: { progress: StudyProgress }) {
  const [filters, setFilters] = useState<ReviewFilters>({ bookId: "", group: "wrong", count: "10" });
  const [practice, setPractice] = useState<string[] | null>(null);
  const [archived, setArchived] = useState(false);
  const round = useRef<HTMLDivElement>(null);
  const trigger = useRef<"all" | "group" | null>(null);
  const report = useRef<HTMLElement>(null);
  const review = spellingReview(progress, filters.bookId);
  const { history, visible, missed } = review;
  const active = practice?.flatMap(id => visible.get(id) ?? []);

  // A cached route may be hidden without unmounting. Discard the draft on exit.
  useLayoutEffect(() => {
    const clear = () => { trigger.current = null; setPractice(null); };
    window.addEventListener("pagehide", clear);
    return () => {
      window.removeEventListener("pagehide", clear);
      clear();
    };
  }, []);

  useLayoutEffect(() => {
    if (practice) {
      round.current?.scrollIntoView({ block: "start" });
      round.current?.querySelector<HTMLInputElement>("input[type=text]")?.focus({ preventScroll: true });
    } else if (trigger.current) {
      const target = trigger.current === "all" ? ".button-soft" : "[aria-pressed=true]";
      const control = report.current?.querySelector<HTMLElement>(target) ?? report.current;
      control?.focus({ preventScroll: true });
      control?.scrollIntoView({ block: "center" });
      trigger.current = null;
    }
  }, [practice]);

  function start(ids: string[], source: "all" | "group") {
    if (!ids.length) return;
    trigger.current = source;
    setArchived(false);
    setPractice(ids);
  }

  // Keep the chosen IDs fixed as answers change group. End the round before
  // rendering any stale word if a book disappears, even for a mixed queue.
  if (practice && active) {
    if (active.length !== practice.length) {
      setPractice(null);
      setArchived(true);
      return null;
    }
    return <div id="spelling" ref={round} className={styles.round}>
      <RecallPractice words={active} initialRetry onExit={() => setPractice(null)} />
    </div>;
  }

  const totals = spellingTotals(progress.spelling);
  const words = new Map(catalogWords(progress).map(word => [word.id, word]));
  return <section id="spelling" ref={report} tabIndex={-1} className={"panel " + styles.report} aria-labelledby="spelling-heading">
    <div className={styles.heading}>
      <h2 id="spelling-heading"><PenLine size={18} />拼写记录</h2>
      <SpellingSwitch />
    </div>
    {history.length ? <>
      <div className={styles.figures}>
        <div>累计首答正确率<strong>{totals.accuracy === null ? "—" : totals.accuracy + "%"}</strong></div>
        <div>首次拼对 / 拼错<strong>{totals.first.correct} / {totals.first.wrong}</strong></div>
        <div>提示后拼对<strong>{totals.first.corrected}</strong></div>
        <div>揭晓合计<strong>{totals.revealed}</strong></div>
        <div>重练首答拼对 / 总题<strong>{totals.retry.correct} / {totals.retries}</strong></div>
      </div>
      <p>首答正确率按首次提交拼写的题目计算，含已归档历史。直接揭晓不计入分母，提示后纠正和重练单独统计。揭晓合计包含首轮直接揭晓和拼错后揭晓。</p>
      {missed.length > 0 && <button className="button button-soft" type="button" onClick={() => start(missed, "all")}>
        重练未独立拼对的 {missed.length} 个词
      </button>}
      {archived && <p role="status">本轮有词书已归档，练习已结束。已记录的结果仍然保留。</p>}
      <details>
        <summary>查看逐词结果 · {history.length} 词</summary>
        <ul>{history.map(([id, item]) => <li key={id}>
          <div><b>{words.get(id)?.word}</b>{!visible.has(id) && " · 已归档"}<span>{item.lastRetry && "重练 · "}{labels[item.lastOutcome]}</span></div>
          <p>首答对 {item.first.correct} · 错 {item.first.wrong} · 纠正 {item.first.corrected} · 揭晓 {item.first.shown + item.first.shownAfterWrong}</p>
          <p>重练对 {item.retry.correct} · 错 {item.retry.wrong} · 纠正 {item.retry.corrected} · 揭晓 {item.retry.shown + item.retry.shownAfterWrong}</p>
        </li>)}</ul>
      </details>
    </> : <p>还没有拼写记录。完成一轮选择题后，在结果页进入「语境填空自测」，开启记录即可累计。</p>}
    <SpellingReviewControls review={review} filters={filters} onChange={setFilters} onStart={ids => start(ids, "group")} />
  </section>;
}
