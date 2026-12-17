import type { BookMetadata } from "./book-management.ts";
import type { ExportedProgress, ExportedStudyPlan, ExportSummary } from "./export-check.ts";
import { isOfficialWordId, officialBookMeta } from "./official-catalog.ts";
import { outcomes, type SpellingOutcome, type SpellingProgress } from "./spelling-progress.ts";
import { demoWords } from "./study-data.ts";
import type { StudyProgress, WordProgress } from "./study-engine.ts";
import type { SyncStatus } from "./sync-types.ts";
import { familiarityLabels, type CollectionEntry, type Familiarity } from "./word-collection.ts";
import type { ImportedBook } from "./wordbook-import.ts";

type SpellingWord = SpellingProgress["words"][string];

export type RestorePreviewFilter = "all" | "only-export" | "conflicts" | "only-current";

export type WordDiffKind = "progress" | "mistaken" | "dueAt" | "collection" | "spelling";

export type RestorePreviewInput = {
  summary: ExportSummary;
  exportedProgress: ExportedProgress;
  currentProgress: StudyProgress;
  pendingCount: number;
  syncPhase?: SyncStatus["phase"];
};

export type RestoreRiskNotice = {
  id: string;
  severity: "high" | "warning" | "info";
  message: string;
};

export type RestoreBookEntry = {
  bookId: string;
  name: string;
  originalName: string;
  wordCount: number;
  archived: boolean;
  importedAt: string;
  source: string;
};

export type RestoreWordEntry = {
  wordId: string;
  wordText: string | null;
  sourceBookId: string | null;
  sourceBookName: string | null;
  hasHistory: boolean;
  wordProgress: Readonly<WordProgress> | null;
  collection: Readonly<CollectionEntry> | null;
  spelling: Readonly<SpellingWord> | null;
};

export type WordFieldDiff = {
  kind: WordDiffKind;
  label: string;
  exportValue: string;
  currentValue: string;
};

export type SharedWordConflict = {
  wordId: string;
  wordText: string | null;
  sourceBookId: string | null;
  sourceBookName: string | null;
  diffKinds: WordDiffKind[];
  fields: WordFieldDiff[];
  exported: {
    wordProgress: Readonly<WordProgress> | null;
    collection: Readonly<CollectionEntry> | null;
    spelling: Readonly<SpellingWord> | null;
  };
  current: {
    wordProgress: Readonly<WordProgress> | null;
    collection: Readonly<CollectionEntry> | null;
    spelling: Readonly<SpellingWord> | null;
  };
};

export type BookMetadataConflict = {
  bookId: string;
  name: string;
  nameChanged: boolean;
  archivedChanged: boolean;
  exported: { name: string; archived: boolean };
  current: { name: string; archived: boolean };
};

export type SettingConflictKey = "dailyGoal" | "activeWordbook" | "studyPlan" | "spellingEnabled";

export type SettingConflict = {
  key: SettingConflictKey;
  label: string;
  exportValue: string;
  currentValue: string;
};

export type ExportRestorePreview = {
  readonlyMode: true;
  declaration: string;
  meta: {
    exportedAt: string;
    revision: number;
    pendingCount: number;
    syncPhase?: SyncStatus["phase"];
    hasStudyPlan: boolean;
    hasSpelling: boolean;
    hasWordCollection: boolean;
    referenceNotice: string;
  };
  riskNotices: RestoreRiskNotice[];
  counts: {
    onlyInExportBooks: number;
    onlyInExportArchivedBooks: number;
    onlyInExportWords: number;
    onlyInExportHistoryWords: number;
    sharedBooksWithDiff: number;
    sharedWordsTotal: number;
    sharedWordsWithDiff: number;
    sharedWordsIdentical: number;
    wordDiffByKind: Record<WordDiffKind, number>;
    settingDiffs: number;
    onlyInCurrentBooks: number;
    onlyInCurrentArchivedBooks: number;
    onlyInCurrentWords: number;
    onlyInCurrentHistoryWords: number;
  };
  onlyInExport: {
    books: RestoreBookEntry[];
    words: RestoreWordEntry[];
  };
  conflicts: {
    books: BookMetadataConflict[];
    settings: SettingConflict[];
    words: SharedWordConflict[];
  };
  onlyInCurrent: {
    books: RestoreBookEntry[];
    words: RestoreWordEntry[];
    lossRiskNotice: string;
  };
};

export type FilteredRestorePreview = {
  filter: RestorePreviewFilter;
  showOnlyInExport: boolean;
  showConflicts: boolean;
  showOnlyInCurrent: boolean;
};

const syncPhaseLabels: Record<SyncStatus["phase"], string> = {
  loading: "正在确认账号",
  guest: "未登录",
  ready: "已同步",
  syncing: "正在同步",
  offline: "离线暂存",
  expired: "登录已过期",
};

const spellingOutcomeLabels: Record<SpellingOutcome, string> = {
  correct: "一次拼对",
  wrong: "拼写有误",
  corrected: "提示后改对",
  shown: "查看答案",
  shownAfterWrong: "错后查看答案",
};

export const RESTORE_READONLY_DECLARATION = "仅本机只读预检，当前不执行导入或覆盖。";
export const RESTORE_REFERENCE_NOTICE = "修订号与导出时间仅作参考，无法证明备份最新或适合直接覆盖。";
export const RESTORE_PENDING_NOTICE = "本机尚有未同步操作，请先联网同步归零后再评估差异。";
export const RESTORE_CURRENT_LOSS_NOTICE = "若直接用旧备份覆盖恢复，仅当前在用进度或归档中存在的新增词书与历史词条可能会丢失。";

function sameInstant(a?: string, b?: string): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  const parsedA = Date.parse(a);
  const parsedB = Date.parse(b);
  if (Number.isFinite(parsedA) && Number.isFinite(parsedB)) return parsedA === parsedB;
  return a === b;
}

export function formatUtcTimestamp(value: string): string {
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return value;
  return new Date(time).toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

function uniqueBooks(books: readonly ImportedBook[] | undefined): Map<string, ImportedBook> {
  const map = new Map<string, ImportedBook>();
  for (const book of books ?? []) {
    if (!map.has(book.id)) map.set(book.id, book);
  }
  return map;
}

function toBookEntry(book: ImportedBook, metadata?: Readonly<Record<string, Readonly<BookMetadata>>>): RestoreBookEntry {
  const meta = metadata?.[book.id];
  return {
    bookId: book.id,
    name: meta?.name ?? book.name,
    originalName: book.name,
    wordCount: book.words.length,
    archived: Boolean(meta?.archived),
    importedAt: book.importedAt,
    source: book.source,
  };
}

function buildWordSourceMap(
  exported: ExportedProgress,
  current: StudyProgress,
): Map<string, { wordText: string; sourceBookId: string; sourceBookName: string }> {
  const map = new Map<string, { wordText: string; sourceBookId: string; sourceBookName: string }>();
  for (const word of demoWords) {
    map.set(word.id, { wordText: word.word, sourceBookId: "built-in", sourceBookName: "内置词库" });
  }
  for (const book of exported.customBooks ?? []) {
    const bookName = exported.bookMetadata?.[book.id]?.name ?? book.name;
    for (const word of book.words) {
      if (!map.has(word.id)) {
        map.set(word.id, { wordText: word.word, sourceBookId: book.id, sourceBookName: bookName });
      }
    }
  }
  for (const book of current.customBooks ?? []) {
    const bookName = current.bookMetadata?.[book.id]?.name ?? book.name;
    for (const word of book.words) {
      map.set(word.id, { wordText: word.word, sourceBookId: book.id, sourceBookName: bookName });
    }
  }
  const allRecordIds = new Set([
    ...Object.keys(exported.words),
    ...Object.keys(exported.wordCollection ?? {}),
    ...Object.keys(exported.spelling?.words ?? {}),
    ...Object.keys(current.words),
    ...Object.keys(current.wordCollection ?? {}),
    ...Object.keys(current.spelling?.words ?? {}),
  ]);
  for (const id of allRecordIds) {
    if (!map.has(id) && isOfficialWordId(id)) {
      map.set(id, {
        wordText: id.slice("dict-".length),
        sourceBookId: "official-dict",
        sourceBookName: "官方词库",
      });
    }
  }
  return map;
}

function resolveBookLabel(
  bookId: string,
  progress: ExportedProgress | StudyProgress,
  fallbackProgress?: ExportedProgress | StudyProgress,
): string {
  const official = officialBookMeta(bookId);
  if (official) return `${official.name} (${bookId})`;
  const ownCustom = progress.customBooks?.find((book) => book.id === bookId);
  if (ownCustom) {
    const name = progress.bookMetadata?.[bookId]?.name ?? ownCustom.name;
    return `${name} (${bookId})`;
  }
  const fallbackCustom = fallbackProgress?.customBooks?.find((book) => book.id === bookId);
  if (fallbackCustom) {
    const name = fallbackProgress?.bookMetadata?.[bookId]?.name ?? fallbackCustom.name;
    return `${name} (${bookId})`;
  }
  return bookId;
}

function formatPlan(plan: Readonly<ExportedStudyPlan> | undefined, missingLabel: string): string {
  if (!plan) return missingLabel;
  const newLimit = plan.newLimit === null ? "不限" : `${plan.newLimit} 词`;
  const reviewLimit = plan.reviewLimit === null ? "不限" : `${plan.reviewLimit} 词`;
  const order = plan.order === "new-first" ? "新词优先" : "复习优先";
  const strategy = plan.strategy === "priority" ? "按优先级" : "按到期时间";
  return `新词上限 ${newLimit} · 复习上限 ${reviewLimit} · ${order} · ${strategy}`;
}

function sameStudyPlan(
  a: Readonly<ExportedStudyPlan> | undefined,
  b: Readonly<ExportedStudyPlan> | undefined,
): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return a.newLimit === b.newLimit &&
    a.reviewLimit === b.reviewLimit &&
    a.order === b.order &&
    (a.strategy ?? "due") === (b.strategy ?? "due");
}

function hasMeaningfulCollection(entry: Readonly<CollectionEntry> | undefined): boolean {
  if (!entry) return false;
  return Boolean(entry.favorite?.value) || (entry.familiarity !== undefined && entry.familiarity.value !== "unmarked");
}

function effectiveFavorite(entry: Readonly<CollectionEntry> | undefined): boolean {
  return Boolean(entry?.favorite?.value);
}

function effectiveFamiliarity(entry: Readonly<CollectionEntry> | undefined): Familiarity {
  return entry?.familiarity?.value ?? "unmarked";
}

function formatCollection(entry: Readonly<CollectionEntry> | undefined, fieldPresent: boolean): string {
  if (!entry) return fieldPresent ? "未记录（未收藏 · 未标记）" : "未提供（未收藏 · 未标记）";
  const favoriteText = effectiveFavorite(entry) ? "已收藏" : "未收藏";
  const familiarityText = familiarityLabels[effectiveFamiliarity(entry)];
  return `${favoriteText} · ${familiarityText}`;
}

function sameSpellingWord(a: Readonly<SpellingWord> | undefined, b: Readonly<SpellingWord> | undefined): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  if (a.lastOutcome !== b.lastOutcome || a.lastRetry !== b.lastRetry || !sameInstant(a.lastAt, b.lastAt)) return false;
  return outcomes.every((key) => a.first[key] === b.first[key] && a.retry[key] === b.retry[key]);
}

function formatSpellingWord(entry: Readonly<SpellingWord> | undefined, fieldPresent: boolean): string {
  if (!entry) return fieldPresent ? "无拼写记录" : "未提供（无拼写记录）";
  const firstTotal = outcomes.reduce((sum, key) => sum + entry.first[key], 0);
  const retryTotal = outcomes.reduce((sum, key) => sum + entry.retry[key], 0);
  return `首轮 ${firstTotal} 次（对 ${entry.first.correct} / 错 ${entry.first.wrong}），重练 ${retryTotal} 次（对 ${entry.retry.correct} / 错 ${entry.retry.wrong}），最近：${spellingOutcomeLabels[entry.lastOutcome]}`;
}

function formatWordProgressSummary(item: Readonly<WordProgress> | undefined): string {
  if (!item) return "无答题进度";
  return `练习 ${item.attempts} 次 · 答对 ${item.correct} 次 · 阶段 ${item.stage}`;
}

function buildWordEntry(
  wordId: string,
  progress: ExportedProgress | StudyProgress,
  sourceMap: Map<string, { wordText: string; sourceBookId: string; sourceBookName: string }>,
): RestoreWordEntry {
  const info = sourceMap.get(wordId);
  const wordProgress = Object.hasOwn(progress.words, wordId) ? progress.words[wordId] : null;
  const rawCollection = progress.wordCollection && Object.hasOwn(progress.wordCollection, wordId)
    ? progress.wordCollection[wordId] : undefined;
  const collection = hasMeaningfulCollection(rawCollection) ? rawCollection! : null;
  const spelling = progress.spelling?.words && Object.hasOwn(progress.spelling.words, wordId)
    ? progress.spelling.words[wordId] : null;
  return {
    wordId,
    wordText: info?.wordText ?? null,
    sourceBookId: info?.sourceBookId ?? null,
    sourceBookName: info?.sourceBookName ?? null,
    hasHistory: wordProgress !== null,
    wordProgress,
    collection,
    spelling,
  };
}

function compareWordEntries(
  a: { wordId: string; wordText: string | null },
  b: { wordId: string; wordText: string | null },
): number {
  const textA = a.wordText ?? a.wordId;
  const textB = b.wordText ?? b.wordId;
  if (textA !== textB) return textA < textB ? -1 : 1;
  if (a.wordId === b.wordId) return 0;
  return a.wordId < b.wordId ? -1 : 1;
}

export function filterRestorePreview(filter: RestorePreviewFilter): FilteredRestorePreview {
  return {
    filter,
    showOnlyInExport: filter === "all" || filter === "only-export",
    showConflicts: filter === "all" || filter === "conflicts",
    showOnlyInCurrent: filter === "all" || filter === "only-current",
  };
}

export function slicePreviewItems<T>(
  items: readonly T[],
  limit: number,
  expanded: boolean,
): { visible: readonly T[]; hiddenCount: number; total: number; expandable: boolean } {
  const total = items.length;
  const safeLimit = Math.max(1, limit);
  if (expanded || total <= safeLimit) {
    return { visible: items, hiddenCount: 0, total, expandable: total > safeLimit };
  }
  return {
    visible: items.slice(0, safeLimit),
    hiddenCount: total - safeLimit,
    total,
    expandable: true,
  };
}

/**
 * Compute a purely read-only restore preview comparing a validated same-account
 * export against the current in-use StudyProgress and local pending queue count.
 */
export function buildExportRestorePreview(input: RestorePreviewInput): ExportRestorePreview {
  const { summary, exportedProgress, currentProgress, syncPhase } = input;
  const pendingCount = Number.isSafeInteger(input.pendingCount) && input.pendingCount >= 0 ? input.pendingCount : 0;
  const hasWordCollection = Object.hasOwn(exportedProgress, "wordCollection");

  const riskNotices: RestoreRiskNotice[] = [
    { id: "reference", severity: "info", message: RESTORE_REFERENCE_NOTICE },
  ];

  if (pendingCount > 0 || (syncPhase !== undefined && syncPhase !== "ready")) {
    const details: string[] = [];
    if (pendingCount > 0) details.push(`待同步 ${pendingCount} 条`);
    if (syncPhase !== undefined && syncPhase !== "ready") details.push(`同步状态：${syncPhaseLabels[syncPhase]}`);
    riskNotices.unshift({
      id: "pending-sync",
      severity: "high",
      message: `${RESTORE_PENDING_NOTICE}（${details.join("，")}）`,
    });
  }

  if (summary.warnings.length > 0) {
    riskNotices.push({
      id: "summary-warnings",
      severity: "warning",
      message: `导出文件存在 ${summary.warnings.length} 条计数或结构警告，建议切换“检查单份”核实。`,
    });
  }

  if (!summary.hasStudyPlan || !summary.hasSpelling || !hasWordCollection) {
    const missingFields = [
      !summary.hasStudyPlan ? "学习计划" : "",
      !summary.hasSpelling ? "拼写记录" : "",
      !hasWordCollection ? "生词本标记" : "",
    ].filter(Boolean);
    riskNotices.push({
      id: "legacy-fields",
      severity: "info",
      message: `导出文件未包含可选字段（${missingFields.join("、")}），已按缺失安全对照，不会修改原数据。`,
    });
  }

  const exportBooks = uniqueBooks(exportedProgress.customBooks);
  const currentBooks = uniqueBooks(currentProgress.customBooks);
  const onlyInExportBooks: RestoreBookEntry[] = [];
  const onlyInCurrentBooks: RestoreBookEntry[] = [];
  const bookConflicts: BookMetadataConflict[] = [];

  for (const [bookId, exportBook] of exportBooks) {
    const exportEntry = toBookEntry(exportBook, exportedProgress.bookMetadata);
    const currentBook = currentBooks.get(bookId);
    if (!currentBook) {
      onlyInExportBooks.push(exportEntry);
      continue;
    }
    const currentEntry = toBookEntry(currentBook, currentProgress.bookMetadata);
    const nameChanged = exportEntry.name !== currentEntry.name;
    const archivedChanged = exportEntry.archived !== currentEntry.archived;
    if (nameChanged || archivedChanged) {
      bookConflicts.push({
        bookId,
        name: currentEntry.name,
        nameChanged,
        archivedChanged,
        exported: { name: exportEntry.name, archived: exportEntry.archived },
        current: { name: currentEntry.name, archived: currentEntry.archived },
      });
    }
  }

  for (const [bookId, currentBook] of currentBooks) {
    if (!exportBooks.has(bookId)) {
      onlyInCurrentBooks.push(toBookEntry(currentBook, currentProgress.bookMetadata));
    }
  }

  const settingConflicts: SettingConflict[] = [];
  if (exportedProgress.dailyGoal !== currentProgress.dailyGoal) {
    settingConflicts.push({
      key: "dailyGoal",
      label: "每日目标",
      exportValue: `${exportedProgress.dailyGoal} 词`,
      currentValue: `${currentProgress.dailyGoal} 词`,
    });
  }
  if (exportedProgress.activeWordbook !== currentProgress.activeWordbook) {
    settingConflicts.push({
      key: "activeWordbook",
      label: "当前词书",
      exportValue: resolveBookLabel(exportedProgress.activeWordbook, exportedProgress, currentProgress),
      currentValue: resolveBookLabel(currentProgress.activeWordbook, currentProgress, exportedProgress),
    });
  }
  if (!sameStudyPlan(exportedProgress.studyPlan, currentProgress.studyPlan)) {
    settingConflicts.push({
      key: "studyPlan",
      label: "学习计划",
      exportValue: formatPlan(exportedProgress.studyPlan, "未提供（旧导出或未设置）"),
      currentValue: formatPlan(currentProgress.studyPlan, "未设置"),
    });
  }
  const exportSpellingDefined = exportedProgress.spelling !== undefined;
  const currentSpellingDefined = currentProgress.spelling !== undefined;
  if (exportSpellingDefined !== currentSpellingDefined ||
      (exportedProgress.spelling && currentProgress.spelling &&
        exportedProgress.spelling.enabled !== currentProgress.spelling.enabled)) {
    settingConflicts.push({
      key: "spellingEnabled",
      label: "听音默写开关",
      exportValue: exportSpellingDefined
        ? (exportedProgress.spelling!.enabled ? "已开启" : "已关闭")
        : "未提供（旧导出或未开启）",
      currentValue: currentSpellingDefined
        ? (currentProgress.spelling!.enabled ? "已开启" : "已关闭")
        : "未开启",
    });
  }

  const exportWordIds = new Set<string>();
  const currentWordIds = new Set<string>();
  for (const id of Object.keys(exportedProgress.words)) exportWordIds.add(id);
  for (const id of Object.keys(exportedProgress.spelling?.words ?? {})) exportWordIds.add(id);
  for (const [id, entry] of Object.entries(exportedProgress.wordCollection ?? {})) {
    if (hasMeaningfulCollection(entry)) exportWordIds.add(id);
  }
  for (const id of Object.keys(currentProgress.words)) currentWordIds.add(id);
  for (const id of Object.keys(currentProgress.spelling?.words ?? {})) currentWordIds.add(id);
  for (const [id, entry] of Object.entries(currentProgress.wordCollection ?? {})) {
    if (hasMeaningfulCollection(entry)) currentWordIds.add(id);
  }

  const allWordIds = new Set<string>([...exportWordIds, ...currentWordIds]);
  const sourceMap = buildWordSourceMap(exportedProgress, currentProgress);
  const onlyInExportWords: RestoreWordEntry[] = [];
  const onlyInCurrentWords: RestoreWordEntry[] = [];
  const wordConflicts: SharedWordConflict[] = [];
  const wordDiffByKind: Record<WordDiffKind, number> = {
    progress: 0,
    mistaken: 0,
    dueAt: 0,
    collection: 0,
    spelling: 0,
  };
  let sharedWordsTotal = 0;
  let sharedWordsIdentical = 0;

  for (const wordId of allWordIds) {
    const inExport = exportWordIds.has(wordId);
    const inCurrent = currentWordIds.has(wordId);
    if (inExport && !inCurrent) {
      onlyInExportWords.push(buildWordEntry(wordId, exportedProgress, sourceMap));
      continue;
    }
    if (!inExport && inCurrent) {
      onlyInCurrentWords.push(buildWordEntry(wordId, currentProgress, sourceMap));
      continue;
    }

    sharedWordsTotal++;
    const expWord = Object.hasOwn(exportedProgress.words, wordId) ? exportedProgress.words[wordId] : undefined;
    const curWord = Object.hasOwn(currentProgress.words, wordId) ? currentProgress.words[wordId] : undefined;
    const expCollection = exportedProgress.wordCollection && Object.hasOwn(exportedProgress.wordCollection, wordId)
      ? exportedProgress.wordCollection[wordId] : undefined;
    const curCollection = currentProgress.wordCollection && Object.hasOwn(currentProgress.wordCollection, wordId)
      ? currentProgress.wordCollection[wordId] : undefined;
    const expSpelling = exportedProgress.spelling?.words && Object.hasOwn(exportedProgress.spelling.words, wordId)
      ? exportedProgress.spelling.words[wordId] : undefined;
    const curSpelling = currentProgress.spelling?.words && Object.hasOwn(currentProgress.spelling.words, wordId)
      ? currentProgress.spelling.words[wordId] : undefined;

    const fields: WordFieldDiff[] = [];
    const diffKinds: WordDiffKind[] = [];

    const progressDiffers = Boolean(expWord) !== Boolean(curWord) ||
      (!!expWord && !!curWord && (
        expWord.attempts !== curWord.attempts ||
        expWord.correct !== curWord.correct ||
        expWord.stage !== curWord.stage
      ));
    if (progressDiffers) {
      diffKinds.push("progress");
      wordDiffByKind.progress++;
      fields.push({
        kind: "progress",
        label: "答题进度",
        exportValue: formatWordProgressSummary(expWord),
        currentValue: formatWordProgressSummary(curWord),
      });
    }

    const mistakenDiffers = Boolean(expWord?.mistaken) !== Boolean(curWord?.mistaken);
    if (mistakenDiffers) {
      diffKinds.push("mistaken");
      wordDiffByKind.mistaken++;
      fields.push({
        kind: "mistaken",
        label: "待巩固状态",
        exportValue: expWord ? (expWord.mistaken ? "待巩固" : "非待巩固") : "无答题记录",
        currentValue: curWord ? (curWord.mistaken ? "待巩固" : "非待巩固") : "无答题记录",
      });
    }

    if (!sameInstant(expWord?.dueAt, curWord?.dueAt)) {
      diffKinds.push("dueAt");
      wordDiffByKind.dueAt++;
      fields.push({
        kind: "dueAt",
        label: "到期时间",
        exportValue: expWord ? formatUtcTimestamp(expWord.dueAt) : "无答题记录",
        currentValue: curWord ? formatUtcTimestamp(curWord.dueAt) : "无答题记录",
      });
    }

    const collectionDiffers =
      effectiveFavorite(expCollection) !== effectiveFavorite(curCollection) ||
      effectiveFamiliarity(expCollection) !== effectiveFamiliarity(curCollection);
    if (collectionDiffers) {
      diffKinds.push("collection");
      wordDiffByKind.collection++;
      fields.push({
        kind: "collection",
        label: "收藏 / 熟悉度",
        exportValue: formatCollection(expCollection, hasWordCollection),
        currentValue: formatCollection(curCollection, currentProgress.wordCollection !== undefined),
      });
    }

    if (!sameSpellingWord(expSpelling, curSpelling)) {
      diffKinds.push("spelling");
      wordDiffByKind.spelling++;
      fields.push({
        kind: "spelling",
        label: "拼写记录",
        exportValue: formatSpellingWord(expSpelling, summary.hasSpelling),
        currentValue: formatSpellingWord(curSpelling, currentProgress.spelling !== undefined),
      });
    }

    if (!fields.length) {
      sharedWordsIdentical++;
      continue;
    }

    const info = sourceMap.get(wordId);
    wordConflicts.push({
      wordId,
      wordText: info?.wordText ?? null,
      sourceBookId: info?.sourceBookId ?? null,
      sourceBookName: info?.sourceBookName ?? null,
      diffKinds,
      fields,
      exported: {
        wordProgress: expWord ?? null,
        collection: expCollection ?? null,
        spelling: expSpelling ?? null,
      },
      current: {
        wordProgress: curWord ?? null,
        collection: curCollection ?? null,
        spelling: curSpelling ?? null,
      },
    });
  }

  onlyInExportWords.sort(compareWordEntries);
  onlyInCurrentWords.sort(compareWordEntries);
  wordConflicts.sort(compareWordEntries);

  return {
    readonlyMode: true,
    declaration: RESTORE_READONLY_DECLARATION,
    meta: {
      exportedAt: summary.exportedAt,
      revision: summary.revision,
      pendingCount,
      syncPhase,
      hasStudyPlan: summary.hasStudyPlan,
      hasSpelling: summary.hasSpelling,
      hasWordCollection,
      referenceNotice: RESTORE_REFERENCE_NOTICE,
    },
    riskNotices,
    counts: {
      onlyInExportBooks: onlyInExportBooks.length,
      onlyInExportArchivedBooks: onlyInExportBooks.filter((book) => book.archived).length,
      onlyInExportWords: onlyInExportWords.length,
      onlyInExportHistoryWords: onlyInExportWords.filter((word) => word.hasHistory).length,
      sharedBooksWithDiff: bookConflicts.length,
      sharedWordsTotal,
      sharedWordsWithDiff: wordConflicts.length,
      sharedWordsIdentical,
      wordDiffByKind,
      settingDiffs: settingConflicts.length,
      onlyInCurrentBooks: onlyInCurrentBooks.length,
      onlyInCurrentArchivedBooks: onlyInCurrentBooks.filter((book) => book.archived).length,
      onlyInCurrentWords: onlyInCurrentWords.length,
      onlyInCurrentHistoryWords: onlyInCurrentWords.filter((word) => word.hasHistory).length,
    },
    onlyInExport: {
      books: onlyInExportBooks,
      words: onlyInExportWords,
    },
    conflicts: {
      books: bookConflicts,
      settings: settingConflicts,
      words: wordConflicts,
    },
    onlyInCurrent: {
      books: onlyInCurrentBooks,
      words: onlyInCurrentWords,
      lossRiskNotice: RESTORE_CURRENT_LOSS_NOTICE,
    },
  };
}
