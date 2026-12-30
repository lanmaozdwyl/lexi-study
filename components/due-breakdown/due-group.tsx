import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { WordItem } from "@/lib/study-data";
import styles from "../study-stats.module.css";

type Props = {
  title: string;
  ids: string[];
  words: ReadonlyMap<string, WordItem>;
};

export function DueGroup({ title, ids, words }: Props) {
  const [limit, setLimit] = useState(4);
  const list = useRef<HTMLOListElement>(null);
  const focusIndex = useRef<number | null>(null);
  const more = Math.min(8, ids.length - limit);

  // Tab would otherwise skip the new rows when the last button disappears.
  useLayoutEffect(() => {
    if (focusIndex.current === null) return;
    const row = list.current?.children.item(focusIndex.current);
    focusIndex.current = null;
    row?.querySelector<HTMLElement>("a, [tabindex]")?.focus();
  }, [limit]);

  return <section aria-label={title} className={styles.dueGroup}>
    <h3>{title}<span>{ids.length} 词</span></h3>
    {ids.length > 0 && <ol ref={list}>
      {ids.slice(0, limit).map((id, index) => {
        const word = words.get(id);
        return <li key={id}>
          {word ? <Link href={"/words/" + id} prefetch={false}>
            <span aria-hidden="true">{index + 1}</span>
            <span><b lang="en">{word.word}</b>{word.meaning}</span>
            <ArrowUpRight size={15} />
          </Link> : <span tabIndex={-1}>词条暂不可用</span>}
        </li>;
      })}
    </ol>}
    {more > 0 && <button type="button" className={styles.more}
      aria-label={"显示更多" + title + "词条，还剩 " + (ids.length - limit) + " 词"}
      onClick={event => {
        focusIndex.current = event.detail === 0 ? limit : null;
        setLimit(limit + more);
      }}>
      再看 {more} 词 · 已显示 {limit} / {ids.length}
    </button>}
  </section>;
}
