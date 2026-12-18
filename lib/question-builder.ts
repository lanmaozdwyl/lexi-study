import {
  fnv1a32,
  isOfficialBookId,
  officialAnswerIndex,
  officialBookMeta,
} from "./official-catalog.ts";
import type { WordItem, Wordbook } from "./study-data.ts";
import { learnerGuide, officialPos, posLabel, quizGloss } from "./learner-gloss.ts";

/** Compact row stored in /catalog/books/<bookId>.json:
 * [id, word, phonetic, pos, shortZh, contextEn, tatoebaId, unitIndex, enDef, contextZh?]
 */
export type CatalogWordTuple = [string, string, string, string, string, string, number, number, string, string?];
export type OfficialBookPayload = {
  id: string;
  name: string;
  words: CatalogWordTuple[];
};

export type DictExample = { en: string; zh?: string; id?: number };
export type WordFamilyMember = [id: string, word: string, pos: string, shortZh: string];
export type DictEntry = {
  id: string;
  word: string;
  phonetic: string;
  pos: string;
  zh: string;
  shortZh: string;
  en: string;
  tags: string[];
  collins: number;
  oxford: boolean;
  rank: number;
  forms: [string, string][];
  examples: DictExample[];
  family?: WordFamilyMember[];
  collocations?: string[];
};

export type OfficialWordItem = WordItem & {
  hasExample: boolean;
  tatoebaId?: number;
  enDef?: string;
  tags?: string[];
  forms?: [string, string][];
};

const GENERIC_FALLBACKS = [
  "表示重要的；显著的",
  "安排；整理；使有序",
  "继续；保持；维持",
  "观察；注意；遵守",
  "提升；改进；增加",
  "分析；评估；判断",
  "独立；自主的；清晰的",
  "转换；改变；调整",
];

function cleanMeaningKey(text: string): string {
  return text.normalize("NFKC").replace(/\s+/g, "").toLowerCase();
}

export function buildOfficialBookWords(payload: OfficialBookPayload): OfficialWordItem[] {
  const rows = payload.words;
  const byPos = new Map<string, number[]>();
  const meanings = rows.map((row, index) => {
    const guide = learnerGuide(row[0]);
    const pos = guide?.pos ?? officialPos(row[3], row[4]);
    const bucket = byPos.get(pos) ?? [];
    bucket.push(index);
    byPos.set(pos, bucket);
    return { pos, meaning: guide?.meaning ?? quizGloss(row[4]), enDef: guide?.definition ?? row[8] };
  });

  const result: OfficialWordItem[] = new Array(rows.length);
  for (let i = 0; i < rows.length; i++) {
    const [id, word, phonetic, , , contextEn, tatoebaId, unitIndex, , contextZh] = rows[i];
    const { pos, meaning, enDef } = meanings[i];
    const cleanContextZh = typeof contextZh === "string" ? contextZh.trim() : "";
    const seen = new Set<string>([cleanMeaningKey(meaning)]);
    const distractors: string[] = [];
    const samePos = byPos.get(pos) ?? [];
    const seed = fnv1a32(id);

    const pickFrom = (indices: number[], isAll = false) => {
      const n = isAll ? rows.length : indices.length;
      if (!n) return;
      const start = seed % n;
      for (let step = 1; step <= n && distractors.length < 3; step++) {
        const idx = isAll ? (start + step * 37) % n : indices[(start + step * 17) % n];
        if (idx === i) continue;
        const cand = meanings[idx].meaning;
        const key = cleanMeaningKey(cand);
        if (!cand || seen.has(key)) continue;
        seen.add(key);
        distractors.push(cand);
      }
    };

    pickFrom(samePos, false);
    if (distractors.length < 3) pickFrom([], true);
    for (let f = 0; distractors.length < 3 && f < GENERIC_FALLBACKS.length; f++) {
      const cand = GENERIC_FALLBACKS[(seed + f) % GENERIC_FALLBACKS.length];
      const key = cleanMeaningKey(cand);
      if (!seen.has(key)) {
        seen.add(key);
        distractors.push(cand);
      }
    }

    const answerIndex = officialAnswerIndex(id);
    const choices = [...distractors.slice(0, 3)];
    choices.splice(answerIndex, 0, meaning);

    const hasExample = Boolean(contextEn);
    const context = hasExample
      ? contextEn
      : enDef
        ? `English definition of ${word}: ${enDef}`
        : `Word: ${word}`;
    const explanation = [
      `${pos ? posLabel(pos) + " · " : ""}${meaning}`,
      enDef ? `英文释义：${enDef}` : "",
      hasExample ? "例句来自 Tatoeba。" : enDef ? "此词暂无语料例句，题面提供英文释义。" : "此词暂无语料例句。",
    ]
      .filter(Boolean)
      .join(" ");

    result[i] = {
      id,
      word,
      phonetic,
      partOfSpeech: pos,
      meaning,
      context,
      ...(cleanContextZh ? { contextZh: cleanContextZh } : {}),
      prompt: hasExample ? `结合例句语境，${word} 最接近哪项释义？` : `根据词典释义线索，${word} 最接近什么意思？`,
      choices,
      answerIndex,
      explanation,
      unit: `List ${unitIndex + 1}`,
      hasExample,
      ...(tatoebaId ? { tatoebaId } : {}),
      ...(enDef ? { enDef } : {}),
    };
  }
  return result;
}

export function dictEntryToWordItem(entry: DictEntry): OfficialWordItem {
  const guide = learnerGuide(entry.id);
  const meaning = guide?.meaning ?? quizGloss(entry.shortZh || entry.zh);
  const enDef = guide?.definition ?? entry.en;
  const seen = new Set<string>([cleanMeaningKey(meaning)]);
  const seed = fnv1a32(entry.id);
  const distractors: string[] = [];
  for (let i = 0; distractors.length < 3 && i < GENERIC_FALLBACKS.length; i++) {
    const cand = GENERIC_FALLBACKS[(seed + i) % GENERIC_FALLBACKS.length];
    const key = cleanMeaningKey(cand);
    if (!seen.has(key)) {
      seen.add(key);
      distractors.push(cand);
    }
  }
  const answerIndex = officialAnswerIndex(entry.id);
  const choices = [...distractors];
  choices.splice(answerIndex, 0, meaning);
  const ex = entry.examples[0];
  const hasExample = Boolean(ex?.en);
  const cleanContextZh = typeof ex?.zh === "string" ? ex.zh.trim() : "";
  const context = hasExample
    ? ex.en
    : enDef
      ? `English definition of ${entry.word}: ${enDef.split("\n")[0]}`
      : `Word: ${entry.word}`;
  return {
    id: entry.id,
    word: entry.word,
    phonetic: entry.phonetic,
    partOfSpeech: guide?.pos ?? officialPos(entry.pos, entry.shortZh || entry.zh),
    meaning,
    context,
    ...(cleanContextZh ? { contextZh: cleanContextZh } : {}),
    prompt: hasExample ? `结合例句语境，${entry.word} 最接近哪项释义？` : `选择 ${entry.word} 的准确中文释义：`,
    choices,
    answerIndex,
    explanation: `${meaning}${enDef ? " · " + enDef.split("\n")[0] : ""}`,
    unit: entry.tags[0] ? entry.tags[0].toUpperCase() : "总词库查词",
    hasExample,
    ...(ex?.id ? { tatoebaId: ex.id } : {}),
    ...(enDef ? { enDef } : {}),
    tags: entry.tags,
    forms: entry.forms,
  };
}

export function officialWordbookDescriptor(bookId: string): Wordbook | undefined {
  const meta = officialBookMeta(bookId);
  if (!meta) return undefined;
  return {
    id: meta.id,
    name: meta.name,
    subtitle: meta.subtitle,
    wordIds: [],
    category: meta.category,
    tint: meta.tint,
    mark: meta.mark,
    wordCount: meta.wordCount,
    unitCount: meta.unitCount,
    stage: meta.stage,
    official: true,
  };
}

export function officialBookReadyMessage(bookId: string): string {
  return isOfficialBookId(bookId) ? `正在加载《${officialBookMeta(bookId)?.name ?? bookId}》词表…` : "正在加载词表…";
}
