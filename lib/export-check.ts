export const MAX_EXPORT_BYTES = 10 * 1024 * 1024;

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

export type ExportInspection =
  | { kind: "match"; summary: ExportSummary }
  | { kind: "account-mismatch" }
  | { kind: "invalid"; message: string };

type RecordValue = Record<string, unknown>;
type Validator = (value: unknown) => value is RecordValue;

const isRecord: Validator = (value): value is RecordValue =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function isoDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString() === value;
}

function integer(value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
}

function dateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function wordItem(value: unknown): value is RecordValue {
  if (!isRecord(value)) return false;
  return ["id", "word", "phonetic", "partOfSpeech", "meaning", "context", "prompt", "explanation", "unit"]
    .every((key) => typeof value[key] === "string") &&
    Array.isArray(value.choices) && value.choices.length > 0 && value.choices.every((choice) => typeof choice === "string") &&
    integer(value.answerIndex, 0, value.choices.length - 1);
}

function validWordProgress(value: unknown): value is RecordValue {
  return isRecord(value) && integer(value.attempts, 1) && integer(value.correct, 0) &&
    integer(value.stage, 0, 5) && isoDate(value.dueAt) && isoDate(value.lastAnsweredAt) &&
    typeof value.mistaken === "boolean";
}

function validStudyPlan(value: unknown) {
  if (!isRecord(value)) return false;
  const validLimit = (item: unknown, min: number) => item === null || integer(item, min, 100);
  return validLimit(value.newLimit, 0) && validLimit(value.reviewLimit, 1) &&
    (value.order === "review-first" || value.order === "new-first") &&
    (value.strategy === "due" || value.strategy === "priority") && isoDate(value.updatedAt);
}

const spellingOutcomes = ["correct", "wrong", "corrected", "shown", "shownAfterWrong"];
function validSpellingCounts(value: unknown) {
  return isRecord(value) && spellingOutcomes.every((key) => integer(value[key], 0, 1_000_000_000));
}

function validSpelling(value: unknown) {
  if (!isRecord(value) || typeof value.enabled !== "boolean" || !isoDate(value.updatedAt) || !isRecord(value.words)) return false;
  return Object.values(value.words).every((entry) => isRecord(entry) &&
    validSpellingCounts(entry.first) && validSpellingCounts(entry.retry) &&
    isoDate(entry.lastAt) && spellingOutcomes.includes(String(entry.lastOutcome)) &&
    typeof entry.lastRetry === "boolean");
}

function validWordCollection(value: unknown) {
  if (!isRecord(value)) return false;
  return Object.values(value).every((entry) => {
    if (!isRecord(entry)) return false;
    const fields = Object.keys(entry);
    if (!fields.length || fields.some((field) => field !== "favorite" && field !== "familiarity")) return false;
    return fields.every((field) => {
      const mark = entry[field];
      if (!isRecord(mark) || !isoDate(mark.at)) return false;
      if (field === "favorite") return typeof mark.value === "boolean";
      return ["known", "unsure", "unknown"].includes(String(mark.value));
    });
  });
}

function validCustomBooks(value: unknown): value is RecordValue[] {
  if (!Array.isArray(value)) return false;
  return value.every((book) => isRecord(book) &&
    typeof book.id === "string" && typeof book.name === "string" &&
    typeof book.subtitle === "string" && typeof book.category === "string" &&
    typeof book.tint === "string" && typeof book.mark === "string" &&
    typeof book.source === "string" && isoDate(book.importedAt) &&
    Array.isArray(book.wordIds) && book.wordIds.every((id) => typeof id === "string") &&
    Array.isArray(book.words) && book.words.every(wordItem));
}

function validBookMetadata(value: unknown) {
  if (!isRecord(value)) return false;
  return Object.values(value).every((item) => isRecord(item) &&
    (item.name === undefined || typeof item.name === "string") &&
    (item.nameAt === undefined || isoDate(item.nameAt)) &&
    (item.archived === undefined || typeof item.archived === "boolean") &&
    (item.archivedAt === undefined || isoDate(item.archivedAt)));
}

function invalid(message: string): ExportInspection {
  return { kind: "invalid", message };
}

export function inspectExportText(text: string, expectedAccountId: string, now = new Date()): ExportInspection {
  let data: unknown;
  try { data = JSON.parse(text); }
  catch { return invalid("文件不是有效的 JSON，或内容已损坏。"); }
  return inspectExportData(data, expectedAccountId, now);
}

export function inspectExportData(data: unknown, expectedAccountId: string, now = new Date()): ExportInspection {
  if (!isRecord(data) || !isRecord(data.account) || typeof data.account.id !== "string") {
    return invalid("文件缺少可识别的账号信息。");
  }

  // Compare ownership before inspecting or exposing any other personal fields.
  if (data.account.id !== expectedAccountId) return { kind: "account-mismatch" };
  if (data.schemaVersion !== 1) return invalid("不支持此导出格式版本。请确认文件来自词舟账号导出。");
  if (!isoDate(data.exportedAt) || !integer(data.revision, 0) ||
      typeof data.account.username !== "string" || typeof data.account.displayName !== "string") {
    return invalid("导出时间、修订号或账号字段类型不正确。");
  }
  if (!isRecord(data.progress) || data.progress.version !== 2) {
    return invalid("不支持此进度版本，或缺少必需的进度字段。");
  }

  const progress = data.progress;
  if (!integer(progress.dailyGoal, 1, 100) || typeof progress.activeWordbook !== "string" ||
      !isRecord(progress.words) || !isRecord(progress.activity)) {
    return invalid("必需的进度字段缺失或类型不正确。");
  }
  if (!Object.values(progress.words).every(validWordProgress)) {
    return invalid("历史记录中有字段缺失或类型不正确。");
  }
  const wordEntries = Object.values(progress.words) as RecordValue[];
  const activityEntries: unknown[] = Object.values(progress.activity);
  for (const [day, ids] of Object.entries(progress.activity)) {
    if (!dateKey(day) || !Array.isArray(ids) || !ids.every((id) => typeof id === "string")) {
      return invalid("历史日期或词条列表的类型不正确。");
    }
  }

  const hasCustomBooks = Object.hasOwn(progress, "customBooks");
  const hasBookMetadata = Object.hasOwn(progress, "bookMetadata");
  const hasWordCollection = Object.hasOwn(progress, "wordCollection");
  const hasStudyPlan = Object.hasOwn(progress, "studyPlan");
  const hasSpelling = Object.hasOwn(progress, "spelling");
  if ((hasCustomBooks && !validCustomBooks(progress.customBooks)) ||
      (hasBookMetadata && !validBookMetadata(progress.bookMetadata)) ||
      (hasWordCollection && !validWordCollection(progress.wordCollection)) ||
      (hasStudyPlan && !validStudyPlan(progress.studyPlan)) ||
      (hasSpelling && !validSpelling(progress.spelling))) {
    return invalid("词书、计划、生词本或拼写字段类型不正确。");
  }

  const warnings = new Set<string>();
  const historyIds = new Set(Object.keys(progress.words));
  const activityIds = new Set<string>();
  let duplicateActivityIds = false;
  for (const ids of activityEntries as string[][]) {
    const daily = new Set<string>();
    for (const id of ids) {
      activityIds.add(id);
      if (daily.has(id)) duplicateActivityIds = true;
      daily.add(id);
    }
  }
  if ([...activityIds].some((id) => !historyIds.has(id))) {
    warnings.add("部分按日期记录的词条没有对应的历史进度记录，相关计数可能不一致。");
  }
  if (duplicateActivityIds) warnings.add("部分日期包含重复词条，历史词数按去重后的进度记录计算。");
  if (wordEntries.some((item) => (item.correct as number) > (item.attempts as number))) {
    warnings.add("部分历史记录的答对次数大于练习次数，文件中的相关计数不一致。");
  }

  const books = hasCustomBooks ? progress.customBooks as RecordValue[] : [];
  const bookIds = new Set<string>();
  if (books.some((book) => {
    if (bookIds.has(book.id as string)) return true;
    bookIds.add(book.id as string);
    return false;
  })) warnings.add("词书编号有重复，词书数量按文件中的记录条数计算。");

  const metadata = hasBookMetadata ? progress.bookMetadata as Record<string, RecordValue> : {};
  if (Object.keys(metadata).some((id) => !bookIds.has(id))) {
    warnings.add("归档信息引用了文件中不存在的词书。");
  }
  const archivedBookCount = [...bookIds].filter((id) => metadata[id]?.archived === true).length;
  const historyWordCount = historyIds.size;
  const pendingConsolidationCount = wordEntries.filter((item) => item.mistaken === true).length;
  const dueReviewCount = wordEntries.filter((item) => Date.parse(item.dueAt as string) <= now.getTime()).length;

  return {
    kind: "match",
    summary: {
      schemaVersion: 1,
      progressVersion: 2,
      exportedAt: data.exportedAt,
      revision: data.revision,
      bookCount: books.length,
      archivedBookCount,
      historyWordCount,
      recordedDayCount: activityEntries.filter((ids) => Array.isArray(ids) && ids.length > 0).length,
      pendingConsolidationCount,
      dueReviewCount,
      hasStudyPlan: hasStudyPlan && progress.studyPlan !== undefined,
      hasSpelling: hasSpelling && progress.spelling !== undefined,
      warnings: [...warnings],
    },
  };
}
