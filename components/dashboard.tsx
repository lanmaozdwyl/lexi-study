"use client";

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
  Shuffle,
  Sparkles,
  Stethoscope,
  Target,
  type LucideIcon,
} from "lucide-react";
import { useAccountSync } from "@/lib/account-sync";
import { wordClassLabel } from "@/lib/learner-gloss";
import { analyzeMemoryHealth, buildForgettingCurve, predictedThresholdDay } from "@/lib/memory-health";
import { isOfficialBookId, officialBookMeta } from "@/lib/official-catalog";
import { readRetentionTarget, RETENTION_PRESETS, subscribeRetentionTarget } from "@/lib/retention-target";
import { bookTotalCount, catalogBooks, catalogBookWords, catalogWords } from "@/lib/study-catalog";
import { formatCount } from "@/lib/study-data";
import {
  floorShortLabel,
  ORDER_MODE_OPTIONS,
  saveStudyDeckSettings,
  summarizeBookWithDeck,
} from "@/lib/study-deck";
import { useStudyDeckSettings } from "@/lib/use-study-deck";
import { dateKey, getBookStats, getProgressStats } from "@/lib/study-engine";
import { reviewPlan, studyAction, studyHistory } from "@/lib/study-insights";
import { activeBookWordCount, newWordsOn, totalDueCount } from "@/lib/study-planner";
import { useStoredProgress } from "@/lib/study-progress";
import { STUDY_SHORTCUTS, getShortcutsToggleState, toggleShortcutsCollapsed } from "@/lib/study-shortcuts-mobile";
import { useBookMembership } from "@/lib/use-book-membership";
import { AnimatedNumber } from "./animated-number";
import { BookCover3D } from "./book-cover-3d";
import { BookSwitcherDrawer } from "./book-switcher-drawer";
import cling from "./dashboard-cling.module.css";
import { PlanSettingsForm, PlanSummary } from "./study-plan";
import styles from "./study-shortcuts-mobile.module.css";

const subscribe = () => () => {};
type AnalyticsTab = "rhythm" | "curve" | "stability" | "skills";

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
  "/wordbooks": { icon: BookOpenText, subtitle: "八大阶段难度分级词库" },
  "/collection": { icon: BookMarked, subtitle: "收藏、笔记与导出打印" },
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
  const deckSettings = useStudyDeckSettings();
  const retentionTarget = useSyncExternalStore(
    subscribeRetentionTarget,
    readRetentionTarget,
    () => "standard" as const,
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<"official" | "custom">("official");
  const [analyticsTab, setAnalyticsTab] = useState<AnalyticsTab>("rhythm");
  const [shortcutsCollapsed, setShortcutsCollapsed] = useState(false);

  const now = new Date();
  const stats = getProgressStats(progress, now);
  const membership = useBookMembership(true);
  const deckOption = { settings: deckSettings, membership: membership.index };
  const action = studyAction(progress, now, deckOption);
  const allDue = totalDueCount(progress, now);
  const activeCount = activeBookWordCount(progress);
  const capped = progress.studyPlan?.newLimit != null && newWordsOn(progress, dateKey(now)) >= progress.studyPlan.newLimit;
  const dailyPercent = Math.min(100, Math.round((stats.dailyDone / progress.dailyGoal) * 100));
  const allBooks = catalogBooks(progress);
  const officialCount = allBooks.filter((b) => isOfficialBookId(b.id)).length;
  const customCount = allBooks.length - officialCount;
  const activeBook = allBooks.find((book) => book.id === progress.activeWordbook) ?? allBooks[0];
  const activeMeta = officialBookMeta(activeBook.id);
  const bookStats = getBookStats(progress, activeBook.id, membership.index);
  const totalInBook = Math.max(bookStats.wordCount, bookTotalCount(activeBook.id, progress), activeCount);
  const deckSummary = summarizeBookWithDeck(activeBook.id, totalInBook, deckSettings, membership.index);
  const newToday = action.queue.filter((word) => !progress.words[word.id]).length;
  const focusWord =
    catalogWords(progress, false).find((word) => word.id === stats.mistakeIds[0]) ??
    catalogBookWords(activeBook.id, progress)[0] ??
    catalogWords(progress)[0];
  const shortcutsToggle = getShortcutsToggleState(shortcutsCollapsed);
  const hour = now.getHours();
  const greeting = hour < 6 ? "夜深了" : hour < 12 ? "早上好" : hour < 18 ? "下午好" : "晚上好";
  const weekday = new Intl.DateTimeFormat("zh-CN", { weekday: "long" }).format(now);

  // Analytics datasets (all strictly derived from real stored records)
  const history30 = studyHistory(progress, 30, now);
  const history14 = history30.series.slice(-14);
  const planCalendar = reviewPlan(progress, now);
  const forecast7 = planCalendar.days.slice(0, 7);
  const rhythmMax = Math.max(
    4,
    ...history14.map((d) => d.ids.length),
    ...forecast7.map((d) => d.ids.length),
  );
  const memory = analyzeMemoryHealth(progress, now);
  const preset = RETENTION_PRESETS.find((p) => p.id === retentionTarget) ?? RETENTION_PRESETS[1];
  const curve = buildForgettingCurve(memory.curveStabilityDays, 30);
  const thresholdDay = predictedThresholdDay(memory.curveStabilityDays, preset.percent);

  // 04 能力诊断 (5 real-data dimensions)
  const spellingRecords = Object.values(progress.spelling?.words ?? {});
  const spellingTotal = spellingRecords.length;
  const spellingRight = spellingRecords.filter((s) => s.lastOutcome === "correct").length;
  const spellingPct = spellingTotal > 0 ? Math.round((spellingRight / spellingTotal) * 100) : null;
  const recoveryPct =
    memory.totalLearned > 0
      ? Math.round(((memory.totalLearned - memory.mistakenCount) / memory.totalLearned) * 100)
      : null;
  const stableCount =
    (memory.tiers.find((t) => t.id === "consolidating")?.count ?? 0) +
    (memory.tiers.find((t) => t.id === "mastered")?.count ?? 0);
  const stabilityPct =
    memory.totalLearned > 0 ? Math.round((stableCount / memory.totalLearned) * 100) : null;
  const active7Pct = Math.round((history30.series.slice(-7).filter((d) => d.ids.length > 0).length / 7) * 100);
  const skillRows = [
    { label: "语境辨义", value: history30.accuracy },
    { label: "主动拼写", value: spellingPct },
    { label: "错词恢复", value: recoveryPct },
    { label: "长期稳定", value: stabilityPct },
    { label: "近期坚持", value: active7Pct },
  ];

  // SVG geometry for 01 学习节奏 (14d history + 7d dashed forecast)
  const rw = 560;
  const rh = 162;
  const padL = 28;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const plotW = rw - padL - padR;
  const plotH = rh - padT - padB;
  const slotW = plotW / 21;
  const linePts = history14
    .map((d, i) => {
      const x = padL + i * slotW + slotW * 0.5;
      const y = padT + plotH - (d.ids.length / rhythmMax) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  // SVG geometry for 02 记忆曲线
  const cw = 560;
  const ch = 162;
  const cPlotW = cw - 40 - 14;
  const cPlotH = ch - 16 - 24;
  const cx = (day: number) => 40 + (day / 30) * cPlotW;
  const cy = (pct: number) => 16 + ((100 - pct) / 100) * cPlotH;
  const curveLine = curve.map((pt) => `${cx(pt.day).toFixed(1)},${cy(pt.retention).toFixed(1)}`).join(" ");
  const curveArea = `${cx(0).toFixed(1)},${cy(0).toFixed(1)} ${curveLine} ${cx(30).toFixed(1)},${cy(0).toFixed(1)}`;

  const activeOrderLabel =
    ORDER_MODE_OPTIONS.find((item) => item.id === deckSettings.orderMode)?.shortLabel ?? "分级乱序";

  return (
    <div className={`dashboard-page ${styles.dashboardMobile}`}>
      <section className="welcome-row">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" />{weekday} · 继续你的学习节奏</div>
          <h1>{greeting}，<em>{sync.account?.displayName ?? "学习者"}。</em></h1>
          <p className="page-lede">
            {action.queue.length
              ? `${activeBook.name} · ${activeOrderLabel} · 本轮复习 ${action.queue.length - newToday} 词，新学 ${newToday} 词。`
              : isOfficialBookId(activeBook.id) && !catalogBookWords(activeBook.id, progress).length
                ? `${activeBook.name}（${formatCount(deckSummary.effective)} 有效词）已就绪，点击即可开始语境记忆。`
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

      <section className={cling.studioSplit} aria-label="学习主看板">
        <article className={cling.bookCard}>
          <div className={cling.bookStage}>
            <div className={cling.stagePills}>
              <button
                type="button"
                className={`${cling.stagePill} ${isOfficialBookId(activeBook.id) ? cling.stagePillActive : ""}`}
                onClick={() => {
                  setDrawerTab("official");
                  setDrawerOpen(true);
                }}
              >
                官方词书 {officialCount}
              </button>
              <button
                type="button"
                className={`${cling.stagePill} ${!isOfficialBookId(activeBook.id) ? cling.stagePillActive : ""}`}
                onClick={() => {
                  setDrawerTab("custom");
                  setDrawerOpen(true);
                }}
              >
                自定义 {customCount}
              </button>
            </div>
            <BookCover3D
              bookId={activeBook.id}
              name={activeBook.name}
              tint={activeBook.tint}
              wordCount={totalInBook}
              mark={activeBook.mark}
              size="lg"
              floating
            />
          </div>

          <div className={cling.bookMeta}>
            <div className={cling.bookTitleRow}>
              <h2>{activeBook.name}</h2>
              {activeMeta && (
                <span className={cling.levelChip}>
                  Lv.{activeMeta.level} · {activeMeta.cefr}
                </span>
              )}
            </div>
            <div className={cling.deckBadgeRow}>
              <span className={cling.deckPill}>
                <Shuffle size={11} aria-hidden />
                {activeOrderLabel}
              </span>
              {deckSummary.skippedEasy > 0 && (
                <Link href={`/wordbooks/${activeBook.id}`} className={`${cling.deckPill} ${cling.deckPillPruned}`}>
                  已精简 {formatCount(deckSummary.skippedEasy)} 基础词（{floorShortLabel(deckSummary.effectiveFloor)}）
                </Link>
              )}
              {deckSummary.manuallyExcluded > 0 && (
                <Link href={`/wordbooks/${activeBook.id}`} className={cling.deckPill}>
                  已移出 {deckSummary.manuallyExcluded} 词
                </Link>
              )}
            </div>
            <div className={cling.progressHeader}>
              <strong>{bookStats.pending ? "待加载" : `${bookStats.percent}%`}</strong>
              <span>
                {bookStats.pending ? "—" : formatCount(bookStats.learned)} /{" "}
                {formatCount(deckSummary.skippedEasy > 0 ? deckSummary.effective : totalInBook)} 词
                {deckSummary.skippedEasy > 0 ? `（原 ${formatCount(totalInBook)}）` : ""}
              </span>
            </div>
            <div className="progress-track"><span style={{ width: `${bookStats.percent}%` }} /></div>
          </div>

          <div className={cling.bookActions}>
            <Link href="/study" className="button button-primary">
              {action.queue.length ? "继续学习" : "开始学习"}
            </Link>
            <button
              type="button"
              className="button button-soft"
              onClick={() => {
                setDrawerTab(isOfficialBookId(activeBook.id) ? "official" : "custom");
                setDrawerOpen(true);
              }}
            >
              切换词书
            </button>
          </div>
        </article>

        <div className={cling.rightStudio}>
          <section className={`stat-grid ${cling.kpiStrip}`} aria-label="学习概况">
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
              <div className="stat-top"><span>连续打卡</span><span className="stat-icon peach"><Flame size={17} /></span></div>
              <div className="stat-value"><AnimatedNumber value={stats.streak} durationMs={450} /><small> 天</small></div>
              <p className="stat-caption single">稳定比突击更重要</p>
            </article>
            <article className="stat-card lexi-enter lexi-delay-4">
              <div className="stat-top"><span>已经学过</span><span className="stat-icon blue"><BookOpen size={17} /></span></div>
              <div className="stat-value"><AnimatedNumber value={stats.learnedIds.length} formatter={formatCount} durationMs={520} /><small> 个词</small></div>
              <Link href="/stats" className="stat-caption single">查看学习统计 →</Link>
            </article>
          </section>

          <div className={cling.dailyStrip}>
            <Link href="/read" className={cling.readPromo}>
              <span className={cling.readIcon}><BookOpenText size={18} aria-hidden /></span>
              <span>
                <strong>每日语境阅读</strong>
                <small>3 分钟读一篇结合词库高亮的英文短文，支持完形与点词查义</small>
              </span>
            </Link>
            <div className={cling.quickOrderGroup} role="group" aria-label="快捷切换背诵顺序">
              {ORDER_MODE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={cling.orderChip}
                  aria-pressed={deckSettings.orderMode === opt.id}
                  title={opt.description}
                  onClick={() => saveStudyDeckSettings({ orderMode: opt.id })}
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>
            <Link href="/read" className={cling.readGo}>
              去阅读 <ArrowRight size={14} aria-hidden />
            </Link>
          </div>

          <article className={cling.analyticsCard}>
            <div className={cling.analyticsHead}>
              <div className={cling.analyticsKpi}>
                {analyticsTab === "rhythm" && (
                  <>
                    <strong>{history30.distinct}</strong>
                    <span>近 30 天累计练习词数</span>
                  </>
                )}
                {analyticsTab === "curve" && (
                  <>
                    <strong>{memory.averageRetrievability === null ? "—" : `${memory.averageRetrievability}%`}</strong>
                    <span>当前平均记忆保持率</span>
                  </>
                )}
                {analyticsTab === "stability" && (
                  <>
                    <strong>{memory.totalLearned === 0 ? "—" : `${memory.medianStabilityDays} 天`}</strong>
                    <span>中位记忆稳定度</span>
                  </>
                )}
                {analyticsTab === "skills" && (
                  <>
                    <strong>{history30.accuracy === null ? "—" : `${history30.accuracy}%`}</strong>
                    <span>综合答题正确率</span>
                  </>
                )}
              </div>

              <div className={cling.analyticsTabs} role="tablist" aria-label="学习分析维度">
                {(
                  [
                    ["rhythm", "01", "学习节奏"],
                    ["curve", "02", "记忆曲线"],
                    ["stability", "03", "稳固分布"],
                    ["skills", "04", "能力诊断"],
                  ] as const
                ).map(([id, num, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={analyticsTab === id}
                    className={cling.analyticsTab}
                    onClick={() => setAnalyticsTab(id)}
                  >
                    <em>{num}</em>
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className={cling.chartPanel} role="tabpanel">
              {analyticsTab === "rhythm" && (
                <>
                  <svg viewBox={`0 0 ${rw} ${rh}`} className={cling.svgChart} role="img" aria-label="近 14 天学习量与未来 7 天复习负荷">
                    {[0, 0.5, 1].map((ratio) => {
                      const y = padT + plotH * (1 - ratio);
                      return (
                        <g key={ratio}>
                          <line x1={padL} y1={y} x2={rw - padR} y2={y} className={cling.gridLine} />
                          <text x={padL - 5} y={y + 3} textAnchor="end" className={cling.axisText}>
                            {Math.round(rhythmMax * ratio)}
                          </text>
                        </g>
                      );
                    })}
                    <line
                      x1={padL + 14 * slotW}
                      y1={padT}
                      x2={padL + 14 * slotW}
                      y2={padT + plotH}
                      className={cling.dividerLine}
                    />
                    {history14.map((day, idx) => {
                      const h = (day.ids.length / rhythmMax) * plotH;
                      const x = padL + idx * slotW + 4;
                      const y = padT + plotH - h;
                      return (
                        <rect
                          key={day.key}
                          x={x}
                          y={Math.min(y, padT + plotH - 2)}
                          width={Math.max(6, slotW - 8)}
                          height={Math.max(2, h)}
                          rx={3}
                          className={idx === 13 ? `${cling.histBar} ${cling.histBarToday}` : cling.histBar}
                        />
                      );
                    })}
                    <polyline points={linePts} className={cling.histLine} />
                    {forecast7.map((day, idx) => {
                      const h = (day.ids.length / rhythmMax) * plotH;
                      const x = padL + (14 + idx) * slotW + 4;
                      const y = padT + plotH - h;
                      return (
                        <rect
                          key={day.key}
                          x={x}
                          y={Math.min(y, padT + plotH - 2)}
                          width={Math.max(6, slotW - 8)}
                          height={Math.max(2, h)}
                          rx={3}
                          className={cling.forecastBar}
                        />
                      );
                    })}
                    <text x={padL} y={rh - 7} className={cling.axisText}>{history14[0]?.label}</text>
                    <text x={padL + 14 * slotW - 4} y={rh - 7} textAnchor="end" className={cling.axisText}>今天</text>
                    <text x={rw - padR} y={rh - 7} textAnchor="end" className={cling.axisText}>+7 天预报</text>
                  </svg>
                  <p className={cling.chartCaption}>
                    <span>实柱：近 14 天每日主动回忆 · 虚柱：未来 7 天到期复习负荷</span>
                    <Link href="/stats">打开完整统计 →</Link>
                  </p>
                </>
              )}

              {analyticsTab === "curve" && (
                <>
                  <svg viewBox={`0 0 ${cw} ${ch}`} className={cling.svgChart} role="img" aria-label="30 天记忆遗忘曲线预测">
                    {[100, 90, 70, 50].map((pct) => (
                      <g key={pct}>
                        <line x1={40} y1={cy(pct)} x2={cw - 14} y2={cy(pct)} className={cling.gridLine} />
                        <text x={34} y={cy(pct) + 3} textAnchor="end" className={cling.axisText}>{pct}%</text>
                      </g>
                    ))}
                    <polygon points={curveArea} className={cling.curveArea} />
                    <polyline points={curveLine} className={cling.curveLine} />
                    <line x1={40} y1={cy(preset.percent)} x2={cw - 14} y2={cy(preset.percent)} className={cling.targetLine} />
                    {thresholdDay <= 30 && (
                      <circle cx={cx(thresholdDay)} cy={cy(preset.percent)} r={4.5} className={cling.targetDot} />
                    )}
                    {[0, 7, 15, 30].map((day) => (
                      <text
                        key={day}
                        x={cx(day)}
                        y={ch - 6}
                        textAnchor={day === 0 ? "start" : day === 30 ? "end" : "middle"}
                        className={cling.axisText}
                      >
                        {day}天
                      </text>
                    ))}
                  </svg>
                  <p className={cling.chartCaption}>
                    <span>
                      {memory.isSampleCurve
                        ? `示例曲线（稳定度 3 天）· 目标线 ${preset.percent}% · 完成首轮后按真实记录更新`
                        : `按中位稳定度 ${memory.curveStabilityDays} 天预测，约第 ${thresholdDay} 天降至 ${preset.percent}% 目标线`}
                    </span>
                    <Link href="/stats#memory">查看高危词与调整目标 →</Link>
                  </p>
                </>
              )}

              {analyticsTab === "stability" && (
                <>
                  <div className={cling.stackedBar} aria-hidden="true">
                    {memory.totalLearned > 0 ? (
                      memory.tiers.map(
                        (tier) =>
                          tier.count > 0 && (
                            <span
                              key={tier.id}
                              className={cling[`seg_${tier.id}`]}
                              style={{ flexGrow: tier.count }}
                            />
                          ),
                      )
                    ) : (
                      <span style={{ flexGrow: 1, opacity: 0.25 }} />
                    )}
                  </div>
                  <div className={cling.tierList}>
                    {memory.tiers.map((tier) => (
                      <div key={tier.id} className={cling.tierItem}>
                        <span>
                          <i className={`${cling.tierDot} ${cling[`seg_${tier.id}`]}`} aria-hidden="true" />
                          {tier.label}
                        </span>
                        <strong>{tier.count} <small>· {tier.percent}%</small></strong>
                      </div>
                    ))}
                  </div>
                  <p className={cling.chartCaption}>
                    <span>共 {memory.totalLearned} 词已纳入记忆调度，高危词 {memory.fragileCount} 个</span>
                    <Link href={memory.mistakenCount > 0 ? "/study?mode=mistakes" : "/stats#memory"}>
                      {memory.mistakenCount > 0 ? "一键巩固错词 →" : "查看分层词单 →"}
                    </Link>
                  </p>
                </>
              )}

              {analyticsTab === "skills" && (
                <>
                  <div className={cling.skillList}>
                    {skillRows.map((row) => (
                      <div key={row.label} className={cling.skillRow}>
                        <span className={cling.skillName}>{row.label}</span>
                        <div className={cling.skillTrack}>
                          <span
                            className={cling.skillFill}
                            style={{ width: `${row.value ?? 0}%` }}
                          />
                        </div>
                        <span className={cling.skillVal}>
                          {row.value === null ? "—" : `${row.value}%`}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className={cling.chartCaption}>
                    <span>基于你的真实选择、拼写、错词恢复与近 7 天打卡记录计算</span>
                    <Link href="/practice?scope=all">去专项强化 →</Link>
                  </p>
                </>
              )}
            </div>
          </article>
        </div>
      </section>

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

      <section className={cling.lowerGrid}>
        <PlanSummary progress={progress} now={now} />
        <aside className="right-stack">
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
              <p className="focus-context">30 道自适应词频题，2 分钟评估当前水平并匹配最合适的官方分级词书。</p>
              <div className="focus-actions">
                <Link href="/vocab-test" className="focus-link">开始自测 <ArrowRight size={15} /></Link>
              </div>
              <span className="focus-watermark">Aa</span>
            </article>
          )}
        </aside>
      </section>

      <section className="bottom-section">
        <div className="section-title-row">
          <div><span className="section-kicker">分级词书架</span><h2>按难度逐级进阶</h2></div>
          <Link href="/wordbooks" className="text-link">浏览全部词书<ArrowRight size={14} /></Link>
        </div>
        {membership.error && <button type="button" className="button button-quiet" onClick={membership.retry}>重新加载跨书进度</button>}
        <div className="mini-book-grid">
          {[...allBooks]
            .sort((a, b) => Number(b.id === progress.activeWordbook) - Number(a.id === progress.activeWordbook))
            .slice(0, 3)
            .map((book) => {
              const summary = getBookStats(progress, book.id, membership.index);
              const meta = officialBookMeta(book.id);
              return (
                <Link className="mini-book-card" href={`/wordbooks/${book.id}`} key={book.id}>
                  <span className={"mini-book-mark " + book.tint}>{book.mark}</span>
                  <span className="mini-book-copy">
                    <strong>{book.name}</strong>
                    <small>
                      {meta ? `Lv.${meta.level} · ${meta.cefr} · ` : ""}
                      {formatCount(summary.wordCount)} 词 · {summary.pending ? "进度待加载" : "已学 " + formatCount(summary.learned)}
                    </small>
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

      <BookSwitcherDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        progress={progress}
        deckSettings={deckSettings}
        membership={membership.index}
        initialTab={drawerTab}
      />
    </div>
  );
}
