import { DEFAULT_OFFICIAL_BOOK } from "./official-catalog.ts";
import type { StudyProgress } from "./study-engine.ts";
import type { ImportedBook } from "./wordbook-import.ts";

export type BookMetadata = { name?: string; nameAt?: string; archived?: boolean; archivedAt?: string };
export type BookUpdate = { bookId: string; name?: string; archived?: boolean };

export function validateBookUpdate(value: BookUpdate, progress: StudyProgress): BookUpdate {
  if (!progress.customBooks?.some((book) => book.id === value.bookId)) throw new Error("只能管理当前学习空间中的自定义词书。");
  if (value.name === undefined && value.archived === undefined) throw new Error("请提供要修改的词书信息。");
  if (value.name !== undefined && (typeof value.name !== "string" || !value.name.trim() || value.name.trim().length > 40)) throw new Error("词书名称需为 1–40 个字符。");
  if (value.archived !== undefined && typeof value.archived !== "boolean") throw new Error("归档状态有误。");
  return { bookId: value.bookId, ...(value.name !== undefined ? { name: value.name.trim() } : {}), ...(value.archived !== undefined ? { archived: value.archived } : {}) };
}

export function applyBookUpdate(progress: StudyProgress, update: BookUpdate, at: string): StudyProgress {
  const valid = validateBookUpdate(update, progress);
  const previous = progress.bookMetadata?.[valid.bookId] ?? {};
  const next = { ...previous };
  if (valid.name !== undefined && at >= (previous.nameAt ?? "")) { next.name = valid.name; next.nameAt = at; }
  if (valid.archived !== undefined && at >= (previous.archivedAt ?? "")) { next.archived = valid.archived; next.archivedAt = at; }
  const result = { ...progress, bookMetadata: { ...progress.bookMetadata, [valid.bookId]: next } };
  if (result.activeWordbook === valid.bookId && next.archived) result.activeWordbook = DEFAULT_OFFICIAL_BOOK;
  return result;
}

export function mergeBookMetadata(current: Record<string, BookMetadata> = {}, incoming: Record<string, BookMetadata> = {}) {
  const result = structuredClone(current);
  for (const [id, value] of Object.entries(incoming)) {
    const previous = result[id] ?? {};
    result[id] = { ...previous };
    if (value.nameAt && value.nameAt > (previous.nameAt ?? "")) { result[id].name = value.name; result[id].nameAt = value.nameAt; }
    if (value.archivedAt && value.archivedAt > (previous.archivedAt ?? "")) { result[id].archived = value.archived; result[id].archivedAt = value.archivedAt; }
  }
  return result;
}

const exportColumns = ["word", "meaning", "context", "phonetic", "partOfSpeech", "explanation", "unit", "distractor1", "distractor2", "distractor3"];
function csvCell(value: string) {
  // Quoting alone does not stop spreadsheet formula execution.
  const guarded = /^[\s\uFEFF]*[=+@-]/.test(value) ? "'" + value : value;
  return '"' + guarded.replaceAll('"', '""') + '"';
}
export function exportWordbookCsv(book: ImportedBook) {
  const rows = book.words.map((word) => {
    const distractors = word.choices.filter((_, index) => index !== word.answerIndex);
    return [word.word, word.meaning, word.context, word.phonetic, word.partOfSpeech, word.explanation, word.unit, ...distractors].map(csvCell).join(",");
  });
  return "\uFEFF" + [exportColumns.join(","), ...rows].join("\r\n") + "\r\n";
}
