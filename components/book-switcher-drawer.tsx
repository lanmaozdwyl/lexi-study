"use client";

import Link from "next/link";
import { useMemo, useState, type KeyboardEvent } from "react";
import { ArrowRight, Check, Search, X } from "lucide-react";
import { bookProgressDisplay, type BookMembership } from "@/lib/book-coverage";
import { isOfficialBookId, officialBookMeta } from "@/lib/official-catalog";
import { catalogBooks } from "@/lib/study-catalog";
import { formatCount } from "@/lib/study-data";
import type { StudyDeckSettings } from "@/lib/study-deck";
import { getBookStats, type StudyProgress } from "@/lib/study-engine";
import { setActiveWordbook } from "@/lib/study-progress";
import { BookCover3D } from "./book-cover-3d";
import { useMotionDialog } from "./use-motion-dialog";
import styles from "./book-switcher-drawer.module.css";

type Props = {
  open: boolean;
  action?: { href: string; label: string };
  onClose: () => void;
  progress: StudyProgress;
  deckSettings: StudyDeckSettings;
  membership?: BookMembership;
  initialTab?: "official" | "custom";
};

export function BookSwitcherDrawer(props: Props) {
  return props.open ? <DrawerContent {...props} /> : null;
}

function DrawerContent({
  onClose,
  action,
  progress,
  deckSettings,
  membership,
  initialTab = "official",
}: Props) {
  const [tab, setTab] = useState<"official" | "custom">(initialTab);
  const [query, setQuery] = useState("");
  const { dialogProps, dismiss } = useMotionDialog(true, onClose);

  function selectTab(next: typeof tab) {
    if (next !== tab) setQuery("");
    setTab(next);
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const first = event.key === "Home" || (event.key !== "End" && tab === "custom");
    selectTab(first ? "official" : "custom");
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[first ? 0 : 1].focus();
  }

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

  return (
    <dialog {...dialogProps} className={styles.drawer} aria-modal="true" aria-label="切换词书">
      <header className={styles.header}>
        <h2>切换词书</h2>
        <button
          type="button"
          className={styles.closeBtn}
          aria-label="关闭切换词书"
          onClick={dismiss}
        >
          <X size={18} aria-hidden />
        </button>
      </header>

      <div className={styles.tabs} role="tablist" aria-label="词书类型" onKeyDown={onTabKeyDown}>
        <button
          type="button"
          role="tab"
          id="book-switch-official"
          aria-controls="book-switch-list"
          aria-selected={tab === "official"}
          className={styles.tab}
          tabIndex={tab === "official" ? 0 : -1}
          onClick={() => selectTab("official")}
        >
          官方词书 <span>{officialBooks.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          id="book-switch-custom"
          aria-controls="book-switch-list"
          aria-selected={tab === "custom"}
          className={styles.tab}
          tabIndex={tab === "custom" ? 0 : -1}
          onClick={() => selectTab("custom")}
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

      <div key={tab} id="book-switch-list" role="tabpanel" aria-labelledby={"book-switch-" + tab} className={styles.grid}>
        {visibleBooks.map((book) => {
          const meta = officialBookMeta(book.id);
          const active = progress.activeWordbook === book.id;
          const stats = getBookStats(progress, book.id, membership, deckSettings);
          const display = bookProgressDisplay(stats.learned, stats.effective);
          return (
            <button
              key={book.id}
              type="button"
              aria-current={active ? "true" : undefined}
              className={`${styles.card} ${active ? styles.cardActive : ""}`}
              onClick={() => {
                if (!active) setActiveWordbook(book.id);
                dismiss();
              }}
            >
              <div className={styles.coverWrap}>
                <BookCover3D
                  bookId={book.id}
                  name={book.name}
                  tint={book.tint}
                  wordCount={stats.wordCount}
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
                <span>{stats.effective < stats.wordCount ? "精简后 " : ""}{formatCount(stats.effective)} 词</span>
                <span>{stats.pending ? "进度待载" : `已学 ${display.label}`}</span>
              </small>
              <div className={styles.bar}>
                <span style={{ width: display.width }} />
              </div>
            </button>
          );
        })}
        {visibleBooks.length === 0 && (
          <div className={styles.empty}>
            {tab === "custom" && !customBooks.length ? (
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
        {action && action.href !== "/wordbooks" && (
          <Link href={action.href} className="button button-primary" onClick={onClose}>
            {action.href === "/study" ? "开始学习" : action.label} <ArrowRight size={14} aria-hidden />
          </Link>
        )}
      </footer>
    </dialog>
  );
}
