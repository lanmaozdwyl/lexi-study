import senses from "../content/context-senses.json" with { type: "json" };
import replacements from "../content/study-examples.json" with { type: "json" };
import type { DictExample } from "./question-builder.ts";

export type ContextSense = {
  word: string;
  cue: string;
  pos: string;
  meaning: string;
  definition: string;
  phonetic?: string;
  distractors?: string[];
};

// The public dictionary groups these spellings under one ID. Keep both
// readings available for explicit lookups, independently of the study card.
export const polishReadings = {
  Polish: { word: "Polish", phonetic: "/ˈpəʊlɪʃ/", meaning: "波兰语；波兰的，波兰人的；波兰人" },
  polish: { word: "polish", phonetic: "/ˈpɒlɪʃ/", meaning: "擦亮，润色；光泽，上光剂" },
};

type Review = ContextSense & { exampleId: number };
const byId = new Map<string, Review[]>();
for (const review of senses) {
  const id = "dict-" + review.word.toLowerCase();
  const entries = byId.get(id) ?? [];
  entries.push(review);
  byId.set(id, entries);
}

// A note belongs to an example, never to every use of the dictionary headword.
// Callers with plain text (for example the companion) still need the exact,
// case-sensitive phrase on word boundaries.
export function contextSense(id: string, context: string, exampleId?: number): ContextSense | undefined {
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
  const row = preferred.get(id);
  return row && row.replaces === example.id ? row.example : example;
}

export function studyExamples(id: string, examples: DictExample[]): DictExample[] {
  const first = examples[0];
  if (!first) return examples;
  const best = studyExample(id, first);
  if (best === first) return examples;
  return [best, ...examples.slice(1).filter(ex => ex.id !== best.id)];
}
