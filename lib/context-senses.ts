import senses from "../content/context-senses.json" with { type: "json" };
import originals from "../content/original-examples.json" with { type: "json" };
import corrected from "../content/corrected-examples.json" with { type: "json" };
import contrasts from "../content/contrast-examples.json" with { type: "json" };
import translations from "../content/translated-examples.json" with { type: "json" };
import replacements from "../content/study-examples.json" with { type: "json" };
import { advancedExample } from "./advanced-senses.ts";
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
const corrections = new Map(corrected.map(row => [row.id, row]));
const contrastsById = new Map<string, (typeof contrasts)[number][]>();
for (const row of contrasts) {
  const group = contrastsById.get(row.id) ?? [];
  group.push(row);
  contrastsById.set(row.id, group);
}
function writtenExample(id: string, en: string) {
  const row = authored.get(id) ?? corrections.get(id);
  if (row?.en === en) return row;
  return contrastsById.get(id)?.find(item => item.en === en) ?? advancedExample(id, en);
}

export function isOriginalExample(id: string, en: string) {
  return Boolean(writtenExample(id, en));
}

// A note belongs to an example, never to every use of the dictionary headword.
// Callers with plain text (for example the companion) still need the exact,
// case-sensitive phrase on word boundaries.
export function contextSense(id: string, context: string, exampleId?: number): ContextSense | undefined {
  const original = writtenExample(id, context);
  if (original) return exampleId ? undefined : original;
  return byId.get(id)?.find(({ cue, exampleId: source }) => {
    if (exampleId && source !== exampleId) return false;
    const start = context.indexOf(cue);
    return start >= 0 && !/[a-zA-Z]/.test(context.charAt(start - 1) + context.charAt(start + cue.length));
  });
}

export function sameReading(active: ContextSense, other: ContextSense | undefined) {
  return other?.word === active.word && other.pos === active.pos && other.meaning === active.meaning
    && other.phonetic === active.phonetic;
}

// Ordinary sentence-initial capitals are expected. Suppress only known
// different senses or acronyms, including the same conflict in collocations.
export function fitsStudyExample(word: string, example: string): boolean {
  if (word.toLowerCase() === "raid" && word !== "RAID") return !/\bRAID\b/.test(example);
  // Two corpus lines use diffuse where the intended verb is defuse.
  if (word === "diffuse" && /\bdiffuse the (?:conflict|situation)\b/i.test(example)) return false;
  if (word.toLowerCase() !== "polish") return true;
  const verb = /\bpolish(?:ing|es|ed)?\b/.test(example)
    || /^\s*Polish\s+(?:the|a|an|my|your|his|her|its|our|their|it|them)\b/.test(example);
  if (word === "Polish") return !verb && /\bPolish\b/.test(example);
  return verb || !/\bPolish\b/.test(example);
}

// The small replacement set reuses another attributed example already in
// this word's local dictionary. Never override a later upstream correction.
const preferred = new Map(replacements.map(row => [row.id, row]));
const translated = new Map(translations.map(row => [row.id, row]));

// Keep the original source and never attach a translation to changed English
// or overwrite a future upstream correction.
function translate(example: DictExample): DictExample {
  const match = example.id && translated.get(example.id);
  if (!match || example.en !== match.en || (example.zh?.trim() && example.zh !== match.replacesZh)) return example;
  return { ...example, zh: match.zh };
}

export function studyExample(id: string, example: DictExample): DictExample {
  if (!id.startsWith("dict-")) return example;
  if (!example.id && !example.en.trim()) {
    const original = authored.get(id);
    if (original) return { en: original.en, zh: original.zh };
  }
  const fix = corrections.get(id);
  if (fix && example.id === fix.replaces && example.en === fix.replacesEn) return { en: fix.en, zh: fix.zh };
  const row = preferred.get(id);
  return translate(row && row.replaces === example.id ? row.example : example);
}

export function studyExamples(id: string, examples: DictExample[]): DictExample[] {
  const first = examples[0];
  if (!first) {
    const original = studyExample(id, { en: "" });
    return original.en ? [original] : examples;
  }
  if (!id.startsWith("dict-")) return examples;
  const best = studyExample(id, first);
  const result = [best];
  // Keep the scheduled card intact. Replace a secondary example only if
  // both the source number and the original sentence still match.
  const alternatives = contrastsById.get(id);
  let changed = best !== first;
  for (const ex of examples.slice(1)) {
    if (best.id ? ex.id === best.id : ex.en === best.en) {
      changed = true;
      continue;
    }
    const contrast = alternatives?.find(item => ex.id === item.replaces && ex.en === item.replacesEn);
    const next = contrast ? { en: contrast.en, zh: contrast.zh } : translate(ex);
    if (next !== ex) changed = true;
    result.push(next);
  }
  return changed ? result : examples;
}
