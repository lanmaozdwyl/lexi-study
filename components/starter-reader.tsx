"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Download, Plus } from "lucide-react";
import { choiceOrder } from "@/public/offline-store.js";
import { currentAccount, useAccountSync } from "@/lib/account-sync";
import { studyAction } from "@/lib/study-insights";
import { exampleFor } from "@/lib/second-example";
import { ExampleTranslation } from "./example-translation";
import { importWordbook, readProgress, setActiveWordbook, useStoredProgress } from "@/lib/study-progress";
import type { StarterPreview } from "@/lib/starter-preview";
import { makeImportedBook, MAX_BOOKS, MAX_CATALOG_WORDS } from "@/lib/wordbook-import";
import styles from "./starter.module.css";

export function StarterReader({ preview }: { preview: StarterPreview }) {
  const router = useRouter();
  const sync = useAccountSync();
  return <Reader key={[preview.id, sync.account?.id, router.bfcacheId].join(":")} preview={preview} />;
}

function Reader({ preview }: { preview: StarterPreview }) {
  const { id, words, title, file } = preview;
  const router = useRouter();
  const sync = useAccountSync();
  const progress = useStoredProgress();
  const [unit, setUnit] = useState("");
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [error, setError] = useState("");
  const chapters = [...new Set(words.map(word => word.unit))];
  const filtered = unit ? words.filter(word => word.unit === unit) : words;
  const word = filtered[index];
  const extra = exampleFor(id, word);
  const books = progress.customBooks ?? [];
  const existing = books.find(book => book.id === id);
  const archived = progress.bookMetadata?.[id]?.archived;
  const full = !existing && (books.length >= MAX_BOOKS ||
    books.reduce((sum, book) => sum + book.words.length, 0) + words.length > MAX_CATALOG_WORDS);
  const loading = sync.phase === "loading";
  const answered = choice !== null;

  function start() {
    if (loading || archived || full) return;
    try {
      if (currentAccount()?.id !== sync.account?.id) throw new Error("学习空间已变化，请刷新后重试。");
      const current = readProgress();
      if (current.bookMetadata?.[id]?.archived) throw new Error("这本词书已归档，请先恢复。");
      if (!current.customBooks?.some(book => book.id === id)) {
        importWordbook(makeImportedBook(preview.name, preview.source, words, new Date().toISOString()));
      } else if (current.activeWordbook !== id) {
        setActiveWordbook(id);
      }
      const updated = readProgress();
      if (updated.activeWordbook !== id) throw new Error("未能切换词书，请检查同步状态后重试。");
      const action = studyAction(updated, new Date());
      router.push(action.href === "/wordbooks" ? "/wordbooks/" + id : action.href);
    } catch (cause) {
      setError((cause as Error).message);
    }
  }

  return (
    <div>
      <Link href="/wordbooks" className="back-link"><ArrowLeft size={15} />返回我的词书</Link>
      <section className="page-intro-row">
        <div>
          <span className="section-kicker">{preview.curated ? "词舟选编" : "词舟原创"} · 试读</span>
          <h1>{title}</h1>
          <p className="page-lede">{words.length} 个词 · {chapters.length} 个主题 · 每词两句{preview.curated && "，第二句附中文译文"}</p>
        </div>
        <a className="button button-quiet" href={"/wordbooks/" + file} download><Download size={15} />下载 CSV</a>
      </section>
      <div className={styles.reader}>
        <div className={styles.practice}>
          <div className={styles.picker}>
            <label>选择主题
              <select value={unit} onChange={event => { setUnit(event.target.value); setIndex(0); setChoice(null); }}>
                <option value="">全部主题</option>
                {chapters.map(topic => <option key={topic}>{topic}</option>)}
              </select>
            </label>
            <span>{index + 1} / {filtered.length}</span>
          </div>
          <h2>{word.word}</h2>
          <p>{word.phonetic}　{word.partOfSpeech}</p>
          <blockquote lang="en">{word.context}</blockquote>
          <h3>选出句中最合适的意思</h3>
          <div className={styles.options}>
            {choiceOrder(word.id).map((i, position) => (
              <button type="button" key={i} disabled={answered} onClick={() => setChoice(i)}
                data-result={!answered ? "" : i === word.answerIndex ? "right" : i === choice ? "wrong" : ""}>
                <b>{String.fromCharCode(65 + position)}</b>{word.choices[i]}{answered && i === word.answerIndex && <Check size={16} />}
              </button>
            ))}
          </div>
          {answered && <p className={styles.feedback} role="status">
            <strong>{choice === word.answerIndex ? "答对了。" : "正确答案是“" + word.meaning + "”。"}</strong>{word.explanation}
          </p>}
          {answered && extra && <div className={styles.extra} key={word.id}>
            <h3>换个语境</h3>
            <p lang="en">{extra.context}</p>
            <ExampleTranslation example={extra} />
          </div>}
          <div className={styles.next}>
            <span>试学不计入进度和错题</span>
            <button className="button button-soft" type="button" onClick={() => {
              setIndex((index + 1) % filtered.length);
              setChoice(null);
            }}>{index === filtered.length - 1 ? "回到第一词" : "换一题"}<ArrowRight size={15} /></button>
          </div>
        </div>
        <aside className={styles.save}>
          <h2>{loading ? "正在确认学习空间…" : archived ? "这本词书已归档" : existing ? "已在我的词书中" : "加入我的词书"}</h2>
          {!loading && <p>{archived ? "恢复后可以继续使用原有进度。" :
            existing ? "将这本书设为当前词书，继续已有进度。" :
            full ? "自定义词书容量不足。仍可在这里试学或下载 CSV。" :
            "将整本书设为当前词书，占用 1 本自定义词书和 50 个词的容量。" +
            (sync.account ? "内容将同步到当前账号。" : "内容将保存在当前浏览器。")}</p>}
          {!archived && !full && <button className="button button-primary" type="button" onClick={start} disabled={loading}>
            {existing ? <>继续学习<ArrowRight size={15} /></> : <><Plus size={15} />加入并开始学习</>}
          </button>}
          {existing && <Link href={"/wordbooks/" + id} className="button button-quiet">{archived ? "查看并恢复" : "查看已有词书"}</Link>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          {preview.curated && <p>词形与词性选自 Open English Wordnet，部分补充例句来自 Tatoeba。<a className="text-link" href="/wordbooks/credits.txt" target="_blank" rel="noreferrer">来源与许可</a></p>}
          <p>试用内容尚未经专业审校。</p>
        </aside>
      </div>
      <details className={styles.list}>
        <summary>浏览{unit || "全部"}词条 · {filtered.length} 词</summary>
        {filtered.map(entry => <div key={entry.id}>
          <strong>{entry.word}</strong><span>{entry.meaning}</span><p lang="en">{entry.context}</p>
        </div>)}
      </details>
    </div>
  );
}
