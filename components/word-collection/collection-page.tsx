"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Bookmark, BookOpen, RotateCcw, Search, Undo2 } from "lucide-react";
import { useAccountSync } from "@/lib/account-sync";
import { useStoredProgress } from "@/lib/study-progress";
import { catalogBooks, catalogWords } from "@/lib/study-catalog";
import { familiarityLabels } from "@/lib/word-collection";
import { updateCollection } from "@/lib/word-collection-client";
import { FamiliarityPicker, FavoriteButton, ratings } from "./controls";
import styles from "./collection.module.css";

export function CollectionPage() {
  const sync = useAccountSync();
  if (sync.phase === "loading") return <p role="status">正在打开生词本…</p>;
  if (sync.phase === "expired") return (
    <section className="empty-state">
      <h1>请重新登录</h1>
      <p>登录原账号后可继续管理生词本，并补传本机暂存的记录。</p>
      <Link href="/account" className="button button-primary">前往账号与同步</Link>
    </section>
  );
  const ownerId = sync.account?.id ?? null;
  return <Collection key={ownerId ?? "guest"} ownerId={ownerId} />;
}

function Collection({ ownerId }: { ownerId: string | null }) {
  const progress = useStoredProgress();
  const [favoritesOnly, setFavoritesOnly] = useState(true);
  const [query, setQuery] = useState("");
  const [bookId, setBookId] = useState("");
  const [rating, setRating] = useState("");
  const [removedId, setRemovedId] = useState("");
  const [limit, setLimit] = useState(24);

  const entries = progress.wordCollection ?? {};
  const books = catalogBooks(progress);
  const currentBook = books.find(book => book.id === bookId);
  const words = catalogWords(progress, false);
  const saved = words.filter(word => entries[word.id]?.favorite?.value);
  const keyword = query.trim().toLowerCase();
  const matches = (favoritesOnly ? saved : words).filter(word =>
    (!currentBook || currentBook.wordIds.includes(word.id)) &&
    (!rating || (entries[word.id]?.familiarity?.value ?? "unmarked") === rating) &&
    (!keyword || [word.word, word.meaning, word.context].some(text => text.toLowerCase().includes(keyword)))
  );
  if (favoritesOnly) {
    matches.sort((a, b) => entries[b.id].favorite!.at.localeCompare(entries[a.id].favorite!.at));
  }
  const removed = words.find(word => word.id === removedId && !entries[word.id]?.favorite?.value);
  const empty = favoritesOnly && !saved.length;
  const filtered = !!(query || currentBook || rating);

  function clearFilters() {
    setQuery("");
    setRating("");
    setBookId("");
    setLimit(24);
  }

  return (
    <div className={styles.page}>
      <section className="page-intro-row">
        <div>
          <span className="section-kicker">{ownerId ? "账号学习空间" : "本机体验"}</span>
          <h1>生词本</h1>
          <p className="page-lede">收藏想再练的词，随时标记熟悉程度。自评不影响正确率和复习时间。</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="button button-primary button-large" href={currentBook ? { pathname: "/practice", query: { book: currentBook.id } } : "/practice"}>专项练习<ArrowRight size={16} aria-hidden /></Link>
          <Link className="button button-quiet button-large" href="/wordbooks"><BookOpen size={16} />我的词书</Link>
        </div>
      </section>
      <section aria-label="生词本筛选">
        <div className={styles.tabs} role="group" aria-label="浏览范围">
          <button type="button" aria-pressed={favoritesOnly} onClick={() => { setFavoritesOnly(true); setLimit(24); }}>
            <Bookmark size={16} aria-hidden />我的收藏<span>{saved.length}</span>
          </button>
          <button type="button" aria-pressed={!favoritesOnly} onClick={() => { setFavoritesOnly(false); setLimit(24); }}>
            全部词条<span>{words.length}</span>
          </button>
        </div>
        <div className={styles.filters}>
          <label className={styles.search}>
            <Search size={17} aria-hidden />
            <input type="search" placeholder="搜索单词、释义或例句" aria-label="搜索生词本" value={query}
              onChange={event => { setQuery(event.target.value); setLimit(24); }} />
          </label>
          <select aria-label="按词书筛选" value={currentBook?.id ?? ""}
            onChange={event => { setBookId(event.target.value); setLimit(24); }}>
            <option value="">全部词书</option>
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
        <span role="status">{matches.length} 个词条{favoritesOnly && matches.length > 1 ? " · 最近收藏在前" : ""}</span>
        {filtered && <button type="button" onClick={clearFilters}><RotateCcw size={13} />清除筛选</button>}
      </div>
      {matches.length ? (
        <div className={styles.grid}>
          {matches.slice(0, limit).map(word => {
            const control = { word, entry: entries[word.id], ownerId };
            return (
              <article className={styles.card} key={word.id} aria-label={word.word}>
                <div className={styles.top}>
                  <div>
                    <h2 lang="en">{word.word}</h2>
                    <p>{[word.phonetic, word.partOfSpeech].filter(Boolean).join("  ·  ")}</p>
                  </div>
                  <FavoriteButton {...control} onRemove={() => setRemovedId(word.id)} />
                </div>
                <p className={styles.meaning}>{word.meaning}</p>
                <p className={styles.context} lang="en">{word.context}</p>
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
          <div className={styles.icon}>{empty ? <Bookmark size={25} /> : <Search size={25} />}</div>
          <h2>{empty ? "还没有收藏的词" : "没有符合条件的词"}</h2>
          <p>{empty ? "从全部词条里挑一个想记住的词，点一下「收藏」。" : "试试其他关键词，或清除筛选条件。"}</p>
          <button type="button" className="button button-primary" onClick={() => {
            clearFilters();
            if (empty) setFavoritesOnly(false);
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
