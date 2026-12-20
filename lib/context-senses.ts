import senses from "../content/context-senses.json" with { type: "json" };
import originals from "../content/original-examples.json" with { type: "json" };
import replacements from "../content/study-examples.json" with { type: "json" };
import type { DictExample } from "./question-builder.ts";

export type ContextSense = {
  word: string;
  cue?: string;
  pos: string;
  meaning: string;
  definition?: string;
  phonetic?: string;
  distractors?: string[];
};

export { polishReadings } from "./learner-gloss.ts";

type Review = ContextSense & { exampleId: number; cue: string; definition: string };
const byId = new Map<string, Review[]>();
for (const review of senses) {
  const id = "dict-" + review.word.toLowerCase();
  const entries = byId.get(id) ?? [];
  entries.push(review);
  byId.set(id, entries);
}

// Authored sentences have no upstream sentence ID. Match the complete text
// so the gloss never follows a headword into a different example.
const authored = new Map(originals.map(row => [row.id, row]));
export function isOriginalExample(id: string, en: string) {
  return authored.get(id)?.en === en;
}

// A note belongs to an example, never to every use of the dictionary headword.
// Callers with plain text (for example the companion) still need the exact,
// case-sensitive phrase on word boundaries.
export function contextSense(id: string, context: string, exampleId?: number): ContextSense | undefined {
  const original = !exampleId && authored.get(id);
  if (original && original.en === context) return original;
  return byId.get(id)?.find(({ cue, exampleId: source }) => {
    if (exampleId && source !== exampleId) return false;
    const start = context.indexOf(cue);
    return start >= 0 && !/[a-zA-Z]/.test(context.charAt(start - 1) + context.charAt(start + cue.length));
  });
}

// Ordinary sentence-initial capitals are expected. Suppress only known
// different senses or acronyms, including the same conflict in collocations.
export function fitsStudyExample(word: string, example: string): boolean {
  if (word.toLowerCase() === "raid" && word !== "RAID") return !/\bRAID\b/.test(example);
  if (word.toLowerCase() !== "polish") return true;
  const verb = /\bpolish(?:ing|es|ed)?\b/.test(example)
    || /^\s*Polish\s+(?:the|a|an|my|your|his|her|its|our|their|it|them)\b/.test(example);
  if (word === "Polish") return !verb && /\bPolish\b/.test(example);
  return verb || !/\bPolish\b/.test(example);
}

// The small replacement set reuses another attributed example already in
// this word's local dictionary. Never override a later upstream correction.
const preferred = new Map(replacements.map(row => [row.id, row]));
export function studyExample(id: string, example: DictExample): DictExample {
  if (!example.id && !example.en.trim()) {
    const original = authored.get(id);
    if (original) return { en: original.en, zh: original.zh };
  }
  const row = preferred.get(id);
  return row && row.replaces === example.id ? row.example : example;
}

export function studyExamples(id: string, examples: DictExample[]): DictExample[] {
  const first = examples[0];
  if (!first) {
    const original = studyExample(id, { en: "" });
    return original.en ? [original] : examples;
  }
  const best = studyExample(id, first);
  if (best === first) return examples;
  return [best, ...examples.slice(1).filter(ex => best.id ? ex.id !== best.id : ex.en !== best.en)];
}
