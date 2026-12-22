import supplements from "../content/verb-form-supplements.json" with { type: "json" };

// Some inflections are missing from the source index. Others, such as
// "founds", need different examples from the ones for the headword.
const byForm = new Map(supplements.map(item => [item.form, item]));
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

// The source mixes inflections of the lemma with those of a separate
// headword. Keep the corrections narrow so unrelated spellings survive.
export function validForm(id: string, form: string, label: string) {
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
