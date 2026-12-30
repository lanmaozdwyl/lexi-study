import type senses from "../content/context-senses.json";
import type originals from "../content/original-examples.json";
import type corrected from "../content/corrected-examples.json";
import type contrasts from "../content/contrast-examples.json";
import type translations from "../content/translated-examples.json";
import type replacements from "../content/study-examples.json";
import type prompts from "../content/companion-supplements.json";

export type ReadingIndex = {
  readings: Record<string, string[]>;
  variants: typeof contrasts;
};

export type Material = ReadingIndex & {
  senses: typeof senses;
  originals: typeof originals;
  corrected: typeof corrected;
  contrasts: typeof contrasts;
  translations: typeof translations;
  replacements: typeof replacements;
  prompts: typeof prompts;
};

// A word and all of its senses always belong to one entry shard. Preserve source
// order, including multiple glosses for the same word, when installing a shard.
export function createMaterialIndex() {
  const byId = new Map<string, typeof senses>();
  const authored = new Map<string, (typeof originals)[number]>();
  const corrections = new Map<string, (typeof corrected)[number]>();
  const contrastsById = new Map<string, typeof contrasts>();
  const preferred = new Map<string, (typeof replacements)[number]>();
  const translated = new Map<number, (typeof translations)[number]>();
  const byPrompt = new Map<string, (typeof prompts)[number]>();
  const reviewedReadings = new Map<string, string[]>();
  const variants = new Map<string, (typeof contrasts)[number]>();

  function installReadings(data: ReadingIndex) {
    for (const [id, pair] of Object.entries(data.readings)) reviewedReadings.set(id, pair);
    for (const row of data.variants) variants.set(row.id, row);
  }

  function install(data: Material) {
    installReadings(data);
    for (const row of data.originals) authored.set(row.id, row);
    for (const row of data.corrected) corrections.set(row.id, row);
    for (const row of data.replacements) preferred.set(row.id, row);
    for (const row of data.translations) translated.set(row.id, row);
    for (const row of data.prompts) byPrompt.set(row.wordId + "\n" + row.context, row);
    for (const row of data.senses) {
      const id = "dict-" + row.word.toLowerCase();
      const rows = byId.get(id) ?? [];
      rows.push(row);
      byId.set(id, rows);
    }
    for (const row of data.contrasts) {
      const rows = contrastsById.get(row.id) ?? [];
      rows.push(row);
      contrastsById.set(row.id, rows);
    }
  }
  return { install, installReadings, byId, authored, corrections, contrastsById, preferred, translated,
    byPrompt, reviewedReadings, variants };
}
