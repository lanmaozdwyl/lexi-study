import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { ArrowUpRight, Blend, ChevronDown } from "lucide-react";
import { reportOverlap, type OverlapEntry } from "@/lib/report-overlap";
import type { StudyProgress } from "@/lib/study-engine";
import type { reportHistory } from "@/lib/study-reports";
import styles from "./report.module.css";

type Props = { progress: StudyProgress; history: ReturnType<typeof reportHistory> };

export function WeekOverlap(props: Props) {
  const [open, setOpen] = useState(false);
  return <div className={styles.overlap}>
    <button type="button" className={styles.toggle} aria-expanded={open} aria-controls="overlap-panel"
      onClick={() => setOpen(!open)}>
      <Blend size={18} />对照两周词条<ChevronDown size={17} />
    </button>
    <div id="overlap-panel" hidden={!open}>
      {open && <Comparison {...props} />}
    </div>
  </div>;
}

function Comparison({ progress, history }: Props) {
  const { previous, week, today, days, undated } = history;
  const { both, previousOnly, weekOnly, total } = reportOverlap(progress, history);
  const elapsed = days.filter(day => day.count !== null).length;
  return <section className={styles.comparison} aria-label="两周词条对照">
    <div className={styles.row}>
      <h3>共 {total} 个不同词条</h3>
      <span className={styles.status}>本机今天 <time>{today}</time></span>
    </div>
    <dl className={styles.ranges}>
      {([["前周", previous], ["本周", week]] as const).map(([label, period]) =>
        <div key={label}>
          <dt>{label}</dt>
          <dd><time>{period.start}</time> 至 <time>{period.through}</time></dd>
          <dd>{period.distinct} 词</dd>
        </div>
      )}
    </dl>
    <p className={styles.caption}>
      {elapsed < 7 ? "本周尚未结束，两周都只看前 " + elapsed + " 天。" : "本周指所选日期所在的一周。"}
      按答题设备当时的本地日期统计，每周按词条编号去重。
    </p>
    {(!previous.distinct || !week.distinct || undated > 0) && <p className={styles.notice}>
      {!total ? "两段都没有带日期的练习记录，暂时无法对照。"
        : !previous.distinct ? "前周同期没有记录，无法判断这些词以前是否练过。"
        : !week.distinct ? "本周没有记录，无法判断前周的词是否又练过。" : null}
      {undated > 0 && <>另有 {undated} 个词只有进度，缺少日期，未计入对照。</>}
    </p>}
    <Group title="两周都练过" entries={both} />
    <Group title="只在前周" entries={previousOnly} />
    <Group title="只在本周" entries={weekOnly} />
    <p className={styles.caption}>只比较有日期的选择题记录。同形词条分开统计。无法据此推算正确率、用时、遗忘率或过去的自评。</p>
  </section>;
}

function Group({ title, entries }: { title: string; entries: OverlapEntry[] }) {
  const [limit, setLimit] = useState(4);
  const remaining = entries.length - limit;
  const list = useRef<HTMLUListElement>(null);
  const focusIndex = useRef<number | null>(null);

  // Keep keyboard navigation on the newly revealed entries, even for the last batch.
  useLayoutEffect(() => {
    if (focusIndex.current === null) return;
    const row = list.current?.children.item(focusIndex.current);
    focusIndex.current = null;
    row?.querySelector<HTMLElement>("a, [tabindex]")?.focus();
  }, [limit]);

  return <section aria-label={title} className={styles.group}>
    <h4>{title}<span>{entries.length} 词</span></h4>
    {entries.length > 0 && <ul ref={list} className={styles.words}>
      {entries.slice(0, limit).map((entry, index) => <li key={entry.id}>
        {entry.status === "available"
          ? <Link href={"/words/" + entry.id} prefetch={false}>
            <span><strong lang="en">{entry.word}</strong><small>{entry.meaning}</small></span>
            <ArrowUpRight size={16} />
          </Link>
          : <div tabIndex={-1}>历史词条 {index + 1}<small>{entry.status === "archived" ? "已归档" : "无法识别"}</small></div>}
      </li>)}
    </ul>}
    {remaining > 0 && <button type="button" className={styles.more}
      onClick={event => {
        focusIndex.current = event.detail === 0 ? limit : null;
        setLimit(limit + 8);
      }}>
      显示更多「{title}」（还剩 {remaining} 词）
    </button>}
  </section>;
}
