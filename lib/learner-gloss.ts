import guides from "../content/learner-guides.json" with { type: "json" };
import contrasts from "../content/contrast-examples.json" with { type: "json" };
import phoneticFallbacks from "../content/phonetic-fallbacks.json" with { type: "json" };
import reviewedPhonetics from "../content/reviewed-phonetics.json" with { type: "json" };
import { isOfficialWordId } from "./official-catalog.ts";

// The public dictionary groups these spellings under one ID. Keep both
// readings available for explicit lookups, independently of the study card.
export const polishReadings = {
  Polish: { word: "Polish", phonetic: "/ˈpəʊlɪʃ/", meaning: "波兰语；波兰的，波兰人的；波兰人" },
  polish: { word: "polish", phonetic: "/ˈpɒlɪʃ/", meaning: "擦亮，润色；光泽，上光剂" },
};

// Only these spellings have an independently reviewed, selectable example.
// Do not derive study content from arbitrary URL text.
const variants = new Map(contrasts.filter(row => row.word === "LED" || row.word === "Reading")
  .map(row => [row.id, row]));

export function caseExample(id: string, spelling?: string | null) {
  const example = variants.get(id);
  return example && example.word === spelling ? example : undefined;
}

// The full dictionary note covers both spellings. In an explicit verb
// lookup, keep the past tense and participle note without the acronym.
export const ledVerb = {
  meaning: guides["dict-led"].meaning.split("；")[0],
  phonetic: guides["dict-led"].phonetic,
  definition: guides["dict-led"].definition,
  collocation: guides["dict-led"].collocation,
};

export function wordHref(page: "words" | "study", id: string, spelling?: string, example?: number) {
  const variant = caseExample(id, spelling);
  const path = `/${page}/${id}`;
  if (variant) return path + "?form=" + variant.word;
  return example && example > 1 ? path + "?example=" + example : path;
}

// Preserve existing progress IDs when displaying corrected spellings and proper names.
const headwords = new Map(Object.entries({
  "dict-aids": "AIDS",
  "dict-cance": "Cance",
  "dict-cd-rom": "CD-ROM",
  "dict-christian": "Christian",
  "dict-dr": "Dr",
  "dict-forbes": "Forbes",
  "dict-jesus": "Jesus",
  "dict-moslem": "Moslem",
  "dict-ohp": "OHP",
  "dict-reservior": "reservoir",
  "dict-stygian": "Stygian",
  "dict-t-shirt": "T-shirt",
  "dict-uptodate": "up to date",
  "dict-vcd": "VCD",
  "dict-wollongong": "Wollongong",
  "dict-x-ray": "X-ray",
}));

// The search shards store lowercase keys. Restore reviewed spellings in
// search and word details without loading the full study sentence catalog.
// Leave case-sensitive pairs like March/march and Polish/polish to context.
for (const word of [
  "Africa", "African", "Alaska", "America", "American", "Antarctic", "Antarctica", "April",
  "Arab", "Arabian", "Arabic", "Arctic", "Asia", "Asian", "Athens", "Atlantic", "Australia",
  "Australian", "Belgium", "Bible", "Birmingham", "Bristol", "Britain", "Buddhism", "Buddhist",
  "Byzantine", "CD", "Cambridge", "Canada", "Canadian", "Catholic", "Celsius", "Chinese",
  "Christ", "Christmas", "Cuban", "DVD", "December", "Easter", "Egyptian", "England", "English",
  "Englishman", "Europe", "European", "Fahrenheit", "February", "France", "French", "Frenchman",
  "Friday", "German", "Germany", "Greek", "Hispanic", "Holocaust", "I", "India", "Indian", "Irish", "Islam", "Italian",
  "Italy", "January", "Japan", "Jewish", "July", "June", "Latin", "London", "Malaysia", "Mars",
  "Marxism", "Marxist", "Mediterranean", "Melbourne", "Mesozoic", "Mexican", "Mexico", "Monday",
  "Moscow", "November", "Oceania", "October", "Olympic", "Ottawa", "Oxford", "Pacific",
  "Paleolithic", "Paris", "PhD", "Portuguese", "Procrustean", "Roman", "Russia", "Russian",
  "Saturday", "Scotsman", "Scottish", "September", "Shanghai", "Soviet", "Spain", "Spanish",
  "Sunday", "Swiss", "Switzerland", "Sydney", "TV", "Thanksgiving", "Thursday", "Tibet", "Tokyo",
  "Tuesday", "Walkman", "Wednesday", "Welsh", "Westerner", "York",
]) headwords.set("dict-" + word.toLowerCase(), word);

export function displayHeadword(id: string, fallback: string) {
  return headwords.get(id) ?? fallback;
}

const missingReadings = new Map(Object.entries(phoneticFallbacks));
// Pairs of [original dictionary IPA, reviewed IPA]. Search can use the same
// corrections as the cards without loading all sentence annotations.
const reviewedReadings = new Map(Object.entries(reviewedPhonetics));

export function displayPhonetic(id: string, source: string) {
  // Only expand a known legacy reading. A future dictionary correction
  // should pass through, and questionSense selects the active reading.
  const guide = learnerGuide(id);
  if (guide && "lookupPhonetic" in guide && source === guide.phonetic) return guide.lookupPhonetic;
  const reading = reviewedReadings.get(id);
  if (reading && reading[0] === source) return reading[1];
  return source || missingReadings.get(id) || "";
}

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

// Supply corrected Chinese senses even if the original reverse-index bucket
// does not contain that meaning. No additional network queries are needed.
export function guidedChineseMatches(query: string) {
  type SearchGuide = Pick<Guide, "word" | "phonetic" | "mask" | "rank" | "meaning">;
  const matches: { id: string; guide: SearchGuide; score: number }[] = [];
  function add(id: string, guide: SearchGuide, term: string) {
    if (!guide.meaning.includes(term)) return;
    // A reading note is not part of the gloss. 争吵（读 /raʊ/） should
    // rank as an exact match for 争吵 without changing the displayed note.
    const senses = guide.meaning.split(/[，；]/).map(s =>
      s.replace(/^[a-z]+\.\s*/, "").replace(/（读\s*\/[^/]+\/）$/u, ""));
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
