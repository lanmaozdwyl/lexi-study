"use client";

import Link from "next/link";
import { StarterShelf } from "./starter-shelf";
import { OfflineBooks } from "./offline-books";
import { useMemo, useState } from "react";
import { Bookmark, BookOpen, Check, Download, Search, SlidersHorizontal, Upload } from "lucide-react";
import { formatCount } from "@/lib/study-data";
import { catalogBooks } from "@/lib/study-catalog";
import { getBookStats } from "@/lib/study-engine";
import { setActiveWordbook, useStoredProgress } from "@/lib/study-progress";

const filters = ["全部", "基础", "考试", "留学", "自定义", "已归档"];

export function WordbookLibrary() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("全部");
  const progress = useStoredProgress();
  const books = useMemo(() => catalogBooks(progress, true).filter((book) => {
    const archived = progress.bookMetadata?.[book.id]?.archived === true;
    if ((filter === "已归档") !== archived) return false;
    const matchesQuery = (book.name + book.subtitle).toLowerCase().includes(query.toLowerCase());
    const matchesFilter = filter === "全部" || filter === "已归档" || book.category === filter;
    return matchesQuery && matchesFilter;
  }), [query, filter, progress]);

  function chooseBook(id: string) {
    setActiveWordbook(id);
  }

  return (
    <div className="library-page">
      <section className="page-intro-row">
        <div><span className="section-kicker">词汇管理</span><h1>我的词书</h1><p className="page-lede">选择一本词书开始积累，也可以搜索你想学的主题。</p></div>
        <div className="library-head-actions">
          <Link href="/collection" className="button button-soft"><Bookmark size={16} />生词本</Link>
          <Link href="/wordbooks/import#starter-wordbooks" className="button button-quiet"><Download size={16} />下载原创词书</Link><Link href="/wordbooks/import" className="button button-primary"><Upload size={16} />导入词书</Link><div className="library-total"><BookOpen size={18} /><span><strong>{catalogBooks(progress).filter((book) => book.wordIds.length > 0).length}</strong> 本可用词书</span></div></div>
      </section>
      <StarterShelf />
      <OfflineBooks />
      <section className="library-toolbar">
        <label className="library-search"><Search size={17} /><input aria-label="搜索词书" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索词书名称或主题" /></label>
        <div className="filter-label"><SlidersHorizontal size={15} />分类</div>
        <div className="filter-tabs" role="tablist" aria-label="词书分类">
          {filters.map((item) => <button className={filter === item ? "filter-tab selected" : "filter-tab"} type="button" role="tab" aria-selected={filter === item} onClick={() => setFilter(item)} key={item}>{item}</button>)}
        </div>
      </section>
      <div className="library-grid">
        {books.map((book) => {
          const archived = progress.bookMetadata?.[book.id]?.archived === true;
          const active = !archived && progress.activeWordbook === book.id;
          const { percent, learned, wordCount } = getBookStats(progress, book.id);
          return (
            <article className={active ? "library-card selected" : "library-card"} key={book.id}>
              <div className={"library-cover " + book.tint}><span>词舟 · 词汇学习</span><strong>{book.mark}</strong><small>{book.subtitle}</small><i /></div>
              <div className="library-card-body">
                <div className="library-card-head"><div><span className="category-label">{book.category}</span><h2><Link href={`/wordbooks/${book.id}`}>{book.name}</Link></h2></div>{active && <span className="selected-check"><Check size={14} /></span>}</div>
                <p className="library-count">{formatCount(wordCount)} 个词 <span>·</span> 已学 {formatCount(learned)}</p>
                <div className="progress-track"><span style={{ width: percent + "%" }} /></div>
                <div className="library-card-foot"><span>{archived ? "进度已保留" : `${percent}% 完成`}</span>{!archived && <button className={active ? "book-select active" : "book-select"} type="button" disabled={!wordCount} onClick={() => chooseBook(book.id)}>{!wordCount ? "即将开放" : active ? "当前词书" : "设为当前"}</button>}</div>
                <Link href={`/wordbooks/${book.id}`} className="library-start">{archived ? "查看与恢复 →" : "查看词条与管理 →"}</Link>
              </div>
            </article>
          );
        })}
        {books.length === 0 && <div className="empty-search"><Search size={20} /><strong>{filter === "已归档" ? "暂时没有归档词书" : "没有找到匹配的词书"}</strong><span>试试更短的关键词，或切换分类。</span></div>}
      </div>
      <div className="local-note"><BookOpen size={15} /><span>内置 8 个体验词条。你可以导入自己的 CSV / TSV 词表，自定义词书会参与学习、错题和到期复习。</span></div>
    </div>
  );
}
