"use client";

import type { PointerEvent } from "react";
import { guestPreview } from "@/lib/guest-preview";
import { CalendarDays, Cloud, Compass, FileText, Layers, Search } from "lucide-react";
import styles from "./bento-showcase.module.css";

const MINI_HEATMAP_COLUMNS: readonly (readonly [number, number, number, number, number, number, number])[] = [
  [0, 1, 2, 1, 0, 2, 1],
  [1, 2, 3, 2, 1, 0, 2],
  [2, 1, 0, 2, 3, 2, 1],
  [1, 3, 4, 2, 2, 1, 0],
  [2, 2, 3, 3, 1, 2, 2],
  [0, 1, 2, 4, 3, 2, 1],
  [2, 3, 2, 1, 2, 3, 4],
  [3, 4, 2, 2, 3, 1, 2],
  [1, 2, 3, 4, 3, 2, 3],
  [2, 3, 4, 3, 4, 2, 1],
];

function handleSpotlightMove(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== "mouse") return;
  const rect = event.currentTarget.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  event.currentTarget.style.setProperty("--mx", `${x.toFixed(1)}px`);
  event.currentTarget.style.setProperty("--my", `${y.toFixed(1)}px`);
}

export function BentoShowcase() {
  return (
    <div className={styles.bentoGrid} data-testid="bento-showcase">
      <article className={`${styles.bentoItem} ${styles.spanTwo}`} onPointerMove={handleSpotlightMove}>
        <div className={styles.itemBody}>
          <div className={styles.itemHeader}>
            <span className={`${styles.iconBadge} ${styles.iconGreen}`} aria-hidden="true">
              <Search size={19} />
            </span>
            <span className={styles.itemKicker}>01 · DICTIONARY</span>
          </div>
          <h3 className={styles.itemTitle}>智能总词库 + 句内点词</h3>
          <p className={styles.itemDesc}>
            内置 4.3 万+ 英汉词库，自动识别过去式、复数与词形还原，支持模糊拼写纠错与中文反查；阅读例句时点击任意生词即可弹窗查释义并收入生词本。
          </p>
        </div>
        <div className={`${styles.itemVisual} ${styles.chipRow}`} aria-hidden="true">
          <span className={`${styles.chip} ${styles.chipAccent}`}>
            <span className={styles.chipCode}>alloc*</span>
            <span>→ allocate v. 分配</span>
          </span>
          <span className={styles.chip}>
            <span>词形还原</span>
            <span className={styles.chipCode}>studied → study</span>
          </span>
          <span className={styles.chip}>
            <span>句内点词</span>
            <span className={styles.chipCode}>resilient adj. 有韧性的</span>
          </span>
        </div>
      </article>

      <article className={styles.bentoItem} onPointerMove={handleSpotlightMove}>
        <div className={styles.itemBody}>
          <div className={styles.itemHeader}>
            <span className={`${styles.iconBadge} ${styles.iconBlue}`} aria-hidden="true">
              <Layers size={19} />
            </span>
            <span className={styles.itemKicker}>02 · PRACTICE</span>
          </div>
          <h3 className={styles.itemTitle}>6 种练习题型 + 错词重测</h3>
          <p className={styles.itemDesc}>
            覆盖语境猜词、例句填空、看中选英、听音辨义、拼写填空与极速刷词六种题型，自动触发错词本轮重测，当场巩固易错词。
          </p>
        </div>
        <div className={`${styles.itemVisual} ${styles.chipRow}`} aria-hidden="true">
          <span className={`${styles.chip} ${styles.chipAccent}`}>语境猜词</span>
          <span className={styles.chip}>例句填空</span>
          <span className={styles.chip}>看中选英</span>
          <span className={styles.chip}>听音辨义</span>
          <span className={styles.chip}>拼写填空</span>
          <span className={styles.chip}>极速刷词</span>
        </div>
      </article>

      <article className={styles.bentoItem} onPointerMove={handleSpotlightMove}>
        <div className={styles.itemBody}>
          <div className={styles.itemHeader}>
            <span className={`${styles.iconBadge} ${styles.iconAmber}`} aria-hidden="true">
              <Compass size={19} />
            </span>
            <span className={styles.itemKicker}>03 · STAGED BOOKS</span>
          </div>
          <h3 className={styles.itemTitle}>8 大阶段千词词书 &amp; 2 分钟测词</h3>
          <p className={styles.itemDesc}>
            打通中考至 GRE 共 8 本完整千词大书；拿不准起点时，先做 30 题阶梯自适应测词，2 分钟锁定合适词书。
          </p>
        </div>
        <div className={`${styles.itemVisual} ${styles.chipRow}`} aria-hidden="true">
          <span className={styles.chip}>中考 · 高考 · 四六级</span>
          <span className={`${styles.chip} ${styles.chipAccent}`}>考研 · 雅思 · 托福 · GRE</span>
        </div>
      </article>

      <article className={styles.bentoItem} onPointerMove={handleSpotlightMove}>
        <div className={styles.itemBody}>
          <div className={styles.itemHeader}>
            <span className={`${styles.iconBadge} ${styles.iconSage}`} aria-hidden="true">
              <FileText size={19} />
            </span>
            <span className={styles.itemKicker}>04 · IMMERSIVE READING</span>
          </div>
          <h3 className={styles.itemTitle}>沉浸阅读 · 文章提词建书</h3>
          <p className={styles.itemDesc}>
            内置精选分级短文与自贴文本阅读器，即时高亮当前词书生词与错词并支持点词即查，一键抽词生成专属词书直接开练。
          </p>
        </div>
        <div className={styles.itemVisual} aria-hidden="true">
          <div className={styles.flowStrip}>
            <span>分级短文高亮</span>
            <span className={styles.flowArrow}>→</span>
            <span>点词即时查</span>
            <span className={styles.flowArrow}>→</span>
            <span>一键抽词成书</span>
          </div>
        </div>
      </article>

      <article className={`${styles.bentoItem} ${styles.spanTwo}`} onPointerMove={handleSpotlightMove}>
        <div className={styles.heatmapSplit}>
          <div className={styles.itemBody}>
            <div className={styles.itemHeader}>
              <span className={`${styles.iconBadge} ${styles.iconGreen}`} aria-hidden="true">
                <CalendarDays size={19} />
              </span>
              <span className={styles.itemKicker}>05 · HEATMAP &amp; POSTER</span>
            </div>
            <h3 className={styles.itemTitle}>52 周学习热力图 &amp; 分享海报</h3>
            <p className={styles.itemDesc}>
              记录过去 365 天每日打卡词汇量与连续学习趋势，支持一键生成高清 PNG 成绩分享海报，完整适配浅色与深色双主题。
            </p>
            <div className={styles.chipRow} aria-hidden="true">
              <span className={`${styles.chip} ${styles.chipAccent}`}>365 天热力图</span>
              <span className={styles.chip}>PNG 海报导出</span>
              <span className={styles.chip}>深浅双主题</span>
            </div>
          </div>

          <div className={styles.heatBox} aria-hidden="true">
            <div className={styles.heatTop}>
              <span>学习节律热力预览</span>
              <span>7 × 10</span>
            </div>
            <div className={styles.heatCols}>
              {MINI_HEATMAP_COLUMNS.map((col, colIdx) => (
                <div key={colIdx} className={styles.heatCol}>
                  {col.map((level, rowIdx) => (
                    <span
                      key={rowIdx}
                      className={styles.heatCell}
                      data-level={level > 0 ? level : undefined}
                    />
                  ))}
                </div>
              ))}
            </div>
            <div className={styles.heatLegend}>
              <span>连续打卡</span>
              <span className={styles.heatSwatches}>
                <span>少</span>
                <i />
                <i data-level="1" />
                <i data-level="2" />
                <i data-level="3" />
                <i data-level="4" />
                <span>多</span>
              </span>
            </div>
          </div>
        </div>
      </article>

      <article className={`${styles.bentoItem} ${styles.spanRowTwo}`} onPointerMove={handleSpotlightMove}>
        <div className={styles.itemBody}>
          <div className={styles.itemHeader}>
            <span className={`${styles.iconBadge} ${styles.iconBlue}`} aria-hidden="true">
              <Cloud size={19} />
            </span>
            <span className={styles.itemKicker}>{guestPreview ? "06 · LOCAL PROGRESS" : "06 · OFFLINE & SYNC"}</span>
          </div>
          <h3 className={styles.itemTitle}>{guestPreview ? "下次回来，接着学" : "PWA 离线可用 & 跨端同步"}</h3>
          <p className={styles.itemDesc}>
            {guestPreview ? "访客版的学习记录只保存在当前浏览器。收藏这个网址，下次用同一浏览器打开，就能接着练习。"
              : "免登录打开即可学习，支持安装为 PWA 独立应用与词书本地缓存，断网也能流畅刷词；提供 JSON 备份核对还原与账号多端进度同步。"}
          </p>
        </div>
        <div className={`${styles.itemVisual} ${styles.syncList}`} aria-hidden="true">
          <div className={styles.syncRow}>
            <span className={styles.syncDot} />
            <span>{guestPreview ? "打开即学，无需邀请码" : "免登录即学 · 本地优先缓存"}</span>
          </div>
          <div className={styles.syncRow}>
            <span className={styles.syncDot} />
            <span>{guestPreview ? "自动保存答题记录" : "PWA 离线可用 · 断网暂存补传"}</span>
          </div>
          <div className={styles.syncRow}>
            <span className={styles.syncDot} />
            <span>{guestPreview ? "随时回看学习报告" : "JSON 备份还原 · 多端增量同步"}</span>
          </div>
        </div>
      </article>
    </div>
  );
}
