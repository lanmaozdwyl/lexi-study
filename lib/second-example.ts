import groups from "../content/second-examples.json" with { type: "json" };
import workplace from "../content/workplace-second-examples.json" with { type: "json" };
import selected from "../content/open-examples.json" with { type: "json" };
import type { WordItem } from "./study-data.ts";

type Example = { word: string; context: string; translation?: string; tatoebaId?: number };
const examples = new Map<string, Map<string, Example>>();
for (const group of [...groups, ...workplace]) {
  examples.set(group.bookId, new Map(group.examples.map(item => [item.wordId, item])));
}
for (const { bookId, examples: items } of selected) {
  examples.set(bookId, new Map(items.map((item, i) => [bookId + "-w" + (i + 1), item])));
}

// Match the content edition, position and word together. Renaming is safe,
// but editing or reordering a book must never attach another sentence.
export function exampleFor(bookId: string | undefined, word: Pick<WordItem, "id" | "word">) {
  const item = bookId && examples.get(bookId)?.get(word.id);
  return item && item.word === word.word ? item : undefined;
}

export function secondExample(bookId: string | undefined, word: Pick<WordItem, "id" | "word">) {
  return exampleFor(bookId, word)?.context;
}
