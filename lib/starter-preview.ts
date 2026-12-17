import { allStarterWordbooks, openBookSource, openWordbooks } from "./starter-wordbooks.ts";
import { makeImportedBook, previewWordbook } from "./wordbook-import.ts";

export function starterPreview(file: string, text: string) {
  const starter = allStarterWordbooks.find(entry => entry.file === file);
  if (!starter) throw new Error("找不到这本词书。");
  const preview = previewWordbook(text);
  if (preview.issues.length || preview.words.length !== 50) {
    throw new Error("词书未通过内容格式检查。");
  }
  // Reuse the same content identity as a manual CSV upload. Only the user's
  // explicit confirmation supplies an import time and persists the book.
  const curated = openWordbooks.some(book => book.file === file);
  const { id, words, name, source } = makeImportedBook(starter.name, curated ? openBookSource : "词舟原创", preview.words, new Date(0).toISOString());
  return { id, words, name, source, title: starter.title, file, curated };
}

export type StarterPreview = ReturnType<typeof starterPreview>;
