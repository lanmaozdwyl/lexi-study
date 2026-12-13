"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ArrowRight, ArrowUpRight, BookOpen, Check, Flame, RotateCcw, Sparkles, Target } from "lucide-react";
import { StarterShelf } from "./starter-shelf";
import { formatCount } from "@/lib/study-data";
import { catalogBooks, catalogWords, catalogBookWords } from "@/lib/study-catalog";
import { useAccountSync } from "@/lib/account-sync";
import { setDailyGoal, useStoredProgress } from "@/lib/study-progress";
import { studyAction } from "@/lib/study-insights";
import { getBookStats, getProgressStats, getStudyQueue } from "@/lib/study-engine";

const subscribe = () => () => {};

export function Dashboard() {
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  if (!ready) return <div className="empty-state" role="status">正在载入学习记录…</div>;
  return <DashboardContent />;
}

function DashboardContent() {
  const progress = useStoredProgress();
  const sync = useAccountSync();

  const now = new Date();
  const stats = getProgressStats(progress, now);
  const action = studyAction(progress, now);
  const allDue = getStudyQueue(progress, "review-all", now).length;
  const { week } = stats;
  const chartMax = Math.max(4, ...week.map((item) => item.value));
  const dailyPercent = Math.min(100, Math.round((stats.dailyDone / progress.dailyGoal) * 100));
  const activeBook = catalogBooks(progress).find((book) => book.id === progress.activeWordbook) ?? catalogBooks(progress)[0];
  const bookStats = getBookStats(progress, activeBook.id);
  const newToday = action.queue.filter((word) => !progress.words[word.id]).length;
  const focusWord = catalogWords(progress, false).find((word) => word.id === stats.mistakeIds[0]) ?? catalogBookWords(activeBook.id, progress)[0] ?? catalogWords(progress)[0];
  const hour = new Date().getHours();
  const greeting = hour < 6 ? "夜深了" : hour < 12 ? "早上好" : hour < 18 ? "下午好" : "晚上好";
  const weekday = new Intl.DateTimeFormat("zh-CN", { weekday: "long" }).format(new Date());
  return (
    <div className="dashboard-page">
      <section className="welcome-row">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" />{weekday} · 继续你的学习节奏</div>
          <h1>{greeting}，<em>{sync.account?.displayName ?? "学习者"}。</em></h1>
          <p className="page-lede">{action.queue.length
            ? `${activeBook.name} · 本轮复习 ${action.queue.length - newToday} 词，新学 ${newToday} 词。`
            : bookStats.percent === 100 ? "当前词书已学完，可以换书或查看接下来的复习安排。" : "今日目标已完成，可以休息，也可以再学一组。"}</p>
        </div>
        <div className="welcome-actions"><details className="goal-control"><summary><Target size={15} />每日 {progress.dailyGoal} 词</summary><form onSubmit={(event) => {
          event.preventDefault();
          const value = Number(new FormData(event.currentTarget).get("goal"));
          setDailyGoal(value);
          event.currentTarget.closest("details")?.removeAttribute("open");
        }}><label htmlFor="daily-goal">每天练习多少个不同的词？</label><div><input key={progress.dailyGoal} id="daily-goal" name="goal" type="number" min="1" max="100" defaultValue={progress.dailyGoal} required /><button type="submit" className="button button-primary">保存目标</button></div><small>1–100 词；复习同样计入当天目标。</small></form></details><Link href={action.href} className="button button-primary"><Sparkles size={17} />{action.label}<ArrowRight size={16} /></Link></div>
      </section>

      <section className="stat-grid" aria-label="学习概况">
        <article className="stat-card stat-progress">
          <div className="stat-top"><span>今日目标</span><span className="stat-icon green"><Target size={17} /></span></div>
          <div className="stat-value">{stats.dailyDone}<small> / {progress.dailyGoal} 词</small></div>
          <div className="progress-track"><span style={{ width: dailyPercent + "%" }} /></div>
          <div className="stat-caption"><span>{dailyPercent}% 已完成</span><span>{dailyPercent === 100 ? "已达标" : `还差 ${progress.dailyGoal - stats.dailyDone} 词`}</span></div>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span>全部待复习</span><span className="stat-icon lavender"><RotateCcw size={17} /></span></div>
          <div className="stat-value">{allDue}<small> 个词</small></div>
          <Link href={allDue ? "/study?mode=review-all" : "/stats"} className="stat-caption single">{allDue ? "跨词书复习" : "查看复习日历"} →</Link>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span>连续学习</span><span className="stat-icon peach"><Flame size={17} /></span></div>
          <div className="stat-value">{stats.streak}<small> 天</small></div>
          <p className="stat-caption single">稳定比突击更重要</p>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span>已经学过</span><span className="stat-icon blue"><BookOpen size={17} /></span></div>
          <div className="stat-value">{formatCount(stats.learnedIds.length)}<small> 个词</small></div>
          <Link href="/stats" className="stat-caption single">查看学习统计 →</Link>
        </article>
      </section>

      <section className="main-grid">
        <div className="left-stack">
          <article className="panel continue-panel">
            <div className="panel-heading">
              <div><span className="section-kicker">当前词书</span><h2>{bookStats.learned ? "接着上次的进度" : "从第一组语境题开始"}</h2></div>
              <Link href="/wordbooks" className="text-link">全部词书 <ArrowUpRight size={14} /></Link>
            </div>
            <div className="book-feature">
              <div className={"book-art " + activeBook.tint}>
                <div className="book-shine" />
                <span className="book-edition">词舟 · 核心词汇</span>
                <strong>{activeBook.mark}</strong>
                <span className="book-art-caption">{activeBook.name}</span>
              </div>
              <div className="book-info">
                <div className="book-info-top"><span className="tag tag-green">正在学习</span><span className="muted">{activeBook.category}</span></div>
                <h3>{activeBook.name}</h3>
                <p>{activeBook.subtitle}</p>
                <div className="book-progress-label"><span>已经学过</span><strong>{bookStats.percent}%</strong></div>
                <div className="progress-track"><span style={{ width: bookStats.percent + "%" }} /></div>
                <div className="book-progress-label bottom"><span>{formatCount(bookStats.learned)} / {formatCount(bookStats.wordCount)} 词</span><span>{activeBook.category === "自定义" ? "我的词表" : "体验词表"}</span></div>
                <Link href={action.href} className="button button-dark">{action.queue.length ? "继续学习" : action.label}<ArrowRight size={15} /></Link>
              </div>
            </div>
          </article>

          {!progress.customBooks?.length && <StarterShelf compact />}

          <article className="panel rhythm-panel">
            <div className="panel-heading">
              <div><span className="section-kicker">学习节奏</span><h2>近 7 天的练习量</h2></div>
              <Link className="text-link" href="/stats">查看全部统计 <ArrowUpRight size={14} /></Link>
            </div>
            <div className="chart-area" aria-label="近七天每天练习的不同单词数量">
              <div className="chart-guides"><span>{chartMax} 词</span><span>{Math.round(chartMax / 2)} 词</span><span>0</span></div>
              <div className="bar-chart">
                {week.map((item, index) => (
                  <div className="bar-column" key={item.date}>
                    <div className="bar-value">{item.value}</div>
                    <div className="bar-rail"><span className={index === 6 ? "bar-fill current" : "bar-fill"} style={{ height: (item.value / chartMax * 100) + "%" }} /></div>
                    <span className={index === 6 ? "bar-label today" : "bar-label"}>{item.day}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="chart-footnote"><span><i className="legend-dot" />每日主动回忆</span><span>连续学习的力量，会在时间里显现。</span></div>
          </article>
        </div>

        <aside className="right-stack">
          <article className="focus-card">
            <div className="focus-topline"><span><Sparkles size={14} />今日一词</span><span className="focus-index">语境卡片</span></div>
            <div className="focus-word">{focusWord.word}</div>
            <div className="focus-pronunciation">{focusWord.phonetic}<span>{focusWord.partOfSpeech}</span></div>
            <div className="focus-divider" />
            <p className="focus-context">{focusWord.context}</p>
            <Link href={`/study/${focusWord.id}`} className="focus-link">放进语境里学 <ArrowRight size={15} /></Link>
            <span className="focus-watermark">Aa</span>
          </article>

          <article className="panel plan-panel">
            <div className="panel-heading compact">
              <div><span className="section-kicker">当前词书</span><h2>今天的安排</h2></div>
              <span className="plan-count">{stats.dueToday + newToday} <small>词</small></span>
            </div>
            <div className="plan-list">
              <Link href={stats.dueToday ? "/study?mode=review" : "/stats"} className="plan-item"><span className="plan-symbol review"><RotateCcw size={15} /></span><div><strong>间隔复习</strong><small>当前词书已到期的词</small></div><span className="plan-number">{stats.dueToday}</span></Link>
              <Link href={action.href} className="plan-item"><span className="plan-symbol new"><Sparkles size={15} /></span><div><strong>{action.queue.length ? "本轮新词" : action.label}</strong><small>{action.queue.length ? "复习后继续学新词" : "今日计划已结束"}</small></div><span className="plan-number">{newToday}</span></Link>
              <div className="plan-item"><span className="plan-symbol done"><Check size={15} /></span><div><strong>完成今日目标</strong><small>保持轻松、稳定的节奏</small></div><span className="plan-number">{dailyPercent}%</span></div>
            </div>
            <Link href={stats.dueToday ? "/study?mode=review" : "/stats"} className="plan-cta">{stats.dueToday ? "复习当前词书" : "查看复习日历"} <ArrowRight size={15} /></Link>
          </article>

          <article className="quote-card">
            <span className="quote-mark">“</span>
            <p>记忆不是把答案看熟，而是一次次把它想起来。</p>
            <span className="quote-source">词舟 · 学习理念</span>
          </article>
        </aside>
      </section>

      <section className="bottom-section">
        <div className="section-title-row"><div><span className="section-kicker">我的词书</span><h2>正在积累的词汇</h2></div><Link href="/wordbooks" className="text-link">管理词书<ArrowRight size={14} /></Link></div>
        <div className="mini-book-grid">
          {[...catalogBooks(progress)].sort((a, b) => Number(b.id === progress.activeWordbook) - Number(a.id === progress.activeWordbook)).slice(0, 3).map((book) => (
            <Link className="mini-book-card" href={`/wordbooks/${book.id}`} key={book.id}>
              <span className={"mini-book-mark " + book.tint}>{book.mark}</span>
              <span className="mini-book-copy"><strong>{book.name}</strong><small>{formatCount(book.wordIds.length)} 个词 · 已学 {formatCount(getBookStats(progress, book.id).learned)}</small></span>
              <ArrowUpRight size={16} className="mini-book-arrow" />
            </Link>
          ))}
        </div>
      </section>

      <div className="local-note"><Sparkles size={15} /><span>{sync.account ? "学习记录已绑定账号，答题后会自动同步到这台服务器。" : "当前为本地体验。创建账号后，可在其他设备登录并同步学习记录。"}</span><Link href="/account" className="text-link">{sync.account ? "管理账号" : "登录与同步"}<ArrowRight size={14} /></Link></div>
    </div>
  );
}
