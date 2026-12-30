import {
  fnv1a32,
  isOfficialBookId,
  officialAnswerIndex,
  officialBookMeta,
} from "./official-catalog.ts";
import type { WordItem } from "./study-data.ts";
import { caseExample, displayHeadword, displayPhonetic, learnerGuide, officialPos, posLabel, quizGloss } from "./learner-gloss.ts";
import { contextSense, fitsStudyExample, isOriginalExample, studyExample, studyExamples } from "./context-senses.ts";
import { withVerbForms } from "./verb-forms.ts";

/** Compact row stored in /catalog/books/<bookId>.json:
 * [id, word, phonetic, pos, shortZh, contextEn, tatoebaId, unitIndex, enDef, contextZh?]
 */
export type CatalogWordTuple = [string, string, string, string, string, string, number, number, string, string?];
export type OfficialBookPayload = {
  id: string;
  name: string;
  words: CatalogWordTuple[];
};

// The browser gets reviewed card fields for the selected book. The tuple
// preserves source order and all inputs to the existing distractor algorithm.
type PreparedRow = [
  id: string, word: string, ipa: string, pos: string, meaning: string, en: string, exampleId: number,
  unit: number, definition: string | null, zh: string, distractors: string[] | null, authored: number,
];
export type PreparedBook = { id: string; name: string; prepared: 1; words: PreparedRow[] };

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

// A different gloss can still contain the correct answer as one of its
// secondary senses. Compare whole sense units, not arbitrary substrings.
export function meaningKeys(text: string): string[] {
  return text.normalize("NFKC").toLowerCase().split(/[,;、\n]/)
    .map(part => part.trim().replace(/^[a-z.]+\.\s*/, "").replace(/\s+/g, ""))
    .filter(Boolean);
}

function distractorFilter(meaning: string) {
  const seen = new Set(meaningKeys(meaning));
  return (candidate: string) => {
    const keys = meaningKeys(candidate);
    if (!keys.length || keys.some(key => seen.has(key))) return false;
    for (const key of keys) seen.add(key);
    return true;
  };
}

// Use complete meanings and a comparable amount of text in each option.
// Long dictionary entries often contain several unrelated parts of speech.
function shortDistractor(gloss: string, targetLength: number) {
  const [first, second] = gloss.split(/[;；]/, 1)[0].split(/[，,、]/, 2).map(s => s.trim());
  const pair = second && second.length > 1 ? first + "，" + second : first;
  return pair.length <= Math.min(10, targetLength + 2) ? pair : first;
}

// Keep the question identical when a dictionary lookup and a book download
// complete in either order. The dictionary itself retains its wider meanings.
function questionSense(id: string, headword: string, ipa: string, rawPos: string, zh: string,
  en: string, source: DictExample) {
  const example = studyExample(id, source);
  const reviewed = contextSense(id, example.en, example.id);
  const guide = learnerGuide(id);
  return {
    word: reviewed?.word ?? displayHeadword(id, headword),
    phonetic: reviewed?.phonetic ?? displayPhonetic(id, ipa),
    pos: reviewed?.pos ?? guide?.pos ?? officialPos(rawPos, zh),
    meaning: reviewed?.meaning ?? guide?.meaning ?? quizGloss(zh),
    // A general dictionary definition can be a different sense entirely.
    enDef: reviewed ? reviewed.definition : guide?.definition ?? en,
    distractors: reviewed?.distractors,
    example,
  };
}

function senseFromRow([id, word, phonetic, rawPos, zh, en, exampleId, , definition, translation]: CatalogWordTuple) {
  return questionSense(id, word, phonetic, rawPos, zh, definition, { en, id: exampleId, zh: translation });
}

export function prepareOfficialBook(payload: OfficialBookPayload): PreparedBook {
  return {
    id: payload.id, name: payload.name, prepared: 1,
    words: payload.words.map(row => {
      const sense = senseFromRow(row);
      const { en, id, zh } = sense.example;
      return [row[0], sense.word, sense.phonetic, sense.pos, sense.meaning, en, id || 0, row[7],
        sense.enDef ?? null, zh ?? "", sense.distractors ?? null, !id && isOriginalExample(row[0], en) ? 1 : 0];
    }),
  };
}

export function buildOfficialBookWords(payload: OfficialBookPayload | PreparedBook): OfficialWordItem[] {
  const rows = payload.words;
  const byPos = new Map<string, number[]>();
  const meanings = rows.map((row, index) => {
    const sense = row.length === 12 ? {
      word: row[1], phonetic: row[2], pos: row[3], meaning: row[4], enDef: row[8] ?? undefined,
      example: { en: row[5], id: row[6], zh: row[9] }, distractors: row[10] ?? undefined,
    } : senseFromRow(row);
    const pos = sense.pos;
    const bucket = byPos.get(pos) ?? [];
    bucket.push(index);
    byPos.set(pos, bucket);
    return sense;
  });

  const result: OfficialWordItem[] = new Array(rows.length);
  for (let i = 0; i < rows.length; i++) {
    const [id, , , , , , , unitIndex] = rows[i];
    const { word, phonetic, pos, meaning, enDef, example } = meanings[i];
    const { en: contextEn, id: tatoebaId, zh: contextZh } = example;
    const cleanContextZh = typeof contextZh === "string" ? contextZh.trim() : "";
    const accept = distractorFilter(meaning);
    const distractors = meanings[i].distractors?.filter(accept).slice(0, 3) ?? [];
    const samePos = byPos.get(pos) ?? [];
    const seed = fnv1a32(id);

    const pickFrom = (indices: number[], isAll = false) => {
      const n = isAll ? rows.length : indices.length;
      if (!n) return;
      const start = seed % n;
      for (let step = 1; step <= n && distractors.length < 3; step++) {
        const idx = isAll ? (start + step * 37) % n : indices[(start + step * 17) % n];
        if (idx === i) continue;
        const cand = shortDistractor(meanings[idx].meaning, meaning.length);
        if (cand.length > Math.min(12, meaning.length + 4) || /[（(][^）)]*$|^[^（(]*[）)]/.test(cand)) continue;
        if (accept(cand)) distractors.push(cand);
      }
    };

    pickFrom(samePos, false);
    if (distractors.length < 3) pickFrom([], true);
    for (let f = 0; distractors.length < 3 && f < GENERIC_FALLBACKS.length; f++) {
      const cand = GENERIC_FALLBACKS[(seed + f) % GENERIC_FALLBACKS.length];
      if (accept(cand)) distractors.push(cand);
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
    const authored = rows[i].length === 12 ? rows[i][11] === 1 : isOriginalExample(id, context);
    const explanation = [
      `${pos ? posLabel(pos) + " · " : ""}${meaning}`,
      enDef ? `英文释义：${enDef}` : "",
      hasExample
        ? tatoebaId ? "例句来自 Tatoeba。" : authored ? "词舟编写的学习例句。" : ""
        : enDef ? "此词暂无语料例句，题面提供英文释义。" : "此词暂无语料例句。",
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

export function learnerEntry(raw: DictEntry): DictEntry {
  const guide = learnerGuide(raw.id);
  const family = raw.family?.map(([id, word, pos, gloss]): WordFamilyMember => {
    const member = learnerGuide(id);
    return [id, displayHeadword(id, word), member?.pos ?? officialPos(pos, gloss), member?.meaning ?? gloss];
  });
  return {
    ...raw,
    word: displayHeadword(raw.id, raw.word),
    forms: withVerbForms(raw.id, raw.forms),
    phonetic: displayPhonetic(raw.id, raw.phonetic),
    examples: studyExamples(raw.id, raw.examples),
    pos: guide?.pos ?? officialPos(raw.pos, raw.shortZh || raw.zh),
    ...(guide ? { shortZh: guide.meaning, zh: guide.meaning.split("；").join("\n"), en: guide.definition } : {}),
    ...(family ? { family } : {}),
  };
}

export function dictEntryToWordItem(entry: DictEntry): OfficialWordItem {
  const { word, phonetic, pos, meaning, enDef, example: ex, distractors: reviewed } = questionSense(
    entry.id, entry.word, entry.phonetic, entry.pos, entry.shortZh || entry.zh, entry.en, entry.examples[0] ?? { en: "" },
  );
  const accept = distractorFilter(meaning);
  const seed = fnv1a32(entry.id);
  const distractors = reviewed?.filter(accept).slice(0, 3) ?? [];
  for (let i = 0; distractors.length < 3 && i < GENERIC_FALLBACKS.length; i++) {
    const cand = GENERIC_FALLBACKS[(seed + i) % GENERIC_FALLBACKS.length];
    if (accept(cand)) distractors.push(cand);
  }
  const answerIndex = officialAnswerIndex(entry.id);
  const choices = [...distractors];
  choices.splice(answerIndex, 0, meaning);
  const hasExample = Boolean(ex?.en);
  const cleanContextZh = typeof ex?.zh === "string" ? ex.zh.trim() : "";
  const context = hasExample
    ? ex.en
    : enDef
      ? `English definition of ${word}: ${enDef.split("\n")[0]}`
      : `Word: ${word}`;
  return {
    id: entry.id,
    word,
    phonetic,
    partOfSpeech: pos,
    meaning,
    context,
    ...(cleanContextZh ? { contextZh: cleanContextZh } : {}),
    prompt: hasExample ? `结合例句语境，${word} 最接近哪项释义？` : `选择 ${word} 的准确中文释义：`,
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

// Direct practice and dictation share the same ordered list as word detail.
// Keep only reviewed readings. Never register this temporary card as the
// default for the ID or use arbitrary text from the URL as a pronunciation.
export function practiceExample(entry: DictEntry | null, form: string | null, number: string | null) {
  if (!entry || (!form && !number)) return;
  const examples = entry.examples.filter(ex => fitsStudyExample(entry.word, ex.en));
  const variant = caseExample(entry.id, form);
  const ex = variant ? examples.find(item => item.en === variant.en)
    : number && /^[1-9]\d*$/.test(number) ? examples[Number(number) - 1] : undefined;
  if (!ex?.zh || !contextSense(entry.id, ex.en, ex.id)?.phonetic) return;
  return dictEntryToWordItem({ ...entry, examples: [ex] });
}

export function officialBookReadyMessage(bookId: string): string {
  return isOfficialBookId(bookId) ? `正在加载《${officialBookMeta(bookId)?.name ?? bookId}》词表…` : "正在加载词表…";
}
