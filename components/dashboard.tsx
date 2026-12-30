"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenText,
  BookOpen,
  ChevronRight,
  CircleCheck,
  Flame,
  History,
  ChevronDown,
  Compass,
  Sparkles,
} from "lucide-react";
import { useAccountSync } from "@/lib/account-sync";
import { bookProgressDisplay } from "@/lib/book-coverage";
import { wordClassLabel } from "@/lib/learner-gloss";
import { analyzeMemoryHealth, buildForgettingCurve, predictedThresholdDay } from "@/lib/memory-health";
import { isOfficialBookId, officialBookMeta } from "@/lib/official-catalog";
import { readRetentionTarget, RETENTION_PRESETS, subscribeRetentionTarget } from "@/lib/retention-target";
import { catalogBooks } from "@/lib/study-catalog";
import { formatCount } from "@/lib/study-data";
import { ORDER_MODE_OPTIONS } from "@/lib/study-deck";
import { getBookStats, getProgressStats, getStudyQueue } from "@/lib/study-engine";
import { reviewPlan, studyAction, studyHistory } from "@/lib/study-insights";
import { totalDueCount } from "@/lib/study-planner";
import { useStoredProgress } from "@/lib/study-progress";
import { useBookMembership } from "@/lib/use-book-membership";
import { useStudyDeckSettings } from "@/lib/use-study-deck";
import { AnimatedNumber } from "./animated-number";
import { HomeCompanionAnchor } from "./companion-slot";
import { DayRoute } from "./day-route";
import { SeaSound } from "./sea-sound";
import home from "./harbor.module.css";
import { BookSwitcherDrawer } from "./book-switcher-drawer";
import cling from "./dashboard-cling.module.css";
import { PlanSettingsForm, PlanSummary } from "./study-plan";

const subscribe = () => () => {};
type AnalyticsTab = "rhythm" | "curve" | "stability" | "skills";

const ANALYTICS_TABS = [
  ["rhythm", "01", "学习节奏"],
  ["curve", "02", "记忆曲线"],
  ["stability", "03", "稳固分布"],
  ["skills", "04", "能力诊断"],
] as const;

export function Dashboard() {
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  if (!ready) return <div className="empty-state" role="status">正在载入学习记录…</div>;
  return <DashboardContent />;
}

// Follow the planner's destination. A book can run out of words or reach
// its daily new-word allowance before the learner reaches the overall goal.
function dailyMission(done: number, goal: number, href: string, reviewOnly: boolean) {
  if (done >= goal) {
    return {
      title: "今日目标已完成",
      note: `今天学了 ${formatCount(done)} 词${done > goal ? "，超出今日目标" : ""}`,
    };
  }
  const learned = done ? `已学 ${formatCount(done)} 词` : null;
  if (href === "/stats" || href === "/wordbooks") {
    const title = href === "/wordbooks" ? "本书暂无新词" : reviewOnly ? "今天只安排复习" : "今日新词已达上限";
    return { title, note: learned ?? "目前没有到期词" };
  }
  if (href === "/study?mode=review-all") {
    return { title: "跨词书复习", note: learned };
  }
  return { title: done ? "今天还剩" : "今日目标", count: goal - done, note: learned };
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
  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);
  const tabListRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<{ x: number; width: number }>({ x: 0, width: 0 });

  useLayoutEffect(() => {
    const list = tabListRef.current;
    if (!list) return;
    const measure = () => {
      const activeBtn = list.querySelector<HTMLButtonElement>('[aria-selected="true"]');
      if (!activeBtn) return;
      setIndicator({ x: activeBtn.offsetLeft, width: activeBtn.offsetWidth });
    };
    measure();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    ro?.observe(list);
    return () => ro?.disconnect();
  }, [analyticsTab]);

  const now = new Date();
  const membership = useBookMembership(true);
  const membershipPending = !membership.index && !membership.error;
  const deckOption = { settings: deckSettings, membership: membership.index, membershipPending };
  const stats = getProgressStats(progress, now, deckOption);
  const action = studyAction(progress, now, deckOption);
  const allDue = totalDueCount(progress, now, deckOption);
  const complete = stats.dailyDone >= progress.dailyGoal;
  const mission = dailyMission(stats.dailyDone, progress.dailyGoal, action.href, progress.studyPlan?.newLimit === 0);
  const allBooks = catalogBooks(progress);
  const activeBook = allBooks.find((book) => book.id === progress.activeWordbook) ?? allBooks[0];
  const activeMeta = officialBookMeta(activeBook.id);
  const bookStats = getBookStats(progress, activeBook.id, membership.index, deckSettings);
  const bookProgress = bookProgressDisplay(bookStats.learned, bookStats.effective);
  const progressPending = bookStats.pending || (Boolean(activeMeta) && membershipPending);
  const checkingStart = Boolean(activeMeta) && membershipPending && complete;
  const focusWord = action.nextQueue[0];
  const adjustments = [
    bookStats.skippedEasy && `已精简 ${formatCount(bookStats.skippedEasy)} 基础词`,
    bookStats.manuallyExcluded && `已移出 ${formatCount(bookStats.manuallyExcluded)} 词`,
  ].filter(Boolean).join(" · ");
  const history30 = studyHistory(progress, 30, now);
  const history14 = history30.series.slice(-14);
  const planCalendar = reviewPlan(progress, now, deckOption);
  // The shell loads official words on demand. A partial catalog can change
  // both the order and the cutoff of the first cross-book batch.
  const overnightCount = planCalendar.due.length === allDue && allDue
    ? getStudyQueue(progress, "review-overnight", now, deckOption).length : 0;
  const forecast7 = planCalendar.days.slice(0, 7);
  const rhythmMax = Math.max(
    4,
    ...history14.map((d) => d.ids.length),
    ...forecast7.map((d) => d.ids.length),
  );
  const memory = analyzeMemoryHealth(progress, now, deckOption);
  const preset = RETENTION_PRESETS.find((p) => p.id === retentionTarget) ?? RETENTION_PRESETS[1];
  const curve = buildForgettingCurve(memory.curveStabilityDays, 30);
  const thresholdDay = predictedThresholdDay(memory.curveStabilityDays, preset.percent);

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
    { label: "非错词占比", value: recoveryPct },
    { label: "长期稳定", value: stabilityPct },
    { label: "近期坚持", value: active7Pct },
  ];

  const rw = 560;
  const rh = 160;
  const padL = Math.max(32, 12 + String(rhythmMax).length * 10);
  const padR = 12;
  const padT = 18;
  const padB = 24;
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

  const emptyRhythm = !history14.some(day => day.ids.length) && !forecast7.some(day => day.ids.length);
  const activeHoverDatum =
    hoveredSlot !== null
      ? hoveredSlot < 14
        ? {
            label: hoveredSlot === 13 ? `今天 (${history14[hoveredSlot].label})` : history14[hoveredSlot].label,
            detail: `练习 ${history14[hoveredSlot].ids.length} 词`,
            leftPct: ((padL + hoveredSlot * slotW + slotW * 0.5) / rw) * 100,
          }
        : {
            label: hoveredSlot === 14 ? "今天稍后" : forecast7[hoveredSlot - 14].label,
            detail: `预计复习 ${forecast7[hoveredSlot - 14].ids.length} 词`,
            leftPct: ((padL + hoveredSlot * slotW + slotW * 0.5) / rw) * 100,
          }
      : null;

  const cw = 560;
  const ch = 160;
  const cPlotW = cw - 40 - 14;
  const cPlotH = ch - 16 - 24;
  const cx = (day: number) => 40 + (day / 30) * cPlotW;
  const cy = (pct: number) => 16 + ((100 - pct) / 100) * cPlotH;
  const curveLine = curve.map((pt) => `${cx(pt.day).toFixed(1)},${cy(pt.retention).toFixed(1)}`).join(" ");
  const curveArea = `${cx(0).toFixed(1)},${cy(0).toFixed(1)} ${curveLine} ${cx(30).toFixed(1)},${cy(0).toFixed(1)}`;

  const activeOrderLabel =
    ORDER_MODE_OPTIONS.find((item) => item.id === deckSettings.orderMode)?.shortLabel ?? "分级乱序";

  return (
    <div className="dashboard-page">
      <section aria-label="学习主看板">
        <article className={home.harbor}>
          <div className={home.scene}>
            <div className={home.title}>
              <h1 aria-label={activeBook.name}>
                <Link prefetch={false} href={`/wordbooks/${activeBook.id}`}
                  aria-label={`查看${activeBook.name}的词表与单元`}>
                  <span className={home.bookName} data-label={activeBook.name}>
                    <span key={activeBook.id} data-book-id={activeBook.id}>{activeBook.name}</span>
                  </span>
                  <ChevronRight size={19} aria-hidden />
                </Link>
              </h1>
              <PlanSettingsForm
                key={JSON.stringify([sync.account?.id, progress.dailyGoal, progress.studyPlan])}
                progress={progress}
                deck={deckOption}
                owner={sync.account?.id}
                now={now}
              />
            </div>
            <div className={home.picture}>
              <HomeCompanionAnchor />
              <SeaSound />
            </div>
          </div>
          <div className={home.mission}>
            <div className={home.today}>
              <h2 className={complete ? home.arrival : home.count}>
                {complete && <CircleCheck size={30} aria-hidden />}
                {mission.title}
                {mission.count !== undefined && (
                  <><strong><AnimatedNumber value={mission.count} durationMs={320} /></strong>词</>
                )}
              </h2>
              {stats.streak > 0 && <span className={home.streak}><Flame size={16} aria-hidden />连续 {stats.streak} 天</span>}
            </div>
            <div className={home.progress}>
              <DayRoute count={stats.dailyDone} goal={progress.dailyGoal} />
              {mission.note && <p>{mission.note}</p>}
            </div>
            {checkingStart ? (
              <button type="button" className={`button button-primary ${home.start}`} disabled>{action.label}</button>
            ) : (
              <Link href={action.href} className={`button button-primary ${home.start}`}
                data-extra={(complete && action.href === "/study?mode=extra") || undefined}>
                {action.href === "/study" ? (stats.dailyDone ? "继续学习" : "开始学习") : action.label}
                <ArrowRight size={20} aria-hidden />
              </Link>
            )}
            <div className={home.dock}>
              <button type="button" onClick={() => {
                setDrawerTab(isOfficialBookId(activeBook.id) ? "official" : "custom");
                setDrawerOpen(true);
              }}>
                <BookOpen size={18} aria-hidden />切换词书
              </button>
              <div className={`stat-card ${home.review}`}>
                <Link prefetch={false} href={allDue ? "/study?mode=review-all" : "/stats#review"}>
                  <History size={18} aria-hidden />
                  <span>待复习 {formatCount(allDue)} 词</span>
                  <span className={home.reviewAction}>{allDue ? "去复习 →" : "查看日历 →"}</span>
                </Link>
              </div>
            </div>
            {overnightCount > 0 && (
              <Link className={home.overnight} href="/study?mode=review-overnight" prefetch={false}>
                <span>隔日复习</span>
                <strong>先复习这 {overnightCount} 个词<ArrowRight size={16} aria-hidden /></strong>
              </Link>
            )}
          </div>
        </article>

        <article className={home.book}>
          <div className={home.bookLine}>
            <div>
              <h2>词书进度</h2>
              <span>{activeOrderLabel}{activeMeta && ` · Lv.${activeMeta.level} · ${activeMeta.cefr}`}</span>
            </div>
          </div>
          <div className={cling.quietProgressText}>
            <strong>{progressPending ? "—" : bookProgress.label}</strong>
            <span>{progressPending ? "进度待加载" : `${formatCount(bookStats.learned)} / ${formatCount(bookStats.effective)} 词`}</span>
          </div>
          <div className="progress-track"><span style={{ width: bookProgress.width }} /></div>
          {membership.error && activeMeta && (
            <button type="button" className="text-link" onClick={membership.retry}>精简索引暂不可用，重试</button>
          )}
          {!progressPending && adjustments && <small className={cling.adjustments}>{adjustments}</small>}
          <Link prefetch={false} href="/stats" className={home.totals}>累计已学 {formatCount(stats.learnedIds.length)} 词 · 统计详情 <ChevronRight size={14} aria-hidden /></Link>
        </article>
        <div className={`${cling.rightStudio} ${home.insights}`}>
          <Link prefetch={false} href="/read" className={cling.dailyStrip}>
            <span className={cling.readPromo}>
              <span className={cling.readIcon}><BookOpenText size={17} aria-hidden /></span>
              <span>
                <strong>每日语境阅读</strong>
                <small>读短文，点词查义</small>
              </span>
            </span>
            <span className={cling.readGo}>
              去阅读 <ArrowRight size={14} aria-hidden />
            </span>
          </Link>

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
                    <span>累计答题正确率</span>
                  </>
                )}
              </div>

              <div ref={tabListRef} className={cling.analyticsTabs} role="tablist" aria-label="学习分析维度">
                {indicator.width > 0 && (
                  <span
                    className={cling.tabIndicator}
                    style={{
                      width: `${indicator.width}px`,
                      transform: `translateX(${indicator.x}px)`,
                    }}
                    aria-hidden="true"
                  />
                )}
                {ANALYTICS_TABS.map(([id, num, label], index) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    id={`analytics-tab-${id}`}
                    aria-controls="dashboard-chart"
                    aria-selected={analyticsTab === id}
                    tabIndex={analyticsTab === id ? 0 : -1}
                    onKeyDown={event => {
                      const count = ANALYTICS_TABS.length;
                      const target = {
                        ArrowRight: (index + 1) % count,
                        ArrowLeft: (index + count - 1) % count,
                        Home: 0,
                        End: count - 1,
                      }[event.key];
                      if (target === undefined) return;
                      event.preventDefault();
                      setAnalyticsTab(ANALYTICS_TABS[target][0]);
                      setHoveredSlot(null);
                      tabListRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[target]?.focus();
                    }}
                    className={cling.analyticsTab}
                    onClick={() => {
                      setAnalyticsTab(id);
                      setHoveredSlot(null);
                    }}
                  >
                    <em aria-hidden>{num}</em>
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div key={analyticsTab} id="dashboard-chart" className={cling.chartPanel} role="tabpanel"
              aria-labelledby={`analytics-tab-${analyticsTab}`}>
              {analyticsTab === "rhythm" && (
                <>
                  {emptyRhythm && !activeHoverDatum && <span className={cling.emptyChart}>完成一轮后，这里会显示学习记录</span>}
                  {activeHoverDatum && (
                    <div
                      className={cling.chartTooltip}
                      style={{ left: `${Math.min(86, Math.max(14, activeHoverDatum.leftPct))}%` }}
                      role="status"
                    >
                      <strong>{activeHoverDatum.label}</strong>
                      {activeHoverDatum.detail}
                    </div>
                  )}
                  <svg
                    viewBox={`0 0 ${rw} ${rh}`}
                    className={cling.svgChart}
                    role="img"
                    aria-label="近 14 天学习量与未来 7 天复习负荷"
                    tabIndex={0}
                    onFocus={() => setHoveredSlot(slot => slot ?? 13)}
                    onBlur={() => setHoveredSlot(null)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setHoveredSlot(null);
                      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                      event.preventDefault();
                      const step = event.key === "ArrowLeft" ? -1 : 1;
                      setHoveredSlot((slot) => Math.min(20, Math.max(0, (slot ?? 13) + step)));
                    }}
                    onMouseLeave={() => setHoveredSlot(null)}
                  >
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
                      const isHovered = hoveredSlot === idx;
                      return (
                        <g key={day.key}>
                          <rect
                            x={x}
                            y={Math.min(y, padT + plotH - 2)}
                            width={Math.max(6, slotW - 8)}
                            height={Math.max(2, h)}
                            rx={3}
                            style={{ animationDelay: `${idx * 22}ms` }}
                            className={[
                              cling.histBar,
                              idx === 13 ? cling.histBarToday : "",
                              isHovered ? cling.histBarHovered : "",
                            ].filter(Boolean).join(" ")}
                          />
                          <rect
                            x={padL + idx * slotW}
                            y={padT}
                            width={slotW}
                            height={plotH}
                            className={cling.barHit}
                            onPointerEnter={() => setHoveredSlot(idx)}
                            onClick={() => setHoveredSlot(idx)}
                          />
                        </g>
                      );
                    })}
                    <polyline points={linePts} className={cling.histLine} />
                    {forecast7.map((day, idx) => {
                      const slot = 14 + idx;
                      const h = (day.ids.length / rhythmMax) * plotH;
                      const x = padL + slot * slotW + 4;
                      const y = padT + plotH - h;
                      const isHovered = hoveredSlot === slot;
                      return (
                        <g key={day.key}>
                          <rect
                            x={x}
                            y={Math.min(y, padT + plotH - 2)}
                            width={Math.max(6, slotW - 8)}
                            height={Math.max(2, h)}
                            rx={3}
                            className={isHovered ? `${cling.forecastBar} ${cling.forecastBarHovered}` : cling.forecastBar}
                          />
                          <rect
                            x={padL + slot * slotW}
                            y={padT}
                            width={slotW}
                            height={plotH}
                            className={cling.barHit}
                            onPointerEnter={() => setHoveredSlot(slot)}
                            onClick={() => setHoveredSlot(slot)}
                          />
                        </g>
                      );
                    })}
                    <text x={padL} y={rh - 6} className={cling.axisText}>{history14[0]?.label}</text>
                    <text x={padL + 14 * slotW - 4} y={rh - 6} textAnchor="end" className={cling.axisText}>今天</text>
                    <text x={rw - padR} y={rh - 6} textAnchor="end" className={cling.axisText}>{forecast7.at(-1)?.label}</text>
                  </svg>
                  <p className={cling.chartCaption}>
                    <span>点按柱形查看明细 · 虚柱为待复习</span>
                    <Link prefetch={false} href="/stats">完整统计 →</Link>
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
                        ? `示例曲线（稳定度 3 天）· 目标线 ${preset.percent}%`
                        : `按中位稳定度 ${memory.curveStabilityDays} 天预测，约第 ${thresholdDay} 天降至 ${preset.percent}% 目标线`}
                    </span>
                    <Link prefetch={false} href="/stats#memory">高危词与目标 →</Link>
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
                    <Link prefetch={false} href={memory.mistakenCount > 0 ? "/study?mode=mistakes" : "/stats#memory"}>
                      {memory.mistakenCount > 0 ? "巩固错词 →" : "查看分层 →"}
                    </Link>
                  </p>
                </>
              )}

              {analyticsTab === "skills" && (
                <>
                  <div className={cling.skillList}>
                    {skillRows.map((row, idx) => (
                      <div key={row.label} className={cling.skillRow}>
                        <span className={cling.skillName}>{row.label}</span>
                        <div className={cling.skillTrack}>
                          <span
                            className={cling.skillFill}
                            style={{ width: `${row.value ?? 0}%`, animationDelay: `${idx * 45}ms` }}
                          />
                        </div>
                        <span className={cling.skillVal}>
                          {row.value === null ? "—" : `${row.value}%`}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className={cling.chartCaption}>
                    <span>基于你的真实作答、拼写、错词恢复与近 7 天打卡记录</span>
                    <Link prefetch={false} href="/practice?scope=all">专项强化 →</Link>
                  </p>
                </>
              )}
            </div>
          </article>
        </div>
      </section>

      <details className={cling.morePanel}>
        <summary className={cling.moreSummary}>
          <span>下一轮计划与{focusWord ? "今日一词" : "词汇诊断"}</span>
          <ChevronDown size={15} className={cling.moreChevron} aria-hidden />
        </summary>
        <div className={cling.moreBody}>
          <section className={cling.lowerGrid}>
            <PlanSummary progress={progress} now={now} deck={deckOption} />
            <aside className="right-stack">
              {focusWord ? (
                <article className="focus-card">
                  <div className="focus-topline"><span><Sparkles size={14} />今日一词</span><span className="focus-index">语境卡片</span></div>
                  <div className="focus-word">{focusWord.word}</div>
                  <div className="focus-pronunciation">{focusWord.phonetic}<span>{wordClassLabel(focusWord)}</span></div>
                  <div className="focus-divider" />
                  <p className="focus-context">{focusWord.context}</p>
                  <div className="focus-actions">
                    <Link prefetch={false} href={`/words/${focusWord.id}`} className="focus-link">详情与听写 <ArrowUpRight size={14} /></Link>
                    <Link prefetch={false} href={`/study/${focusWord.id}`} className="focus-link">放进语境里学 <ArrowRight size={15} /></Link>
                  </div>
                  <span className="focus-watermark">Aa</span>
                </article>
              ) : (
                <article className="focus-card">
                  <div className="focus-topline"><span><Compass size={14} />词汇诊断</span><span className="focus-index">免登录</span></div>
                  <div className="focus-word">测一测词汇量</div>
                  <p className="focus-context">30 道自适应词频题，2 分钟评估当前水平并匹配最合适的官方分级词书。</p>
                  <div className="focus-actions">
                    <Link prefetch={false} href="/vocab-test" className="focus-link">开始自测 <ArrowRight size={15} /></Link>
                  </div>
                  <span className="focus-watermark">Aa</span>
                </article>
              )}
            </aside>
          </section>

          <div className="local-note">
            <Sparkles size={15} />
            <span>
              {sync.account
                ? "学习记录已绑定账号，答题后会自动同步到这台服务器。"
                : "当前为本地体验。创建账号后，可在其他设备登录并同步学习记录。"}
            </span>
            <Link prefetch={false} href="/account" className="text-link">{sync.account ? "账号与同步管理" : "登录与同步"}<ArrowRight size={14} /></Link>
          </div>
        </div>
      </details>

      <BookSwitcherDrawer
        open={drawerOpen}
        action={checkingStart ? undefined : action}
        onClose={() => setDrawerOpen(false)}
        progress={progress}
        deckSettings={deckSettings}
        membership={membership.index}
        initialTab={drawerTab}
      />
    </div>
  );
}
