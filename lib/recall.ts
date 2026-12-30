import type { WordItem } from "./study-data.ts";
import { escapePattern } from "./wordbook-import.ts";

export function recallSentence({ context, word }: Pick<WordItem, "context" | "word">) {
  // Match the same boundaries as the CSV validator, including repeated targets.
  return context.replace(new RegExp("(^|[^a-zA-Z])" + escapePattern(word) + "(?=[^a-zA-Z]|$)", "gi"), "$1______");
}

function normalized(value: string) {
  return value.trim().normalize("NFKC").replace(/[’‘]/g, "'").replace(/\s+/g, " ").toLowerCase();
}

export function matchesSpelling(value: string, target: string) {
  return !!value.trim() && normalized(value) === normalized(target);
}
