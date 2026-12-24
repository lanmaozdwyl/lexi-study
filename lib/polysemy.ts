import advancedExamples from "../content/advanced-examples.json" with { type: "json" };
import contrastExamples from "../content/contrast-examples.json" with { type: "json" };
import curatedPolysemy from "../content/polysemy.json" with { type: "json" };
import { contextSense } from "./context-senses.ts";
import { posLabel } from "./learner-gloss.ts";
import { meaningKeys, type DictExample } from "./question-builder.ts";
import type { WordItem } from "./study-data.ts";

export type PolysemySense = {
  pos: string;
  posZh: string;
  meaning: string;
  phrase?: string;
  phraseZh?: string;
  en?: string;
  zh?: string;
  phonetic?: string;
  source: "curated" | "advanced" | "contrast" | "dict";
};

type CuratedSenseRow = {
  pos: string;
  meaning: string;
  phrase?: string;
  phraseZh?: string;
  en?: string;
  zh?: string;
  phonetic?: string;
};

const curatedMap = curatedPolysemy as Record<string, CuratedSenseRow[]>;
const advancedById = new Map(advancedExamples.map((row) => [row.id, row]));
const contrastsById = new Map<string, typeof contrastExamples>();
for (const row of contrastExamples) {
  const list = contrastsById.get(row.id) ?? [];
  list.push(row);
  contrastsById.set(row.id, list);
}

function overlapsMeaning(a: string, b: string): boolean {
  const keysA = new Set(meaningKeys(a));
  const keysB = meaningKeys(b);
  if (!keysA.size || !keysB.length) return a.trim() === b.trim();
  return keysB.some((k) => keysA.has(k));
}

/**
 * Returns up to `limit` distinct other common meanings (一词多义 / 熟词生义) for `word`
 * that do not overlap with the card's current `word.meaning` (e.g., when learning
 * `pupil` = 小学生, returns `瞳孔`; when learning `tell` = 告诉, returns `分辨，辨别`).
 */
export function otherCommonSenses(
  word: Pick<WordItem, "id" | "word" | "meaning" | "partOfSpeech" | "context">,
  dictExamples?: readonly DictExample[],
  limit = 2,
): PolysemySense[] {
  const results: PolysemySense[] = [];
  const acceptedMeanings: string[] = [word.meaning];

  const tryPush = (candidate: Omit<PolysemySense, "posZh">) => {
    if (results.length >= limit) return;
    const meaning = candidate.meaning?.trim();
    if (!meaning) return;
    if (acceptedMeanings.some((existing) => overlapsMeaning(existing, meaning))) return;
    acceptedMeanings.push(meaning);
    results.push({
      ...candidate,
      meaning,
      posZh: posLabel(candidate.pos) || candidate.pos,
    });
  };

  // 1. Curated high-frequency polysemy dataset (e.g. pupil: 小学生 vs 瞳孔; tell: 讲述 vs 分辨)
  const curated = curatedMap[word.id];
  if (Array.isArray(curated)) {
    for (const item of curated) {
      tryPush({
        pos: item.pos,
        meaning: item.meaning,
        phrase: item.phrase,
        phraseZh: item.phraseZh,
        en: item.en,
        zh: item.zh,
        phonetic: item.phonetic,
        source: "curated",
      });
    }
  }

  // 2. Reviewed advanced exam senses (熟词僻义, e.g. address: 着手处理, board: 董事会, novel: 新奇的)
  const adv = advancedById.get(word.id);
  if (adv && adv.en !== word.context) {
    tryPush({
      pos: adv.pos,
      meaning: adv.meaning,
      phrase: adv.cue,
      en: adv.en,
      zh: adv.zh,
      phonetic: adv.phonetic,
      source: "advanced",
    });
  }

  // 3. Reviewed contrast examples (multi-POS / multi-pronunciation / distinct senses)
  const contrasts = contrastsById.get(word.id);
  if (contrasts) {
    for (const row of contrasts) {
      if (row.en === word.context) continue;
      tryPush({
        pos: row.pos,
        meaning: row.meaning,
        en: row.en,
        zh: row.zh,
        phonetic: row.phonetic,
        source: "contrast",
      });
    }
  }

  // 4. Dictionary examples with distinct reviewed context senses
  if (dictExamples?.length) {
    for (const ex of dictExamples) {
      if (!ex.en || !ex.zh?.trim() || ex.en === word.context) continue;
      const sense = contextSense(word.id, ex.en, ex.id);
      if (!sense?.meaning) continue;
      tryPush({
        pos: sense.pos,
        meaning: sense.meaning,
        phrase: sense.cue,
        en: ex.en,
        zh: ex.zh,
        phonetic: sense.phonetic,
        source: "dict",
      });
    }
  }

  return results;
}
