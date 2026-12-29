import { ensureSearchNotes } from "#study-material";
import { decodeTagMask, isOfficialWordId } from "./official-catalog.ts";
import { caseExample, displayHeadword, displayPhonetic, learnerGuide, guidedChineseMatches, ledVerb, polishReadings } from "./learner-gloss.ts";
import { cachedLexiconPart, fetchLexiconJson } from "./public-lexicon.ts";
import { isVerbFormLabel, reviewedVerbForm, reviewedVerbSense, validForm } from "./verb-forms.ts";
import type { WordItem } from "./study-data.ts";

export type EnPrefixRow = [
  word: string,
  id: string,
  phonetic: string,
  shortZh: string,
  tagMask: number,
  rank: number,
];

export type InflectedRow = [
  form: string,
  baseWord: string,
  baseId: string,
  label: string,
];

export type EnShard = {
  w: EnPrefixRow[];
  x: InflectedRow[];
};

// Only an exact inflected spelling can supply a missing index row. Leave
// prefix results, direct headwords and newer upstream mappings intact.
function extraInflection(query: string, shard: EnShard): InflectedRow | undefined {
  const row = reviewedVerbForm(query);
  if (row && !shard.w.some(r => r[0].toLowerCase() === query)) {
    return [query, row.word, "dict-" + row.word, row.labels.join(" / ")];
  }
}

// Index versions may group the labels for one spelling ("sows") in
// one row or several. Only combine exact matches for the same lemma.
function matchingInflections(query: string, shard: EnShard, prefixes: boolean) {
  const refs = new Map<string, InflectedRow>();
  for (const row of shard.x) {
    const [form, word, id, label] = row;
    if (form !== query && !(prefixes && query.length >= 3 && refs.size < 4 && form.startsWith(query))) continue;
    if (!validForm(id, form, label)) continue;
    const previous = refs.get(id);
    if (form === query && previous?.[0] === form) {
      const kinds = new Set([previous[3], label].flatMap(k => k.split(/\s*\/\s*/)));
      refs.set(id, [form, word, id, [...kinds].join(" / ")]);
    } else if (!previous || form === query) {
      refs.set(id, row);
    }
  }
  const extra = extraInflection(query, shard);
  if (extra && ![...refs.values()].some(row => row[0] === query)) refs.set(extra[2], extra);
  return refs;
}

function inflectionNote([form, word, id, label]: InflectedRow) {
  const kind = form === "drunk" && id === "dict-drink" ? "过去分词" : label;
  return `${form} → ${displayHeadword(id, word)}（${kind}）`;
}

export type ZhRow = [
  gloss: string,
  word: string,
  id: string,
  phonetic: string,
  shortZh: string,
  tagMask: number,
  rank: number,
];

export type DictionaryHit = {
  id: string;
  word: string;
  phonetic: string;
  shortZh: string;
  tags: string[];
  tagMask: number;
  rank: number;
  matchType: "exact" | "lemma" | "prefix" | "zh" | "fuzzy" | "custom";
  lemmaNote?: string;
  matchedForm?: string;
  /** Exact, unambiguous inflection. Keep this sense if the full entry arrives later. */
  verbDefinition?: string;
  score: number;
};

export type DictionaryShardLoader = {
  loadEnShard: (letter: string) => Promise<EnShard | null>;
  loadZhBucket: (bucket: string) => Promise<ZhRow[] | null>;
};

export function zhBucketOf(char: string): string {
  return String(char.charCodeAt(0) % 64).padStart(2, "0");
}

function popcount(n: number): number {
  let x = n >>> 0;
  let c = 0;
  while (x) {
    c += x & 1;
    x >>>= 1;
  }
  return c;
}

/** Damerau-Levenshtein distance (adjacent transpositions count as 1 edit), bounded by maxDist+1. */
export function damerauLevenshtein(a: string, b: string, maxDist = 2): number {
  const n = a.length;
  const m = b.length;
  if (Math.abs(n - m) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = 0; i <= n; i++) dp[i][0] = i;
  for (let j = 0; j <= m; j++) dp[0][j] = j;

  for (let i = 1; i <= n; i++) {
    let rowMin = maxDist + 1;
    for (let j = 1; j <= m; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist && i < n - maxDist) {
      // Safe early continue/prune only after band; keep simple & exact since candidate count is small
    }
  }
  return dp[n][m];
}

export function englishLemmaCandidates(token: string): string[] {
  const lower = token.toLowerCase();
  const candidates: string[] = [lower];
  if (lower.length > 3 && lower.endsWith("ies")) candidates.push(lower.slice(0, -3) + "y");
  if (lower.length > 3 && lower.endsWith("ves")) {
    candidates.push(lower.slice(0, -3) + "f", lower.slice(0, -3) + "fe");
  }
  if (lower.length > 3 && lower.endsWith("es")) {
    candidates.push(lower.slice(0, -2), lower.slice(0, -1));
  }
  if (lower.length > 2 && lower.endsWith("s") && !lower.endsWith("ss")) {
    candidates.push(lower.slice(0, -1));
  }
  if (lower.length > 4 && lower.endsWith("ied")) candidates.push(lower.slice(0, -3) + "y");
  if (lower.length > 3 && lower.endsWith("ed")) {
    const stem = lower.slice(0, -2);
    candidates.push(stem, stem + "e");
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.push(stem.slice(0, -1));
    }
  }
  if (lower.length > 4 && lower.endsWith("ing")) {
    const stem = lower.slice(0, -3);
    candidates.push(stem, stem + "e");
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.push(stem.slice(0, -1));
    }
  }
  if (lower.length > 4 && lower.endsWith("ier")) candidates.push(lower.slice(0, -3) + "y");
  if (lower.length > 3 && lower.endsWith("er")) {
    const stem = lower.slice(0, -2);
    candidates.push(stem, stem + "e");
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.push(stem.slice(0, -1));
    }
  }
  if (lower.length > 5 && lower.endsWith("iest")) candidates.push(lower.slice(0, -4) + "y");
  if (lower.length > 4 && lower.endsWith("est")) {
    const stem = lower.slice(0, -3);
    candidates.push(stem, stem + "e");
  }
  if (lower.length > 4 && lower.endsWith("ly")) {
    const stem = lower.slice(0, -2);
    candidates.push(stem, stem + "le");
    if (lower.endsWith("ily")) candidates.push(lower.slice(0, -3) + "y");
  }
  return [...new Set(candidates)];
}

function examImportance(tagMask: number, rank: number): number {
  const tagBonus = popcount(tagMask) * 4;
  const freqBonus = rank > 0 && rank < 99999 ? Math.max(0, 10 - rank / 4000) : 0;
  return tagBonus + freqBonus;
}

function rowToHit(
  row: EnPrefixRow,
  matchType: DictionaryHit["matchType"],
  score: number,
  extra?: { lemmaNote?: string; matchedForm?: string },
): DictionaryHit {
  return {
    id: row[1],
    word: row[0],
    phonetic: row[2],
    shortZh: learnerGuide(row[1])?.meaning ?? row[3],
    tags: decodeTagMask(row[4]),
    tagMask: row[4],
    rank: row[5],
    matchType,
    lemmaNote: extra?.lemmaNote,
    matchedForm: extra?.matchedForm,
    score,
  };
}

function withSpelling(hit: DictionaryHit, query: string, formLabel?: string): DictionaryHit {
  if (formLabel && hit.matchedForm === cleanEnglishQuery(query) && isVerbFormLabel(formLabel)) {
    const form = reviewedVerbForm(hit.matchedForm);
    if (form && hit.id === "dict-" + form.word) {
      hit = { ...hit, shortZh: form.meaning, verbDefinition: form.definition };
    } else {
      const verb = reviewedVerbSense(hit);
      if (verb) return {
        ...hit, word: displayHeadword(hit.id, hit.word), phonetic: verb.phonetic,
        shortZh: verb.meaning, verbDefinition: verb.definition,
      };
    }
  }
  if (hit.id === "dict-led" || hit.id === "dict-reading") {
    const spelling = hit.matchType === "zh"
      ? (/二极管/.test(query) ? "LED" : /雷丁/.test(query) ? "Reading" : "")
      : query.trim().replace(/^[^a-zA-Z]+|[^a-zA-Z]+$/g, "");
    const variant = caseExample(hit.id, spelling);
    if (variant) return { ...hit, word: variant.word, phonetic: variant.phonetic, shortZh: variant.meaning };
    if (hit.id === "dict-led") return { ...hit, shortZh: ledVerb.meaning, phonetic: ledVerb.phonetic };
  }
  if (hit.id !== "dict-polish") return {
    ...hit, word: displayHeadword(hit.id, hit.word), phonetic: displayPhonetic(hit.id, hit.phonetic),
  };
  const proper = hit.matchType === "zh"
    ? hit.word === "Polish" || /波[兰蘭]/.test(query)
    : /^Pol(?:i(?:s(?:h)?)?)?$/.test(query.trim().replace(/^[^a-zA-Z]+|[^a-zA-Z]+$/g, ""));
  const reading = proper ? polishReadings.Polish : polishReadings.polish;
  return { ...hit, word: reading.word, phonetic: reading.phonetic, shortZh: reading.meaning };
}

export function cleanEnglishQuery(input: string): string {
  return input.trim().toLowerCase().replace(/^[^a-z]+|[^a-z'-]+$/g, "");
}

export function isChineseQuery(input: string): boolean {
  return /[\u4e00-\u9fff]/.test(input);
}

export async function searchDictionary(
  rawQuery: string,
  loader: DictionaryShardLoader,
  options: { limit?: number; customWords?: WordItem[] } = {},
): Promise<DictionaryHit[]> {
  const limit = options.limit ?? 14;
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];

  const hits = new Map<string, DictionaryHit>();
  const addHit = (hit: DictionaryHit, formLabel?: string) => {
    const prev = hits.get(hit.id);
    if (!prev || hit.score > prev.score) {
      hits.set(hit.id, withSpelling(hit, trimmed, formLabel));
    }
  };

  if (isChineseQuery(trimmed)) {
    const cjkChars = trimmed.match(/[\u4e00-\u9fff]+/g)?.join("") ?? trimmed;
    const primaryQuery = cjkChars || trimmed;
    const firstChar = primaryQuery[0];
    if (firstChar) {
      for (const { id, guide, score } of guidedChineseMatches(primaryQuery)) {
        addHit({
          id, word: guide.word, phonetic: guide.phonetic, shortZh: guide.meaning,
          tags: decodeTagMask(guide.mask), tagMask: guide.mask, rank: guide.rank,
          matchType: "zh", score: score + examImportance(guide.mask, guide.rank),
        });
      }
      const rows = await loader.loadZhBucket(zhBucketOf(firstChar));
      if (rows) {
        for (const row of rows) {
          const [gloss, word, id, phonetic, shortZh, tagMask, rank] = row;
          if (learnerGuide(id)) continue;
          let baseScore = 0;
          if (gloss === primaryQuery) baseScore = 1000;
          else if (gloss.startsWith(primaryQuery)) baseScore = 760 - Math.min(40, gloss.length - primaryQuery.length);
          else if (gloss.includes(primaryQuery) || shortZh.includes(primaryQuery)) baseScore = 520;
          if (baseScore > 0) {
            addHit({
              id,
              word,
              phonetic,
              shortZh,
              tags: decodeTagMask(tagMask),
              tagMask,
              rank,
              matchType: "zh",
              score: baseScore + examImportance(tagMask, rank),
            });
          }
        }
      }
    }
  } else {
    const q = cleanEnglishQuery(trimmed);
    const first = q[0];
    if (q && first && first >= "a" && first <= "z") {
      const shard = await loader.loadEnShard(first);
      if (shard) {
        // 1. Exact & Inflected lemma table lookups
        const lemmaRefs = matchingInflections(q, shard, true);

        // Load cross-letter base shards if inflected word starts with different letter (e.g. went -> go)
        const extraShards = new Map<string, EnShard>();
        extraShards.set(first, shard);
        const neededLetters = new Set<string>();
        for (const ref of lemmaRefs.values()) {
          const bl = ref[1][0]?.toLowerCase();
          if (bl && bl >= "a" && bl <= "z" && !extraShards.has(bl)) neededLetters.add(bl);
        }
        if (neededLetters.size) {
          await Promise.all(
            [...neededLetters].map(async (letter) => {
              const s = await loader.loadEnShard(letter);
              if (s) extraShards.set(letter, s);
            }),
          );
        }

        for (const ref of lemmaRefs.values()) {
          const bl = ref[1][0]?.toLowerCase();
          const targetShard = bl ? extraShards.get(bl) : undefined;
          const baseRow = targetShard?.w.find((r) => r[1] === ref[2]);
          if (baseRow) {
            const exactForm = ref[0] === q;
            const score = (exactForm ? 930 : 620) + examImportance(baseRow[4], baseRow[5]);
            addHit(
              rowToHit(baseRow, "lemma", score, {
                matchedForm: ref[0],
                lemmaNote: inflectionNote(ref),
              }),
              ref[3],
            );
          }
        }

        // 2. Direct word matches in shard
        for (const row of shard.w) {
          const lower = row[0].toLowerCase();
          if (lower === q) {
            addHit(rowToHit(row, "exact", 1000 + examImportance(row[4], row[5])));
          } else if (lower.startsWith(q)) {
            const lenPenalty = Math.min(80, (lower.length - q.length) * 4);
            addHit(rowToHit(row, "prefix", 740 - lenPenalty + examImportance(row[4], row[5])));
          } else if (q.length >= 3 && lower.includes(q)) {
            addHit(rowToHit(row, "prefix", 420 + examImportance(row[4], row[5])));
          }
        }

        // 3. Morphological stem fallback if exact/prefix yielded few hits
        // A known spelling such as "lied" must not also suggest "Li"
        // just because removing "-ed" leaves a dictionary word.
        if (hits.size < 3 && q.length >= 4 && !reviewedVerbForm(q)) {
          const stems = englishLemmaCandidates(q);
          for (const stem of stems) {
            if (stem === q) continue;
            const row = shard.w.find((r) => r[0].toLowerCase() === stem);
            if (row && !hits.has(row[1]) && validForm(row[1], q, "词形还原")) {
              addHit(
                rowToHit(row, "lemma", 820 + examImportance(row[4], row[5]), {
                  matchedForm: q,
                  lemmaNote: `${q} → ${displayHeadword(row[1], row[0])}（词形还原）`,
                }),
              );
            }
          }
        }

        // 4. Spell tolerance / fuzzy Damerau-Levenshtein when exact & prefix are scarce
        const strongCount = [...hits.values()].filter((h) => h.score >= 650).length;
        if (strongCount < 3 && q.length >= 4) {
          const maxDist = q.length >= 6 ? 2 : 1;
          for (const row of shard.w) {
            if (hits.has(row[1])) continue;
            const lower = row[0].toLowerCase();
            if (Math.abs(lower.length - q.length) > maxDist) continue;
            const dist = damerauLevenshtein(q, lower, maxDist);
            if (dist <= maxDist) {
              const score = (dist === 1 ? 340 : 210) + examImportance(row[4], row[5]);
              addHit(rowToHit(row, "fuzzy", score));
            }
          }
        }
      }
    }
  }

  // Merge user custom non-dict words seamlessly
  if (options.customWords?.length) {
    const lowerQ = trimmed.toLowerCase();
    for (const w of options.customWords) {
      if (isOfficialWordId(w.id) && hits.has(w.id)) continue;
      const wordMatch = w.word.toLowerCase().includes(lowerQ);
      const zhMatch = w.meaning.includes(trimmed);
      if (wordMatch || zhMatch) {
        const exact = w.word.toLowerCase() === lowerQ;
        addHit({
          id: w.id,
          word: w.word,
          phonetic: w.phonetic,
          shortZh: w.meaning,
          tags: ["自建词书"],
          tagMask: 0,
          rank: 50000,
          matchType: "custom",
          score: exact ? 980 : w.word.toLowerCase().startsWith(lowerQ) ? 680 : 480,
        });
      }
    }
  }

  return [...hits.values()]
    .sort((a, b) => b.score - a.score || a.word.length - b.word.length || a.word.localeCompare(b.word))
    .slice(0, limit);
}

/** Lookup exact single English token (or inflected lemma) quickly for inline reading popup. */
export async function lookupExactToken(
  token: string,
  loader: DictionaryShardLoader,
): Promise<DictionaryHit | null> {
  const q = cleanEnglishQuery(token);
  const first = q[0];
  if (!q || !first || first < "a" || first > "z") return null;
  const shard = await loader.loadEnShard(first);
  if (!shard) return null;

  const exact = shard.w.find((r) => r[0].toLowerCase() === q);
  if (exact) return withSpelling(rowToHit(exact, "exact", 1000), token);

  const inflected = matchingInflections(q, shard, false).values().next().value;
  if (inflected) {
    const bl = inflected[1][0]?.toLowerCase();
    const targetShard = bl === first ? shard : bl && bl >= "a" && bl <= "z" ? await loader.loadEnShard(bl) : null;
    const baseRow = targetShard?.w.find((r) => r[1] === inflected[2]);
    if (baseRow) {
      return withSpelling(rowToHit(baseRow, "lemma", 920, {
        matchedForm: q,
        lemmaNote: inflectionNote(inflected),
      }), token, inflected[3]);
    }
  }

  for (const stem of englishLemmaCandidates(q)) {
    if (stem === q) continue;
    const row = shard.w.find((r) => r[0].toLowerCase() === stem);
    if (row && validForm(row[1], q, "词形还原")) {
      return withSpelling(rowToHit(row, "lemma", 850, {
        matchedForm: q,
        lemmaNote: `${q} → ${displayHeadword(row[1], row[0])}（词形还原）`,
      }), token);
    }
  }
  return null;
}

const unavailable = "暂时无法加载词典，请检查网络后重试。";
const loadEnglish = cachedLexiconPart((key) => fetchLexiconJson<EnShard>(
  `/dict/en/${key}.json`, value => Array.isArray(value.w) && Array.isArray(value.x), unavailable,
));
const loadChinese = cachedLexiconPart((key) => fetchLexiconJson<ZhRow[]>(
  `/dict/zh/${key}.json`, Array.isArray, unavailable,
));

export const browserDictionaryLoader: DictionaryShardLoader = {
  loadEnShard(letter: string) {
    const key = letter.toLowerCase();
    return /^[a-z]$/.test(key) ? Promise.all([loadEnglish(key), ensureSearchNotes()]).then(([rows]) => rows) : Promise.resolve(null);
  },
  loadZhBucket(bucket: string) {
    return /^\d{2}$/.test(bucket) && Number(bucket) < 64 ? Promise.all([loadChinese(bucket), ensureSearchNotes()]).then(([rows]) => rows) : Promise.resolve(null);
  },
};
