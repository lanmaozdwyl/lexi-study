import Link from "next/link";
import { useId, useState } from "react";
import { ArrowRight, ArrowUpRight, ChevronDown, ChevronRight } from "lucide-react";
import type { BookMasteryEntry } from "@/lib/book-mastery";
import { bookProgressDisplay } from "@/lib/book-coverage";
import { useOfficialBook } from "@/lib/official-books-client";
import type { WordItem } from "@/lib/study-data";
import { familiarityLabels, type Familiarity } from "@/lib/word-collection";
import statsStyles from "../study-stats.module.css";
import styles from "./book-mastery.module.css";
import { MasteryWordList } from "./mastery-word-list";

type CategoryKey = "mistaken" | "due" | "unseen" | "favorite" | "learned";

const CATEGORIES: ReadonlyArray<{ key: CategoryKey; label: string; empty: string }> = [
  { key: "mistaken", label: "待巩固", empty: "这本书当前没有待巩固错题。" },
  { key: "due", label: "已到期", empty: "这本书当前没有已到期词条。" },
  { key: "unseen", label: "未学", empty: "这本书的词条都已经学过啦。" },
  { key: "favorite", label: "已收藏", empty: "这本书还没有收藏词条。" },
  { key: "learned", label: "已学", empty: "这本书还没有学习记录。" },
];

const FAMILIARITY_ORDER: readonly Familiarity[] = ["known", "unsure", "unknown", "unmarked"];

function defaultCategory(book: BookMasteryEntry): CategoryKey {
  if (book.mistakenIds.length) return "mistaken";
  if (book.dueIds.length) return "due";
  if (book.unseenIds.length) return "unseen";
  if (book.favoriteIds.length) return "favorite";
  if (book.learnedIds.length) return "learned";
  return "mistaken";
}

export function BookMasteryList({
  books,
  words,
}: {
  books: BookMasteryEntry[];
  words: ReadonlyMap<string, WordItem>;
}) {
  return (
    <div>
      {books.map((book) => (
        <BookMasteryItem key={book.id} book={book} words={words} />
      ))}
    </div>
  );
}

function BookMasteryItem({
  book,
  words,
}: {
  book: BookMasteryEntry;
  words: ReadonlyMap<string, WordItem>;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <section className={statsStyles.bookItem} aria-label={book.name}>
      <div className={statsStyles.bookHeader}>
        <Link className={statsStyles.book} href={"/wordbooks/" + book.id} prefetch={false}>
          <strong>
            {book.name}
            {book.active && <small>当前</small>}
          </strong>
          <span>
            已学 {book.learnedIds.length} / {book.total}
          </span>
          <div className="progress-track">
            <span style={{ width: bookProgressDisplay(book.learnedIds.length, book.total).width }} />
          </div>
          <span>到期 {book.dueIds.length} 词</span>
          <ChevronRight size={15} aria-hidden />
        </Link>
        <button
          type="button"
          className={statsStyles.masteryToggle}
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={(open ? "收起明细 · " : "掌握度明细 · ") + book.name}
          onClick={() => setOpen((current) => !current)}
        >
          <span>{open ? "收起明细" : "掌握度明细"}</span>
          <ChevronDown size={15} aria-hidden />
        </button>
      </div>
      <div id={panelId} hidden={!open} className={styles.panelWrap}>
        {open && <BookMasteryDetails book={book} words={words} />}
      </div>
    </section>
  );
}

function BookMasteryDetails({
  book,
  words,
}: {
  book: BookMasteryEntry;
  words: ReadonlyMap<string, WordItem>;
}) {
  const [activeTab, setActiveTab] = useState<CategoryKey>(() => defaultCategory(book));
  const details = useOfficialBook(book.id);
  const idPrefix = useId();
  const categoryIds: Record<CategoryKey, string[]> = {
    mistaken: book.mistakenIds,
    due: book.dueIds,
    unseen: book.unseenIds,
    favorite: book.favoriteIds,
    learned: book.learnedIds,
  };
  const selected = CATEGORIES.find((item) => item.key === activeTab) ?? CATEGORIES[0];
  const tabpanelId = `${idPrefix}-panel`;

  return (
    <div className={styles.details}>
      <dl className={styles.metrics} aria-label={book.name + "掌握度概览"}>
        <div>
          <dt>已学</dt>
          <dd>
            {book.learnedIds.length} <small>/ {book.total}</small>
          </dd>
        </div>
        <div>
          <dt>未学</dt>
          <dd>{book.unseenIds.length}</dd>
        </div>
        <div>
          <dt>待巩固</dt>
          <dd>{book.mistakenIds.length}</dd>
        </div>
        <div>
          <dt>已到期</dt>
          <dd>{book.dueIds.length}</dd>
        </div>
        <div>
          <dt>已收藏</dt>
          <dd>{book.favoriteIds.length}</dd>
        </div>
      </dl>

      <div className={styles.familiarityBlock}>
        <div className={styles.familiarityHead}>
          <h3>熟悉程度分布</h3>
          <span>{book.total} 词</span>
        </div>
        <div className={styles.distribution} aria-hidden="true">
          {FAMILIARITY_ORDER.map((rating) => (
            <span key={rating} data-rating={rating} style={{ flex: book.familiarity[rating] }} />
          ))}
        </div>
        <dl className={styles.ratings}>
          {FAMILIARITY_ORDER.map((rating) => (
            <div key={rating} data-rating={rating}>
              <dt>{familiarityLabels[rating]}</dt>
              <dd>{book.familiarity[rating]}</dd>
            </div>
          ))}
        </dl>
      </div>

      <p className={styles.sharedNote}>
        {book.sharedCount > 0
          ? `跨书共用说明：本书有 ${book.sharedCount} 个词条与当前其他在用词书共用同一词条 ID，答题记录、待巩固、已到期与收藏自评会在各书同步计入；同形异义词按词条 ID 独立区分。`
          : "跨书共用说明：本书词条均按独立词条 ID 统计，未与当前其他在用词书共用；同形异义词互不干扰。"}
      </p>

      <div role="tablist" aria-label={book.name + "词条分类"} className={styles.tabs}>
        {CATEGORIES.map((category) => {
          const isSelected = category.key === selected.key;
          return (
            <button
              key={category.key}
              id={`${idPrefix}-tab-${category.key}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={tabpanelId}
              className={styles.tab}
              onClick={() => setActiveTab(category.key)}
            >
              {category.label}
              <span>{categoryIds[category.key].length}</span>
            </button>
          );
        })}
      </div>

      <div
        id={tabpanelId}
        role="tabpanel"
        aria-labelledby={`${idPrefix}-tab-${selected.key}`}
        className={styles.tabpanel}
      >
        {details.error && <div role="status">词义暂时无法加载。 <button className="button button-quiet" type="button" onClick={details.retry}>重试加载词义</button></div>}
        <MasteryWordList
          key={selected.key}
          bookName={book.name}
          label={selected.label}
          emptyMessage={selected.empty}
          ids={categoryIds[selected.key]}
          words={words}
        />
      </div>

      <div className={styles.actions}>
        <Link href={"/wordbooks/" + book.id} prefetch={false} className={styles.actionLink}>
          查看词书详情
          <ArrowRight size={14} aria-hidden />
        </Link>
        {book.active && (
          <Link
            href={book.dueIds.length ? "/study?mode=review" : "/study"}
            prefetch={false}
            className={styles.actionPrimary}
          >
            {book.dueIds.length ? "复习本书到期词" : "继续本书学习"}
            <ArrowRight size={14} aria-hidden />
          </Link>
        )}
        <Link href={`/practice?scope=all&book=${book.id}`} prefetch={false} className={styles.actionLink}>
          本书专项练习
          <ArrowUpRight size={14} aria-hidden />
        </Link>
        {book.mistakenIds.length > 0 && (
          <Link href={`/practice?scope=mistaken&book=${book.id}`} prefetch={false} className={styles.actionLink}>
            本书错词专项（{book.mistakenIds.length}）
            <ArrowUpRight size={14} aria-hidden />
          </Link>
        )}
      </div>
    </div>
  );
}
