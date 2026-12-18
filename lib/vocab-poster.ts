import { formatCount } from "./study-data.ts";
import type { VocabTestResult } from "./vocab-test.ts";

const SANS_FONT = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const SERIF_FONT = 'Georgia, "Times New Roman", serif';

function createCanvas(width: number, height: number): HTMLCanvasElement {
  if (typeof document === "undefined") {
    throw new Error("Canvas rendering requires a browser document environment.");
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string,
  lineWidth = 2,
): void {
  traceRoundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

function defaultDateLabel(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function renderVocabPosterCanvas(
  result: VocabTestResult,
  blindSpotCount: number,
  dateLabel = defaultDateLabel(),
): HTMLCanvasElement {
  const width = 900;
  const height = 1200;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  // Base background
  ctx.fillStyle = "#f7f8f5";
  ctx.fillRect(0, 0, width, height);

  // Emerald header banner
  ctx.fillStyle = "#153e35";
  ctx.fillRect(0, 0, width, 186);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, 186);
  ctx.clip();
  ctx.strokeStyle = "rgba(216, 237, 189, 0.14)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(820, 40, 140, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(820, 40, 210, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = "#ffffff";
  ctx.font = `700 30px ${SANS_FONT}`;
  ctx.fillText("词舟 Lexi Study · 词汇量测评战绩", 52, 74);

  ctx.fillStyle = "#b9d8c7";
  ctx.font = `500 18px ${SANS_FONT}`;
  ctx.fillText(`${dateLabel} · 10 梯度阶梯自适应评估`, 52, 114);

  fillRoundedRect(ctx, 680, 52, 168, 42, 21, "rgba(255, 255, 255, 0.12)", "rgba(216, 237, 189, 0.35)", 1.5);
  ctx.fillStyle = "#e6f5ea";
  ctx.font = `700 17px ${SANS_FONT}`;
  ctx.textAlign = "center";
  ctx.fillText(`Band ${result.abilityBand + 1} / 10`, 764, 79);
  ctx.textAlign = "left";

  // Main hero card
  fillRoundedRect(ctx, 44, 150, 812, 234, 22, "#ffffff", "#dde6de", 2);

  ctx.fillStyle = "#5a7164";
  ctx.font = `700 17px ${SANS_FONT}`;
  ctx.fillText("预估掌握词汇量", 78, 198);

  const countText = formatCount(result.estimatedVocab);
  ctx.fillStyle = "#153e35";
  ctx.font = `700 84px ${SERIF_FONT}`;
  ctx.fillText(countText, 78, 286);
  const countWidth = ctx.measureText(countText).width;

  ctx.fillStyle = "#4d6658";
  ctx.font = `600 28px ${SANS_FONT}`;
  ctx.fillText("词", 90 + countWidth, 282);

  // Level pill
  ctx.font = `700 18px ${SANS_FONT}`;
  const pillW = Math.min(340, ctx.measureText(result.levelLabel).width + 44);
  fillRoundedRect(ctx, 78, 314, pillW, 40, 20, "#e9f4ec");
  ctx.fillStyle = "#1c6b4d";
  ctx.fillText(result.levelLabel, 100, 340);

  // Right metrics inside hero card
  const metricX = 560;
  fillRoundedRect(ctx, metricX, 184, 260, 166, 16, "#f6faf7", "#dce8de", 1.5);
  const heroStats = [
    ["测评答对", `${result.correctCount} / ${result.totalCount} 题`],
    ["诚实跳过", `${result.unknownCount} 题`],
    ["待巩固盲区", `${blindSpotCount} 词`],
  ];
  heroStats.forEach(([label, val], idx) => {
    const rowY = 224 + idx * 46;
    ctx.fillStyle = "#5e7266";
    ctx.font = `500 17px ${SANS_FONT}`;
    ctx.fillText(label, metricX + 22, rowY);
    ctx.fillStyle = "#1d382b";
    ctx.font = `700 19px ${SANS_FONT}`;
    ctx.textAlign = "right";
    ctx.fillText(val, metricX + 238, rowY);
    ctx.textAlign = "left";
  });

  // 8 Exam Coverage Card
  fillRoundedRect(ctx, 44, 406, 812, 466, 22, "#ffffff", "#dde6de", 2);
  ctx.fillStyle = "#20372b";
  ctx.font = `700 22px ${SANS_FONT}`;
  ctx.fillText("各阶段考纲参考覆盖度", 78, 456);

  const coverages = result.coverages.slice(0, 8);
  const barStartX = 242;
  const barWidth = 486;
  coverages.forEach((cov, idx) => {
    const rowY = 506 + idx * 46;
    ctx.fillStyle = "#2f4338";
    ctx.font = `600 18px ${SANS_FONT}`;
    ctx.fillText(truncateText(ctx, cov.name, 150), 78, rowY);

    fillRoundedRect(ctx, barStartX, rowY - 13, barWidth, 14, 7, "#edf1ed");
    const filledW = Math.max(14, Math.round((barWidth * cov.coveragePercent) / 100));
    fillRoundedRect(
      ctx,
      barStartX,
      rowY - 13,
      filledW,
      14,
      7,
      cov.coveragePercent >= 70 ? "#1c6b4d" : "#4e9066",
    );

    ctx.fillStyle = "#1c6b4d";
    ctx.font = `700 18px ${SANS_FONT}`;
    ctx.textAlign = "right";
    ctx.fillText(`${cov.coveragePercent}%`, 816, rowY);
    ctx.textAlign = "left";
  });

  // Recommendation + Blind-spot Summary Card
  fillRoundedRect(ctx, 44, 894, 812, 200, 22, "#eef6ef", "#cfe0d2", 2);
  ctx.fillStyle = "#1c6b4d";
  ctx.font = `700 16px ${SANS_FONT}`;
  ctx.fillText("为你推荐下一本官方词书", 78, 938);

  ctx.fillStyle = "#153e35";
  ctx.font = `700 29px ${SANS_FONT}`;
  ctx.fillText(truncateText(ctx, `《${result.recommendedBook.name}》`, 450), 78, 984);

  ctx.fillStyle = "#4d6658";
  ctx.font = `500 18px ${SANS_FONT}`;
  ctx.fillText(
    truncateText(
      ctx,
      `${result.recommendedBook.subtitle} · ${formatCount(result.recommendedBook.wordCount)} 词`,
      450,
    ),
    78,
    1022,
  );

  ctx.fillStyle = "#62776b";
  ctx.font = `500 16px ${SANS_FONT}`;
  ctx.fillText(`共 ${result.recommendedBook.unitCount} 单元 · 可立即切换并开启语境记忆`, 78, 1058);

  // Blind spot mini card on right
  fillRoundedRect(ctx, 566, 920, 256, 148, 16, "#ffffff", "#d4e3d7", 1.5);
  ctx.fillStyle = "#5a7164";
  ctx.font = `600 16px ${SANS_FONT}`;
  ctx.fillText("本次盲区待巩固", 590, 954);

  ctx.fillStyle = "#1c6b4d";
  ctx.font = `700 46px ${SERIF_FONT}`;
  const spotStr = String(blindSpotCount);
  ctx.fillText(spotStr, 590, 1014);
  const spotW = ctx.measureText(spotStr).width;
  ctx.fillStyle = "#4d6658";
  ctx.font = `600 20px ${SANS_FONT}`;
  ctx.fillText("词", 600 + spotW, 1012);

  ctx.fillStyle = "#697b70";
  ctx.font = `500 14px ${SANS_FONT}`;
  ctx.fillText(blindSpotCount > 0 ? "可在结果页一键收藏到生词本" : "全部答对，词汇基础扎实", 590, 1048);

  // Footer
  ctx.fillStyle = "#1c6b4d";
  ctx.font = `700 21px ${SANS_FONT}`;
  ctx.fillText("cizhou-ag3.pages.dev", 52, 1154);

  ctx.fillStyle = "#6c7c72";
  ctx.font = `500 17px ${SANS_FONT}`;
  ctx.textAlign = "right";
  ctx.fillText("在语境里理解 · 主动回忆 · 及时复习", 848, 1154);
  ctx.textAlign = "left";

  return canvas;
}

export function renderCheckinPosterCanvas(data: {
  dailyDone: number;
  dailyGoal: number;
  streak: number;
  learnedTotal: number;
  activeDays: number;
  dateLabel: string;
  bookName?: string;
}): HTMLCanvasElement {
  const width = 900;
  const height = 1050;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.fillStyle = "#f7f8f5";
  ctx.fillRect(0, 0, width, height);

  // Emerald header banner
  ctx.fillStyle = "#153e35";
  ctx.fillRect(0, 0, width, 184);

  ctx.fillStyle = "#ffffff";
  ctx.font = `700 30px ${SANS_FONT}`;
  ctx.fillText("词舟 Lexi Study · 今日学习打卡", 52, 74);

  ctx.fillStyle = "#b9d8c7";
  ctx.font = `500 18px ${SANS_FONT}`;
  const sub = data.bookName ? `${data.dateLabel} · 在学《${data.bookName}》` : `${data.dateLabel} · 每日词汇坚持`;
  ctx.fillText(truncateText(ctx, sub, 790), 52, 114);

  // Daily progress hero card
  fillRoundedRect(ctx, 44, 150, 812, 326, 22, "#ffffff", "#dde6de", 2);
  ctx.fillStyle = "#5a7164";
  ctx.font = `700 18px ${SANS_FONT}`;
  ctx.fillText("今日已练词汇", 78, 202);

  const doneText = String(data.dailyDone);
  ctx.fillStyle = "#153e35";
  ctx.font = `700 92px ${SERIF_FONT}`;
  ctx.fillText(doneText, 78, 304);
  const doneW = ctx.measureText(doneText).width;

  ctx.fillStyle = "#5d7166";
  ctx.font = `600 30px ${SANS_FONT}`;
  ctx.fillText(`/ ${data.dailyGoal} 词`, 92 + doneW, 300);

  const goalMet = data.dailyDone >= Math.max(1, data.dailyGoal);
  const pillLabel = goalMet ? "已达成今日目标 ✓" : "持续推进中";
  const pillBg = goalMet ? "#e9f4ec" : "#fbf4e9";
  const pillFg = goalMet ? "#1c6b4d" : "#87694f";
  ctx.font = `700 18px ${SANS_FONT}`;
  const pillW = ctx.measureText(pillLabel).width + 44;
  fillRoundedRect(ctx, 820 - pillW, 250, pillW, 44, 22, pillBg);
  ctx.fillStyle = pillFg;
  ctx.textAlign = "center";
  ctx.fillText(pillLabel, 820 - pillW / 2, 279);
  ctx.textAlign = "left";

  const pct = Math.min(100, Math.round((data.dailyDone / Math.max(1, data.dailyGoal)) * 100));
  fillRoundedRect(ctx, 78, 360, 744, 18, 9, "#edf1ed");
  if (pct > 0) {
    fillRoundedRect(ctx, 78, 360, Math.max(18, Math.round((744 * pct) / 100)), 18, 9, "#1c6b4d");
  }

  ctx.fillStyle = "#52685e";
  ctx.font = `600 17px ${SANS_FONT}`;
  ctx.fillText(`今日目标完成度 ${pct}%`, 78, 418);

  // 3 KPI cards
  const metrics = [
    { label: "连续打卡", value: `${data.streak}`, unit: "天" },
    { label: "累计掌握", value: formatCount(data.learnedTotal), unit: "词" },
    { label: "累计活跃", value: `${data.activeDays}`, unit: "天" },
  ];
  const cardW = 256;
  const gap = 22;
  metrics.forEach((item, idx) => {
    const cx = 44 + idx * (cardW + gap);
    fillRoundedRect(ctx, cx, 502, cardW, 206, 20, "#ffffff", "#dde6de", 2);
    ctx.fillStyle = "#5a7164";
    ctx.font = `700 17px ${SANS_FONT}`;
    ctx.fillText(item.label, cx + 28, 550);

    ctx.fillStyle = "#1c6b4d";
    ctx.font = `700 54px ${SERIF_FONT}`;
    ctx.fillText(item.value, cx + 28, 636);
    const valW = ctx.measureText(item.value).width;

    ctx.fillStyle = "#52685e";
    ctx.font = `600 20px ${SANS_FONT}`;
    ctx.fillText(item.unit, cx + 36 + valW, 634);
  });

  // Encouragement note card
  fillRoundedRect(ctx, 44, 736, 812, 184, 20, "#eef6ef", "#cfe0d2", 2);
  ctx.fillStyle = "#153e35";
  ctx.font = `700 24px ${SANS_FONT}`;
  ctx.fillText("“词汇不是死记出来的，是在语境里一次次认出来的。”", 78, 812);
  ctx.fillStyle = "#4d6658";
  ctx.font = `500 18px ${SANS_FONT}`;
  ctx.fillText("保持每日稳定的复习节奏，时间会把生词变成长期记忆。", 78, 862);

  // Footer
  ctx.fillStyle = "#1c6b4d";
  ctx.font = `700 21px ${SANS_FONT}`;
  ctx.fillText("cizhou-ag3.pages.dev", 52, 992);

  ctx.fillStyle = "#6c7c72";
  ctx.font = `500 17px ${SANS_FONT}`;
  ctx.textAlign = "right";
  ctx.fillText("词舟 · 语境记忆与智能词典", 848, 992);
  ctx.textAlign = "left";

  return canvas;
}

export function downloadCanvasPng(canvas: HTMLCanvasElement, filename: string): void {
  if (typeof document === "undefined") return;
  try {
    const url = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.style.display = "none";
    document.body?.appendChild(link);
    link.click();
    link.remove();
  } catch {
    // Ignore blocked download or non-browser contexts
  }
}
