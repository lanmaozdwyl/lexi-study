import lessons from "../content/confusables.json" with { type: "json" };
import type { StudyProgress } from "./study-engine.ts";

export type Contrast = (typeof lessons)[number];
export type Usage = Contrast["words"][number];
export type GapCard = {
  pair: Contrast;
  answer: Usage;
  variant: number;
  options: Usage[];
};
export const contrasts: readonly Contrast[] = lessons;
export const contrastGroups = Array.from(new Set(lessons.map(pair => pair.group)));
export const PAIRS_PER_ROUND = 4;

const byWord = new Map(lessons.flatMap(pair => pair.words.map(({ word }) => [word, pair] as const)));

export function findContrast(word: string) {
  return byWord.get(word.trim().toLowerCase());
}

export function contrastLabel(pair: Contrast) {
  return pair.words.map(item => item.word).join(" / ");
}

export function personalContrast(pair: Contrast, progress: Pick<StudyProgress, "wordCollection" | "words">) {
  return pair.words.some(({ word }) => {
    const id = "dict-" + word;
    const entry = progress.wordCollection?.[id];
    const rating = entry?.familiarity?.value;
    return progress.words[id]?.mistaken || entry?.favorite?.value || rating === "unsure" || rating === "unknown";
  });
}

export function filterContrasts(pairs: readonly Contrast[], query: string) {
  const text = query.trim().toLowerCase();
  if (!text) return pairs;
  return pairs.filter(pair => contrastLabel(pair).includes(text)
    || pair.words.some(item => item.cue.includes(text) || item.examples.some(ex => ex.zh.includes(text))));
}

function shuffled<T>(source: readonly T[], random: () => number): T[] {
  const result = [...source];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export type ContrastBatch = { cards: GapCard[]; remaining: Contrast[] };

// Use both sides once, with unrelated prompts between them where possible.
// Keep a separate remainder so practising a miss cannot skip unseen pairs.
export function contrastBatch(source: readonly Contrast[], random = Math.random): ContrastBatch {
  const order = shuffled(source, random);
  const pairs = order.splice(0, PAIRS_PER_ROUND);
  const sides = pairs.map(pair => shuffled(pair.words, random));
  const cards = [0, 1].flatMap(side => pairs.map((pair, i) => {
    const answer = sides[i][side];
    return { pair, answer, options: shuffled(pair.words, random), variant: Math.floor(random() * answer.examples.length) };
  }));
  return { cards, remaining: order };
}

export function contrastPrompt(card: GapCard) {
  const { word, cue, examples } = card.answer;
  const { gap, zh } = examples[card.variant];
  return { en: gap.replace("___", word), zh, target: word, meaning: cue };
}

export function contrastMistakes(cards: readonly GapCard[], choices: readonly string[]) {
  return cards.filter((card, i) => i < choices.length && card.answer.word !== choices[i]);
}

export function switchContexts(cards: readonly GapCard[], random = Math.random): GapCard[] {
  return shuffled(cards, random).map(card => ({
    ...card, variant: (card.variant + 1) % card.answer.examples.length, options: shuffled(card.pair.words, random),
  }));
}
