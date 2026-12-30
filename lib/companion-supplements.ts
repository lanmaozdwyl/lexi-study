import { material } from "#study-material";

// A clue and its follow-up examples belong to one exercise sentence.
// Never lend another sense of a homograph the same teaching material.
function forSentence(wordId: string, context: string) {
  return material.byPrompt.get(`${wordId}\n${context}`);
}

export function companionClue(wordId: string, context: string): string | undefined {
  return forSentence(wordId, context)?.hint;
}

export function companionSupplements(wordId: string, context: string): { en: string; zh: string }[] {
  return forSentence(wordId, context)?.examples.slice() ?? [];
}
