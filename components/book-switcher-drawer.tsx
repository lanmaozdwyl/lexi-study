"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, Search, X } from "lucide-react";
import type { BookMembership } from "@/lib/book-coverage";
import { isOfficialBookId, officialBookMeta } from "@/lib/official-catalog";
import { bookTotalCount, catalogBooks } from "@/lib/study-catalog";
import { formatCount } from "@/lib/study-data";
import { floorShortLabel, summarizeBookWithDeck, type StudyDeckSettings } from "@/lib/study-deck";
import { getBookStats, type StudyProgress } from "@/lib/study-engine";
import { setActiveWordbook } from "@/lib/study-progress";
import { BookCover3D } from "./book-cover-3d";
import styles from "./book-switcher-drawer.module.css";

type Props = {
  open: boolean;
  onClose: () => void;
  progress: StudyProgress;
  deckSettings: StudyDeckSettings;
  membership?: BookMembership;
  initialTab?: "official" | "custom";
};

export function BookSwitcherDrawer({
  open,
  onClose,
  progress,
  deckSettings,
  membership,
  initialTab = "official",
}: Props) {
  const [tab, setTab] = useState<"official" | "custom">(initialTab);
  const [query, setQuery] = useState("");
  const [syncKey, setSyncKey] = useState(`${open}:${initialTab}`);
  const nextSyncKey = `${open}:${initialTab}`;
  if (nextSyncKey !== syncKey) {
    setSyncKey(nextSyncKey);
    if (open) {
      setTab(initialTab);
    }
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const allBooks = useMemo(() => catalogBooks(progress, false), [progress]);
  const officialBooks = useMemo(
    () =>
      allBooks
        .filter((b) => isOfficialBookId(b.id))
        .sort((a, b) => (officialBookMeta(a.id)?.level ?? 9) - (officialBookMeta(b.id)?.level ?? 9)),
    [allBooks],
  );
  const customBooks = useMemo(() => allBooks.filter((b) => !isOfficialBookId(b.id)), [allBooks]);

  const visibleBooks = useMemo(() => {
    const source = tab === "official" ? officialBooks : customBooks;
    const q = query.trim().toLowerCase();
    if (!q) return source;
    return source.filter((book) => {
      const meta = officialBookMeta(book.id);
      const haystack = [
        book.name,
        book.subtitle,
        book.category,
        meta ? `lv.${meta.level} ${meta.cefr} ${meta.difficultyLabel} ${meta.englishTitle}` : "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [tab, officialBooks, customBooks, query]);

  if (!open) return null;

  return (
    <div className={styles.backdrop} onClick={onClose} role="presentation">
      <section
        className={styles.drawer}
        role="dialog"
        aria-modal="true"
        aria-label="切换词书"
        onClick={(event) => event.stopPropagation()}
      >
        <header className={styles.header}>
          <h2>切换词书</h2>
          <button
            type="button"
            className={styles.closeBtn}
            aria-label="关闭切换词书"
            onClick={onClose}
          >
            <X size={18} aria-hidden />
          </button>
        </header>

        <div className={styles.tabs} role="tablist" aria-label="词书类型">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "official"}
            className={styles.tab}
            onClick={() => setTab("official")}
          >
            官方词书 <span>{officialBooks.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "custom"}
            className={styles.tab}
            onClick={() => setTab("custom")}
          >
            自定义 <span>{customBooks.length}</span>
          </button>
        </div>

        <label className={styles.search}>
          <Search size={15} aria-hidden />
          <input
            aria-label="搜索词书或难度"
            placeholder="搜索词书或等级（如 雅思、Lv.6、C1）"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>

        <div className={styles.grid}>
          {visibleBooks.map((book) => {
            const meta = officialBookMeta(book.id);
            const active = progress.activeWordbook === book.id;
            const total = Math.max(bookTotalCount(book.id, progress), getBookStats(progress, book.id, membership).wordCount);
            const deckSummary = summarizeBookWithDeck(book.id, total, deckSettings, membership);
            const stats = getBookStats(progress, book.id, membership);
            return (
              <button
                key={book.id}
                type="button"
                className={`${styles.card} ${active ? styles.cardActive : ""}`}
                onClick={() => {
                  setActiveWordbook(book.id);
                  onClose();
                }}
              >
                <div className={styles.coverWrap}>
                  <BookCover3D
                    bookId={book.id}
                    name={book.name}
                    tint={book.tint}
                    wordCount={total}
                    mark={book.mark}
                    size="sm"
                  />
                  {active && (
                    <span className={styles.checkBadge} aria-label="当前词书">
                      <Check size={12} strokeWidth={3} />
                    </span>
                  )}
                </div>
                <strong className={styles.name}>{book.name}</strong>
                {meta && (
                  <span className={styles.diffRow}>
                    Lv.{meta.level} · {meta.cefr} · {"★".repeat(meta.stars)}
                  </span>
                )}
                <small className={styles.count}>
                  {deckSummary.skippedEasy > 0
                    ? `精简 ${formatCount(deckSummary.effective)} 核心词（已滤${floorShortLabel(deckSummary.effectiveFloor)}）`
                    : `${formatCount(total)} 词 · ${stats.pending ? "进度待载" : `已学 ${stats.percent}%`}`}
                </small>
                <div className={styles.bar}>
                  <span style={{ width: `${stats.percent}%` }} />
                </div>
              </button>
            );
          })}
          {visibleBooks.length === 0 && (
            <div className={styles.empty}>
              {tab === "custom" ? (
                <>
                  <p>还没有自建词书</p>
                  <Link href="/wordbooks/import" className="button button-soft" onClick={onClose}>
                    导入 CSV 或文章建书
                  </Link>
                </>
              ) : (
                <p>没有匹配的词书，换个关键词试试。</p>
              )}
            </div>
          )}
        </div>

        <footer className={styles.footer}>
          <Link href="/wordbooks" className="button button-soft" onClick={onClose}>
            管理与精简全部词书
          </Link>
          <Link href="/study" className="button button-primary" onClick={onClose}>
            开始学习 <ArrowRight size={14} aria-hidden />
          </Link>
        </footer>
      </section>
    </div>
  );
}
