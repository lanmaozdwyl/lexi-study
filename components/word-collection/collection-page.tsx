"use client";

import { wordClassLabel } from "@/lib/learner-gloss";

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, Bookmark, BookOpen, NotebookPen, RotateCcw, Search, Undo2 } from "lucide-react";
import { currentAccount, useAccountSync } from "@/lib/account-sync";
import { readProgress, useStoredProgress } from "@/lib/study-progress";
import { filterCollection, previewCollection, startCollectionRound } from "@/lib/collection-filter";
import { MAX_ROUND_SIZE, type PracticeMode } from "@/lib/focus-practice";
import { dictationDeck } from "@/lib/sentence-dictation";
import { sentenceFromWord } from "@/lib/sentence-practice";
import { familiarityLabels } from "@/lib/word-collection";
import { updateCollection } from "@/lib/word-collection-client";
import { EMPTY_WORD_NOTES, readAllWordNotes, subscribeWordNotes } from "@/lib/word-notes";
import { buildExportRows } from "@/lib/wordlist-export";
import { readableOwner, usePracticeOwner, usePracticeSession } from "../focus-practice/session";
import { Training } from "../focus-practice/training";
import { SentenceDictation } from "../sentence-dictation";
import { SentencePractice } from "../sentence-practice";
import { WordlistExport } from "../wordlist-export";
import { FamiliarityPicker, FavoriteButton, ratings } from "./controls";
import styles from "./collection.module.css";

export function CollectionPage() {
  const sync = useAccountSync();
  const owner = usePracticeOwner();
  const ownerId = sync.account?.id ?? null;
  if (sync.phase === "loading") return <p role="status">正在打开生词本…</p>;
  if (sync.phase === "expired" || owner !== (ownerId ?? "guest")) return (
    <section className="empty-state">
      <h1>请重新登录</h1>
      <p>登录原账号后可继续管理生词本，并补传本机暂存的记录。</p>
      <Link href="/account" className="button button-primary">前往账号与同步</Link>
    </section>
  );
  return <Collection key={ownerId ?? "guest"} ownerId={ownerId} />;
}

function Collection({ ownerId }: { ownerId: string | null }) {
  const progress = useStoredProgress();
  const notes = useSyncExternalStore(
    subscribeWordNotes,
    () => readAllWordNotes(ownerId ?? "guest"),
    () => EMPTY_WORD_NOTES,
  );
  const [scope, setScope] = useState<"favorites" | "notes" | "all">("favorites");
  const [query, setQuery] = useState("");
  const [bookId, setBookId] = useState("");
  const [rating, setRating] = useState("");
  const [removedId, setRemovedId] = useState("");
  const [limit, setLimit] = useState(24);

  const [mode, setMode] = useState<PracticeMode>("text");
  const [notice, setNotice] = useState("");
  const filterPanel = useRef<HTMLElement>(null);
  const returning = useRef(false);

  const favoritesOnly = scope === "favorites";
  const notesOnly = scope === "notes";
  const filters = { favoritesOnly, notesOnly, query, bookId, rating, notes };
  const collection = filterCollection(progress, filters);
  const { books, visible: words, savedCount, notedCount, matches } = collection;
  const currentBook = books.find(book => book.id === bookId);
  const missingBook = !!bookId && !currentBook;
  const session = usePracticeSession(books.map(book => book.id));

  useLayoutEffect(() => {
    if (!session.initial && returning.current) {
      returning.current = false;
      filterPanel.current?.focus();
    }
  }, [session.initial]);

  // Do not let an archived book supply a question, a distractor or a result.
  if (session.invalidated) {
    session.end();
    setNotice(missingBook ? "本轮已结束。" : "词书已归档或移除，本轮已结束。请确认筛选结果后重新练习。");
    return null;
  }
  if (session.initial) return <Training initial={session.initial} bookId={bookId} progress={progress}
    ownerId={ownerId} onExit={() => {
      returning.current = true;
      session.end();
    }} />;

  const entries = progress.wordCollection ?? {};
  const { available, count } = previewCollection(collection);
  const skipped = matches.length - available;
  const removed = words.find(word => word.id === removedId && !entries[word.id]?.favorite?.value);
  const emptyFav = !missingBook && scope === "favorites" && !savedCount;
  const emptyNotes = !missingBook && scope === "notes" && !notedCount;
  const empty = emptyFav || emptyNotes;
  const filtered = !!(query || bookId || rating);
  const collectionPrompts = matches.map(word => sentenceFromWord(word));
  const canDictate = dictationDeck(collectionPrompts, 1).length > 0;
  const exportRows = buildExportRows(matches, { notes, collection: entries, books });

  function begin() {
    if (!count || readableOwner() !== (ownerId ?? "guest") || (currentAccount()?.id ?? null) !== ownerId) return;
    const initial = startCollectionRound(readProgress(), filters, collection, mode);
    if (!initial || initial.questions.length !== count) {
      setNotice("筛选结果已变化，请确认可练词条后再试。");
      return;
    }
    setNotice("");
    session.start(initial);
  }

  function clearFilters() {
    setNotice("");
    setQuery("");
    setRating("");
    setBookId("");
    setLimit(24);
  }

  return (
    <div className={`reading-page ${styles.page}`}>
      <section className="page-intro-row">
        <div>
          <div className={styles.heading}><h1>生词本</h1><span>{ownerId ? "账号学习空间" : "本机体验"}</span></div>
          <p className="page-lede">收藏想再练的词，随时标记熟悉程度。自评不影响正确率和复习时间。</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="button button-primary button-large" href={currentBook ? { pathname: "/practice", query: { book: currentBook.id } } : "/practice"}>专项练习<ArrowRight size={16} aria-hidden /></Link>
          <Link className="button button-quiet button-large" href="/wordbooks"><BookOpen size={16} />我的词书</Link>
        </div>
      </section>
      <section ref={filterPanel} tabIndex={-1} aria-label="生词本筛选" onChange={() => setNotice("")}>
        <div className={styles.tabs} role="group" aria-label="浏览范围">
          <button type="button" aria-pressed={scope === "favorites"} onClick={() => { setNotice(""); setScope("favorites"); setLimit(24); }}>
            <Bookmark size={16} aria-hidden />我的收藏<span>{savedCount}</span>
          </button>
          <button type="button" aria-pressed={scope === "notes"} onClick={() => { setNotice(""); setScope("notes"); setLimit(24); }}>
            <NotebookPen size={16} aria-hidden />我的笔记<span>{notedCount}</span>
          </button>
          <button type="button" aria-pressed={scope === "all"} onClick={() => { setNotice(""); setScope("all"); setLimit(24); }}>
            全部词条<span>{words.length}</span>
          </button>
        </div>
        <div className={styles.filters}>
          <label className={styles.search}>
            <Search size={17} aria-hidden />
            <input type="search" autoComplete="off" placeholder="搜索单词、释义、例句或笔记" aria-label="搜索生词本" value={query}
              onChange={event => { setQuery(event.target.value); setLimit(24); }} />
          </label>
          <select aria-label="按词书筛选" value={bookId}
            onChange={event => { setBookId(event.target.value); setLimit(24); }}>
            <option value="">全部词书</option>
            {missingBook && <option disabled value={bookId}>所选词书已不可用</option>}
            {books.map(book => <option value={book.id} key={book.id}>{book.name}</option>)}
          </select>
          <select aria-label="按熟悉程度筛选" value={rating}
            onChange={event => { setRating(event.target.value); setLimit(24); }}>
            <option value="">全部熟悉程度</option>
            {ratings.map(value => <option key={value} value={value}>{familiarityLabels[value]}</option>)}
          </select>
        </div>
      </section>
      {removed && <div className={styles.undo} role="status">
        <span>已取消收藏 <b lang="en">{removed.word}</b>，保留自评。</span>
        <button type="button" onClick={() => {
          updateCollection(ownerId, { wordId: removed.id, field: "favorite", value: true });
          setRemovedId("");
        }}><Undo2 size={15} />撤销</button>
      </div>}
      <div className={styles.summary}>
        <span role="status">命中 {matches.length} 个词条{favoritesOnly && matches.length > 1 ? " · 最近收藏在前" : ""}</span>
        {filtered && <button type="button" onClick={clearFilters}><RotateCcw size={13} />清除筛选</button>}
      </div>
      <section className={styles.round} aria-label="筛选结果练习">
        <div className={styles.forecast} role="status">
          <p>可练 <strong>{available}</strong> 个词条 · 本轮 <strong>{count}</strong> 题</p>
          {available > MAX_ROUND_SIZE && <p>每轮上限 {MAX_ROUND_SIZE} 题，从所有可练词条中随机抽取。可缩小筛选范围。</p>}
          {skipped > 0 && <p>有 {skipped} 个词条缺少合适的中文提示或干扰项，已跳过。可调整筛选或补充在用词书。</p>}
          {count > 0 && <p>成绩仅本轮可见，不影响学习进度。</p>}
          {missingBook && <p><span className={styles.notice}>{notice}</span>所选词书已归档或移除，请更换词书或到<Link href="/wordbooks">我的词书</Link>恢复。</p>}
          {!matches.length && !missingBook && <p>{emptyNotes ? "先在单词详情或 AI 教练里写下助记笔记，或切换到全部词条。" : emptyFav ? "先收藏想练的词，或切换到全部词条。" : "请更换关键词或清除筛选。"}</p>}
          {!missingBook && notice && <p className={styles.notice}>{notice}</p>}
        </div>
        <div className={styles.launch}>
          <select aria-label="练习题型" value={mode} onChange={event => setMode(event.target.value as PracticeMode)}>
            <option value="text">看中文选英文</option>
            <option value="listen">听发音选释义</option>
            <option value="mixed">混合练习</option>
          </select>
          <button type="button" className="button button-primary" onClick={begin} disabled={!count}>
            练习筛选结果<ArrowRight size={16} aria-hidden />
          </button>
          <SentencePractice label="生词拼句" sources={collectionPrompts} />
          {canDictate && <SentenceDictation sources={() => collectionPrompts} />}
          <WordlistExport title="导出筛选生词与默写纸" filenamePrefix="cizhou-collection" rows={exportRows} />
        </div>
      </section>
      {matches.length ? (
        <div className={styles.grid}>
          {matches.slice(0, limit).map(word => {
            const control = { word, entry: entries[word.id], ownerId };
            return (
              <article className={styles.card} key={word.id} aria-label={word.word}>
                <div className={styles.top}>
                  <div>
                    <h2 lang="en">{word.word}</h2>
                    <p>{[word.phonetic, wordClassLabel(word)].filter(Boolean).join("  ·  ")}</p>
                  </div>
                  <FavoriteButton {...control} onRemove={() => setRemovedId(word.id)} />
                </div>
                <p className={styles.meaning}>{word.meaning}</p>
                <p className={styles.context} lang="en">{word.context}</p>
                {notes[word.id] && (
                  <p className={styles.noteStrip}>
                    <NotebookPen size={13} aria-hidden />
                    <span>{notes[word.id]}</span>
                  </p>
                )}
                <div className={styles.source}>
                  {books.filter(book => book.wordIds.includes(word.id)).map(book => (
                    <Link key={book.id} href={"/wordbooks/" + book.id}>{book.name}</Link>
                  ))}
                </div>
                <div className={styles.actions}>
                  <FamiliarityPicker {...control} />
                  <Link className={styles.practice} prefetch={false}
                    href={"/words/" + word.id + (currentBook ? "?from=" + currentBook.id : "")}>详情与听写</Link>
                  <Link className={styles.practice} href={"/study/" + word.id} prefetch={false}
                    aria-label={"单词重练 " + word.word}>单词重练<ArrowRight size={15} /></Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <section className={styles.empty}>
          <div className={styles.icon}>{emptyNotes ? <NotebookPen size={25} /> : emptyFav ? <Bookmark size={25} /> : <Search size={25} />}</div>
          <h2>{emptyNotes ? "还没有写过助记笔记" : emptyFav ? "还没有收藏的词" : "没有符合条件的词"}</h2>
          <p>{missingBook ? "清除筛选后可查看其他在用词书。" : emptyNotes
            ? "在单词详情页或 AI 教练里写下联想法，就会汇总在这里。" : emptyFav
              ? "从全部词条里挑一个想记住的词，点一下「收藏」。" : "试试其他关键词，或清除筛选条件。"}</p>
          <button type="button" className="button button-primary" onClick={() => {
            clearFilters();
            if (empty) setScope("all");
          }}>{empty ? "浏览全部词条" : "查看全部结果"}<ArrowRight size={15} /></button>
        </section>
      )}
      {matches.length > limit && <button type="button" className={"button button-quiet " + styles.more}
        onClick={() => setLimit(limit + 24)}>加载更多（还有 {matches.length - limit} 个词条）</button>}
      <p className={styles.note}>
        {ownerId ? "收藏和自评随账号同步。" : "本机体验记录保存在当前浏览器。可在注册时带入，或登录后手动合并。"}
        归档词书会隐藏相关词条，恢复后重新显示。
      </p>
    </div>
  );
}
