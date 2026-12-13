"use client";

import Link from "next/link";
import { useState } from "react";
import { Volume2, Archive, ArchiveRestore, ArrowLeft, ArrowRight, BookOpen, Check, Download, Pencil, Search } from "lucide-react";
import { catalogBooks, catalogBookWords } from "@/lib/study-catalog";
import { setActiveWordbook, updateWordbook, useStudyTime, useStoredProgress } from "@/lib/study-progress";
import { useAccountSync } from "@/lib/account-sync";
import { getBookStats } from "@/lib/study-engine";
import styles from "./word-audio/word-detail.module.css";
import { exportWordbookCsv } from "@/lib/book-management";

const wordFilters = ["全部", "未学", "已学", "待巩固", "到期复习"];

export function WordbookDetail({ bookId }: { bookId: string }) {
  const progress = useStoredProgress();
  const sync = useAccountSync();
  const now = useStudyTime();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("全部");
  const [limit, setLimit] = useState(20);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const book = catalogBooks(progress, true).find((book) => book.id === bookId);
  const custom = progress.customBooks?.find((book) => book.id === bookId);
  const archived = progress.bookMetadata?.[bookId]?.archived === true;
  if (sync.phase === "loading") return <div className="empty-state" role="status">正在读取词书…</div>;
  if (!book) return <section className="empty-state"><BookOpen size={24} /><h2>暂时找不到这本词书</h2><p>请确认已登录保存这本词书的账号，或回到词书列表继续浏览。</p><Link href="/wordbooks" className="button button-primary">查看我的词书</Link></section>;
  const stats = getBookStats(progress, bookId);
  const words = catalogBookWords(bookId, progress, true);
  const visible = words.filter((word) => {
    const record = progress.words[word.id];
    const matchesQuery = `${word.word} ${word.meaning} ${word.unit}`.toLowerCase().includes(query.trim().toLowerCase());
    const matchesFilter = filter === "全部" || (filter === "未学" && !record) || (filter === "已学" && !!record) || (filter === "待巩固" && record?.mistaken) || (filter === "到期复习" && record && Date.parse(record.dueAt) <= now);
    return matchesQuery && matchesFilter;
  });
  function edit(update: { name?: string; archived?: boolean }) {
    setError(""); setNotice("");
    try {
      updateWordbook({ bookId, ...update });
      setNotice(update.name !== undefined ? "词书名称已保存，已有学习进度会继续保留。" : update.archived ? "词书已归档，内容和进度已保留，可随时恢复。" : "词书已恢复，可以重新设为当前词书。");
    } catch (error) { setError((error as Error).message); }
  }
  function download() {
    if (!custom || !book) return;
    const url = URL.createObjectURL(new Blob([exportWordbookCsv(custom)], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${book.name.replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setNotice("已生成 CSV 文件，包含例句、解析与完整干扰项，可在导入页重新导入。");
  }
  return <div className="book-detail-page">
    <Link href="/wordbooks" className="back-link"><ArrowLeft size={15} />返回我的词书</Link>
    <section className="panel detail-hero">
      <div className={`detail-cover ${book.tint}`}><span>词舟 · 词汇学习</span><strong>{book.mark}</strong><small>{book.category}</small></div>
      <div className="detail-heading"><span className="section-kicker">{archived ? "已归档 · 进度保留" : custom ? "我的自定义词书" : "内置体验词书"}</span><h1>{book.name}</h1><p>{book.subtitle}</p><div className="detail-summary"><span><strong>{stats.wordCount}</strong> 收录词条</span><span><strong>{stats.learned}</strong> 已经学过</span><span><strong>{stats.percent}%</strong> 学习进度</span></div><div className="progress-track"><span style={{ width: `${stats.percent}%` }} /></div><div className="detail-actions">{!archived && <Link href="/study" className="button button-primary" onClick={() => setActiveWordbook(bookId)}>{progress.activeWordbook === bookId ? "继续学习" : "设为当前并学习"}<ArrowRight size={15} /></Link>}
      {!archived && <Link href={{ pathname: "/practice", query: { scope: "all", book: bookId } }} className="button button-soft">本书专项练习</Link>}
      {custom && <button type="button" className="button button-quiet" onClick={download}><Download size={15} />导出词表</button>}</div></div>
    </section>
    {custom && <section className="detail-management"><div className="detail-source"><span>内容来源</span><p>{custom.source}</p></div><div className="detail-tools"><Link href={`/wordbooks/${bookId}/edit`} className="button button-quiet"><Pencil size={15} />编辑题目与新版本</Link><details className="rename-book"><summary><Pencil size={14} />修改名称</summary><form onSubmit={(event) => { event.preventDefault(); const form = event.currentTarget; const name = String(new FormData(form).get("name")); edit({ name }); form.closest("details")?.removeAttribute("open"); }}><label>词书名称<input key={book.name} name="name" defaultValue={book.name} maxLength={40} required /></label><button className="button button-primary" type="submit">保存名称</button></form></details><button type="button" className="button button-quiet" onClick={() => edit({ archived: !archived })}>{archived ? <><ArchiveRestore size={15} />恢复词书</> : <><Archive size={15} />归档词书</>}</button></div></section>}
    {notice && <p className="auth-notice" role="status">{notice}</p>}{error && <p className="auth-error" role="alert">{error}</p>}
    {archived && <div className="archived-notice"><Archive size={18} /><p>这本词书已从学习安排、搜索和错题复习中移出。历史记录仍保留；恢复后可接着学习。归档内容仍占用词书容量。</p></div>}
    <section className="panel detail-vocabulary"><div className="panel-heading"><div><span className="section-kicker">从认识到记住</span><h2>词条与例句</h2></div><span className="soft-chip">{visible.length} 个匹配</span></div><div className="detail-toolbar"><label className="library-search"><Search size={16} /><input aria-label="搜索本书词条" placeholder="搜索单词、释义或主题" value={query} onChange={(event) => { setQuery(event.target.value); setLimit(20); }} /></label><div className="filter-tabs" role="group" aria-label="按学习状态筛选">{wordFilters.map((value) => <button key={value} type="button" className={filter === value ? "filter-tab selected" : "filter-tab"} aria-pressed={filter === value} onClick={() => { setFilter(value); setLimit(20); }}>{value}</button>)}</div></div>
      <div className="detail-word-list">{visible.slice(0, limit).map((word) => {
        const record = progress.words[word.id];
        return <article className="detail-word" key={word.id}><div className="detail-word-top"><div><h3>{word.word}</h3><span>{[word.phonetic, word.partOfSpeech, word.unit].filter(Boolean).join(" · ")}</span></div><span className={`word-state ${record?.mistaken ? "needs-review" : record ? "seen" : ""}`}>{record?.mistaken ? "待巩固" : record ? "已学" : "未学"}</span></div><strong className="detail-meaning">{word.meaning}</strong><p className="detail-context">{word.context}</p><details className="word-explanation"><summary>查看解析和选项</summary><p>{word.explanation}</p><div className="detail-options">{word.choices.map((choice, index) => <span key={choice} className={index === word.answerIndex ? "correct" : ""}>{String.fromCharCode(65 + index)} · {choice}{index === word.answerIndex && <Check size={13} />}</span>)}</div></details><div className="detail-word-footer"><span>{record ? `练习 ${record.attempts} 次 · 答对 ${record.correct} 次` : "还没有练习记录"}</span>{!archived && <Link className={styles.entryLink} href={`/words/${word.id}?from=${book.id}`} prefetch={false}><Volume2 size={15} aria-hidden />单词详情</Link>}{!archived && <Link href={`/study/${word.id}`} className="text-link">{record?.mistaken ? "巩固这个词" : "单词练习"}<ArrowRight size={13} /></Link>}</div></article>;
      })}</div>
      {!visible.length && <div className="empty-search"><Search size={20} /><strong>没有找到匹配词条</strong><span>换个关键词，或切换学习状态。</span></div>}
      {visible.length > limit && <button type="button" className="button button-soft preview-expand" onClick={() => setLimit(limit + 20)}>再显示 20 个词</button>}
    </section>
  </div>;
}
