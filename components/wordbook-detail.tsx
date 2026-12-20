"use client";

import Link from "next/link";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Download,
  MinusCircle,
  Pencil,
  RotateCcw,
  Search,
  Shuffle,
  Volume2,
} from "lucide-react";
import { useAccountSync } from "@/lib/account-sync";
import { bookProgressDisplay } from "@/lib/book-coverage";
import { exportWordbookCsv } from "@/lib/book-management";
import { bookTopics, filterBookWords, wordStates, type BookFilters } from "@/lib/book-topics";
import { wordClassLabel } from "@/lib/learner-gloss";
import { isOfficialBookId, officialBookMeta } from "@/lib/official-catalog";
import { useOfficialBook } from "@/lib/official-books-client";
import { bookTotalCount, catalogBooks, catalogBookWords } from "@/lib/study-catalog";
import { formatCount } from "@/lib/study-data";
import {
  DIFFICULTY_BAND_META,
  EASY_FLOOR_OPTIONS,
  excludeEasyWord,
  filterAndOrderDeckWords,
  floorShortLabel,
  ORDER_MODE_OPTIONS,
  reshuffleStudyDeck,
  restoreAllExcludedWords,
  restoreExcludedWord,
  saveStudyDeckSettings,
  type DifficultyBand,
  type EasyWordFloor,
} from "@/lib/study-deck";
import { useStudyDeckSettings } from "@/lib/use-study-deck";
import { getBookStats } from "@/lib/study-engine";
import { bookStudyLinks } from "@/lib/study-insights";
import { setActiveWordbook, updateWordbook, useStoredProgress, useStudyTime } from "@/lib/study-progress";
import { useBookMembership } from "@/lib/use-book-membership";
import { BookCover3D } from "./book-cover-3d";
import filters from "./book-topics/filters.module.css";
import { usePracticeOwner } from "./focus-practice/session";
import { InteractiveSentence } from "./inline-word-lookup";
import deckStyles from "./study-deck-controls.module.css";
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
  const deckSettings = useStudyDeckSettings();
  const membership = useBookMembership(isOfficialBookId(bookId));
  const bookState = useOfficialBook(isOfficialBookId(bookId) ? bookId : undefined);
  const [selection, setSelection] = useState(initial);
  const [bandFilter, setBandFilter] = useState<DifficultyBand | 0>(0);
  const { query, state, topic, limit } = selection;
  const search = useRef<HTMLInputElement>(null);
  const filtered = !!query || state !== "全部" || topic !== null || bandFilter !== 0;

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

  const words = useMemo(() => catalogBookWords(bookId, progress, true), [bookId, progress]);
  const exampleCount = useMemo(() => words.filter(word => word.hasExample).length, [words]);
  const deckResult = useMemo(
    () => filterAndOrderDeckWords(words, bookId, deckSettings, membership.index),
    [words, bookId, deckSettings, membership.index],
  );
  const wordsById = useMemo(() => new Map(words.map((w) => [w.id, w])), [words]);
  const bookExcludedIds = useMemo(
    () => deckSettings.excludedWordIds.filter((id) => wordsById.has(id)),
    [deckSettings.excludedWordIds, wordsById],
  );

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
  const stats = getBookStats(progress, bookId, membership.index, deckSettings);
  const display = bookProgressDisplay(stats.learned, stats.effective);
  const action = bookStudyLinks(progress, new Date(), { settings: deckSettings, membership: membership.index })(book, stats);
  const checking = meta && !membership.index && !membership.error;
  const totalWords = Math.max(stats.wordCount, bookTotalCount(bookId, progress));
  const topics = bookTopics(deckResult.words);
  const stateFiltered = filterBookWords(deckResult.words, progress.words, now, selection);
  const visible =
    bandFilter === 0
      ? stateFiltered
      : stateFiltered.filter((w) => deckResult.bandByWordId.get(w.id) === bandFilter);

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
      <section className={`panel detail-hero ${deckStyles.hero}`} aria-label="词书概况">
        <div className={deckStyles.coverSlot}>
          <BookCover3D
            bookId={book.id}
            name={book.name}
            tint={book.tint}
            wordCount={totalWords}
            mark={book.mark}
            size="md"
            floating
          />
        </div>
        <div className="detail-heading">
          {meta && (
            <div className={deckStyles.diffBadgeRow}>
              <span className={deckStyles.diffBadge}>
                {meta.difficultyLabel} · {meta.cefr} · {"★".repeat(meta.stars)}
              </span>
            </div>
          )}
          {custom && <span className="section-kicker">{archived ? "已归档 · 进度保留" : "我的自建词书"}</span>}
          <h1>{book.name}</h1>
          {custom && <p>{book.subtitle}</p>}
          <div className="detail-summary">
            <span><strong>{formatCount(totalWords)}</strong> 全量词条</span>
            <span>
              <strong>{stats.pending ? "—" : formatCount(stats.effective)}</strong>{" "}
              当前可学
            </span>
            <span><strong>{stats.pending ? "—" : display.label}</strong> 学习进度</span>
            {meta && words.length > 0 && <span>{formatCount(exampleCount)} 词配例句</span>}
          </div>
          {deckResult.filteredByFloorCount > 0 && (
            <p className={deckStyles.prunedHint}>
              已自动精简 {formatCount(deckResult.filteredByFloorCount)} 个{floorShortLabel(deckResult.effectiveFloor)}基础词
            </p>
          )}
          <div className="progress-track"><span style={{ width: display.width }} /></div>
        </div>
        {(!archived || custom) && (
          <div className="detail-actions">
            {!archived && stats.effective > 0 && (checking ? (
              <button type="button" className="button button-primary" disabled>核对词书中…</button>
            ) : (
              <Link href={action.href} className="button button-primary" onClick={() => {
                if (action.href !== "/wordbooks") setActiveWordbook(bookId);
              }}>
                {action.href !== "/study" ? action.label : progress.activeWordbook === bookId ? "继续学习" : "设为当前词书并学习"}
                <ArrowRight size={15} />
              </Link>
            ))}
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
        )}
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
            <h2>词条与例句</h2>
          </div>
          <span role="status" className="soft-chip">
            {!words.length && bookState.error
              ? `全书 ${formatCount(totalWords)} 词`
              : bookState.loading && !words.length
                ? `正在加载全书 ${formatCount(totalWords)} 词…`
                : `匹配 ${formatCount(visible.length)} / 精简后 ${formatCount(deckResult.words.length)} 词`}
          </span>
        </div>

        <div className={deckStyles.panel} style={{ marginBottom: "12px" }}>
          {membership.error && (
            <div role="status">
              词书索引暂不可用，暂按未精简的词表显示。
              <button type="button" className="button button-soft" onClick={membership.retry}>重新加载索引</button>
            </div>
          )}
          <details className={deckStyles.preferences}>
            <summary>背诵设置 · {ORDER_MODE_OPTIONS.find(opt => opt.id === deckSettings.orderMode)?.shortLabel}</summary>
            <p className={deckStyles.hint}>背诵顺序和自动精简设置对全部词书生效。</p>
            <div className={deckStyles.controls}>
              <div className={deckStyles.segmented} role="group" aria-label="词书排序模式">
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
                aria-label="屏蔽简单词等级"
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
                  setNotice("已重新洗牌，学习与列表顺序已同步更新。");
                }}
              >
                <Shuffle size={14} aria-hidden />重新洗牌
              </button>
            </div>
          </details>
          <div className={deckStyles.row}>
            <div className={deckStyles.segmented} role="group" aria-label="按难度分层筛选">
              <button
                type="button"
                className={deckStyles.segBtn}
                aria-pressed={bandFilter === 0}
                onClick={() => setBandFilter(0)}
              >
                全部难度
              </button>
              {([1, 2, 3] as DifficultyBand[]).map((band) => (
                <button
                  key={band}
                  type="button"
                  className={deckStyles.segBtn}
                  aria-pressed={bandFilter === band}
                  onClick={() => setBandFilter(band)}
                >
                  {DIFFICULTY_BAND_META[band].label} ({deckResult.bandCounts[band - 1]})
                </button>
              ))}
            </div>
          </div>

          {bookExcludedIds.length > 0 && (
            <details className={deckStyles.excludedBox}>
              <summary>本书已移出 {bookExcludedIds.length} 词，查看或恢复</summary>
              <p>恢复后，其他词书中共用的同一词条也会恢复。自动精简规则仍然有效。</p>
              <div className={deckStyles.excludedChips}>
                {bookExcludedIds.map((id) => {
                  const w = wordsById.get(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      className={deckStyles.restoreChip}
                      onClick={() => restoreExcludedWord(id)}
                      title="点击恢复到词书中"
                    >
                      <span lang="en">{w?.word ?? id}</span> · 恢复
                    </button>
                  );
                })}
                <button
                  type="button"
                  className={deckStyles.restoreChip}
                  onClick={() => restoreAllExcludedWords(bookExcludedIds)}
                >
                  恢复本书全部移出词
                </button>
              </div>
            </details>
          )}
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
                onClick={() => {
                  setSelection(initial);
                  setBandFilter(0);
                  search.current?.focus();
                }}
              >
                <RotateCcw size={14} aria-hidden />清除筛选
              </button>
            )}
          </div>
          <p className={filters.note}>
            {topic !== null && <strong>当前单元：{topic || "（未分组）"}。 </strong>}
            {custom
              ? "导出词表仍包含全书词条。"
              : "选择「太简单 · 移出」可暂停这个词的学习和复习，记录会保留。"}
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
                const band = deckResult.bandByWordId.get(word.id) ?? 2;
                return (
                  <article className="detail-word" key={word.id}>
                    <div className="detail-word-top">
                      <div>
                        <h3>{word.word}</h3>
                        <span>{[word.phonetic, wordClassLabel(word), word.unit].filter(Boolean).join(" · ")}</span>
                      </div>
                      <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", flexWrap: "wrap", justifyContent: "flex-end" }}>
                        <span className={`${deckStyles.bandPill} ${deckStyles[`band${band}`]}`}>
                          {DIFFICULTY_BAND_META[band].shortLabel}
                        </span>
                        <span className={`word-state ${record?.mistaken ? "needs-review" : record ? "seen" : ""}`}>
                          {record?.mistaken ? "待巩固" : record ? "已学" : "未学"}
                        </span>
                      </div>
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
                        <button
                          type="button"
                          className={deckStyles.excludeBtn}
                          onClick={() => {
                            excludeEasyWord(word.id);
                            setNotice(`已将「${word.word}」移出后续背诵队列，可在上方展开恢复。`);
                          }}
                        >
                          <MinusCircle size={13} aria-hidden />太简单 · 移出
                        </button>
                      )}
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
                {stats.effective ? (
                  <><strong>没有找到匹配词条</strong><span>请调整关键词、难度分层或学习状态，也可以清除筛选。</span></>
                ) : (
                  <><strong>本书暂无可学词条</strong><span>可以在上方恢复移出词，或调整自动精简设置。</span></>
                )}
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
