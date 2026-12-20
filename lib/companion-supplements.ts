import prompts from "../content/companion-supplements.json" with { type: "json" };

// A clue and its follow-up examples belong to one exercise sentence.
// Never lend another sense of a homograph the same teaching material.
const byWord = new Map(prompts.map(item => [item.wordId, item]));

function forSentence(wordId: string, context: string) {
  const item = byWord.get(wordId);
  return item?.context === context ? item : undefined;
}

export function companionClue(wordId: string, context: string): string | undefined {
  return forSentence(wordId, context)?.hint;
}

export function companionSupplements(wordId: string, context: string): { en: string; zh: string }[] {
  return forSentence(wordId, context)?.examples.slice() ?? [];
}
