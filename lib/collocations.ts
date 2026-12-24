import reviewedCollocations from "../content/collocations.json" with { type: "json" };
import { contextSense, fitsStudyExample } from "./context-senses.ts";
import { learnerGuide } from "./learner-gloss.ts";
import type { WordItem } from "./study-data.ts";

export type CollocationItem = {
  phrase: string;
  zh?: string;
  source: "reviewed" | "guide" | "cue" | "dict";
};

const curatedMap = reviewedCollocations as Record<string, { phrase: string; zh: string }[]>;

// Raw dictionary collocations often contain noisy 2-word preposition fragments
// such as "address on", "minute of", "chance to" or "situation like".
const DANGLING_TAIL = /^(?:of|in|on|at|to|for|with|by|from|as|like|than|that|and|or|the|a|an|is|are|was|were|be|my|your|his|her|its|our|their)$/i;
const DANGLING_HEAD = /^(?:the|a|an|of|to|in|on|at|for|with|by|from|and|or|as|that|is|are|was|were)$/i;

export function isCleanDictCollocation(phrase: string, targetWord: string): boolean {
  const clean = phrase.trim().replace(/\s+/g, " ");
  if (!clean || !fitsStudyExample(targetWord, clean)) return false;
  const tokens = clean.split(" ");
  if (tokens.length < 2 || tokens.length > 5) return false;
  if (DANGLING_TAIL.test(tokens[tokens.length - 1])) return false;
  if (tokens.length === 2 && DANGLING_HEAD.test(tokens[0])) return false;
  if (/[^\w\s'’-]/u.test(clean)) return false;
  return true;
}

function normKey(phrase: string): string {
  return phrase.trim().replace(/\s+/g, " ").toLowerCase();
}

export function wordCollocations(
  word: Pick<WordItem, "id" | "word" | "context" | "tatoebaId">,
  dictCollocations?: readonly string[],
  limit = 3,
): CollocationItem[] {
  const results: CollocationItem[] = [];
  const seen = new Set<string>();
  const push = (item: CollocationItem) => {
    const phrase = item.phrase.trim().replace(/\s+/g, " ");
    if (!phrase || results.length >= limit) return;
    const key = normKey(phrase);
    if (seen.has(key)) return;
    seen.add(key);
    results.push({ ...item, phrase, zh: item.zh?.trim() || undefined });
  };

  // 1. Curated bilingual collocations (highest quality)
  const curated = curatedMap[word.id];
  if (Array.isArray(curated)) {
    for (const entry of curated) {
      push({ phrase: entry.phrase, zh: entry.zh, source: "reviewed" });
    }
  }

  // 2. Reviewed learner-guide collocation
  const guide = learnerGuide(word.id);
  if (guide && guide.word.toLowerCase() === word.word.toLowerCase() && guide.collocation?.trim()) {
    push({ phrase: guide.collocation, zh: guide.translation, source: "guide" });
  }

  // 3. Reviewed in-context phrase cue (when multi-word and clean)
  const sense = contextSense(word.id, word.context, word.tatoebaId);
  if (sense?.cue && sense.cue.trim().includes(" ")) {
    const cueWords = sense.cue.trim().split(/\s+/);
    if (cueWords.length >= 2 && cueWords.length <= 4 && !DANGLING_TAIL.test(cueWords[cueWords.length - 1])) {
      push({ phrase: sense.cue, source: "cue" });
    }
  }

  // 4. Filtered dictionary collocations
  if (dictCollocations?.length) {
    for (const phrase of dictCollocations) {
      if (isCleanDictCollocation(phrase, word.word)) {
        push({ phrase, source: "dict" });
      }
    }
  }

  return results;
}
