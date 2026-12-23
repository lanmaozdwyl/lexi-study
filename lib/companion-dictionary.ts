import type { CompanionContext } from "./companion-personas.ts";
import verbSenses from "../content/companion-verb-senses.json" with { type: "json" };
import { contextSense, fitsStudyExample, polishReadings, sameReading } from "./context-senses.ts";
import type { DictEntry, DictExample } from "./question-builder.ts";
import { caseExample, learnerGuide, ledVerb } from "./learner-gloss.ts";
import { reviewedVerbForm } from "./verb-forms.ts";

type Sense = {
  meaning: string;
  definition?: string;
  phonetic?: string;
  phrases?: string[];
  example?: (text: string) => boolean;
  examples?: DictExample[];
  extraExamples?: DictExample[];
};

const reviewedVerbs = new Map(verbSenses.map(sense => [sense.id, sense]));

// Constrain known homographs only. A plural that is also a verb (e.g. tears)
// is not reliable evidence for either reading.
function formSense(entry: DictEntry, token: string): Sense | undefined {
  const form = token.toLowerCase();
  if (entry.id === "dict-led" && token !== "LED") return {
    ...ledVerb, phrases: [ledVerb.collocation], example: text => /\bled\b/.test(text),
  };
  const forms = entry.forms.filter(([, word]) => word.toLowerCase() === form);
  const verb = form !== entry.word.toLowerCase() && forms.length > 0 &&
    forms.every(([kind]) => /^(过去式|过去分词|第三人称单数|现在分词)$/.test(kind));
  if (entry.id === "dict-polish") {
    if (verb) return {
      meaning: "擦亮，润色",
      phonetic: polishReadings.polish.phonetic,
      definition: "to make something smooth and shiny, or improve a piece of work",
      phrases: ["polish shoes", "polish a draft"],
    };
    return token === "Polish"
      ? { ...polishReadings.Polish, definition: "the language of Poland, or relating to Poland", phrases: ["speak Polish", "Polish food"] }
      : { ...polishReadings.polish, definition: "to make something smooth and shiny, or improve a piece of work", phrases: ["polish shoes", "polish a draft", "nail polish"] };
  }
  if (entry.id === "dict-raid") {
    if (verb) return {
      meaning: "突袭，搜查",
      definition: "to enter a place suddenly to search or attack it",
      phrases: ["raid a house", "raid a warehouse"],
      example: text => /\b(?:raided|raiding)\b/i.test(text),
    };
    return token === "RAID"
      ? { meaning: "磁盘阵列，一种组合使用多块磁盘的技术", definition: "redundant array of independent disks", phrases: ["RAID array", "RAID-1"] }
      : { meaning: "突袭，搜捕；突然袭击", definition: "a sudden attack or surprise search" };
  }

  if (!verb) return;
  const specific = reviewedVerbForm(form);
  if (specific && entry.id === "dict-" + specific.word) return specific;
  if (entry.id === "dict-tear") {
    return {
      meaning: "撕裂，撕破，扯开",
      definition: "to pull something apart or rip it",
      phonetic: "/teə(r)/",
      phrases: ["tear up", "tear down", "tear apart"],
      example: text => /\b(?:tore|torn|tear (?:down|up|apart)|doesn't tear)\b/i.test(text),
    };
  }
  // A lemma can have two readings even as a verb (row a boat / row over
  // money). Use the reviewed verb entry, never the first dictionary IPA.
  const reviewed = reviewedVerbs.get(entry.id);
  if (reviewed) {
    return {
      ...reviewed,
      example: text => contextSense(entry.id, text)?.pos === "verb",
    };
  }
  const verbs = entry.zh.split("\n").filter(line => /^v[ti]?\.\s/.test(line));
  if (!verbs.length) return;
  return {
    meaning: verbs.join("；"),
    definition: entry.en.split("\n").find(line => /^v\.\s/.test(line)),
    phrases: entry.collocations?.filter(phrase => phrase.startsWith(entry.word + " ")),
    // For mixed entries, keep the inflection itself or a clear verb cue.
    // "fought" should illustrate "they fight", not "a fight".
    example: /^n\.\s/m.test(entry.zh) ? text => {
      const words = text.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [];
      return words.some((word, i) => word === form || (word === entry.word &&
        /^(?:i|we|you|they|to|will|would|could|can|may|must|might|should|don't|doesn't|didn't|can't|won't)$/.test(words[i - 1])));
    } : undefined,
  };
}

export function companionEntry(entry: DictEntry, token: string, context?: CompanionContext) {
  const sentence = context?.wordId === entry.id ? context.context?.trim() : undefined;
  const active = sentence || caseExample(entry.id, token)?.en;
  const reviewed = active ? contextSense(entry.id, active) : undefined;
  const form = formSense(entry, reviewed?.word ?? token);
  const word = reviewed?.word ?? (token === "Polish" || token === "RAID" ? token : entry.word);
  const matches = (en: string) => {
    if (!fitsStudyExample(word, en)) return false;
    if (word === "RAID") return /\bRAID\b/.test(en);
    if (reviewed) return sameReading(reviewed, contextSense(entry.id, en));
    if (form?.example) return form.example(en);
    return true;
  };
  const examples = form?.examples?.slice() ?? entry.examples.filter(example => matches(example.en));
  // Some entries (e.g. row) have only noun examples in the dictionary.
  if (!examples.length && form?.extraExamples) examples.push(...form.extraExamples);
  if (word === "tear" && form) {
    // "tear down" is also a verb, but the envelope example shows ripping.
    examples.sort((a, b) => Number(b.en.includes("doesn't tear")) - Number(a.en.includes("doesn't tear")));
  }
  // Preserve the active sentence and its translation when it is present.
  if (active && matches(active)) {
    const index = examples.findIndex(example => example.en === active);
    if (index > 0) examples.unshift(...examples.splice(index, 1));
    if (index < 0) examples.unshift({ en: active, ...(context?.contextZh ? { zh: context.contextZh } : {}) });
  }
  // Raw collocations include fragments such as "drunk last". For a
  // standalone headword prefer its reviewed phrase, if available.
  const phrase = !active && !form && learnerGuide(entry.id)?.collocation;
  const candidates = form?.phrases ?? (phrase ? [phrase] : entry.collocations ?? []);
  const phrases = candidates.filter(phrase => fitsStudyExample(word, phrase) &&
    (!reviewed || active?.includes(phrase) || (reviewed.pos === "noun" && phrase === "speak Polish")));
  // A reviewed fragment may be a whole clause, not a high-frequency phrase.
  const fragment = reviewed && !phrases.length ? reviewed.cue : undefined;
  if (active) phrases.sort((a, b) => Number(active.includes(b)) - Number(active.includes(a)));
  return {
    word,
    cue: reviewed?.cue,
    inContext: Boolean(reviewed),
    meaning: reviewed?.meaning ?? form?.meaning ?? entry.shortZh,
    definition: reviewed ? reviewed.definition : form ? form.definition : entry.en?.split("\n")[0],
    phonetic: reviewed?.phonetic ?? form?.phonetic ?? entry.phonetic,
    examples,
    phrases,
    fragment,
  };
}
