import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { WordItem } from "@/lib/study-data";
import { useBookMembership } from "@/lib/use-book-membership";
import styles from "./book-mastery.module.css";

type Props = {
  bookName: string;
  label: string;
  emptyMessage: string;
  ids: string[];
  words: ReadonlyMap<string, WordItem>;
};

const INITIAL_BATCH = 4;
const BATCH_STEP = 8;

export function MasteryWordList({ bookName, label, emptyMessage, ids, words }: Props) {
  const [limit, setLimit] = useState(INITIAL_BATCH);
  const list = useRef<HTMLOListElement>(null);
  const focusIndex = useRef<number | null>(null);
  const shown = ids.slice(0, limit);
  const { index: membership } = useBookMembership(shown.some(id => !words.has(id)));
  const more = Math.min(BATCH_STEP, ids.length - shown.length);

  // Move focus onto the first newly revealed row when activated via keyboard.
  useLayoutEffect(() => {
    if (focusIndex.current === null) return;
    const row = list.current?.children.item(focusIndex.current);
    focusIndex.current = null;
    row?.querySelector<HTMLElement>("a, [tabindex]")?.focus();
  }, [limit]);

  if (!ids.length) {
    return <p className={styles.emptyCategory}>{emptyMessage}</p>;
  }

  return (
    <div className={styles.wordGroup}>
      <ol ref={list} className={styles.wordList}>
        {shown.map((id, index) => {
          const word = words.get(id);
          const text = word?.word ?? membership?.words.get(id)?.word;
          return (
            <li key={id}>
              {text ? (
                <Link href={"/words/" + id} prefetch={false}>
                  <span aria-hidden="true">{index + 1}</span>
                  <span>
                    <b lang="en">{text}</b>
                    <small>{word?.meaning ?? "查看词条"}</small>
                  </span>
                  <ArrowUpRight size={15} aria-hidden />
                </Link>
              ) : (
                <span className={styles.unavailable} tabIndex={-1}>词条暂不可用</span>
              )}
            </li>
          );
        })}
      </ol>
      {more > 0 && (
        <button
          type="button"
          className={styles.more}
          aria-label={`再看 ${more} 词 · ${bookName}${label}，还剩 ${ids.length - shown.length} 词`}
          onClick={(event) => {
            focusIndex.current = event.detail === 0 ? shown.length : null;
            setLimit((current) => current + more);
          }}
        >
          再看 {more} 词 · 已显示 {shown.length} / {ids.length}
        </button>
      )}
    </div>
  );
}
