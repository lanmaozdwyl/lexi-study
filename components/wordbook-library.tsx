"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { bookPair, type BookPair } from "@/lib/book-difference";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  Compass,
  FileText,
  Filter,
  Search,
  Shuffle,
  SlidersHorizontal,
  Upload,
} from "lucide-react";
import { OFFICIAL_STAGES, isOfficialBookId, officialBookMeta } from "@/lib/official-catalog";
import { useBookMembership } from "@/lib/use-book-membership";
import { formatCount, type Wordbook } from "@/lib/study-data";
import { bookTotalCount, catalogBooks } from "@/lib/study-catalog";
import {
  EASY_FLOOR_OPTIONS,
  floorShortLabel,
  ORDER_MODE_OPTIONS,
  reshuffleStudyDeck,
  saveStudyDeckSettings,
  summarizeBookWithDeck,
  type EasyWordFloor,
} from "@/lib/study-deck";
import { useStudyDeckSettings } from "@/lib/use-study-deck";
import { getBookStats } from "@/lib/study-engine";
import { setActiveWordbook, useStoredProgress } from "@/lib/study-progress";
import { BookComparison } from "./book-comparison";
import { BookCover3D } from "./book-cover-3d";
import deckStyles from "./study-deck-controls.module.css";

const filters = ["全部", "中学筑基", "大学考级", "考研深造", "出国留学", "我的自建", "已归档"] as const;

function libraryGridClass(count: number) {
  if (count === 1) return "library-grid library-grid-single";
  if (count === 2) return "library-grid library-grid-two";
  return "library-grid";
}

export function LinkedWordbookLibrary() {
  const params = useSearchParams();
  const pair = bookPair(params.get("from"), params.get("to"));
  return <WordbookLibrary key={pair ? pair.source + ":" + pair.target : "library"} linkedPair={pair} />;
}

export function WordbookLibrary({ linkedPair }: { linkedPair?: BookPair | null }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string>("全部");
  const [shuffleNotice, setShuffleNotice] = useState("");
  const progress = useStoredProgress();
  const deckSettings = useStudyDeckSettings();
  const [compare, setCompare] = useState(Boolean(linkedPair));
  const membership = useBookMembership(true);

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalogBooks(progress, true).filter((book) => {
      const archived = progress.bookMetadata?.[book.id]?.archived === true;
      if ((filter === "已归档") !== archived) return false;
      const meta = officialBookMeta(book.id);
      const matchesQuery =
        !q ||
        (
          book.name +
          " " +
          book.subtitle +
          " " +
          book.category +
          (meta ? ` lv.${meta.level} ${meta.cefr} ${meta.difficultyLabel}` : "")
        )
          .toLowerCase()
          .includes(q);
      const matchesFilter =
        filter === "全部" ||
        filter === "已归档" ||
        (filter === "我的自建" ? !isOfficialBookId(book.id) : book.category === filter);
      return matchesQuery && matchesFilter;
    });
  }, [query, filter, progress]);

  const officialByStage = useMemo(() => {
    return OFFICIAL_STAGES.map((stage) => ({
      ...stage,
      books: filteredBooks.filter((b) => isOfficialBookId(b.id) && officialBookMeta(b.id)?.stage === stage.id),
    })).filter((g) => g.books.length > 0);
  }, [filteredBooks]);

  const customBooks = useMemo(
    () => filteredBooks.filter((b) => !isOfficialBookId(b.id)),
    [filteredBooks],
  );

  function chooseBook(id: string) {
    setActiveWordbook(id);
  }

  function renderCard(book: Wordbook, featured = false) {
    const archived = progress.bookMetadata?.[book.id]?.archived === true;
    const active = !archived && progress.activeWordbook === book.id;
    const meta = officialBookMeta(book.id);
    const { percent, learned, wordCount, pending } = getBookStats(progress, book.id, membership.index);
    const total = Math.max(wordCount, bookTotalCount(book.id, progress));
    const deckSummary = summarizeBookWithDeck(book.id, total, deckSettings, membership.index);
    const cardClass = [
      "library-card",
      active ? "selected" : "",
      featured ? "library-card-featured" : "",
    ].filter(Boolean).join(" ");
    return (
      <article className={cardClass} key={book.id}>
        <div className={deckStyles.coverSlot}>
          <BookCover3D
            bookId={book.id}
            name={book.name}
            tint={book.tint}
            wordCount={total}
            mark={book.mark}
            size="md"
          />
        </div>
        <div className="library-card-body">
          <div className="library-card-head">
            <div>
              {meta && (
                <div className={deckStyles.diffBadgeRow}>
                  <span className={deckStyles.diffBadge}>
                    Lv.{meta.level} · {meta.cefr} · {"★".repeat(meta.stars)}
                  </span>
                </div>
              )}
              <span className="category-label">{book.category}</span>
              <h2><Link prefetch={false} href={`/wordbooks/${book.id}`}>{book.name}</Link></h2>
            </div>
            {active && <span className="selected-check" aria-label="当前词书"><Check size={14} /></span>}
          </div>
          <p className="library-count">
            {deckSummary.skippedEasy > 0 ? (
              <>
                <strong>{formatCount(deckSummary.effective)}</strong> 进阶词（原 {formatCount(total)}）
              </>
            ) : (
              <>{formatCount(total)} 词</>
            )}{" "}
            <span>·</span> {pending ? "进度待加载" : "已学 " + formatCount(learned)}
            {meta ? <><span>·</span> {formatCount(meta.exampleCount)} 词配例句</> : null}
          </p>
          {deckSummary.skippedEasy > 0 && (
            <p className={deckStyles.prunedHint}>
              已自动精简 {formatCount(deckSummary.skippedEasy)} 个{floorShortLabel(deckSummary.effectiveFloor)}基础词
            </p>
          )}
          <div className="progress-track"><span style={{ width: percent + "%" }} /></div>
          <div className="library-card-foot">
            <span>{archived ? "进度已保留" : pending ? "—" : `${percent}% 已学`}</span>
            {!archived && (
              <button
                className={active ? "book-select active" : "book-select"}
                type="button"
                disabled={!total}
                onClick={() => chooseBook(book.id)}
              >
                {active ? "当前正在学" : "设为当前词书"}
              </button>
            )}
          </div>
          <div className="library-card-links">
            <Link prefetch={false} href={`/wordbooks/${book.id}`} className="library-start">
              {archived ? "查看与恢复 →" : "查看词表与单元 →"}
            </Link>
            {!archived && (
              <Link
                href="/study"
                prefetch={false}
                className="library-study-go"
                onClick={() => chooseBook(book.id)}
              >
                开始学习<ArrowRight size={13} aria-hidden />
              </Link>
            )}
          </div>
        </div>
      </article>
    );
  }

  const totalBooksCount = catalogBooks(progress).filter((book) => bookTotalCount(book.id, progress) > 0).length;

  return (
    <div className="library-page">
      <section className="page-intro-row">
        <div>
          <span className="section-kicker">分级乱序词库</span>
          <h1>精选阶段词书</h1>
          <p className="page-lede">覆盖 Lv.1 中考至 Lv.8 GRE 全阶段，支持自动精简低阶简单词与分层乱序背诵。</p>
        </div>
        <div className="library-head-actions">
          <Link href="/vocab-test" className="button button-soft"><Compass size={16} />2 分钟测词汇量</Link>
          <Link href="/collection" className="button button-quiet"><Bookmark size={16} />生词本</Link>
          <Link href="/wordbooks/import?mode=text" className="button button-soft"><FileText size={16} />文章/词单建书</Link>
          <Link href="/wordbooks/import" className="button button-quiet"><Upload size={16} />导入自建词表</Link>
          <div className="library-total">
            <BookOpen size={18} />
            <span><strong>{totalBooksCount}</strong> 本可用词书</span>
          </div>
        </div>
      </section>

      <section className={deckStyles.panel} aria-label="全局基础词精简与乱序设置">
        <div className={deckStyles.row}>
          <div className={deckStyles.titleGroup}>
            <Filter size={15} aria-hidden />
            <span>基础词精简与乱序背诵策略</span>
          </div>
          <div className={deckStyles.controls}>
            <div className={deckStyles.segmented} role="group" aria-label="全局背诵顺序">
              {ORDER_MODE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={deckStyles.segBtn}
                  aria-pressed={deckSettings.orderMode === opt.id}
                  onClick={() => saveStudyDeckSettings({ orderMode: opt.id })}
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>
            <select
              aria-label="跳过简单词等级"
              className={deckStyles.select}
              value={deckSettings.skipFloor}
              onChange={(event) => saveStudyDeckSettings({ skipFloor: event.target.value as EasyWordFloor })}
            >
              {EASY_FLOOR_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
            <button
              type="button"
              className="button button-soft"
              onClick={() => {
                reshuffleStudyDeck();
                setShuffleNotice("已重新生成全书乱序种子，进入学习页即按新顺序出题。");
              }}
            >
              <Shuffle size={14} aria-hidden />
              重新洗牌
            </button>
          </div>
        </div>
        <p className={deckStyles.hint}>
          默认开启「分级乱序 + 自动精简简单词」：进阶词书自动滤除明显偏低阶的基础词（如雅思去中高考、GRE 去四级及以下），同时按「基础 → 进阶 → 高阶」分层打乱背诵。已学到期复习词永不被自动隐藏。
          {shuffleNotice ? ` · ${shuffleNotice}` : ""}
        </p>
      </section>

      <BookComparison open={compare} onToggle={() => setCompare(value => !value)} membership={membership} progress={progress} linkedPair={linkedPair} />

      <section className="library-toolbar">
        <label className="library-search">
          <Search size={17} />
          <input
            aria-label="搜索词书"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索阶段、考试或难度等级（如 四级、雅思、Lv.6、C1）"
          />
        </label>
        <div className="filter-label"><SlidersHorizontal size={15} />阶段</div>
        <div className="filter-tabs" role="tablist" aria-label="词书阶段分类">
          {filters.map((item) => (
            <button
              className={filter === item ? "filter-tab selected" : "filter-tab"}
              type="button"
              role="tab"
              aria-selected={filter === item}
              onClick={() => setFilter(item)}
              key={item}
            >
              {item}
            </button>
          ))}
        </div>
      </section>

      {officialByStage.map((stage) => (
        <section className="stage-section" key={stage.id} aria-labelledby={`stage-${stage.id}`}>
          <div className="stage-head">
            <h2 id={`stage-${stage.id}`}>{stage.label}</h2>
            <p>{stage.description}</p>
          </div>
          <div className={libraryGridClass(stage.books.length)}>
            {stage.books.map((book) => renderCard(book, stage.books.length === 1))}
          </div>
        </section>
      ))}

      {customBooks.length > 0 && (
        <section className="stage-section" aria-labelledby="stage-custom">
          <div className="stage-head">
            <h2 id="stage-custom">{filter === "已归档" ? "已归档的自建词书" : "我的自建词书"}</h2>
            <p>导入的专属词表，可随时编辑、导出或归档</p>
          </div>
          <div className={libraryGridClass(customBooks.length)}>
            {customBooks.map((book) => renderCard(book, customBooks.length === 1))}
          </div>
        </section>
      )}

      {filteredBooks.length === 0 && (
        <div className="library-grid">
          <div className="empty-search">
            <Search size={20} />
            <strong>
              {filter === "已归档"
                ? "暂时没有归档词书"
                : filter === "我的自建"
                  ? "还没有自建词书"
                  : "没有找到匹配的词书"}
            </strong>
            <span>
              {filter === "我的自建"
                ? "点击右上角“导入自建词表”可上传 CSV 或 TSV 词表。"
                : "试试更短的关键词，或切换上方阶段标签。"}
            </span>
          </div>
        </div>
      )}

      <div className="local-note">
        <BookOpen size={15} />
        <span>
          官方分阶段词库基于开源 ECDICT (MIT) 与 Tatoeba (CC0) 公开例句语料汇编；需在弱网环境下离线练习，可前往
          <Link href="/account#offline" className="text-link"> 账号页离线包管理 </Link>
          提前缓存。
        </span>
      </div>
    </div>
  );
}
