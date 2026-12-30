"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { ArrowDown, ArrowLeft, ArrowUpRight, CalendarDays, ChartColumn, ChevronLeft, ChevronRight } from "lucide-react";
import { currentAccount, useAccountSync } from "@/lib/account-sync";
import type { StudyProgress } from "@/lib/study-engine";
import { isOfficialBookId } from "@/lib/official-catalog";
import { useBookMembership } from "@/lib/use-book-membership";
import { useStudyDeckSettings } from "@/lib/use-study-deck";
import { useStoredProgress } from "@/lib/study-progress";
import { currentStudyReport, reportHistory } from "@/lib/study-reports";
import { WeeklyBooks } from "./weekly-books";
import { WeekOverlap } from "./week-overlap";
import { ReviewAdvice } from "./review-advice";
import { ACTIVE_KEY, offlineOwner } from "@/public/offline-store.js";
import styles from "./report.module.css";

type History = ReturnType<typeof reportHistory>;
type Selection = { history: History; select: (date: string) => void };
const weekdays = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];

// An expired session may have been discovered by another tab, even when
// this tab cannot reach the account API. Respect the shared access marker.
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

export function StudyReports() {
  const sync = useAccountSync();
  const owner = useSyncExternalStore(subscribeOwner, readableOwner, () => null);
  if (sync.phase === "loading") return <p role="status">正在读取学习记录…</p>;
  if (sync.phase === "expired" || owner !== (sync.account?.id ?? "guest")) return (
    <section className="empty-state">
      <h1>请重新登录</h1>
      <p>登录原账号后可查看学习报告，并同步本机暂存的记录。</p>
      <Link href="/account" className="button button-primary">前往账号与同步</Link>
    </section>
  );
  return <Report key={sync.account?.id ?? "guest"} signedIn={!!sync.account} pending={sync.pending} />;
}

function DateInput({ history: { key, today }, select }: Selection) {
  // While typing, a native date field can emit a partial year (0002) or a
  // temporarily out-of-range value. Keep editing without replacing it with today.
  const [draft, setDraft] = useState<string | null>(null);
  return <input id="report-date" type="date" value={draft ?? key} max={today}
    onBlur={() => setDraft(null)}
    onChange={event => {
      const { value, validity } = event.currentTarget;
      if (value && !value.startsWith("0") && validity.valid) {
        setDraft(null);
        select(value);
      } else setDraft(value);
    }} />;
}

function Report({ signedIn, pending }: { signedIn: boolean; pending: number }) {
  const progress = useStoredProgress();
  const membership = useBookMembership(isOfficialBookId(progress.activeWordbook));
  const deck = {
    settings: useStudyDeckSettings(),
    membership: membership.index,
    membershipPending: !membership.index && !membership.error,
  };
  const [selected, setSelected] = useState("");
  const now = new Date();
  const history = reportHistory(progress, now, selected);
  const { today, key } = history;
  const select = (day: string) => setSelected(day === today ? "" : day);

  return <div className={`reading-page ${styles.page}`}>
    <header className={`reading-heading ${styles.header}`}>
      <div>
        <Link className={styles.back} href="/stats"><ArrowLeft size={14} />学习统计</Link>
        <h1>学习报告</h1>
      </div>
      <a className={styles.jump} href="#advice-title">复习建议 <ArrowDown size={15} aria-hidden /></a>
      <div className={styles.date}>
        <label htmlFor="report-date">回顾日期</label>
        <DateInput history={history} select={select} />
        <button type="button" onClick={() => select(today)} disabled={today === key}>今天</button>
      </div>
    </header>
    {pending > 0 && <p role="status" className={styles.notice}>本机有 {pending} 条记录待同步。以下报告包含本机暂存的进度。</p>}
    <div className={styles.columns}>
      <div className={styles.stack}>
        <Week history={history} select={select} progress={progress} />
        <Day history={history} select={select} />
        <details className={styles.source}>
          <summary>日期与统计说明</summary>
          <p>今天按本机时区（{Intl.DateTimeFormat().resolvedOptions().timeZone}）确定。历史沿用答题设备当时的本地日期，换时区后不重新分配。</p>
          <p>日、周报告汇总选择题的练习记录，含归档和手动移出的词。多本词书共用一条记录时只计一次，同形不同语境的独立词条分开计。跨日再练指在这一周至少两天练过的词。</p>
          <p>每日只保存练过哪些词，无法据此还原当天的答题次数、正确率、时长、过去的自评或目标完成率。首次有记录指在现有日期中最早出现，实际学习可能更早。</p>
        </details>
      </div>
      <ReviewAdvice report={currentStudyReport(progress, now, deck)} signedIn={signedIn} />
    </div>
  </div>;
}

function difference(current: number, prior: number, unit: string) {
  if (current === prior) return "持平";
  return (current > prior ? "多 " : "少 ") + Math.abs(current - prior) + " " + unit;
}

function Week({ history, select, progress }: Selection & { progress: StudyProgress }) {
  const { days, key, week, previous, nextWeek, previousWeek } = history;
  const peak = Math.max(1, ...days.flatMap(day => [day.count ?? 0, day.prior ?? 0]));
  const current = nextWeek === null;
  const metrics = [
    ["活跃天数", "activeDays", "天"],
    ["不同词条", "distinct", "词"],
    ["跨日再练", "repeated", "词"],
  ] as const;
  return <section className={"panel " + styles.panel} aria-labelledby="week-title">
    <div className={styles.row}>
      <h2 id="week-title"><ChartColumn size={19} />学习周报</h2>
      <div className={styles.controls}>
        <button type="button" onClick={() => select(previousWeek)}><ChevronLeft size={15} />上一周</button>
        <button type="button" disabled={!nextWeek} onClick={() => nextWeek && select(nextWeek)}>下一周<ChevronRight size={15} /></button>
      </div>
    </div>
    <div aria-live="polite" aria-atomic="true">
      <p className={styles.period}>{week.start} 至 {week.end} · 周一至周日</p>
      <dl className={styles.metrics}>
        {metrics.map(([label, field, unit]) => <div key={field}>
          <dt>{label}</dt>
          <dd><strong>{week[field]}</strong> {unit}</dd>
          <dd>上周 {previous[field]} · {difference(week[field], previous[field], unit)}</dd>
        </div>)}
      </dl>
    </div>
    <div className={styles.legend}>
      <h3>每日词量</h3>
      <span>{current ? "本周" : "所选周"}</span><span>上周同期</span>
    </div>
    <div className={styles.weekPlot} data-empty={(!week.activeDays && !previous.activeDays) || undefined} role="group" aria-label="选择日期查看每日回顾">
      {days.map(({ key: date, label, count, prior }, index) => {
        const description = date + (count === null ? " 未到" : " 练过 " + count + " 词，上周同日 " + prior + " 词");
        return <button key={date} type="button" disabled={count === null} aria-pressed={key === date}
          title={description} aria-label={description} onClick={() => select(date)}>
          <strong>{count ?? "—"}</strong>
          <span className={styles.bars} aria-hidden>
            <span style={{ height: ((count ?? 0) / peak * 100) + "%" }} />
            <span style={{ height: ((prior ?? 0) / peak * 100) + "%" }} />
          </span>
          <span>{weekdays[index]}</span>
          <span>{label}</span>
        </button>;
      })}
    </div>
    <p className={styles.caption}>统计至 <time>{week.through}</time>，对比 <time>{previous.start}</time> 至 <time>{previous.through}</time>。点选日期查看当天练过的词。</p>
    {week.activeDays === 0 && <p className={styles.notice}>
      {history.latest ? "这段时间没有练习记录。" : "还没有带日期的练习记录。完成选择题后就能看到趋势。"}
      {history.latest && <button type="button" onClick={() => select(history.latest)}>看最近一次练习</button>}
    </p>}
    <WeekOverlap key={key + ":" + history.today} history={history} progress={progress} />
    <WeeklyBooks key={week.start + ":" + history.today + ":" + Intl.DateTimeFormat().resolvedOptions().timeZone}
      history={history} progress={progress} />
  </section>;
}

function Day({ history, select }: Selection) {
  const { key, nextDay, previousDay, firstRecorded, entries, undated, days } = history;
  const prior = days.find(day => day.key === key)?.prior;
  return <section className={"panel " + styles.panel} aria-labelledby="day-title">
    <div className={styles.row}>
      <h2 id="day-title"><CalendarDays size={18} />每日回顾</h2>
      <div className={styles.controls}>
        <button type="button" onClick={() => select(previousDay)}><ChevronLeft size={15} />前一天</button>
        <button type="button" disabled={!nextDay} onClick={() => nextDay && select(nextDay)}>后一天<ChevronRight size={15} /></button>
      </div>
    </div>
    <div aria-live="polite" aria-atomic="true">
      <p className={styles.period}>{key} · {entries.length ? <>练过 <b>{entries.length}</b> 个不同词条</> : "没有练习记录"}</p>
      {entries.length > 0 && <p className={styles.caption}>首次有记录 {firstRecorded} 词 · 此前练过 {entries.length - firstRecorded} 词{prior != null && " · 上周同日 " + prior + " 词"}</p>}
    </div>
    {undated > 0 && <p className={styles.caption}>另有 {undated} 个词只有进度，缺少日期，未计入日、周报告。</p>}
    {entries.length > 0 && <WordList key={key} entries={entries} />}
    {entries.some(word => word.archived) && <Link className={styles.back} href="/wordbooks">在词书页恢复归档词书 <ArrowUpRight size={14} /></Link>}
  </section>;
}

function WordList({ entries }: Pick<History, "entries">) {
  const [limit, setLimit] = useState(8);
  return <>
    <ul className={styles.words}>
      {entries.slice(0, limit).map(({ id, word, meaning, archived }) => {
        const text = <span><strong lang="en">{word}</strong><small>{meaning}</small></span>;
        return <li key={id}>{archived
          ? <div>{text}<small>已归档</small></div>
          : <Link href={"/words/" + id} prefetch={false}>{text}<ArrowUpRight size={16} /></Link>}
        </li>;
      })}
    </ul>
    {limit < entries.length && <button type="button" className={styles.more} onClick={() => setLimit(limit + 16)}>显示更多（还有 {entries.length - limit} 词）</button>}
  </>;
}
