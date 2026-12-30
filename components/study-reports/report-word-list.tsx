import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { OverlapEntry } from "@/lib/report-overlap";
import styles from "./report.module.css";

export function ReportWordList({ title, entries }: { title: string; entries: OverlapEntry[] }) {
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

  return <>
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
  </>;
}
