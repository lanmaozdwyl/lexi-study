import { MAX_ROUND_SIZE, prepareCards, roundSize, startRound, type PracticeMode } from "./focus-practice.ts";
import { filterMistakes, type MistakeFilters } from "./mistake-filter.ts";
import { catalogWords } from "./study-catalog.ts";
import type { StudyProgress } from "./study-engine.ts";

type Matches = ReturnType<typeof filterMistakes>["matches"];

function cardsFor(progress: StudyProgress, matches: Matches, random?: () => number) {
  // Limit only the targets to the filter. Other active words can still supply options.
  return matches.length ? prepareCards(catalogWords(progress, false), matches.map(row => row.word), random) : [];
}

export function previewMistakes(progress: StudyProgress, matches: Matches) {
  const available = cardsFor(progress, matches).length;
  return { available, count: roundSize(available, MAX_ROUND_SIZE) };
}

export function startMistakeRound(progress: StudyProgress, filters: MistakeFilters,
  shown: Matches, mode: PracticeMode, random = Math.random) {
  const { matches } = filterMistakes(progress, filters);
  // A formal answer in another tab can land before its storage event. Compare
  // identities too, as another word may have joined while the total stayed equal.
  const ids = new Set(shown.map(row => row.word.id));
  if (matches.length !== ids.size || matches.some(row => !ids.has(row.word.id))) return null;
  const cards = cardsFor(progress, matches, random);
  return cards.length ? startRound(cards, mode, MAX_ROUND_SIZE, random) : null;
}
