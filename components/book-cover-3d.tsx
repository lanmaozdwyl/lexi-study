"use client";

import { useRef, useState, type PointerEvent } from "react";
import { officialBookMeta } from "@/lib/official-catalog";
import { formatCount } from "@/lib/study-data";
import styles from "./book-cover-3d.module.css";

function BookEmblem({ tag }: { tag?: string }) {
  switch (tag) {
    case "zk":
      return (
        <svg viewBox="0 0 40 20" className={styles.emblem} aria-hidden="true">
          <path d="M4 15L14 5L22 13L30 7L36 15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "gk":
      return (
        <svg viewBox="0 0 40 20" className={styles.emblem} aria-hidden="true">
          <circle cx="20" cy="10" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path d="M20 14V6M16.5 9.5L20 6L23.5 9.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "cet4":
    case "cet6":
      return (
        <svg viewBox="0 0 40 20" className={styles.emblem} aria-hidden="true">
          <path d="M12 16C12 10 16 6 20 6C24 6 28 10 28 16" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="20" cy="6" r="2" fill="currentColor" />
        </svg>
      );
    case "ky":
      return (
        <svg viewBox="0 0 40 20" className={styles.emblem} aria-hidden="true">
          <path d="M8 14C10 8 15 8 17 14C19 8 24 8 26 14C28 8 32 8 34 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "ielts":
      return (
        <svg viewBox="0 0 40 20" className={styles.emblem} aria-hidden="true">
          <circle cx="15" cy="10" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="25" cy="10" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case "toefl":
      return (
        <svg viewBox="0 0 40 20" className={styles.emblem} aria-hidden="true">
          <rect x="11" y="4" width="18" height="12" rx="6" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path d="M16 10H24" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case "gre":
      return (
        <svg viewBox="0 0 40 20" className={styles.emblem} aria-hidden="true">
          <path d="M20 3L25 10L20 17L15 10Z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 40 20" className={styles.emblem} aria-hidden="true">
          <path d="M10 10H30M20 4V16" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.65" />
        </svg>
      );
  }
}

export function BookCover3D({
  bookId,
  name,
  tint,
  wordCount,
  mark,
  size = "md",
  floating = false,
  interactive = false,
  showLevel = true,
}: {
  bookId: string;
  name: string;
  tint: string;
  wordCount?: number;
  mark?: string;
  size?: "sm" | "md" | "lg";
  floating?: boolean;
  interactive?: boolean;
  showLevel?: boolean;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [tilting, setTilting] = useState(false);

  const meta = officialBookMeta(bookId);
  const tintClass = styles[`tint_${tint}`] ?? styles.tint_mint;
  const sizeClass = size === "lg" ? styles.sizeLg : size === "sm" ? styles.sizeSm : styles.sizeMd;
  const displayTitle = meta ? name.replace(/词汇?$/, "") : name;
  const count = wordCount ?? meta?.wordCount ?? 0;

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!interactive || event.pointerType === "touch" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const node = stageRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (event.clientX - rect.left) / Math.max(1, rect.width)));
    const py = Math.min(1, Math.max(0, (event.clientY - rect.top) / Math.max(1, rect.height)));
    const rx = (0.5 - py) * 16;
    const ry = -16 + px * 20;
    node.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
    node.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
    node.style.setProperty("--glare-x", `${Math.round(px * 100)}%`);
    node.style.setProperty("--glare-y", `${Math.round(py * 100)}%`);
    if (!tilting) setTilting(true);
  }

  function handlePointerLeave() {
    if (!interactive) return;
    const node = stageRef.current;
    if (node) {
      node.style.removeProperty("--rx");
      node.style.removeProperty("--ry");
      node.style.removeProperty("--glare-x");
      node.style.removeProperty("--glare-y");
    }
    setTilting(false);
  }

  return (
    <div
      ref={stageRef}
      className={`${styles.stage} ${sizeClass} ${floating ? styles.floating : ""} ${interactive ? styles.interactive : ""} ${tilting ? styles.tilting : ""}`}
      data-book-id={bookId}
      data-tilting={tilting ? "true" : "false"}
      onPointerMove={interactive ? handlePointerMove : undefined}
      onPointerCancel={interactive ? handlePointerLeave : undefined}
      onPointerLeave={interactive ? handlePointerLeave : undefined}
      aria-hidden="true"
    >
      <div key={bookId} className={`${styles.book} ${tintClass} ${interactive ? styles.bookSwap : ""}`}>
        <div className={styles.pages} />
        <div className={styles.spine} />
        <div className={styles.front}>
          <div className={styles.topRow}>
            <span className={styles.brand}>CIZHOU</span>
            {showLevel && meta && (
              <span className={styles.levelBadge}>Lv.{meta.level}</span>
            )}
          </div>
          <div className={styles.titleBlock}>
            <strong className={displayTitle.length > 6 ? styles.titleLong : undefined}>
              {meta?.tag === "ielts"
                ? "IELTS"
                : meta?.tag === "toefl"
                  ? "TOEFL"
                  : meta?.tag === "gre"
                    ? "GRE"
                    : displayTitle}
            </strong>
            <span className={styles.englishSub}>
              {meta?.englishTitle ?? (mark ? mark : "CUSTOM DECK")}
            </span>
          </div>
          <div className={styles.emblemWrap}>
            <BookEmblem tag={meta?.tag} />
          </div>
          <div className={styles.bottomRow}>
            <span className={styles.metaLabel}>
              {meta ? meta.cefr : "自建词书"}
            </span>
            <span className={styles.count}>{formatCount(count)} 词</span>
          </div>
          <div className={styles.sheen} />
        </div>
      </div>
    </div>
  );
}
