import { isOutcome, outcomes, type SpellingProgress } from "./spelling-progress.ts";
import { isFamiliarity, type WordCollection } from "./word-collection.ts";
import type { BookMetadata } from "./book-management.ts";
import type { StudyPlan } from "./study-planner.ts";
import type { ImportedBook } from "./wordbook-import.ts";
import type { Account } from "./sync-types.ts";
import type { WordProgress } from "./study-engine.ts";

export const MAX_EXPORT_BYTES = 10 * 1024 * 1024;
export const exportSizeLabel = MAX_EXPORT_BYTES / (1024 * 1024) + " MiB";

export type ExportSummary = {
  schemaVersion: 1;
  progressVersion: 2;
  exportedAt: string;
  revision: number;
  bookCount: number;
  archivedBookCount: number;
  historyWordCount: number;
  recordedDayCount: number;
  pendingConsolidationCount: number;
  dueReviewCount: number;
  hasStudyPlan: boolean;
  hasSpelling: boolean;
  warnings: string[];
};

export type ExportedStudyPlan = Omit<StudyPlan, "strategy"> & {
  readonly strategy?: StudyPlan["strategy"];
};

export type ExportedProgress = {
  readonly version: 2;
  readonly dailyGoal: number;
  readonly activeWordbook: string;
  readonly words: Readonly<Record<string, Readonly<WordProgress>>>;
  readonly activity: Readonly<Record<string, readonly string[]>>;
  readonly customBooks?: readonly ImportedBook[];
  readonly bookMetadata?: Readonly<Record<string, Readonly<BookMetadata>>>;
  readonly studyPlan?: Readonly<ExportedStudyPlan>;
  readonly spelling?: Readonly<SpellingProgress>;
  readonly wordCollection?: Readonly<WordCollection>;
};

export type ExportInspection =
  | { kind: "match"; summary: ExportSummary }
  | { kind: "account-mismatch" }
  | { kind: "invalid"; message: string };

export type ExportProgressInspection =
  | { kind: "match"; summary: ExportSummary; progress: ExportedProgress }
  | { kind: "account-mismatch" }
  | { kind: "invalid"; message: string };

export type Owner = Pick<Account, "id" | "username">;
type Fields = Record<string, unknown>;

function isRecord(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonempty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function utcTime(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString() === (value.length === 20 ? value.slice(0, -1) + ".000Z" : value);
}

function integer(value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
}

function wordItem(value: unknown): value is { id: string } {
  return isRecord(value) && nonempty(value.id) &&
    ["word", "meaning", "context", "prompt"].every(key => nonempty(value[key])) &&
    ["phonetic", "partOfSpeech", "explanation", "unit"].every(key => typeof value[key] === "string") &&
    Array.isArray(value.choices) && value.choices.length === 4 && value.choices.every(nonempty) &&
    integer(value.answerIndex, 0, 3) && value.choices[value.answerIndex] === value.meaning;
}

function validWordProgress(value: unknown): value is WordProgress {
  return isRecord(value) && integer(value.attempts, 1) && integer(value.correct, 0) &&
    integer(value.stage, 0, 5) && utcTime(value.dueAt) && utcTime(value.lastAnsweredAt) &&
    typeof value.mistaken === "boolean";
}

function validStudyPlan(value: unknown) {
  if (!isRecord(value)) return false;
  const limit = (item: unknown, min: number) => item === null || integer(item, min, 100);
  return limit(value.newLimit, 0) && limit(value.reviewLimit, 1) &&
    (value.order === "review-first" || value.order === "new-first") &&
    (!Object.hasOwn(value, "strategy") || value.strategy === "due" || value.strategy === "priority") &&
    utcTime(value.updatedAt);
}

function counts(value: unknown): value is Record<typeof outcomes[number], number> {
  return isRecord(value) && outcomes.every(key => integer(value[key], 0, 1_000_000_000));
}

function validSpelling(value: unknown, warnings: Set<string>) {
  if (!isRecord(value) || typeof value.enabled !== "boolean" || !utcTime(value.updatedAt) || !isRecord(value.words)) return false;
  for (const [id, entry] of Object.entries(value.words)) {
    if (!nonempty(id) || !isRecord(entry) || !counts(entry.first) || !counts(entry.retry) ||
        !utcTime(entry.lastAt) || !isOutcome(entry.lastOutcome) || typeof entry.lastRetry !== "boolean") return false;
    const latest = entry.lastRetry ? entry.retry : entry.first;
    if (latest[entry.lastOutcome] === 0) warnings.add("最近一次拼写结果与对应的累计次数不一致。");
  }
  return true;
}

function validWordCollection(value: unknown) {
  if (!isRecord(value)) return false;
  return Object.entries(value).every(([id, entry]) => {
    if (!nonempty(id) || !isRecord(entry) || !Object.keys(entry).length) return false;
    return Object.entries(entry).every(([field, mark]) => {
      if (!isRecord(mark) || !utcTime(mark.at)) return false;
      return field === "favorite" ? typeof mark.value === "boolean" : field === "familiarity" && isFamiliarity(mark.value);
    });
  });
}

function checkBooks(progress: Fields, warnings: Set<string>) {
  const books = Object.hasOwn(progress, "customBooks") ? progress.customBooks : [];
  const metadata = Object.hasOwn(progress, "bookMetadata") ? progress.bookMetadata : {};
  if (!Array.isArray(books) || !isRecord(metadata)) return;
  const bookIds = new Set<string>();
  for (const book of books) {
    if (!isRecord(book) || !nonempty(book.id) || !nonempty(book.name) || !nonempty(book.source) ||
        !["subtitle", "category", "tint", "mark"].every(key => typeof book[key] === "string") ||
        !utcTime(book.importedAt) || !Array.isArray(book.wordIds) || !book.wordIds.every(nonempty) ||
        !Array.isArray(book.words) || !book.words.length || !book.words.every(wordItem)) return;
    if (bookIds.has(book.id)) warnings.add("自定义词书编号有重复，词书和归档数已按编号去重。");
    bookIds.add(book.id);
    const ids = book.wordIds;
    if (new Set(ids).size !== ids.length || ids.length !== book.words.length ||
        book.words.some((word, index) => word.id !== ids[index])) {
      warnings.add("词书的词条编号列表与实际词条不一致。");
    }
  }
  let archivedBookCount = 0;
  for (const [id, item] of Object.entries(metadata)) {
    if (!nonempty(id) || !isRecord(item)) return;
    const renamed = Object.hasOwn(item, "name") || Object.hasOwn(item, "nameAt");
    const archived = Object.hasOwn(item, "archived") || Object.hasOwn(item, "archivedAt");
    if ((!renamed && !archived) || (renamed && (!nonempty(item.name) || !utcTime(item.nameAt))) ||
        (archived && (typeof item.archived !== "boolean" || !utcTime(item.archivedAt)))) return;
    if (!bookIds.has(id)) warnings.add("词书设置引用了文件中不存在的词书。");
    else if (item.archived) archivedBookCount++;
  }
  return { bookCount: bookIds.size, archivedBookCount };
}

function invalid(message: string): { kind: "invalid"; message: string } {
  return { kind: "invalid", message };
}

export function checkFileSize(size: number) {
  if (size > MAX_EXPORT_BYTES) return invalid("文件超过 " + exportSizeLabel + "，未读取内容。");
  if (!size) return invalid("文件为空，请选择从账号页下载的 JSON 文件。");
}

// Do not propagate decoder or JSON parser errors. They can quote the file.
function parseExportBytes(bytes: ArrayBuffer): { ok: true; data: unknown } | { ok: false; error: { kind: "invalid"; message: string } } {
  const sizeError = checkFileSize(bytes.byteLength);
  if (sizeError) return { ok: false, error: sizeError };
  let text: string;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { return { ok: false, error: invalid("文件不是有效的 UTF-8 文本。") }; }
  let data: unknown;
  try { data = JSON.parse(text); }
  catch { return { ok: false, error: invalid("文件不是有效的 JSON，或内容已损坏。") }; }
  return { ok: true, data };
}

export function inspectExportBytes(bytes: ArrayBuffer, owner: Owner): ExportInspection {
  const parsed = parseExportBytes(bytes);
  return parsed.ok ? inspectExportData(parsed.data, owner) : parsed.error;
}

export function inspectExportWithProgress(bytes: ArrayBuffer, owner: Owner): ExportProgressInspection {
  const parsed = parseExportBytes(bytes);
  return parsed.ok ? inspectExportDataWithProgress(parsed.data, owner) : parsed.error;
}

// Work only on raw values. The normal study loader repairs or discards malformed fields.
export function inspectExportDataWithProgress(data: unknown, owner: Owner): ExportProgressInspection {
  if (!isRecord(data) || !isRecord(data.account) || !nonempty(data.account.id)) {
    return invalid("文件缺少可识别的账号信息。");
  }
  if (data.account.id !== owner.id) return { kind: "account-mismatch" };
  if (!nonempty(data.account.username) || !nonempty(data.account.displayName)) return invalid("账号字段缺失或类型不正确。");
  if (data.account.username !== owner.username) return { kind: "account-mismatch" };
  if (data.schemaVersion !== 1) return invalid("不支持此导出格式版本。请确认文件来自词舟账号导出。");
  if (!utcTime(data.exportedAt) || !integer(data.revision, 0)) return invalid("导出时间或修订号不正确。");
  const progress = data.progress;
  if (!isRecord(progress) || progress.version !== 2) return invalid("不支持此进度版本，或缺少必需的进度字段。");
  if (!integer(progress.dailyGoal, 1, 100) || !nonempty(progress.activeWordbook) ||
      !isRecord(progress.words) || !isRecord(progress.activity)) return invalid("必需的进度字段缺失或类型不正确。");

  const warnings = new Set<string>();
  const books = checkBooks(progress, warnings);
  if (!books) return invalid("自定义词书、词条或归档字段有误。");
  const hasStudyPlan = Object.hasOwn(progress, "studyPlan");
  const hasSpelling = Object.hasOwn(progress, "spelling");
  if (hasStudyPlan && !validStudyPlan(progress.studyPlan)) return invalid("学习计划字段有误。");
  if (hasSpelling && !validSpelling(progress.spelling, warnings)) return invalid("拼写记录字段有误。");
  if (Object.hasOwn(progress, "wordCollection") && !validWordCollection(progress.wordCollection)) {
    return invalid("生词本字段有误。");
  }

  const exportedAt = Date.parse(data.exportedAt);
  let historyWordCount = 0, pendingConsolidationCount = 0, dueReviewCount = 0, recordedDayCount = 0;
  for (const [id, item] of Object.entries(progress.words)) {
    if (!nonempty(id) || !validWordProgress(item)) return invalid("历史记录中有字段缺失或类型不正确。");
    if (item.correct > item.attempts) warnings.add("部分历史记录的答对次数大于练习次数。");
    historyWordCount++;
    if (item.mistaken) pendingConsolidationCount++;
    if (Date.parse(item.dueAt) <= exportedAt) dueReviewCount++;
  }
  // Legacy history may have no dated activity at all.
  for (const [day, ids] of Object.entries(progress.activity)) {
    if (!utcTime(day + "T00:00:00.000Z") || !Array.isArray(ids) || !ids.every(nonempty)) {
      return invalid("历史日期或词条列表的类型不正确。");
    }
    if (ids.length) recordedDayCount++;
    if (new Set(ids).size < ids.length) warnings.add("同一天的学习记录中有重复词条。");
    for (const id of ids) {
      if (!Object.hasOwn(progress.words, id)) warnings.add("按日期记录的词条与历史进度不一致。");
    }
  }

  return {
    kind: "match",
    summary: {
      schemaVersion: data.schemaVersion, progressVersion: progress.version,
      exportedAt: data.exportedAt, revision: data.revision, ...books,
      historyWordCount, recordedDayCount, pendingConsolidationCount, dueReviewCount,
      hasStudyPlan, hasSpelling, warnings: [...warnings],
    },
    progress: progress as ExportedProgress,
  };
}

export function inspectExportData(data: unknown, owner: Owner): ExportInspection {
  const result = inspectExportDataWithProgress(data, owner);
  return result.kind === "match" ? { kind: "match", summary: result.summary } : result;
}
