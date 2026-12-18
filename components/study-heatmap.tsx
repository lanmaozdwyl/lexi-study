"use client";

import { useRef, useState } from "react";
import { CalendarDays, Download, Image as ImageIcon } from "lucide-react";
import { officialBookMeta } from "@/lib/official-catalog";
import { catalogBooks } from "@/lib/study-catalog";
import { dateKey, getProgressStats, type StudyProgress } from "@/lib/study-engine";
import { buildActivityHeatmap, type HeatmapCell } from "@/lib/study-heatmap";
import { downloadCanvasPng, renderCheckinPosterCanvas } from "@/lib/vocab-poster";
import styles from "./study-heatmap.module.css";

const WEEKDAY_LABELS = ["日", "一", "二", "三", "四", "五", "六"];

export function StudyHeatmap({ progress }: { progress: StudyProgress }) {
  const [selectedDate, setSelectedDate] = useState("");
  const [cardUrl, setCardUrl] = useState("");
  const cardCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const now = new Date();
  const todayKey = dateKey(now);
  const heatmap = buildActivityHeatmap(progress.activity, now, 52);
  const stats = getProgressStats(progress, now);

  const allCells: HeatmapCell[] = heatmap.weeks.flatMap((week) => week.cells);
  let todayCell = allCells[0];
  for (const cell of allCells) {
    if (cell.date === todayKey) {
      todayCell = cell;
      break;
    }
    if (!cell.inFuture) {
      todayCell = cell;
    }
  }
  const selectedCell =
    allCells.find((cell) => cell.date === selectedDate && !cell.inFuture) ?? todayCell;

  const activeBook =
    officialBookMeta(progress.activeWordbook) ??
    catalogBooks(progress).find((book) => book.id === progress.activeWordbook);

  function buildPosterPayload() {
    return {
      dailyDone: stats.dailyDone,
      dailyGoal: progress.dailyGoal,
      streak: heatmap.currentStreak,
      learnedTotal: stats.learnedIds.length,
      activeDays: heatmap.totalActiveDays,
      dateLabel: todayKey,
      bookName: activeBook?.name,
    };
  }

  function handleGenerateCard() {
    const canvas = renderCheckinPosterCanvas(buildPosterPayload());
    cardCanvasRef.current = canvas;
    setCardUrl(canvas.toDataURL("image/png"));
  }

  function handleDownloadCard() {
    const canvas = cardCanvasRef.current ?? renderCheckinPosterCanvas(buildPosterPayload());
    cardCanvasRef.current = canvas;
    downloadCanvasPng(canvas, `cizhou-checkin-${todayKey}.png`);
  }

  return (
    <section className={"panel " + styles.panel} aria-labelledby="heatmap-heading">
      <div className={styles.header}>
        <div className={styles.titleBlock}>
          <h2 id="heatmap-heading">
            <CalendarDays size={19} aria-hidden />
            年度学习热力图
          </h2>
          <p className={styles.subtitle}>近 52 周每日词汇练习频次追踪，点击任意日期格可回看当天词量。</p>
        </div>
        <button type="button" className="button button-soft" onClick={handleGenerateCard}>
          <ImageIcon size={15} aria-hidden />
          生成今日打卡卡
        </button>
      </div>

      <div className={styles.kpis}>
        <div className={styles.kpiCard}>
          <span>累计活跃天数</span>
          <strong>
            {heatmap.totalActiveDays}
            <small> 天</small>
          </strong>
        </div>
        <div className={styles.kpiCard}>
          <span>最长连续打卡</span>
          <strong>
            {heatmap.longestStreak}
            <small> 天</small>
          </strong>
        </div>
        <div className={styles.kpiCard}>
          <span>当前连续打卡</span>
          <strong>
            {heatmap.currentStreak}
            <small> 天</small>
          </strong>
        </div>
      </div>

      <div className={styles.scrollWrap}>
        <div className={styles.board}>
          <div className={styles.monthRow} aria-hidden="true">
            <span className={styles.daySpacer} />
            {heatmap.weeks.map((week, idx) => {
              const nextHasLabel = idx === 0 && Boolean(heatmap.weeks[1]?.monthLabel);
              const label = week.monthLabel && !nextHasLabel ? week.monthLabel : "";
              return (
                <span key={idx} className={styles.monthLabel}>
                  {label}
                </span>
              );
            })}
          </div>

          <div className={styles.gridArea}>
            <div className={styles.weekdayCol} aria-hidden="true">
              {WEEKDAY_LABELS.map((label, idx) => (
                <span key={label}>{idx % 2 === 1 ? label : ""}</span>
              ))}
            </div>

            <div className={styles.grid} role="group" aria-label="近 52 周每日学习热力图">
              {heatmap.weeks.map((week, wIdx) => (
                <div key={wIdx} className={styles.weekCol}>
                  {week.cells.map((cell) => {
                    const isSelected = selectedCell?.date === cell.date;
                    return (
                      <button
                        key={cell.date}
                        type="button"
                        className={styles.cell}
                        data-level={cell.level}
                        data-future={cell.inFuture ? "true" : undefined}
                        aria-pressed={isSelected}
                        aria-label={`${cell.date} 练过 ${cell.count} 词`}
                        title={`${cell.date} · 练过 ${cell.count} 词`}
                        disabled={cell.inFuture}
                        onClick={() => setSelectedDate(cell.date)}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className={styles.footer}>
        <div className={styles.readout} aria-live="polite">
          {selectedCell ? `${selectedCell.date} · 练过 ${selectedCell.count} 词` : "点击日期格查看记录"}
        </div>
        <div className={styles.legend} aria-hidden="true">
          <span>少</span>
          <i data-level="0" />
          <i data-level="1" />
          <i data-level="2" />
          <i data-level="3" />
          <i data-level="4" />
          <span>多</span>
        </div>
      </div>

      {cardUrl && (
        <div className={styles.posterPreview} aria-live="polite">
          <div className={styles.posterHead}>
            <span>今日打卡分享卡预览</span>
            <button type="button" className="button button-primary" onClick={handleDownloadCard}>
              <Download size={15} aria-hidden />
              下载打卡卡
            </button>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cardUrl} alt="今日打卡分享卡预览" className={styles.posterImg} />
        </div>
      )}
    </section>
  );
}
