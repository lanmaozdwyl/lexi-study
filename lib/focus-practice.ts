import { catalogBooks, catalogWords } from "./study-catalog.ts";
import type { WordItem } from "./study-data.ts";
import type { StudyProgress } from "./study-engine.ts";
import { reviewExclusions, type QueueDeckOption } from "./study-planner.ts";

export const scopeLabels = {
  favorite: "已收藏",
  unsure: "模糊",
  unknown: "不认识",
  mistaken: "待巩固",
  all: "全部词条",
};
export type PracticeScope = keyof typeof scopeLabels;
export type PracticeMode = "text" | "listen" | "mixed";
export const MAX_ROUND_SIZE = 100;

export function practiceCatalog(progress: StudyProgress, bookId: string, deck?: QueueDeckOption) {
  const excluded = reviewExclusions(progress, deck);
  const books = catalogBooks(progress);
  const visible = catalogWords(progress, false);
  // A stale book selection must never expand the scope to the entire account.
  const ids = bookId ? new Set(books.find(book => book.id === bookId)?.wordIds ?? []) : null;
  const all = visible.filter(word => !ids || ids.has(word.id));
  const entries = progress.wordCollection;
  return {
    books, visible,
    scopes: {
      favorite: all.filter(word => entries?.[word.id]?.favorite?.value),
      unsure: all.filter(word => entries?.[word.id]?.familiarity?.value === "unsure"),
      unknown: all.filter(word => entries?.[word.id]?.familiarity?.value === "unknown"),
      mistaken: all.filter(word => progress.words[word.id]?.mistaken && !excluded.has(word.id)),
      all,
    },
  };
}

function spelling(text: string) {
  return text.normalize("NFKC").toLowerCase().replace(/[^a-z]/g, "");
}

function senses(text: string) {
  // Keep the whole key too. Removing annotations or splitting on 或 can
  // otherwise erase the entire label, e.g. （开始） or 或.
  const full = text.normalize("NFKC").toLowerCase();
  const plain = full.replace(/\([^)]*\)|【[^】]*】/g, "");
  return [full, ...plain.split(/[,;、/|。或]/)]
    .map(part => part.replace(/[\s\p{P}]/gu, ""))
    .filter(Boolean);
}

function shuffled<T>(list: T[], random: () => number) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

type Card = { word: WordItem; options: WordItem[] };
type Question = Card & { mode: "text" | "listen" };
type Answer = { choice: number | null; outcome: "right" | "wrong" | "revealed" };
export type PracticeRound = {
  questions: Question[];
  answers: Answer[];
  index: number;
  retry: number;
};

// Only visible records can supply content. Use all known senses of each spelling
// (including the original correct paraphrase) when ruling out another option.
export function prepareCards(visible: WordItem[], targets: WordItem[], random?: () => number): Card[] {
  const byId = new Map(visible.map(word => [word.id, word]));
  const forms = new Map<string, Set<string>>();
  const entries = Array.from(byId.values(), word => {
    const form = spelling(word.word);
    const meanings = forms.get(form) ?? new Set<string>();
    forms.set(form, meanings);
    for (const text of [word.meaning, word.choices[word.answerIndex]]) {
      for (const part of senses(text)) meanings.add(part);
    }
    const hint = spelling(word.meaning);
    const sound = word.phonetic.replace(/[\s/ˈˌ]/g, "");
    return { word, form, meanings, hint, sound };
  }).filter(item => /\p{Script=Han}/u.test(item.word.meaning) && !item.hint.includes(item.form));

  type Entry = typeof entries[number];
  function conflict(a: Entry, b: Entry) {
    if (a.form === b.form || (a.sound && a.sound === b.sound)) return true;
    if (a.hint.includes(b.form) || b.hint.includes(a.form)) return true;
    for (const sense of a.meanings) if (b.meanings.has(sense)) return true;
    return false;
  }

  const valid = new Map(entries.map(entry => [entry.word.id, entry]));
  const cards: Card[] = [];
  for (const id of new Set(targets.map(word => word.id))) {
    const target = valid.get(id);
    if (!target) continue;
    const selected = [target];
    // The first compatible distractor guarantees a playable question. Its
    // existence is independent of the random order used when starting a round.
    for (const other of random ? shuffled(entries, random) : entries) {
      if (selected.every(entry => !conflict(entry, other))) selected.push(other);
      if (selected.length === 4) break;
    }
    if (selected.length >= 2) cards.push({ word: target.word, options: selected.map(entry => entry.word) });
  }
  return cards;
}

export function roundSize(available: number, requested: number) {
  return Number.isInteger(requested) && requested > 0 && requested <= MAX_ROUND_SIZE
    ? Math.min(available, requested) : 0;
}

function deal(cards: Card[], mode: PracticeMode, count: number, random: () => number) {
  return shuffled(cards, random).slice(0, roundSize(cards.length, count)).map((card, index): Question => ({
    word: card.word,
    options: shuffled(card.options, random),
    mode: mode === "mixed" ? (index % 2 ? "listen" : "text") : mode,
  }));
}

export function startRound(cards: Card[], mode: PracticeMode, count: number, random = Math.random): PracticeRound {
  return { questions: deal(cards, mode, count, random), answers: [], index: 0, retry: 0 };
}

export function answerQuestion(round: PracticeRound, index: number, choice: number | null): PracticeRound {
  const question = round.questions[index];
  if (!question || index !== round.index || round.answers.length !== index) return round;
  if (choice !== null && (!Number.isInteger(choice) || !question.options[choice])) return round;
  const outcome = choice === null ? "revealed"
    : question.options[choice].id === question.word.id ? "right" : "wrong";
  return { ...round, answers: [...round.answers, { choice, outcome }] };
}

export function advanceQuestion(round: PracticeRound, index: number): PracticeRound {
  if (index !== round.index || !round.answers[index]) return round;
  return { ...round, index: index + 1 };
}

export function switchToText(round: PracticeRound, random = Math.random): PracticeRound {
  // Reshuffle so the old position of a Chinese option cannot give away its English counterpart.
  const questions = round.questions.map((item, index): Question =>
    index < round.answers.length || item.mode === "text" ? item
      : { ...item, options: shuffled(item.options, random), mode: "text" });
  return { ...round, questions };
}

export function retryRound(round: PracticeRound, filter: "wrong" | "revealed" | "all", random = Math.random): PracticeRound {
  const targets = round.questions.filter((_, index) => filter === "all" || round.answers[index]?.outcome === filter);
  const questions = shuffled(targets, random).map(item => ({ ...item, options: shuffled(item.options, random) }));
  return { questions, answers: [], index: 0, retry: round.retry + 1 };
}

// Filters only change which results are shown. Rebuild the selected questions
// from the current catalog, even when a favorite or rating changed mid-round.
export function recapCards(round: PracticeRound, selected: ReadonlySet<string>, progress: StudyProgress,
  bookId: string, random?: () => number): Card[] {
  if (!selected.size || round.index !== round.questions.length || round.answers.length !== round.index) return [];
  const ids = new Set(round.questions.map(q => q.word.id));
  const { visible, scopes } = practiceCatalog(progress, bookId);
  return prepareCards(visible, scopes.all.filter(word => ids.has(word.id) && selected.has(word.id)), random);
}

export function retrySelected(round: PracticeRound, selected: ReadonlySet<string>, progress: StudyProgress,
  bookId: string, mode: PracticeMode, random = Math.random): PracticeRound | null {
  const cards = recapCards(round, selected, progress, bookId, random);
  if (!cards.length) return null;
  return { ...startRound(cards, mode, cards.length, random), retry: round.retry + 1 };
}
