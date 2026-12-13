import groups from "../content/second-examples.json" with { type: "json" };
import workplace from "../content/workplace-second-examples.json" with { type: "json" };
import type { WordItem } from "./study-data.ts";

const examples = new Map([...groups, ...workplace].map(group => [
  group.bookId, new Map(group.examples.map(item => [item.wordId, item])),
]));

// Callers supply the visible book version. Renaming it preserves examples,
// while an edited copy or another book containing the same word cannot match.
export function secondExample(bookId: string | undefined, word: Pick<WordItem, "id" | "word">) {
  const item = bookId && examples.get(bookId)?.get(word.id);
  return item && item.word === word.word ? item.context : undefined;
}
