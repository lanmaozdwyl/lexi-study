import type { ExportInspection, ExportSummary } from "./export-check.ts";

export type FileView = ExportInspection | { kind: "reading" } | null;

// Both views belong to one account-keyed checker session. A warning is useful
// for single-file inspection, but its counts shouldn't feed a difference.
export function comparableSummary(view: FileView): ExportSummary | null {
  return view?.kind === "match" && view.summary.warnings.length === 0 ? view.summary : null;
}

function count(label: string, left: number, right: number) {
  return { label, left, right, difference: right - left };
}

function presence(label: string, left: boolean, right: boolean) {
  return {
    label,
    left: left ? "已提供" : "未提供",
    right: right ? "已提供" : "未提供",
    difference: left === right ? "无变化" : right ? "仅右侧" : "仅左侧",
  };
}

// Export time can change even if progress and revision are identical.
// Exclude the time-dependent due count, and never infer which copy to trust.
export function compareExports(left: FileView, right: FileView) {
  const a = comparableSummary(left);
  const b = comparableSummary(right);
  if (!a || !b) return null;
  return {
    exportedAt: {
      left: a.exportedAt,
      right: b.exportedAt,
      differenceMs: Date.parse(b.exportedAt) - Date.parse(a.exportedAt),
    },
    counts: [
      count("修订号", a.revision, b.revision),
      count("自定义词书", a.bookCount, b.bookCount),
      count("其中已归档", a.archivedBookCount, b.archivedBookCount),
      count("历史词数", a.historyWordCount, b.historyWordCount),
      count("待巩固词数", a.pendingConsolidationCount, b.pendingConsolidationCount),
      count("学习天数", a.recordedDayCount, b.recordedDayCount),
    ],
    fields: [
      presence("学习计划", a.hasStudyPlan, b.hasStudyPlan),
      presence("拼写记录", a.hasSpelling, b.hasSpelling),
    ],
  };
}

export function formatTimeDifference(ms: number) {
  if (ms === 0) return "0 秒";
  const total = Math.abs(ms);
  const days = Math.floor(total / 86_400_000);
  const hours = Math.floor(total / 3_600_000) % 24;
  const minutes = Math.floor(total / 60_000) % 60;
  const seconds = (total % 60_000) / 1000;
  const parts = [days && days + " 天", hours && hours + " 小时", minutes && minutes + " 分", seconds && seconds + " 秒"];
  return (ms > 0 ? "+" : "-") + parts.filter(Boolean).join(" ");
}
