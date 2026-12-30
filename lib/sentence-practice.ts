import { fnv1a32 } from "./official-catalog.ts";
import type { DictExample } from "./question-builder.ts";
import type { WordItem } from "./study-data.ts";

export type SentencePrompt = DictExample & {
  target: string;
  meaning: string;
};
export type SentenceCard = SentencePrompt & { tokens: string[] };
export type SentenceOutcome = "independent" | "assisted" | "revealed";
export const TILE_KEYS = "1234567890QWERTY";
export const MAX_SENTENCES = 10;

export function sentenceFromWord(word: WordItem): SentencePrompt {
  return {
    en: word.hasExample === false ? "" : word.context, zh: word.contextZh,
    id: word.tatoebaId, target: word.word, meaning: word.meaning,
  };
}

/** Reconstruct the source exactly. Punctuation, contractions and hyphens stay
 * attached. Skip definitions, synthetic dictionary glosses and unwieldy items. */
export function sentenceCards(sources: Iterable<SentencePrompt>): SentenceCard[] {
  const seen = new Set<string>();
  const cards: SentenceCard[] = [];
  for (const source of sources) {
    const en = source.en.trim().replace(/\s+/g, " ");
    if (!en || en.length > 170 || /^(?:Definition of |Word:|In context, ["“].+["”] means )/i.test(en)) continue;
    const tokens = en.split(" ");
    if (tokens.length < 4 || tokens.length > TILE_KEYS.length || !/[a-z]/i.test(en)) continue;
    if (tokens.some(t => t.length > 32 || !/[a-z0-9]/i.test(t))) continue;
    if (new Set(tokens.map(t => t.toLowerCase())).size < 3) continue;
    const key = en.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cards.push({ ...source, en, tokens });
    if (cards.length >= MAX_SENTENCES) break;
  }
  return cards;
}

/** Tile ids are unique even when words repeat. Comparing their text allows
 * either copy of e.g. "the" to be placed in either matching slot. */
export function correctPrefix(tokens: readonly string[], chosen: readonly number[]): number {
  const used = new Set<number>();
  let count = 0;
  for (const id of chosen) {
    if (used.has(id) || tokens[id] === undefined || tokens[id].toLowerCase() !== tokens[count]?.toLowerCase()) break;
    used.add(id);
    count++;
  }
  return count;
}

export function shuffledTiles(card: SentenceCard, round: number): number[] {
  const order = card.tokens.map((_, i) => i);
  let seed = fnv1a32(card.en + "|" + round);
  for (let i = order.length - 1; i > 0; i--) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const j = (seed >>> 8) % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (correctPrefix(card.tokens, order) === order.length) order.push(order.shift()!);
  return order;
}

/** Keep a correct prefix, then insert exactly one clue using an unused copy. */
export function withNextHint(tokens: readonly string[], chosen: readonly number[]) {
  const prefix = chosen.slice(0, correctPrefix(tokens, chosen));
  const next = tokens[prefix.length]?.toLowerCase();
  if (!next) return prefix;
  const id = tokens.findIndex((value, i) => value.toLowerCase() === next && !prefix.includes(i));
  return [...prefix, id];
}

export type SentenceAnswer = { card: SentenceCard; outcome: SentenceOutcome };
export function sentenceReview(answers: readonly SentenceAnswer[]) {
  const missed = answers.filter(a => a.outcome !== "independent").map(a => a.card);
  const revealed = answers.filter(a => a.outcome === "revealed").length;
  return { independent: answers.length - missed.length, assisted: missed.length - revealed, revealed, missed };
}
