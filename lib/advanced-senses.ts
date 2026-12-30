import { officialBookMeta } from "./official-catalog.ts";
import type { WordItem } from "./study-data.ts";
import variants from "../content/advanced-examples.json" with { type: "json" };

const advancedById = new Map(variants.map(example => [example.id, example]));

// Only protect reviewed *uses*. The same ID is shared by the book and its
// progress. The catalog audit pins these exceptions to the exact source ID.
export const reviewedAdvancedExamples = new Map(Object.entries({
  "dict-parent": 283280, "dict-object": 328554, "dict-lead": 562816, "dict-row": 45654,
  "dict-figure": 1168240, "dict-movement": 17005, "dict-adopt": 1092408,
  "dict-conduct": 7766890, "dict-wave": 11794208, "dict-tear": 347784,
  "dict-power": 2938689, "dict-basis": 2347643, "dict-commission": 266029,
  "dict-patch": 31391, "dict-dispose": 11767315,
  "dict-point": 265231, "dict-run": 275933, "dict-draw": 3579513,
  "dict-drive": 307286, "dict-cover": 718408, "dict-plant": 239471,
  "dict-hold": 12115586, "dict-major": 6146318, "dict-strike": 10546742,
  "dict-spot": 48188, "dict-draft": 267093, "dict-account": 325277,
  "dict-bear": 2255954, "dict-stock": 300717, "dict-scale": 45119,
}));

export function hasAdvancedSense(wordId: string, bookId: string): boolean {
  const level = officialBookMeta(bookId)?.level ?? 0;
  return (level >= 2 && reviewedAdvancedExamples.has(wordId)) || (level >= 3 && advancedById.has(wordId));
}

export function advancedExample(id: string, context: string) {
  const example = advancedById.get(id);
  return example?.en === context ? example : undefined;
}

// Apply only to the scheduled cards, never to the shared dictionary cache.
// Their progress ID and answer index are stable across books and devices.
export function practiceCard(word: WordItem, bookId: string): WordItem {
  const variant = advancedById.get(word.id);
  if (!variant || !hasAdvancedSense(word.id, bookId)) return word;
  // Authored replacements carry no corpus ID. Pin the exact reviewed base
  // sentence so an unrelated example cannot trigger the advanced use.
  const matchesBase = variant.baseEn
    ? word.tatoebaId === undefined && word.context === variant.baseEn
    : variant.baseId === word.tatoebaId;
  if (!matchesBase) return word;
  const { en, zh, meaning, phonetic, pos, definition, distractors } = variant;
  const choices = [...distractors];
  choices.splice(word.answerIndex, 0, meaning);
  const card = { ...word, phonetic, partOfSpeech: pos, meaning, choices, context: en, contextZh: zh,
    hasExample: true, enDef: definition, explanation: `${meaning} · ${definition}。词舟编写的学习例句。` };
  delete card.tatoebaId;
  return card;
}
