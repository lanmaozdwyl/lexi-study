import supplements from "../content/verb-form-supplements.json" with { type: "json" };
import verbSenses from "../content/companion-verb-senses.json" with { type: "json" };
import { learnerGuide } from "./learner-gloss.ts";

// Some inflections are missing from the source index. Others, such as
// "founds", need different examples from the ones for the headword.
const byForm = new Map(supplements.map(item => [item.form, item]));
const byVerb = new Map(verbSenses.map(sense => [sense.id, sense]));
// The companion also uses a hand-picked set of examples for this reading.
const tearVerb = {
  meaning: "撕裂，撕破，扯开",
  definition: "to pull something apart or rip it",
  phonetic: "/teə(r)/",
  phrases: ["tear up", "tear down", "tear apart"],
};
const byId = new Map<string, [string, string][]>();
for (const { word, labels, form } of supplements) {
  const id = "dict-" + word;
  const rows = byId.get(id) ?? [];
  for (const label of labels) rows.push([label, form]);
  byId.set(id, rows);
}

export function reviewedVerbForm(form: string) {
  return byForm.get(form);
}

// The search index joins labels with slashes. A plural/verb pair such
// as "sows" cannot select a single reading without a sentence.
export function isVerbFormLabel(label: string) {
  return label.split(/\s*\/\s*/).every(kind => /^(过去式|过去分词|第三人称单数|现在分词)$/.test(kind));
}

export function reviewedVerbSense({ id, word, phonetic }: { id: string; word: string; phonetic: string }) {
  const guide = learnerGuide(id);
  // Search receives the source IPA. The companion receives a normalized
  // entry. A third reading signals a dictionary update that needs review.
  if (guide?.word === word && "lookupPhonetic" in guide &&
      (phonetic === guide.phonetic || phonetic === guide.lookupPhonetic)) {
    return id === "dict-tear" ? tearVerb : byVerb.get(id);
  }
}

// The source mixes inflections of the lemma with those of a separate
// headword. Keep the corrections narrow so unrelated spellings survive.
export function validForm(id: string, form: string, label: string) {
  // These unlabeled index codes are absent from the actual entries.
  // Keep real short words and explicit grammatical labels intact.
  if (label === "词形" && /^(?:[diprst]|dp|pd)$/.test(form)) return false;
  // "Winded" has its own entry. It isn't the past tense of wind /waɪnd/.
  if (id === "dict-wind" && form === "winded") return false;
  if (id === "dict-born") return form !== "borning" && form !== "d" && !(form === "born" && label === "过去式");
  if (id === "dict-drunk") return form !== "dp" && !(form === "drunk" && label === "过去式");
  return true;
}

export function withVerbForms(id: string, forms: [string, string][]) {
  if (id === "dict-born" || id === "dict-drunk") {
    return forms.filter(([label, form]) => validForm(id, form, label));
  }
  const extra = byId.get(id)?.filter(([label, form]) =>
    !forms.some(([kind, value]) => kind === label && value === form));
  return extra?.length ? [...forms, ...extra] : forms;
}
