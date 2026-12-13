import type { StudyProgress } from "./study-engine.ts";
import { addImportedBook } from "./sync-engine.ts";
import { makeImportedBook, previewWordbook, type ImportedBook, type ImportPreview } from "./wordbook-import.ts";

export type WordDraft = {
  word: string; meaning: string; phonetic: string; partOfSpeech: string;
  context: string; explanation: string; unit: string;
  distractor1: string; distractor2: string; distractor3: string;
};
export type EditorIssue = { entry: number; message: string };
export type EditorPreview = { words: ImportPreview["words"]; issues: EditorIssue[] };
const columns: (keyof WordDraft)[] = ["word", "meaning", "context", "phonetic", "partOfSpeech", "explanation", "unit", "distractor1", "distractor2", "distractor3"];
const clean = (value: string) => value.trim().normalize("NFC");

export function wordbookDrafts(book: ImportedBook): WordDraft[] {
  return book.words.map((word) => {
    const distractors = word.choices.filter((_, index) => index !== word.answerIndex);
    return Object.fromEntries(columns.map((field) => [field, field.startsWith("distractor") ? distractors[Number(field.slice(-1)) - 1] : word[field as keyof typeof word]])) as WordDraft;
  });
}

/** Reuse import validation without CSV export's spreadsheet guards or reordering answers. */
export function previewWordbookEdits(original: ImportedBook, drafts: WordDraft[]): EditorPreview {
  const issues: EditorIssue[] = [];
  const words: ImportPreview["words"] = [];
  if (drafts.length !== original.words.length) return { words, issues: [{ entry: 0, message: "编辑时请保留原书的全部词条。" }] };
  const seen = new Set<string>();
  drafts.forEach((draft, index) => {
    const values = Object.fromEntries(columns.map((field) => [field, clean(draft[field])])) as WordDraft;
    const fail = (message: string) => issues.push({ entry: index + 1, message });
    if (![values.distractor1, values.distractor2, values.distractor3].every(Boolean)) fail("请填写完整的三个干扰项。");
    const key = values.word.toLowerCase();
    if (seen.has(key)) fail(`单词 ${values.word} 在词书中重复。`);
    seen.add(key);
    const csv = [columns.join(","), columns.map((field) => '"' + values[field].replaceAll('"', '""') + '"').join(",")].join("\n");
    const result = previewWordbook(csv);
    result.issues.forEach((issue) => fail(issue.message));
    if (result.issues.length) return;
    const previous = original.words[index];
    const previousDistractors = previous.choices.filter((_, choiceIndex) => choiceIndex !== previous.answerIndex);
    const choices = [values.distractor1, values.distractor2, values.distractor3].map((value, choiceIndex) => clean(previousDistractors[choiceIndex]) === value ? previousDistractors[choiceIndex] : value);
    choices.splice(previous.answerIndex, 0, values.meaning);
    words.push({
      ...result.words[0], choices, answerIndex: previous.answerIndex,
      prompt: values.word === previous.word ? previous.prompt : result.words[0].prompt,
      explanation: values.explanation, unit: values.unit,
    });
  });
  return { words, issues };
}

export function prepareWordbookVersion(progress: StudyProgress, originalId: string, drafts: WordDraft[], name: string, at: string) {
  const original = progress.customBooks?.find((book) => book.id === originalId);
  if (!original) throw new Error("只能编辑当前学习空间中的自定义词书。请返回词书列表重新打开。");
  const preview = previewWordbookEdits(original, drafts);
  if (preview.issues.length) throw new Error(preview.issues.map((issue) => `${issue.entry ? `第 ${issue.entry} 题：` : ""}${issue.message}`).join("\n"));
  const book = makeImportedBook(name, original.source, preview.words, at);
  const existing = progress.customBooks!.find((item) => item.id === book.id);
  // This pure check uses the same capacity rules as local import and server sync.
  addImportedBook(progress, book);
  return { book: existing ?? book, kind: book.id === originalId ? "unchanged" as const : existing ? "existing" as const : "new" as const };
}
