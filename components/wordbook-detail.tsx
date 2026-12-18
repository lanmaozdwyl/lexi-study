"use client";

import { wordClassLabel } from "@/lib/learner-gloss";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { Archive, ArchiveRestore, ArrowLeft, ArrowRight, BookOpen, Check, Download, Pencil, RotateCcw, Search, Volume2 } from "lucide-react";
import { isOfficialBookId, officialBookMeta } from "@/lib/official-catalog";
import { useOfficialBook } from "@/lib/official-books-client";
import { bookTotalCount, catalogBooks, catalogBookWords } from "@/lib/study-catalog";
import { formatCount } from "@/lib/study-data";
import { setActiveWordbook, updateWordbook, useStudyTime, useStoredProgress } from "@/lib/study-progress";
import { useAccountSync } from "@/lib/account-sync";
import { getBookStats } from "@/lib/study-engine";
import { exportWordbookCsv } from "@/lib/book-management";
import { bookTopics, filterBookWords, wordStates, type BookFilters } from "@/lib/book-topics";
import { InteractiveSentence } from "./inline-word-lookup";
import { usePracticeOwner } from "./focus-practice/session";
import filters from "./book-topics/filters.module.css";
import styles from "./word-audio/word-detail.module.css";

const batch = 30;
const initial: BookFilters & { limit: number } = { query: "", state: "全部", topic: null, limit: batch };

export function WordbookDetail({ bookId }: { bookId: string }) {
  const sync = useAccountSync();
  const owner = usePracticeOwner();
  if (sync.phase === "loading") return <div className="empty-state" role="status">正在读取词书…</div>;
  if (sync.phase === "expired" || owner !== (sync.account?.id ?? "guest")) {
    return (
      <section className="empty-state">
        <h1>请重新登录</h1>
        <p>登录原账号后可继续查看词书。</p>
        <Link href="/account" prefetch={false} className="button button-primary">前往账号与同步</Link>
      </section>
    );
  }
  return <Book key={owner + ":" + bookId} bookId={bookId} />;
}

function Book({ bookId }: { bookId: string }) {
  const progress = useStoredProgress();
  const now = useStudyTime();
  const bookState = useOfficialBook(isOfficialBookId(bookId) ? bookId : undefined);
  const [selection, setSelection] = useState(initial);
  const { query, state, topic, limit } = selection;
  const search = useRef<HTMLInputElement>(null);
  const filtered = !!query || state !== "全部" || topic !== null;
  function change(update: Partial<BookFilters>) {
    setSelection((current) => ({ ...current, ...update, limit: batch }));
  }
  useLayoutEffect(() => {
    const clear = () => setSelection(initial);
    window.addEventListener("pagehide", clear);
    return () => {
      window.removeEventListener("pagehide", clear);
      clear();
    };
  }, []);

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const book = catalogBooks(progress, true).find((item) => item.id === bookId);
  const custom = progress.customBooks?.find((item) => item.id === bookId);
  const archived = progress.bookMetadata?.[bookId]?.archived === true;
  if (!book) {
    return (
      <section className="empty-state">
        <BookOpen size={24} />
        <h2>暂时找不到这本词书</h2>
        <p>请确认已登录保存这本词书的账号，或回到词书列表继续浏览。</p>
        <Link href="/wordbooks" className="button button-primary">查看分阶段词书</Link>
      </section>
    );
  }

  const meta = officialBookMeta(bookId);
  const stats = getBookStats(progress, bookId);
  const totalWords = Math.max(stats.wordCount, bookTotalCount(bookId, progress));
  const words = catalogBookWords(bookId, progress, true);
  const topics = bookTopics(words);
  const visible = filterBookWords(words, progress.words, now, selection);

  function edit(update: { name?: string; archived?: boolean }) {
    setError("");
    setNotice("");
    try {
      updateWordbook({ bookId, ...update });
      setNotice(
        update.name !== undefined
          ? "词书名称已保存，已有学习进度会继续保留。"
          : update.archived
            ? "词书已归档，内容和进度已保留，可随时恢复。"
            : "词书已恢复，可以重新设为当前词书。",
      );
    } catch (err) {
      setError((err as Error).message);
    }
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

  return (
    <div className="book-detail-page">
      <Link href="/wordbooks" className="back-link"><ArrowLeft size={15} />返回分阶段词书</Link>
      <section className="panel detail-hero">
        <div className={`detail-cover ${book.tint}`}>
          <span>{meta ? `${meta.stageLabel} · ${meta.unitCount} 单元` : "词舟 · 词汇学习"}</span>
          <strong>{book.mark}</strong>
          <small>{book.category}</small>
        </div>
        <div className="detail-heading">
          <span className="section-kicker">
            {archived ? "已归档 · 进度保留" : custom ? "我的自定义词书" : meta?.subtitle ?? "官方阶段词书"}
          </span>
          <h1>{book.name}</h1>
          <p>{book.subtitle}</p>
          <div className="detail-summary">
            <span><strong>{formatCount(totalWords)}</strong> 收录词条</span>
            <span><strong>{stats.pending ? "—" : formatCount(stats.learned)}</strong> 已经学过</span>
            <span><strong>{stats.pending ? "—" : stats.percent + "%"}</strong> 学习进度</span>
          </div>
          <div className="progress-track"><span style={{ width: `${stats.percent}%` }} /></div>
          <div className="detail-actions">
            {!archived && (
              <Link href="/study" className="button button-primary" onClick={() => setActiveWordbook(bookId)}>
                {progress.activeWordbook === bookId ? "继续学习" : "设为当前词书并学习"}
                <ArrowRight size={15} />
              </Link>
            )}
            {!archived && (
              <Link href={{ pathname: "/practice", query: { scope: "all", book: bookId } }} className="button button-soft">
                本书专项练习
              </Link>
            )}
            {!archived && (
              <Link href={`/listen?book=${book.id}`} className="button button-quiet">
                磨耳朵连播
              </Link>
            )}
            {custom && (
              <button type="button" className="button button-quiet" onClick={download}>
                <Download size={15} />导出词表
              </button>
            )}
          </div>
        </div>
      </section>

      {custom && (
        <section className="detail-management">
          <div className="detail-source"><span>内容来源</span><p>{custom.source}</p></div>
          <div className="detail-tools">
            <Link href={`/wordbooks/${bookId}/edit`} className="button button-quiet">
              <Pencil size={15} />编辑题目与新版本
            </Link>
            <details className="rename-book">
              <summary><Pencil size={14} />修改名称</summary>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = event.currentTarget;
                  const name = String(new FormData(form).get("name"));
                  edit({ name });
                  form.closest("details")?.removeAttribute("open");
                }}
              >
                <label>
                  词书名称
                  <input key={book.name} name="name" defaultValue={book.name} maxLength={40} required />
                </label>
                <button className="button button-primary" type="submit">保存名称</button>
              </form>
            </details>
            <button type="button" className="button button-quiet" onClick={() => edit({ archived: !archived })}>
              {archived ? <><ArchiveRestore size={15} />恢复词书</> : <><Archive size={15} />归档词书</>}
            </button>
          </div>
        </section>
      )}

      {notice && <p className="auth-notice" role="status">{notice}</p>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      {archived && (
        <div className="archived-notice">
          <Archive size={18} />
          <p>这本词书已从学习安排、搜索和错题复习中移出。历史记录仍保留；恢复后可接着学习。</p>
        </div>
      )}

      <section className="panel detail-vocabulary" aria-label="词条与例句">
        <div className={`panel-heading ${filters.heading}`}>
          <div>
            <span className="section-kicker">按单元循序积累</span>
            <h2>词条与例句</h2>
          </div>
          <span role="status" className="soft-chip">
            {!words.length && bookState.error ? `全书 ${formatCount(totalWords)} 词` :
              bookState.loading && !words.length ? `正在加载全书 ${formatCount(totalWords)} 词…` : `匹配 ${formatCount(visible.length)} / 全书 ${formatCount(words.length)} 词`}
          </span>
        </div>

        <div className={filters.toolbar}>
          <div className={filters.fields}>
            <label className={`library-search ${filters.search}`}>
              <Search size={16} aria-hidden />
              <input
                ref={search}
                aria-label="搜索本书词条"
                placeholder="搜索单词、释义或单元"
                value={query}
                onChange={(event) => change({ query: event.target.value })}
              />
            </label>
            <label className={filters.topic}>
              <span>单元</span>
              <select
                aria-label="按单元筛选"
                value={topic === null ? "" : "u:" + topic}
                onChange={({ target }) => change({ topic: target.value ? target.value.slice(2) : null })}
              >
                <option value="">全部单元 ({topics.size})</option>
                {Array.from(topics, ([unit, count]) => (
                  <option key={unit} value={"u:" + unit}>{unit || "（未分组）"} · {count} 词</option>
                ))}
              </select>
            </label>
          </div>
          <div className={filters.row}>
            <div className={`filter-tabs ${filters.states}`} role="group" aria-label="按学习状态筛选">
              {wordStates.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={state === value ? "filter-tab selected" : "filter-tab"}
                  aria-pressed={state === value}
                  onClick={() => change({ state: value })}
                >
                  {value}
                </button>
              ))}
            </div>
            {filtered && (
              <button
                type="button"
                className={filters.reset}
                onClick={() => { setSelection(initial); search.current?.focus(); }}
              >
                <RotateCcw size={14} aria-hidden />清除筛选
              </button>
            )}
          </div>
          <p className={filters.note}>
            {topic !== null && <strong>当前单元：{topic || "（未分组）"}。 </strong>}
            筛选只影响下方浏览列表。{custom ? "导出词表仍包含全书词条。" : "今日学习按词书顺序或到期复习推送。"}
          </p>
        </div>

        {bookState.error && !words.length ? (
          <div className="empty-search" role="alert">
            <strong>暂时无法打开《{book.name}》</strong>
            <span>请检查网络连接。已有学习记录会保留。</span>
            <button type="button" className="button button-primary" onClick={bookState.retry}>重试加载词书</button>
          </div>
        ) : bookState.loading && !words.length ? (
          <div className="empty-search" role="status">
            <strong>正在加载《{book.name}》{formatCount(totalWords)} 个词条…</strong>
            <span>千词词表按需静默加载，仅在浏览或开始该词书时获取。</span>
          </div>
        ) : (
          <>
            <div className="detail-word-list">
              {visible.slice(0, limit).map((word) => {
                const record = progress.words[word.id];
                return (
                  <article className="detail-word" key={word.id}>
                    <div className="detail-word-top">
                      <div>
                        <h3>{word.word}</h3>
                        <span>{[word.phonetic, wordClassLabel(word), word.unit].filter(Boolean).join(" · ")}</span>
                      </div>
                      <span className={`word-state ${record?.mistaken ? "needs-review" : record ? "seen" : ""}`}>
                        {record?.mistaken ? "待巩固" : record ? "已学" : "未学"}
                      </span>
                    </div>
                    <strong className="detail-meaning">{word.meaning}</strong>
                    <div className="detail-context">
                      <InteractiveSentence text={word.context} targetWord={word.word} />
                    </div>
                    <details className="word-explanation">
                      <summary>查看解析和选项</summary>
                      <p>{word.explanation}</p>
                      <div className="detail-options">
                        {word.choices.map((choice, index) => (
                          <span key={choice} className={index === word.answerIndex ? "correct" : ""}>
                            {String.fromCharCode(65 + index)} · {choice}
                            {index === word.answerIndex && <Check size={13} />}
                          </span>
                        ))}
                      </div>
                    </details>
                    <div className="detail-word-footer">
                      <span>{record ? `练习 ${record.attempts} 次 · 答对 ${record.correct} 次` : "还没有练习记录"}</span>
                      {!archived && (
                        <Link className={styles.entryLink} href={`/words/${word.id}?from=${book.id}`} prefetch={false}>
                          <Volume2 size={15} aria-hidden />单词详情
                        </Link>
                      )}
                      {!archived && (
                        <Link href={`/study/${word.id}`} prefetch={false} className="text-link">
                          {record?.mistaken ? "巩固这个词" : "单词练习"}<ArrowRight size={13} />
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
            {!visible.length && (
              <div className="empty-search">
                <Search size={20} />
                <strong>没有找到匹配词条</strong>
                <span>请调整关键词、单元或学习状态，也可以清除筛选。</span>
              </div>
            )}
            {visible.length > limit && (
              <button
                type="button"
                className="button button-soft preview-expand"
                onClick={() => setSelection({ ...selection, limit: limit + batch })}
              >
                再显示 {Math.min(batch, visible.length - limit)} 个词（剩余 {visible.length - limit} 个）
              </button>
            )}
          </>
        )}
      </section>
    </div>
  );
}
