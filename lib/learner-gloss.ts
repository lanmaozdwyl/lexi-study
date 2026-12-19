import guides from "../content/learner-guides.json" with { type: "json" };
import type { DictEntry, WordFamilyMember } from "./question-builder.ts";
import { isOfficialWordId } from "./official-catalog.ts";
import { polishReadings, studyExamples } from "./context-senses.ts";

type Guide = typeof guides[keyof typeof guides];
const byId: ReadonlyMap<string, Guide> = new Map(Object.entries(guides));

export function learnerGuide(id: string) {
  return byId.get(id);
}

const abbreviations = new Map(Object.entries({
  n: "noun", pl: "noun", v: "verb", vt: "verb", vi: "verb",
  a: "adjective", adj: "adjective", adv: "adverb", prep: "preposition",
  conj: "conjunction", pron: "pronoun", num: "numeral", art: "article",
  interj: "interjection", int: "interjection", abbr: "abbreviation", aux: "auxiliary verb",
}));
const displayLabels = new Map(Object.entries({
  noun: "名词", verb: "动词", adjective: "形容词", adverb: "副词", preposition: "介词",
  conjunction: "连词", pronoun: "代词", numeral: "数词", article: "冠词", interjection: "感叹词",
  abbreviation: "缩写", "auxiliary verb": "助动词",
  "proper noun": "专有名词", "phrasal verb": "短语动词",
}));

// Earlier catalog exports missed ECDICT's "a." abbreviation. Restore only
// explicit labels and never infer a word class from a suffix or a translation.
export function officialPos(pos: string, zh: string) {
  if (pos && pos !== "vocabulary") return pos;
  const first = /^\s*([a-z]+)\./i.exec(zh)?.[1]?.toLowerCase();
  return first ? abbreviations.get(first) ?? "" : "";
}

export function posLabel(value: string) {
  return displayLabels.get(value) ?? value;
}

export function wordClassLabel(word: { id: string; partOfSpeech: string }) {
  return isOfficialWordId(word.id) ? posLabel(word.partOfSpeech) : word.partOfSpeech;
}

// Preserve specialized entries that have no general sense of their own.
export function quizGloss(zh: string) {
  const general = zh.split(/；\[[^\]]{1,8}\]/, 1)[0].trim() || zh;
  const cleaned = general.replace(/^[a-zA-Z.&/\s]+\.\s*/, "").trim();
  return cleaned || general;
}

export function learnerEntry(raw: DictEntry): DictEntry {
  const guide = learnerGuide(raw.id);
  const family = raw.family?.map(([id, word, pos, gloss]): WordFamilyMember => {
    const member = learnerGuide(id);
    return [id, word, member?.pos ?? officialPos(pos, gloss), member?.meaning ?? gloss];
  });
  return {
    ...raw,
    examples: studyExamples(raw.id, raw.examples),
    pos: guide?.pos ?? officialPos(raw.pos, raw.shortZh || raw.zh),
    ...(guide ? { shortZh: guide.meaning, zh: guide.meaning.split("；").join("\n"), en: guide.definition } : {}),
    ...(family ? { family } : {}),
  };
}

// Supply corrected Chinese senses even if the original reverse-index bucket
// does not contain that meaning. No additional network queries are needed.
export function guidedChineseMatches(query: string) {
  type SearchGuide = Pick<Guide, "word" | "phonetic" | "mask" | "rank" | "meaning">;
  const matches: { id: string; guide: SearchGuide; score: number }[] = [];
  function add(id: string, guide: SearchGuide, term: string) {
    if (!guide.meaning.includes(term)) return;
    const senses = guide.meaning.split(/[，；]/).map(s => s.replace(/^[a-z]+\.\s*/, ""));
    const score = senses.some(s => s === term) ? 1000 : senses.some(s => s.startsWith(term)) ? 750 : 520;
    matches.push({ id, guide, score });
  }
  for (const [id, guide] of byId) add(id, guide, query);
  // Mirror the local English shard's metadata, as for the other guides.
  for (const reading of Object.values(polishReadings)) {
    add("dict-polish", { ...reading, mask: 510, rank: 4344 }, query.replace("蘭", "兰").replace("語", "语"));
  }
  return matches;
}
