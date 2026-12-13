"use client";

import Link from "next/link";
import { ArrowRight, Bookmark, RotateCcw, Sparkles } from "lucide-react";
import { FavoriteButton } from "./word-collection/controls";
import { useAccountSync } from "@/lib/account-sync";
import { catalogWords } from "@/lib/study-catalog";
import { useStoredProgress } from "@/lib/study-progress";

export function MistakeBook() {
  const progress = useStoredProgress();
  const sync = useAccountSync();
  const mistakeIds = Object.keys(progress.words).filter((id) => progress.words[id].mistaken);
  const mistakes = catalogWords(progress, false).filter((word) => mistakeIds.includes(word.id));

  return (
    <div className="mistake-page">
      <section className="page-intro-row">
        <div><span className="section-kicker">错误驱动复习</span><h1>错题本</h1><p className="page-lede">把容易忘、容易混的词留在这里，换个时间再从语境里回忆一次。</p></div>
        <div className="mistake-count"><span className="mistake-count-icon"><RotateCcw size={17} /></span><span><strong>{mistakes.length}</strong> 个待巩固</span></div>
      </section>
      {mistakes.length > 0 && <div className="mistake-practice-all flex flex-wrap gap-2">
        <Link href="/study?mode=mistakes" className="button button-primary">巩固全部错题<ArrowRight size={15} /></Link>
        <Link href="/practice?scope=mistaken" className="button button-soft">错词专项 · 不计分</Link>
      </div>}
      <div className="mistake-tabs">
        <span className="mistake-tab active">待巩固 <span>{mistakes.length}</span></span>
        <Link className="mistake-tab" href="/collection"><Bookmark size={14} />生词本</Link>
      </div>
      {mistakes.length ? (
        <div className="mistake-list">
          {mistakes.map((word) => (
            <article className="mistake-card" key={word.id}>
              <div className="mistake-card-word"><span className="mistake-flag"><RotateCcw size={14} /></span><div><h2>{word.word}</h2><p>{word.phonetic}<span>{word.partOfSpeech}</span></p></div></div>
              <div className="mistake-card-meaning"><span>核心含义</span><strong>{word.meaning}</strong></div>
              <div className="mistake-card-context"><span>上次遇到的语境</span><p>{word.context}</p></div>
              <div className="mistake-card-actions flex-wrap">
                <span className="muted">正式练习答对后移出错题本</span>
                <FavoriteButton word={word} entry={progress.wordCollection?.[word.id]}
                  ownerId={sync.account?.id ?? null} disabled={sync.phase === "loading" || sync.phase === "expired"} />
                <Link className="button button-primary" href={`/study/${word.id}`}>再练一次<ArrowRight size={15} /></Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="empty-state">
          <div className="empty-state-icon"><Sparkles size={23} /></div><h2>这里暂时很清爽</h2><p>学习中答错的词会自动放进来。再遇见它们时，试试回忆语境里的线索。</p><Link href="/study" className="button button-primary">去做一组语境练习<ArrowRight size={15} /></Link>
        </section>
      )}
      <div className="mistake-tip"><Sparkles size={16} /><div><strong>错题不是退步，是下一次练习的线索。</strong><p>答错后先看解释，再换一个时间重新提取，让记忆更牢靠。</p></div></div>
    </div>
  );
}
