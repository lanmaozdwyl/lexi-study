"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { ArrowRight, Brain } from "lucide-react";
import {
  analyzeMemoryHealth,
  buildForgettingCurve,
  predictedThresholdDay,
  type MemoryTierId,
} from "@/lib/memory-health";
import {
  readRetentionTarget,
  RETENTION_PRESETS,
  saveRetentionTarget,
  subscribeRetentionTarget,
} from "@/lib/retention-target";
import type { WordItem } from "@/lib/study-data";
import type { StudyProgress } from "@/lib/study-engine";
import type { QueueDeckOption } from "@/lib/study-planner";
import styles from "./memory-health-panel.module.css";

const MAX_WORD_CHIPS = 24;
const SVG_W = 520;
const SVG_H = 180;
const PAD_L = 44;
const PAD_R = 16;
const PAD_T = 16;
const PAD_B = 28;
const PLOT_W = SVG_W - PAD_L - PAD_R;
const PLOT_H = SVG_H - PAD_T - PAD_B;
const HORIZON_DAYS = 30;
const Y_GRID = [100, 90, 70, 50] as const;
const X_TICKS = [0, 7, 15, 30] as const;

function xPos(day: number): number {
  return PAD_L + (Math.min(HORIZON_DAYS, Math.max(0, day)) / HORIZON_DAYS) * PLOT_W;
}

function yPos(percent: number): number {
  return PAD_T + ((100 - Math.min(100, Math.max(0, percent))) / 100) * PLOT_H;
}

type Props = {
  progress: StudyProgress;
  now: Date;
  words: ReadonlyMap<string, WordItem>;
  deck: QueueDeckOption;
  action: { href: string; label: string };
};

export function MemoryHealthPanel({ progress, now, words, deck, action }: Props) {
  const retentionTarget = useSyncExternalStore(
    subscribeRetentionTarget,
    readRetentionTarget,
    () => "standard" as const,
  );
  const [selectedTier, setSelectedTier] = useState<MemoryTierId | null>(null);

  const report = analyzeMemoryHealth(progress, now, deck);
  const byId = new Map(report.words.map((item) => [item.id, item]));
  const preset =
    RETENTION_PRESETS.find((item) => item.id === retentionTarget) ?? RETENTION_PRESETS[1];
  const curve = buildForgettingCurve(report.curveStabilityDays, HORIZON_DAYS);
  const thresholdDay = predictedThresholdDay(report.curveStabilityDays, preset.percent);

  const linePoints = curve
    .map((pt) => `${xPos(pt.day).toFixed(1)},${yPos(pt.retention).toFixed(1)}`)
    .join(" ");
  const areaPoints = [
    `${xPos(0).toFixed(1)},${yPos(0).toFixed(1)}`,
    linePoints,
    `${xPos(HORIZON_DAYS).toFixed(1)},${yPos(0).toFixed(1)}`,
  ].join(" ");
  const targetY = yPos(preset.percent);
  const showDot = thresholdDay <= HORIZON_DAYS;

  const defaultTier =
    report.tiers.find((tier) => tier.count > 0)?.id ?? "fragile";
  const activeTierId = selectedTier ?? defaultTier;
  const activeTier =
    report.tiers.find((tier) => tier.id === activeTierId) ?? report.tiers[0];
  const visibleIds = activeTier.wordIds.slice(0, MAX_WORD_CHIPS);

  const rescueHref =
    report.mistakenCount > 0
      ? "/study?mode=mistakes"
      : report.overdueCount > 0
        ? "/study?mode=review-all"
        : action.href;
  const rescueLabel =
    report.mistakenCount > 0
      ? "去巩固错词"
      : report.overdueCount > 0
        ? "去复习到期词"
        : action.label;

  return (
    <section
      id="memory"
      className={`panel ${styles.panel}`}
      aria-labelledby="memory-heading"
    >
      <div className={styles.head}>
        <div>
          <h2 id="memory-heading">
            <Brain size={19} aria-hidden />
            记忆健康度与遗忘曲线
          </h2>
          <p className={styles.hint}>{preset.hint}</p>
        </div>
        <div
          className={styles.presets}
          role="group"
          aria-label="目标记忆保持率"
        >
          {RETENTION_PRESETS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={styles.presetBtn}
              aria-pressed={item.id === retentionTarget}
              onClick={() => saveRetentionTarget(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.kpis}>
        <div className={styles.kpiCard}>
          <span>预估当前保持率</span>
          <strong>
            {report.averageRetrievability === null
              ? "—"
              : `${report.averageRetrievability}%`}
          </strong>
        </div>
        <div className={styles.kpiCard}>
          <span>中位记忆稳定度</span>
          <strong>
            {report.totalLearned === 0 ? "—" : `${report.medianStabilityDays} 天`}
          </strong>
        </div>
        <div className={styles.kpiCard}>
          <span>遗忘高危词</span>
          <strong>
            {report.fragileCount}
            <small> 词</small>
          </strong>
          <Link href={rescueHref} prefetch={false} className={styles.rescueLink}>
            {rescueLabel}
            <ArrowRight size={13} aria-hidden />
          </Link>
        </div>
      </div>

      <div className={styles.layout}>
        <div className={styles.tiersCol}>
          <div className={styles.stackedBar} aria-hidden="true">
            {report.totalLearned > 0 ? (
              report.tiers.map(
                (tier) =>
                  tier.count > 0 && (
                    <span
                      key={tier.id}
                      className={styles[`seg_${tier.id}`]}
                      style={{ flexGrow: tier.count }}
                    />
                  ),
              )
            ) : (
              <span className={styles.segEmpty} />
            )}
          </div>

          <div
            className={styles.tierGrid}
            role="group"
            aria-label="按记忆稳固度筛选词条"
          >
            {report.tiers.map((tier) => (
              <button
                key={tier.id}
                type="button"
                className={styles.tierBtn}
                data-tier={tier.id}
                aria-pressed={tier.id === activeTier.id}
                onClick={() => setSelectedTier(tier.id)}
              >
                <span className={styles.tierLabel}>
                  <i className={styles[`dot_${tier.id}`]} aria-hidden="true" />
                  {tier.label}
                </span>
                <strong className={styles.tierCount}>
                  {tier.count}
                  <small> · {tier.percent}%</small>
                </strong>
              </button>
            ))}
          </div>

          <div className={styles.tierDetail} aria-live="polite">
            <p className={styles.tierDesc}>
              {activeTier.label}：{activeTier.description}
            </p>
            {report.totalLearned === 0 ? (
              <p className={styles.emptyText}>
                完成首轮学习后，这里会按记忆稳定度自动分布并列出最急需复习的词条。
              </p>
            ) : visibleIds.length > 0 ? (
              <>
                <div className={styles.chips}>
                  {visibleIds.map((id) => {
                    const snap = byId.get(id);
                    const word = words.get(id);
                    const pct = snap ? Math.round(snap.retrievability * 100) : null;
                    return word ? (
                      <Link
                        key={id}
                        href={`/words/${id}`}
                        prefetch={false}
                        className={styles.chip}
                      >
                        <span lang="en">{word.word}</span>
                        {pct !== null && <small>{pct}%</small>}
                      </Link>
                    ) : (
                      <span key={id} className={styles.chipMuted}>
                        历史词条
                        {pct !== null && <small>{pct}%</small>}
                      </span>
                    );
                  })}
                </div>
                {activeTier.wordIds.length > MAX_WORD_CHIPS && (
                  <p className={styles.hint}>
                    仅展示前 {MAX_WORD_CHIPS} 词（按当前保持率从低到高排序）。
                  </p>
                )}
              </>
            ) : (
              <p className={styles.emptyText}>当前稳固度层级暂无词条。</p>
            )}
          </div>
        </div>

        <div className={styles.curveCol}>
          <div className={styles.curveCard}>
            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              className={styles.curveSvg}
              role="img"
              aria-label="30 天遗忘曲线预测图"
            >
              {Y_GRID.map((pct) => {
                const y = yPos(pct);
                return (
                  <g key={pct}>
                    <line
                      x1={PAD_L}
                      y1={y}
                      x2={SVG_W - PAD_R}
                      y2={y}
                      className={styles.gridLine}
                    />
                    <text
                      x={PAD_L - 8}
                      y={y + 4}
                      textAnchor="end"
                      className={styles.axisText}
                    >
                      {pct}%
                    </text>
                  </g>
                );
              })}

              <line
                x1={PAD_L}
                y1={yPos(0)}
                x2={SVG_W - PAD_R}
                y2={yPos(0)}
                className={styles.baseLine}
              />

              {X_TICKS.map((day) => (
                <text
                  key={day}
                  x={xPos(day)}
                  y={SVG_H - 8}
                  textAnchor={day === 0 ? "start" : day === HORIZON_DAYS ? "end" : "middle"}
                  className={styles.axisText}
                >
                  {day}天
                </text>
              ))}

              <polygon points={areaPoints} className={styles.curveArea} />
              <polyline points={linePoints} className={styles.curveLine} />

              <line
                x1={PAD_L}
                y1={targetY}
                x2={SVG_W - PAD_R}
                y2={targetY}
                className={styles.targetLine}
              />

              {showDot && (
                <circle
                  cx={xPos(thresholdDay)}
                  cy={targetY}
                  r={5}
                  className={styles.targetDot}
                />
              )}
            </svg>
            <p className={styles.curveCaption} role="status">
              {report.isSampleCurve
                ? `示例曲线（稳定度 3 天）：按 ${preset.percent}% 目标线，约第 ${thresholdDay} 天触发复习。完成首轮学习后将按你的真实答题稳定度自动更新。`
                : `按当前中位稳定度 ${report.curveStabilityDays} 天估算，约第 ${thresholdDay} 天降至 ${preset.percent}% 目标线附近触发复习。`}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
