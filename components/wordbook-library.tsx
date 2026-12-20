"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { bookPair, type BookPair } from "@/lib/book-difference";
import { bookProgressDisplay } from "@/lib/book-coverage";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Compass,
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
  ORDER_MODE_OPTIONS,
  reshuffleStudyDeck,
  saveStudyDeckSettings,
  type EasyWordFloor,
} from "@/lib/study-deck";
import { useStudyDeckSettings } from "@/lib/use-study-deck";
import { getBookStats } from "@/lib/study-engine";
import { bookStudyLinks } from "@/lib/study-insights";
import { setActiveWordbook, useStoredProgress } from "@/lib/study-progress";
import { BookComparison } from "./book-comparison";
import { BookCover3D } from "./book-cover-3d";
import shelf from "./wordbook-shelf.module.css";
import deckStyles from "./study-deck-controls.module.css";

const filters = ["全部", "中学筑基", "大学考级", "考研深造", "出国留学", "我的自建", "已归档"] as const;

export function LinkedWordbookLibrary() {
  const params = useSearchParams();
  const pair = bookPair(params.get("from"), params.get("to"));
  return <WordbookLibrary key={pair ? pair.source + ":" + pair.target : "library"} linkedPair={pair} />;
}

export function WordbookLibrary({ linkedPair }: { linkedPair?: BookPair | null }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string>("全部");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shuffleNotice, setShuffleNotice] = useState("");
  const progress = useStoredProgress();
  const deckSettings = useStudyDeckSettings();
  const [compare, setCompare] = useState(Boolean(linkedPair));
  const membership = useBookMembership(true);
  const studyLink = bookStudyLinks(progress, new Date(), { settings: deckSettings, membership: membership.index });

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

  function renderCard(book: Wordbook) {
    const archived = progress.bookMetadata?.[book.id]?.archived === true;
    const active = !archived && progress.activeWordbook === book.id;
    const meta = officialBookMeta(book.id);
    const stats = getBookStats(progress, book.id, membership.index, deckSettings);
    const display = bookProgressDisplay(stats.learned, stats.effective);
    const action = studyLink(book, stats);
    const checking = meta && !membership.index && !membership.error;
    const detail = `/wordbooks/${book.id}`;
    return (
      <article className={`library-card ${shelf.card} ${active ? "selected" : ""}`} key={book.id}>
        <Link
          href={detail}
          className={shelf.cover}
          prefetch={false}
          aria-label={archived ? "查看与恢复" : `查看词表与单元 · ${book.name}`}
        >
          <BookCover3D bookId={book.id} name={book.name} tint={book.tint}
            wordCount={stats.wordCount} mark={book.mark} size="sm" />
        </Link>
        <div className={shelf.copy}>
          <div className={shelf.title}>
            <h3><Link prefetch={false} href={detail}>{book.name}</Link></h3>
            {meta && <span>Lv.{meta.level} · {meta.cefr}</span>}
          </div>
          <p>
            <b>{formatCount(stats.effective)} 词</b>
            <span>{stats.pending ? "进度待加载" : `已学 ${formatCount(stats.learned)} · ${display.label}`}</span>
          </p>
          <div className="progress-track"><span style={{ width: display.width }} /></div>
          {(stats.skippedEasy > 0 || stats.manuallyExcluded > 0) && (
            <small>
              {stats.skippedEasy > 0 && `已自动精简 ${formatCount(stats.skippedEasy)} 词`}
              {stats.skippedEasy > 0 && stats.manuallyExcluded > 0 && " · "}
              {stats.manuallyExcluded > 0 && `已移出 ${formatCount(stats.manuallyExcluded)} 词`}
            </small>
          )}
          <div className={shelf.actions}>
            {archived || !stats.effective ? (
              <Link href={detail}>{archived ? "查看与恢复" : "查看词表与设置"} <ArrowRight size={14} /></Link>
            ) : (
              <>
                <button type="button" disabled={active} onClick={() => setActiveWordbook(book.id)}>
                  {active ? "当前正在学" : "设为当前词书"}
                </button>
                {checking ? <button type="button" disabled>核对中…</button>
                  : action.href === "/wordbooks" ? <Link href={detail}>查看词表</Link>
                  : <Link href={action.href} prefetch={false} onClick={() => setActiveWordbook(book.id)}>
                      {action.href === "/study" ? "开始学习" : action.label}<ArrowRight size={14} aria-hidden />
                    </Link>}
              </>
            )}
          </div>
        </div>
      </article>
    );
  }

  const totalBooksCount = catalogBooks(progress).filter((book) => bookTotalCount(book.id, progress) > 0).length;

  return (
    <div className="library-page">
      <header className={shelf.head}>
        <div>
          <h1>精选阶段词书</h1>
          <span>{totalBooksCount} 本可用词书</span>
        </div>
        <Link href="/vocab-test" aria-label="2 分钟测词汇量"><Compass size={16} />测词</Link>
        <Link href="/wordbooks/import" aria-label="导入自建词表"><Upload size={16} />导入</Link>
      </header>

      <section className={shelf.toolbar} aria-label="查找词书">
        <label className={shelf.search}>
          <Search size={16} aria-hidden />
          <input aria-label="搜索词书" value={query} onChange={(event) => setQuery(event.target.value)}
            type="search" placeholder="搜索词书或等级" />
        </label>
        <select aria-label="词书阶段分类" value={filter} onChange={(event) => setFilter(event.target.value)}>
          {filters.map((item) => <option key={item} value={item}>{item === "全部" ? "全部阶段" : item}</option>)}
        </select>
        <button type="button" aria-expanded={settingsOpen} aria-controls="deck-settings"
          onClick={() => setSettingsOpen(value => !value)}>
          <SlidersHorizontal size={15} aria-hidden />背诵设置
        </button>
      </section>

      <div hidden={!settingsOpen} id="deck-settings">
        <section className={deckStyles.panel} aria-label="全局基础词精简与乱序设置">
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
                setShuffleNotice("已重新洗牌，下轮按新顺序出题。");
              }}
            >
              <Shuffle size={14} aria-hidden />
              重新洗牌
            </button>
          </div>
          <p className={deckStyles.hint}>
            设置对全部词书生效。自动精简会跳过低等级新词，已经学过的词仍会按时复习。
            {shuffleNotice && <span role="status"> {shuffleNotice}</span>}
          </p>
        </section>
      </div>

      <BookComparison open={compare} onToggle={() => setCompare(value => !value)} membership={membership} progress={progress} linkedPair={linkedPair} />

      {officialByStage.map((stage) => (
        <section className={shelf.stage} key={stage.id} aria-labelledby={`stage-${stage.id}`}>
          <div className={shelf.stageHead}>
            <h2 id={`stage-${stage.id}`}>{stage.label}</h2>
            <p>{stage.description}</p>
          </div>
          <div className={shelf.grid}>
            {stage.books.map(renderCard)}
          </div>
        </section>
      ))}

      {customBooks.length > 0 && (
        <section className={shelf.stage} aria-labelledby="stage-custom">
          <div className={shelf.stageHead}>
            <h2 id="stage-custom">{filter === "已归档" ? "已归档的自建词书" : "我的自建词书"}</h2>
            <p>导入的专属词表，可随时编辑、导出或归档</p>
          </div>
          <div className={shelf.grid}>
            {customBooks.map(renderCard)}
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
                ? "点击右上角“导入”可上传 CSV 或 TSV 词表。"
                : "试试更短的关键词，或切换上方阶段分类。"}
            </span>
          </div>
        </div>
      )}

      <div className="local-note">
        <BookOpen size={15} />
        <span>
          官方词书采用 ECDICT、Tatoeba 语料和词舟编写的双语例句。
          <a className="text-link" href="/wordbooks/credits.txt">来源与许可</a>
          {" · "}<Link href="/account#offline" className="text-link">离线包管理</Link>
        </span>
      </div>
    </div>
  );
}
