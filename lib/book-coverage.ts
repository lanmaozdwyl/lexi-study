import { OFFICIAL_BOOKS, isOfficialWordId } from "./official-catalog.ts";

export type BookMembership = {
  readonly byBook: ReadonlyMap<string, readonly string[]>;
  readonly words: ReadonlyMap<string, { word: string; mask: number }>;
};

const bookIds = OFFICIAL_BOOKS.map(book => book.id);
const invalid = () => new Error("词书索引与当前版本不匹配，请刷新后重试。");

// The manifest fixes bit order. Validate every count before showing anyone a
// percentage, including after interrupted or mixed-version cache responses.
export function parseBookMembership(data: unknown): BookMembership {
  if (!data || typeof data !== "object") throw invalid();
  const { version, books, words } = data as Record<string, unknown>;
  if (version !== 1 || !Array.isArray(books) || books.length !== bookIds.length ||
    books.some((id, i) => id !== bookIds[i]) || !Array.isArray(words) ||
    words.length > OFFICIAL_BOOKS.reduce((n, book) => n + book.wordCount, 0)) throw invalid();
  const entries = new Map<string, { word: string; mask: number }>();
  const lists = bookIds.map((): string[] => []);
  for (const row of words) {
    if (!Array.isArray(row) || row.length < 2 || row.length > 3 || typeof row[0] !== "string") throw invalid();
    const [suffix, mask, word = suffix] = row;
    const id = "dict-" + suffix;
    if (!isOfficialWordId(id) || entries.has(id) || typeof word !== "string" || !word.trim() || word.length > 80 ||
        !Number.isInteger(mask) || mask < 1 || mask >= 2 ** books.length) throw invalid();
    entries.set(id, { word, mask });
    for (let i = 0; i < lists.length; i++) if (mask & (1 << i)) lists[i].push(id);
  }
  if (lists.some((list, i) => list.length !== OFFICIAL_BOOKS[i].wordCount)) throw invalid();
  return { byBook: new Map(bookIds.map((id, i) => [id, lists[i]])), words: entries };
}

export function compareBooks(index: BookMembership, source: string, target: string, records: Readonly<Record<string, unknown>>) {
  const ids = index.byBook.get(target);
  const from = bookIds.indexOf(source);
  if (!ids || from < 0 || source === target) return null;
  const bit = 1 << from;
  const addedUnseen: string[] = [];
  const sharedUnseen: string[] = [];
  let shared = 0;
  for (const id of ids) {
    const inSource = Boolean(index.words.get(id)!.mask & bit);
    if (inSource) shared++;
    if (!records[id]) (inSource ? sharedUnseen : addedUnseen).push(id);
  }
  const unseen = addedUnseen.length + sharedUnseen.length;
  return { total: ids.length, shared, added: ids.length - shared, learned: ids.length - unseen, unseen, addedUnseen, sharedUnseen };
}

export function forecastDays(remaining: number, dailyNew: number) {
  if (!Number.isInteger(dailyNew) || dailyNew < 1 || dailyNew > 100) return null;
  return Math.ceil(remaining / dailyNew);
}

export function learnedPercent(learned: number, total: number) {
  if (!total) return 0;
  return learned >= total ? 100 : Math.min(99, Math.round(100 * learned / total));
}

// Keep the numerical percentage available to reports. A small but real start
// also needs a visible mark on a narrow shelf card.
export function bookProgressDisplay(learned: number, total: number) {
  const percent = learnedPercent(learned, total);
  const started = learned > 0 && total > 0;
  const width = started && learned * 100 < total ? 100 * learned / total : percent;
  return {
    label: started && learned * 100 < total ? "<1%" : percent + "%",
    width: started ? `max(3px, ${width}%)` : "0%",
  };
}
