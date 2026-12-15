"use client";

import Link from "next/link";
import { choiceOrder } from "@/public/offline-store.js";
import { StudyWordTools } from "./word-tools";
import { RecallPractice } from "./recall-practice";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, Check, CircleHelp, RotateCcw, Sparkles } from "lucide-react";
import type { WordItem } from "@/lib/study-data";
import { catalogWords, catalogBooks, catalogBookWords } from "@/lib/study-catalog";
import { escapePattern } from "@/lib/wordbook-import";
import { dueWords } from "@/lib/study-planner";
import { getStudyQueue, type StudyMode, type StudyProgress } from "@/lib/study-engine";
import { currentAccount, useAccountSync } from "@/lib/account-sync";
import { recordAnswer, useStoredProgress } from "@/lib/study-progress";

const subscribe = () => () => {};
const modeLabels = { learn: "今日学习", review: "到期复习", "review-all": "到期复习", extra: "新词加练", mistakes: "错题巩固" };

export function StudyRoom({ initialWordId, mode = "learn" }: { initialWordId?: string; mode?: StudyMode }) {
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const progress = useStoredProgress();
  const sync = useAccountSync();
  const { bfcacheId } = useRouter();
  const [round, setRound] = useState(0);
  if (!ready || sync.phase === "loading") return <div className="empty-state" role="status">正在准备你的学习计划…</div>;
  if (initialWordId && !catalogWords(progress, false).some((word) => word.id === initialWordId)) return <section className="empty-state"><h2>这个单词暂时不可用</h2><p>词书可能已归档。请在我的词书中恢复，或确认已登录收录它的账号。</p><Link href="/wordbooks" className="button button-primary">查看我的词书</Link></section>;
  // A fresh click starts a new queue. Back/forward navigation restores the ongoing one.
  return <StudySession key={`${round}-${bfcacheId}-${sync.account?.id ?? "guest"}-${mode}-${initialWordId ?? progress.activeWordbook}`} initialProgress={progress} initialWordId={initialWordId} mode={mode} onNextRound={() => setRound(value => value + 1)} />;
}

function StudySession({ initialProgress, initialWordId, mode, onNextRound }: { initialProgress: StudyProgress; initialWordId?: string; mode: StudyMode; onNextRound: () => void }) {
  // Freeze this round's queue: saving an answer must not remove the current card.
  const [queue] = useState<WordItem[]>(() => initialWordId
    ? catalogWords(initialProgress, false).filter((word) => word.id === initialWordId)
    : getStudyQueue(initialProgress, mode));
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [recalling, setRecalling] = useState(false);
  const [finished, setFinished] = useState(false);
  const [answers, setAnswers] = useState<{ word: WordItem; correct: boolean }[]>([]);
  const [dueAt, setDueAt] = useState("");
  const locked = useRef(false);
  const word = queue[index];
  const resolved = selected !== null;
  const correct = selected === word?.answerIndex;
  const books = catalogBooks(initialProgress);
  const book = books.find(item => item.id === initialProgress.activeWordbook)!;
  const source = word && !book.wordIds.includes(word.id) ? books.find(item => item.wordIds.includes(word.id)) : book;
  const correctCount = answers.filter((answer) => answer.correct).length;
  const wrongAnswers = answers.filter((answer) => !answer.correct);

  const unavailable = !!word && !catalogWords(initialProgress, false).some(item => item.id === word.id);

  const choose = useCallback((answerIndex: number) => {
    if (locked.current || !word || finished || unavailable) return;
    locked.current = true;
    const isCorrect = answerIndex === word.answerIndex;
    const saved = recordAnswer(word.id, answerIndex);
    setDueAt(saved.dueAt);
    setSelected(answerIndex);
    setAnswers((current) => [...current, { word, correct: isCorrect }]);
  }, [word, finished, unavailable]);

  const next = useCallback(() => {
    if (!locked.current) return;
    if (index + 1 >= queue.length) {
      setFinished(true);
      return;
    }
    locked.current = false;
    setIndex((current) => current + 1);
    setSelected(null);
    setDueAt("");
  }, [index, queue.length]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (finished || event.defaultPrevented || event.isComposing || event.repeat || event.metaKey || event.ctrlKey || event.altKey ||
        target.closest("input, textarea, select, [contenteditable=true], [data-word-tools], dialog, nav, header, aside")) return;
      if (!resolved && /^[1-4]$/.test(event.key)) {
        event.preventDefault();
        if (word) choose(choiceOrder(word.id)[Number(event.key) - 1]);
      } else if (resolved && event.key === "Enter") {
        event.preventDefault();
        next();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [choose, next, resolved, finished, word]);

  if (unavailable || (initialWordId && !word)) return <section className="empty-state"><h2>这个单词暂时不可用</h2><p>请确认已登录收录这个词的账号，或回到词书选择其他内容。</p><Link href="/wordbooks" className="button button-primary">查看我的词书</Link></section>;
  if (!queue.length) {
    const freshCount = catalogBookWords(book.id, initialProgress).filter((item) => !initialProgress.words[item.id]).length;
    const extra = getStudyQueue(initialProgress, "extra").length;
    const canContinue = mode === "learn" && extra > 0;
    const capped = freshCount > 0 && !extra;
    return (
      <div className="study-page">
        <Link className="back-link" href="/app"><ArrowLeft size={15} />返回学习首页</Link>
        <section className="empty-state">
          <div className="empty-state-icon"><Check size={24} /></div>
          <h2>{mode === "mistakes" ? "错题已经全部巩固" : (mode === "review" || mode === "review-all") ? "现在没有到期的复习" : capped ? "今天的新词额度已用完" : freshCount ? "今天的目标已完成" : "这本词书已全部学过"}</h2>
          <p>{mode === "mistakes" ? "继续学习新词，或等下一次复习。" : "学过的词会在到期后自动出现在复习计划里。你也可以换一本词书继续积累。"}</p>
          <div className="finish-actions">
            <Link href="/stats" className="button button-soft">查看复习日历</Link>
            {capped ? <Link href="/app" className="button button-primary">调整学习计划</Link> : canContinue ? <Link href="/study?mode=extra" className="button button-primary">再学 {extra} 个新词<ArrowRight size={15} /></Link>
              : <Link href="/wordbooks" className="button button-primary">挑选词书</Link>}
          </div>
        </section>
      </div>
    );
  }

  if (finished) {
    const visible = new Set(catalogWords(initialProgress, false).map(item => item.id));
    const now = new Date();
    const remaining = dueWords(initialProgress, now, true).length;
    const nextMode = mode === "review" && dueWords(initialProgress, now).length ? "review" : "review-all";
    const batch = getStudyQueue(initialProgress, nextMode, now).length;
    const nextLabel = (nextMode === "review" ? "本书下一轮 " : "跨书下一轮 ") + batch + " 词 →";
    const items = answers.map(answer => answer.word).filter(item => visible.has(item.id));
    if (recalling && items.length) return <RecallPractice key={items.length} words={items} onExit={() => setRecalling(false)} />;
    return (
      <div className="study-page">
        <Link className="back-link" href="/app"><ArrowLeft size={15} />返回学习首页</Link>
        <section className="finish-card">
          <div className="finish-icon"><Check size={28} /></div>
          <span className="section-kicker">这一轮完成</span>
          <h1>{wrongAnswers.length ? "找到要巩固的词，也是一种进步。" : "做得很好，今天又向前了一点。"}</h1>
          <p>本轮的答题记录和下次复习时间已经更新。{wrongAnswers.length ? "答错的词已加入错题本，可以单独再练。" : "下次到期时，再试着把这些词想起来。"}</p>
          {remaining > 0 && <p>全部词书还有 {remaining} 词到期。{mode === nextMode
            ? <button className="button button-soft" type="button" onClick={onNextRound}>{nextLabel}</button>
            : <Link className="text-link" href="/study?mode=review-all">{nextLabel}</Link>}
          </p>}
          <div className="finish-stats"><span><strong>{answers.length}</strong>完成练习</span><span><strong>{correctCount}</strong>回答正确</span><span><strong>{Math.round(correctCount / answers.length * 100)}%</strong>本轮正确率</span></div>
          {wrongAnswers.length > 0 && <div className="session-mistakes"><span>待巩固</span>{wrongAnswers.map(({ word }) => <Link href={`/study/${word.id}`} key={word.id}>{word.word}<ArrowRight size={12} /></Link>)}</div>}
          {items.length > 0 && <p className="spelling-guide">
            填空自测不改变答题成绩或复习时间。开启记录后，可按最近的拼写结果重练。
            <Link href="/stats#spelling">查看拼写分组 <ArrowRight size={14} /></Link>
          </p>}
          <p>专项练习结束后，可勾选想再练的词，换成听音或看中文选英文。重练不计入正式成绩。</p>
          <div className="finish-actions">
            {items.length > 0 && <button type="button" className="button button-primary" onClick={() => setRecalling(true)}>语境填空自测<ArrowRight size={15} /></button>}
            {wrongAnswers.length > 0 && <Link href="/study?mode=mistakes" className="button button-soft">巩固错题</Link>}
            <Link href={wrongAnswers.length ? "/practice?scope=mistaken" : "/practice?scope=all"} className="button button-soft">
              {wrongAnswers.length ? "待巩固词专项" : "换个题型练习"}
            </Link>
            {wrongAnswers.length > 0 && <Link href="/mistakes" prefetch={false} className="button button-quiet">筛选错题</Link>}
            <Link href="/stats#review" prefetch={false} className="button button-quiet">查看到期明细</Link>
            <Link href="/collection" className="button button-quiet">筛选生词练习</Link>
            <Link href="/reports" className="button button-quiet">每日回顾</Link>
            <Link href="/stats" className="button button-soft">学习统计</Link>
            <Link href="/app" className="button button-quiet">回到首页</Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="study-page">
      <div className="study-top">
        <Link className="back-link" href="/app"><ArrowLeft size={15} />退出本轮</Link>
        <div className="session-label"><Sparkles size={14} />{initialWordId ? "单词练习" : modeLabels[mode]}<span>·</span>{mode === "mistakes" || mode === "review-all" ? "全部词书" : initialWordId ? word.unit : book.name}</div>
        <details className="study-help"><summary aria-label="查看练习提示"><CircleHelp size={18} /></summary><p>读句子上下文，再选择最合适的含义。可按 1–4 选择，按 Enter 进入下一题。每题作答后立即保存，退出不会丢失已答记录。</p></details>
      </div>
      <div className="study-progress-row"><span>第 {index + 1} 题</span><div className="study-progress-track"><span style={{ width: ((index + Number(resolved)) / queue.length * 100) + "%" }} /></div><span>{index + 1} / {queue.length}</span></div>
      <section className="question-card" aria-label={`练习 ${word.word}`}>
        <div className="question-kicker"><span className="question-dot" />语境猜词</div>
        <div className="word-display"><span className="word-label">目标词</span><h1>{word.word}</h1><div className="word-meta"><span>{word.phonetic}</span><span>{word.partOfSpeech}</span></div></div>
        {source && <StudyWordTools word={word} book={source} progress={initialProgress} resolved={resolved} />}
        <div className="sentence-box"><span className="sentence-label">读句子，找线索</span><p>{word.context.split(new RegExp("(" + escapePattern(word.word) + ")", "i")).map((part, partIndex) => part.toLowerCase() === word.word.toLowerCase() ? <mark key={partIndex}>{part}</mark> : part)}</p></div>
        <h2 className="question-title">{word.prompt}</h2>
        <div className="answer-list">
          {choiceOrder(word.id).map((choiceIndex, position) => {
            const choice = word.choices[choiceIndex];
            let state = "";
            if (resolved && choiceIndex === word.answerIndex) state = " answer-correct";
            else if (resolved && choiceIndex === selected) state = " answer-wrong";
            return <button className={"answer-option" + state} type="button" key={choice} onClick={() => choose(choiceIndex)} disabled={resolved}><span className="answer-letter">{String.fromCharCode(65 + position)}</span><span>{choice}</span>{resolved && choiceIndex === word.answerIndex && <Check size={17} className="answer-check" />}</button>;
          })}
        </div>
        {resolved && <div className={correct ? "feedback-box feedback-good" : "feedback-box feedback-review"} role="status"><span className="feedback-icon">{correct ? <Check size={17} /> : <RotateCcw size={16} />}</span><div><strong>{correct ? "回答正确，抓住了语境线索。" : "这道题先记入错题复习。"}</strong><p>{word.explanation}</p><p>{correct ? `下次复习：${new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(dueAt))}` : "已安排 10 分钟后再复习，也可以从错题本立即重练。"}</p></div></div>}
        <div className="question-footer"><span>{resolved ? "本题已记录" : "选中最符合语境的一项"}</span>{resolved ? <button className="button button-primary" type="button" onClick={next}>{index + 1 === queue.length ? "查看本轮结果" : "下一题"}<ArrowRight size={15} /></button> : <span className="muted">按 1–4 快速选择</span>}</div>
      </section>
      <p className="study-disclaimer">语境练习 · {currentAccount() ? "进度自动同步到账号" : "进度保存在当前浏览器"} · 每日目标按当天练过的不同单词计数</p>
    </div>
  );
}
