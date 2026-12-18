"use client";

import { wordClassLabel } from "@/lib/learner-gloss";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookMarked,
  BookOpen,
  BookOpenText,
  ChevronDown,
  ChevronUp,
  Compass,
  Flame,
  Headphones,
  RotateCcw,
  Sparkles,
  Stethoscope,
  Target,
  type LucideIcon,
} from "lucide-react";
import styles from "./study-shortcuts-mobile.module.css";
import { STUDY_SHORTCUTS, getShortcutsToggleState, toggleShortcutsCollapsed } from "@/lib/study-shortcuts-mobile";
import { isOfficialBookId, isOfficialWordId } from "@/lib/official-catalog";
import { useBookMembership } from "@/lib/use-book-membership";
import { formatCount } from "@/lib/study-data";
import { bookTotalCount, catalogBooks, catalogBookWords, catalogWords } from "@/lib/study-catalog";
import { useAccountSync } from "@/lib/account-sync";
import { AnimatedNumber } from "./animated-number";
import { PlanSettingsForm, PlanSummary } from "./study-plan";
import { useStoredProgress } from "@/lib/study-progress";
import { studyAction } from "@/lib/study-insights";
import { activeBookWordCount, newWordsOn, totalDueCount } from "@/lib/study-planner";
import { dateKey, getBookStats, getProgressStats } from "@/lib/study-engine";

const subscribe = () => () => {};

type ShortcutMeta = {
  icon: LucideIcon;
  subtitle: string;
};

const DEFAULT_SHORTCUT_META: ShortcutMeta = {
  icon: Sparkles,
  subtitle: "快捷学习入口",
};

const SHORTCUT_META: Record<string, ShortcutMeta> = {
  "/vocab-test": { icon: Compass, subtitle: "30 题阶梯定级" },
  "/wordbooks": { icon: BookOpenText, subtitle: "八大阶段核心词库" },
  "/collection": { icon: BookMarked, subtitle: "收藏与熟悉度筛练" },
  "/mistakes": { icon: Stethoscope, subtitle: "错词重测与巩固" },
  "/practice?scope=all": { icon: Headphones, subtitle: "听音、填空与拼写" },
  "/reports": { icon: BarChart3, subtitle: "每周节奏与增量" },
};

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
  const allDue = totalDueCount(progress, now);
  const activeCount = activeBookWordCount(progress);
  const capped = progress.studyPlan?.newLimit != null && newWordsOn(progress, dateKey(now)) >= progress.studyPlan.newLimit;
  const { week } = stats;
  const chartMax = Math.max(4, ...week.map((item) => item.value));
  const dailyPercent = Math.min(100, Math.round((stats.dailyDone / progress.dailyGoal) * 100));
  const allBooks = catalogBooks(progress);
  const activeBook = allBooks.find((book) => book.id === progress.activeWordbook) ?? allBooks[0];
  const membership = useBookMembership(stats.learnedIds.some(isOfficialWordId));
  const bookStats = getBookStats(progress, activeBook.id, membership.index);
  const totalInBook = Math.max(bookStats.wordCount, bookTotalCount(activeBook.id, progress), activeCount);
  const newToday = action.queue.filter((word) => !progress.words[word.id]).length;
  const focusWord =
    catalogWords(progress, false).find((word) => word.id === stats.mistakeIds[0]) ??
    catalogBookWords(activeBook.id, progress)[0] ??
    catalogWords(progress)[0];
  const [shortcutsCollapsed, setShortcutsCollapsed] = useState(false);
  const shortcutsToggle = getShortcutsToggleState(shortcutsCollapsed);
  const hour = new Date().getHours();
  const greeting = hour < 6 ? "夜深了" : hour < 12 ? "早上好" : hour < 18 ? "下午好" : "晚上好";
  const weekday = new Intl.DateTimeFormat("zh-CN", { weekday: "long" }).format(new Date());

  return (
    <div className={`dashboard-page ${styles.dashboardMobile}`}>
      <section className="welcome-row">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" />{weekday} · 继续你的学习节奏</div>
          <h1>{greeting}，<em>{sync.account?.displayName ?? "学习者"}。</em></h1>
          <p className="page-lede">
            {action.queue.length
              ? `${activeBook.name} · 本轮复习 ${action.queue.length - newToday} 词，新学 ${newToday} 词。`
              : isOfficialBookId(activeBook.id) && !catalogBookWords(activeBook.id, progress).length
                ? `${activeBook.name}（${formatCount(totalInBook)} 词）已就绪，点击即可开始语境记忆。`
                : capped
                  ? "今天的新词额度已用完。可以继续复习，或调整学习计划。"
                  : bookStats.percent === 100
                    ? "当前词书已学完，可以换书或查看接下来的复习安排。"
                    : "今日目标已完成，可以休息，也可以再学一组。"}
          </p>
        </div>
        <div className="welcome-actions">
          <PlanSettingsForm
            key={JSON.stringify([sync.account?.id, progress.dailyGoal, progress.studyPlan])}
            progress={progress}
            owner={sync.account?.id}
            now={now}
          />
          <Link href={action.href} className="button button-primary">
            <Sparkles size={17} />
            {action.label}
            <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <section className="stat-grid" aria-label="学习概况">
        <article className="stat-card stat-progress lexi-enter lexi-delay-1">
          <div className="stat-top"><span>今日目标</span><span className="stat-icon green"><Target size={17} /></span></div>
          <div className="stat-value"><AnimatedNumber value={stats.dailyDone} durationMs={450} /><small> / {progress.dailyGoal} 词</small></div>
          <div className="progress-track"><span style={{ width: dailyPercent + "%" }} /></div>
          <div className="stat-caption"><span>{dailyPercent}% 已完成</span><span>{dailyPercent === 100 ? "已达标" : `还差 ${Math.max(0, progress.dailyGoal - stats.dailyDone)} 词`}</span></div>
        </article>
        <article className="stat-card lexi-enter lexi-delay-2">
          <div className="stat-top"><span>全部待复习</span><span className="stat-icon lavender"><RotateCcw size={17} /></span></div>
          <div className="stat-value"><AnimatedNumber value={allDue} durationMs={450} /><small> 个词</small></div>
          <Link href={allDue ? "/study?mode=review-all" : "/stats"} className="stat-caption single">{allDue ? "跨词书复习" : "查看复习日历"} →</Link>
        </article>
        <article className="stat-card lexi-enter lexi-delay-3">
          <div className="stat-top"><span>连续学习</span><span className="stat-icon peach"><Flame size={17} /></span></div>
          <div className="stat-value"><AnimatedNumber value={stats.streak} durationMs={450} /><small> 天</small></div>
          <p className="stat-caption single">稳定比突击更重要</p>
        </article>
        <article className="stat-card lexi-enter lexi-delay-4">
          <div className="stat-top"><span>已经学过</span><span className="stat-icon blue"><BookOpen size={17} /></span></div>
          <div className="stat-value"><AnimatedNumber value={stats.learnedIds.length} formatter={formatCount} durationMs={520} /><small> 个词</small></div>
          <Link href="/stats" className="stat-caption single">查看学习统计 →</Link>
        </article>
      </section>

      <section className="main-grid">
        <div className="left-stack">
          <article className="panel continue-panel">
            <div className="panel-heading">
              <div><span className="section-kicker">当前词书</span><h2>{bookStats.pending ? "今日学习" : bookStats.learned ? "接着上次的进度" : "从语境例句开始积累"}</h2></div>
              <Link href="/wordbooks" className="text-link">切换阶段词书 <ArrowUpRight size={14} /></Link>
            </div>
            <div className="book-feature">
              <div className={"book-art " + activeBook.tint}>
                <div className="book-shine" />
                <span className="book-edition">词舟 · 核心词库</span>
                <strong>{activeBook.mark}</strong>
                <span className="book-art-caption">{activeBook.name}</span>
              </div>
              <div className="book-info">
                <div className="book-info-top"><span className="tag tag-green">正在学习</span><span className="muted">{activeBook.category}</span></div>
                <h3>{activeBook.name}</h3>
                <p>{activeBook.subtitle}</p>
                <div className="book-progress-label"><span>已经学过</span><strong>{bookStats.pending ? "进度待加载" : bookStats.percent + "%"}</strong></div>
                <div className="progress-track"><span style={{ width: bookStats.percent + "%" }} /></div>
                <div className="book-progress-label bottom">
                  <span>{bookStats.pending ? "—" : formatCount(bookStats.learned)} / {formatCount(totalInBook)} 词</span>
                  <span>{activeBook.category === "自定义" ? "我的自建词表" : "官方分阶段词书"}</span>
                </div>
                <Link href="/study" className="button button-dark">
                  {action.queue.length ? "继续学习" : "开始学习"}
                  <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          </article>

          <div className={styles.shortcutsWrap}>
            <div
              id="study-shortcuts-grid"
              className={`study-shortcuts ${styles.shortcutsGrid}`}
              data-collapsed={shortcutsCollapsed ? "true" : "false"}
            >
              {STUDY_SHORTCUTS.map((item) => {
                const meta = SHORTCUT_META[item.href] ?? DEFAULT_SHORTCUT_META;
                const Icon = meta.icon;
                const linkClass = [
                  "shortcut-item",
                  item.fullWidth ? "import-shortcut" : "",
                  item.tier === "secondary" ? styles.secondaryShortcut : "",
                ].filter(Boolean).join(" ");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={item.prefetch}
                    className={linkClass}
                    aria-label={item.label}
                  >
                    <div className="shortcut-main">
                      <span className="shortcut-icon" aria-hidden="true">
                        <Icon size={17} strokeWidth={2} />
                      </span>
                      <span className="shortcut-copy">
                        <span className="shortcut-label">{item.label}</span>
                        <span className="shortcut-sub">{meta.subtitle}</span>
                      </span>
                    </div>
                    <ArrowUpRight className="shortcut-arrow" size={16} aria-hidden="true" />
                  </Link>
                );
              })}
            </div>
            <div className={styles.shortcutsToggleRow}>
              <button
                type="button"
                className={styles.shortcutsToggle}
                aria-expanded={shortcutsToggle.expanded}
                aria-controls="study-shortcuts-grid"
                onClick={() => setShortcutsCollapsed(toggleShortcutsCollapsed)}
              >
                {shortcutsToggle.label}
                {shortcutsCollapsed ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronUp size={15} aria-hidden="true" />}
              </button>
            </div>
          </div>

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
                    <div className="bar-rail"><span className={index === 6 ? "bar-fill current" : "bar-fill"} style={{ height: (item.value / chartMax) * 100 + "%" }} /></div>
                    <span className={index === 6 ? "bar-label today" : "bar-label"}>{item.day}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="chart-footnote"><span><i className="legend-dot" />每日主动回忆</span><span>连续学习的力量，会在时间里显现。</span></div>
          </article>
        </div>

        <aside className="right-stack">
          <PlanSummary progress={progress} now={now} />
          {focusWord ? (
            <article className="focus-card">
              <div className="focus-topline"><span><Sparkles size={14} />今日一词</span><span className="focus-index">语境卡片</span></div>
              <div className="focus-word">{focusWord.word}</div>
              <div className="focus-pronunciation">{focusWord.phonetic}<span>{wordClassLabel(focusWord)}</span></div>
              <div className="focus-divider" />
              <p className="focus-context">{focusWord.context}</p>
              <div className="focus-actions">
                <Link href={`/words/${focusWord.id}`} className="focus-link">详情与听写 <ArrowUpRight size={14} /></Link>
                <Link href={`/study/${focusWord.id}`} className="focus-link">放进语境里学 <ArrowRight size={15} /></Link>
              </div>
              <span className="focus-watermark">Aa</span>
            </article>
          ) : (
            <article className="focus-card">
              <div className="focus-topline"><span><Compass size={14} />词汇诊断</span><span className="focus-index">免登录</span></div>
              <div className="focus-word">测一测词汇量</div>
              <p className="focus-context">30 道自适应词频题，2 分钟评估当前水平并匹配最合适的官方千词书。</p>
              <div className="focus-actions">
                <Link href="/vocab-test" className="focus-link">开始自测 <ArrowRight size={15} /></Link>
              </div>
              <span className="focus-watermark">Aa</span>
            </article>
          )}

          <article className="quote-card">
            <span className="quote-mark">“</span>
            <p>记忆不是把答案看熟，而是一次次把它想起来。</p>
            <span className="quote-source">词舟 · 学习理念</span>
          </article>
        </aside>
      </section>

      <section className="bottom-section">
        <div className="section-title-row"><div><span className="section-kicker">分阶段词书</span><h2>备考与日常核心词库</h2></div><Link href="/wordbooks" className="text-link">浏览全部词书<ArrowRight size={14} /></Link></div>
        {membership.error && <button type="button" className="button button-quiet" onClick={membership.retry}>重新加载跨书进度</button>}
        <div className="mini-book-grid">
          {[...allBooks]
            .sort((a, b) => Number(b.id === progress.activeWordbook) - Number(a.id === progress.activeWordbook))
            .slice(0, 3)
            .map((book) => {
              const summary = getBookStats(progress, book.id, membership.index);
              return (
              <Link className="mini-book-card" href={`/wordbooks/${book.id}`} key={book.id}>
                <span className={"mini-book-mark " + book.tint}>{book.mark}</span>
                <span className="mini-book-copy">
                  <strong>{book.name}</strong>
                  <small>{formatCount(summary.wordCount)} 词 · {summary.pending ? "进度待加载" : "已学 " + formatCount(summary.learned)}</small>
                </span>
                <ArrowUpRight size={16} className="mini-book-arrow" />
              </Link>
              );
            })}
        </div>
      </section>

      <div className="local-note">
        <Sparkles size={15} />
        <span>
          {sync.account
            ? "学习记录已绑定账号，答题后会自动同步到这台服务器。"
            : "当前为本地体验。创建账号后，可在其他设备登录并同步学习记录。"}
        </span>
        <Link href="/account" className="text-link">{sync.account ? "账号、离线与导入管理" : "登录与同步"}<ArrowRight size={14} /></Link>
      </div>
    </div>
  );
}
