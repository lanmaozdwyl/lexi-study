import { sentenceFromWord, type SentencePrompt } from "./sentence-practice.ts";
import type { WordItem } from "./study-data.ts";

export const DICTATION_BATCH = 5;
export const MAX_TRANSCRIPT = 360;

// Retain contractions so "we're" and "were" cannot pass for one another.
// Normalise typography, case, end punctuation and spacing before alignment.
export function transcriptWords(text: string): string[] {
  return text.normalize("NFKC").replace(/[‘’ʼ]/g, "'").toLowerCase()
    .match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*/gu) ?? [];
}

export type TranscriptEdit =
  | { kind: "match" | "missing"; expected: string }
  | { kind: "extra"; typed: string }
  | { kind: "replace"; expected: string; typed: string };

// Align by word, preferring exact matches and then substitutions. A single
// omission must not make all the following words look wrong.
export function alignTranscript(original: string, typed: string) {
  if (original.length > MAX_TRANSCRIPT || typed.length > MAX_TRANSCRIPT) throw new RangeError("句子太长");
  const target = transcriptWords(original);
  const input = transcriptWords(typed);
  const n = target.length, m = input.length;
  const costs = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let j = 0; j <= m; j++) costs[0][j] = j;
  for (let i = 1; i <= n; i++) {
    costs[i][0] = i;
    for (let j = 1; j <= m; j++) {
      costs[i][j] = target[i-1] === input[j-1] ? costs[i-1][j-1]
        : 1 + Math.min(costs[i-1][j-1], costs[i][j-1], costs[i-1][j]);
    }
  }

  const edits: TranscriptEdit[] = [];
  let i = n, j = m;
  while (i || j) {
    const expected = target[i-1], actual = input[j-1];
    if (i && j && expected === actual) {
      edits.push({ kind: "match", expected });
      i--; j--;
    } else if (i && j && costs[i][j] === costs[i-1][j-1] + 1) {
      edits.push({ kind: "replace", expected, typed: actual });
      i--; j--;
    } else if (j && costs[i][j] === costs[i][j-1] + 1) {
      edits.push({ kind: "extra", typed: actual });
      j--;
    } else {
      edits.push({ kind: "missing", expected });
      i--;
    }
  }
  return { correct: n > 0 && costs[n][m] === 0, edits: edits.reverse(), errors: costs[n][m] };
}

export function* listeningExamples(playlist: readonly WordItem[], index: number) {
  for (let offset = 0; offset < playlist.length; offset++) {
    yield sentenceFromWord(playlist[(index + offset) % playlist.length]);
  }
}

// Keep the drill short and pronounceable. Skip translations used as fallback
// definitions, dates, abbreviations with digits, and duplicated corpus lines.
export function dictationDeck(sources: Iterable<SentencePrompt>, limit = DICTATION_BATCH) {
  const cards: SentencePrompt[] = [];
  const seen = new Set<string>();
  for (const sample of sources) {
    const en = sample.en.trim().replace(/\s+/g, " ");
    if (!en || en.length > 140 || !/^[A-Za-z ,.'’‘"“”?!;:…()–—-]+$/.test(en)
      || /^(?:Definition of |Word:|In context, ["“].+["”] means )/i.test(en)) continue;
    const tokens = transcriptWords(en);
    const key = tokens.join(" ");
    if (tokens.length < 4 || tokens.length > 14 || seen.has(key)) continue;
    seen.add(key);
    cards.push({ ...sample, en });
    if (cards.length >= limit) break;
  }
  return cards;
}

export type DictationOutcome = "independent" | "assisted" | "missed" | "revealed";
export type DictationAttempt = { card: SentencePrompt; result: DictationOutcome };

export function dictationSummary(attempts: readonly DictationAttempt[]) {
  return {
    independent: attempts.filter(a => a.result === "independent").length,
    assisted: attempts.filter(a => a.result === "assisted").length,
    retry: attempts.filter(a => a.result !== "independent").map(a => a.card),
  };
}
