import { lookupExactToken, type DictionaryHit, type DictionaryShardLoader, type EnShard, type ZhRow } from "./dictionary-search.ts";
import type { DictEntry } from "./question-builder.ts";
import type { WordItem } from "./study-data.ts";
import { hasTarget, MAX_WORDS } from "./wordbook-import.ts";

export const ENGLISH_STOP_WORDS: ReadonlySet<string> = new Set([
  // Articles, conjunctions & basic particles
  "the", "an", "and", "or", "but", "if", "so", "as", "nor", "yet", "not", "no", "yes",
  "because", "while", "than", "such", "only", "just", "very", "too", "also", "even", "still",
  // Pronouns & determiners
  "it", "its", "they", "them", "their", "theirs", "we", "us", "our", "ours",
  "you", "your", "yours", "he", "him", "his", "she", "her", "hers", "my", "me",
  "myself", "yourself", "himself", "herself", "itself", "ourselves", "themselves",
  "this", "that", "these", "those", "what", "which", "who", "whom", "whose",
  "all", "any", "both", "each", "few", "more", "most", "other", "some", "own", "same",
  "much", "many",
  // Auxiliaries & modals
  "be", "am", "is", "are", "was", "were", "been", "being",
  "have", "has", "had", "do", "does", "did",
  "will", "would", "could", "should", "can", "shall", "may", "might", "must",
  // Prepositions & adverbs
  "of", "to", "in", "with", "from", "for", "on", "at", "by", "about", "into", "onto",
  "through", "over", "after", "before", "between", "under", "above", "across", "against",
  "along", "among", "around", "away", "behind", "below", "beside", "besides", "beyond",
  "during", "except", "inside", "near", "outside", "since", "toward", "towards",
  "until", "upon", "within", "without", "per", "via",
  "again", "further", "then", "once", "here", "there", "when", "where", "why", "how",
  "now", "well", "back", "out", "up", "down", "off",
  // High-frequency basic verbs & numbers
  "like", "make", "made", "take", "took", "come", "came", "go", "went",
  "see", "saw", "know", "knew", "get", "got", "give", "gave", "say", "said",
  "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
]);

export type TokenizeResult = {
  isWordList: boolean;
  tokens: string[];
  sentencesByToken: Record<string, string>;
  totalRawTokens: number;
};

export type ExtractedCandidate = {
  id: string;
  word: string;
  phonetic: string;
  pos: string;
  meaning: string;
  enDef: string;
  sourceSentence?: string;
  dictExample?: string;
  tags: string[];
};

export type ExtractWordsResult = {
  candidates: ExtractedCandidate[];
  skippedStopCount: number;
  skippedLearnedCount: number;
  unmatchedTokens: string[];
  isWordList: boolean;
};

export type ExtractionProgress = {
  phase: "lookup" | "entries";
  completed: number;
  total: number;
};

const WORD_PATTERN = /^[a-zA-Z][a-zA-Z'’ -]{0,79}$/;
const TOKEN_REGEX = /\b[a-zA-Z]{2,30}\b/g;
const MAX_UNIQUE_TOKENS = 400;
const CHUNK_SIZE = 8;

const FALLBACK_GLOSSES = [
  "重要；显著",
  "安排；整理",
  "持续；维持",
  "观察；遵循",
  "提升；改进",
  "评估；分析",
  "独立；清晰",
  "调整；转变",
  "联系；沟通",
  "保护；防御",
  "创造；建立",
  "减少；降低",
  "表达；传递",
  "探索；发现",
  "确认；核实",
] as const;

const utf8Encoder = new TextEncoder();

function cleanNfc(value: string): string {
  return value.trim().normalize("NFC");
}

function truncateCleanly(text: string, maxLen: number): string {
  const cleaned = cleanNfc(text);
  if (cleaned.length <= maxLen) return cleaned;
  const slice = cleaned.slice(0, maxLen);
  const lastBreak = Math.max(
    slice.lastIndexOf("；"),
    slice.lastIndexOf(";"),
    slice.lastIndexOf("，"),
    slice.lastIndexOf(","),
    slice.lastIndexOf(" "),
  );
  if (lastBreak >= Math.floor(maxLen * 0.45)) {
    return slice.slice(0, lastBreak).trim();
  }
  return slice.trim();
}

function cleanMeaningGloss(raw: string): string {
  const normalized = cleanNfc(raw);
  const stripped = normalized.replace(/^[a-zA-Z.&/\s]+\.\s*/g, "").trim();
  const truncated = truncateCleanly(stripped || normalized, 90);
  return truncated || "暂无简明释义";
}

function inferPosPrefix(raw: string): string {
  const match = cleanNfc(raw).match(/^([a-zA-Z.&/]+\.)\s*/);
  return match ? match[1].slice(0, 45) : "";
}

function isPreferredSentence(sentence: string): boolean {
  return sentence.length >= 30 && sentence.length <= 200;
}

/**
 * Tokenize pasted English prose or word lists into deduplicated lowercase alpha tokens
 * while detecting list-style inputs and extracting clean context sentences.
 */
export function tokenizeEnglishInput(rawText: string): TokenizeResult {
  const normalized = rawText.replace(/\r\n?/g, "\n");
  const lines = normalized
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  let wordListLineCount = 0;
  for (const line of lines) {
    if (/[.?!]/.test(line)) continue;
    const parts = line.split(/[\s,;，；、\t]+/).filter(Boolean);
    if (parts.length <= 2) {
      wordListLineCount++;
    }
  }

  const trimmed = normalized.trim();
  const isWordListByLines = lines.length > 0 && wordListLineCount / lines.length >= 0.7;
  const isWordListBySeparator =
    trimmed.length > 0 && !/[ \t.?!]/.test(trimmed) && /[,;，；\n]/.test(trimmed);
  const isWordList = isWordListByLines || isWordListBySeparator;

  const rawMatches = normalized.match(TOKEN_REGEX) ?? [];
  const totalRawTokens = rawMatches.length;
  const tokens: string[] = [];
  const seenTokens = new Set<string>();

  for (const match of rawMatches) {
    const lower = match.toLowerCase();
    if (seenTokens.has(lower)) continue;
    seenTokens.add(lower);
    tokens.push(lower);
    if (tokens.length >= MAX_UNIQUE_TOKENS) break;
  }

  const sentencesByToken: Record<string, string> = {};
  if (!isWordList && seenTokens.size > 0) {
    const rawSentences = normalized
      .split(/\n+/)
      .flatMap((line) => line.match(/[^.?!]+(?:[.?!]+|$)/g) ?? [])
      .map((sentence) => sentence.replace(/\s+/g, " ").trim())
      .filter((sentence) => sentence.length >= 15 && sentence.length <= 420);

    for (const sentence of rawSentences) {
      const sentenceTokens = sentence.match(TOKEN_REGEX) ?? [];
      const seenInSentence = new Set<string>();
      for (const rawTok of sentenceTokens) {
        const lowerTok = rawTok.toLowerCase();
        if (!seenTokens.has(lowerTok) || seenInSentence.has(lowerTok)) continue;
        seenInSentence.add(lowerTok);
        if (!hasTarget(sentence, lowerTok)) continue;

        const existing = Object.hasOwn(sentencesByToken, lowerTok) ? sentencesByToken[lowerTok] : undefined;
        if (!existing) {
          sentencesByToken[lowerTok] = sentence;
        } else if (!isPreferredSentence(existing) && isPreferredSentence(sentence)) {
          sentencesByToken[lowerTok] = sentence;
        }
      }
    }
  }

  return {
    isWordList,
    tokens,
    sentencesByToken,
    totalRawTokens,
  };
}

function memoizeShardLoader(loader: DictionaryShardLoader): DictionaryShardLoader {
  const enCache = new Map<string, Promise<EnShard | null>>();
  const zhCache = new Map<string, Promise<ZhRow[] | null>>();
  return {
    loadEnShard(letter: string) {
      const key = letter.toLowerCase();
      const cached = enCache.get(key);
      if (cached) return cached;
      const pending = loader.loadEnShard(key);
      enCache.set(key, pending);
      return pending;
    },
    loadZhBucket(bucket: string) {
      const cached = zhCache.get(bucket);
      if (cached) return cached;
      const pending = loader.loadZhBucket(bucket);
      zhCache.set(bucket, pending);
      return pending;
    },
  };
}

/**
 * Extract dictionary-backed vocabulary candidates from raw English text or word lists,
 * resolving inflected forms via the ECDICT shard index and filtering stop/learned words.
 */
export async function extractWordsFromText(
  rawText: string,
  shardLoader: DictionaryShardLoader,
  entryLoader: (id: string) => Promise<DictEntry | null>,
  options?: {
    skipStopWords?: boolean;
    skipLearnedIds?: ReadonlySet<string>;
    maxCandidates?: number;
    signal?: AbortSignal;
    onProgress?: (progress: ExtractionProgress) => void;
  },
): Promise<ExtractWordsResult> {
  const tokenized = tokenizeEnglishInput(rawText);
  const skipStop = options?.skipStopWords ?? !tokenized.isWordList;
  const maxCandidates = Math.max(1, options?.maxCandidates ?? 120);
  const cachedLoader = memoizeShardLoader(shardLoader);

  let skippedLearnedCount = 0;
  const unmatchedTokens: string[] = [];
  const seenIds = new Set<string>();
  const matchedHits: Array<{ hit: DictionaryHit; rawToken: string }> = [];
  // Never cancel a shared fetch (other views may need it). Stop scheduling new
  // batches and discard any result from an abandoned draft, even the last batch.
  function checkpoint(phase: ExtractionProgress["phase"], completed: number, total: number) {
    if (options?.signal?.aborted) throw new DOMException("已取消识别", "AbortError");
    options?.onProgress?.({ phase, completed, total });
  }
  const tokens = tokenized.tokens.filter(token => !skipStop || !ENGLISH_STOP_WORDS.has(token));
  let skippedStopCount = tokenized.tokens.length - tokens.length;
  const matches: Array<DictionaryHit | null> = [];
  checkpoint("lookup", 0, tokens.length);
  for (let i = 0; i < tokens.length; i += CHUNK_SIZE) {
    const batch = tokens.slice(i, i + CHUNK_SIZE);
    const results = await Promise.all(batch.map(token => lookupExactToken(token, cachedLoader)));
    matches.push(...results);
    checkpoint("lookup", matches.length, tokens.length);
  }
  for (const [index, token] of tokens.entries()) {
    const hit = matches[index];
    if (!hit) {
      unmatchedTokens.push(token);
      continue;
    }

    const canonicalLower = hit.word.toLowerCase();
    if (skipStop && ENGLISH_STOP_WORDS.has(canonicalLower)) {
      skippedStopCount++;
      continue;
    }

    if (seenIds.has(hit.id)) {
      continue;
    }
    seenIds.add(hit.id);

    if (options?.skipLearnedIds?.has(hit.id)) {
      skippedLearnedCount++;
      continue;
    }

    matchedHits.push({ hit, rawToken: token });
  }

  const candidates: ExtractedCandidate[] = [];
  const target = Math.min(matchedHits.length, maxCandidates);
  if (target) checkpoint("entries", 0, target);
  for (let i = 0; i < matchedHits.length && candidates.length < maxCandidates;) {
    const batch = matchedHits.slice(i, i + Math.min(CHUNK_SIZE, maxCandidates - candidates.length));
    i += batch.length;
    const loaded = await Promise.all(
      batch.map(async ({ hit, rawToken }) => {
        const entry = await entryLoader(hit.id);
        return { hit, rawToken, entry };
      }),
    );

    for (const { hit, rawToken, entry } of loaded) {
      if (!entry) continue;
      if (candidates.length >= maxCandidates) break;

      const canonicalWord = cleanNfc(entry.word || hit.word);
      const canonicalLower = canonicalWord.toLowerCase();
      const rawShort = entry.shortZh || hit.shortZh || entry.zh.split(/\r?\n/)[0] || "";
      const meaning = cleanMeaningGloss(rawShort);
      const pos = cleanNfc(entry.pos || inferPosPrefix(rawShort)).slice(0, 45);
      const phonetic = cleanNfc(entry.phonetic || hit.phonetic || "").slice(0, 90);
      const enDef = (entry.en ?? "")
        .split(/\r?\n/)
        .map((line) => cleanNfc(line))
        .find(Boolean) ?? "";

      const { sentencesByToken } = tokenized;
      const canonicalSentence = Object.hasOwn(sentencesByToken, canonicalLower) ? sentencesByToken[canonicalLower] : undefined;
      const rawSentence = Object.hasOwn(sentencesByToken, rawToken) ? sentencesByToken[rawToken] : undefined;
      const sourceSentence =
        canonicalSentence && hasTarget(canonicalSentence, canonicalWord)
          ? canonicalSentence
          : rawSentence ?? canonicalSentence;

      const dictExample = entry.examples
        ?.map((ex) => cleanNfc(ex?.en ?? ""))
        .find((en) => en.length > 0 && en.length <= 450 && hasTarget(en, canonicalWord));

      candidates.push({
        id: entry.id,
        word: canonicalWord,
        phonetic,
        pos,
        meaning,
        enDef,
        ...(sourceSentence ? { sourceSentence } : {}),
        ...(dictExample ? { dictExample } : {}),
        tags: Array.isArray(entry.tags) && entry.tags.length ? entry.tags : hit.tags,
      });
    }
    checkpoint("entries", candidates.length, target);
  }

  return {
    candidates,
    skippedStopCount,
    skippedLearnedCount,
    unmatchedTokens,
    isWordList: tokenized.isWordList,
  };
}

function buildContextForCandidate(
  word: string,
  meaning: string,
  candidate: ExtractedCandidate,
  useSourceSentences: boolean,
): { context: string; usedSource: boolean } {
  const source = useSourceSentences ? cleanNfc(candidate.sourceSentence ?? "") : "";
  if (source && source.length <= 450 && hasTarget(source, word)) {
    return { context: source, usedSource: true };
  }

  const dictEx = cleanNfc(candidate.dictExample ?? "");
  if (dictEx && dictEx.length <= 450 && hasTarget(dictEx, word)) {
    return { context: dictEx, usedSource: false };
  }

  const fallback = `In context, "${word}" means ${meaning}.`;
  return { context: fallback.slice(0, 450), usedSource: false };
}

function buildExplanation(
  pos: string,
  meaning: string,
  enDef: string,
  extraSourceSentence: string | undefined,
  maxLen: number,
): string {
  const head = pos ? `${pos} · ${meaning}` : meaning;
  const parts = [head];
  if (enDef) {
    parts.push(`英文释义：${enDef}`);
  }
  if (extraSourceSentence) {
    parts.push(`原文语境：${extraSourceSentence}`);
  }
  return truncateCleanly(parts.join("；"), maxLen);
}

/**
 * Convert extracted vocabulary candidates into import-ready WordItem entries
 * satisfying all constraints of `makeImportedBook` and `validateImportedBook`.
 */
export function buildSmartImportWords(
  candidates: ExtractedCandidate[],
  options?: { useSourceSentences?: boolean; unit?: string },
): Omit<WordItem, "id">[] {
  const useSourceSentences = options?.useSourceSentences !== false;
  const unit = (cleanNfc(options?.unit ?? "") || "阅读摘录").slice(0, 35);

  const sanitized: Array<{
    word: string;
    meaning: string;
    phonetic: string;
    partOfSpeech: string;
    context: string;
    explanation: string;
    shortExplanation: string;
  }> = [];
  const seenWords = new Set<string>();

  for (const candidate of candidates) {
    if (sanitized.length >= MAX_WORDS) break;
    const word = cleanNfc(candidate.word).toLowerCase();
    if (!WORD_PATTERN.test(word) || seenWords.has(word)) continue;
    seenWords.add(word);

    const meaning = cleanMeaningGloss(candidate.meaning);
    const phonetic = cleanNfc(candidate.phonetic).slice(0, 90);
    const partOfSpeech = cleanNfc(candidate.pos).slice(0, 45);
    const enDef = cleanNfc(candidate.enDef);

    const { context, usedSource } = buildContextForCandidate(word, meaning, candidate, useSourceSentences);
    const sourceForNote =
      useSourceSentences && !usedSource && candidate.sourceSentence
        ? cleanNfc(candidate.sourceSentence)
        : undefined;

    const explanation = buildExplanation(partOfSpeech, meaning, enDef, sourceForNote, 360);
    const shortExplanation = buildExplanation(partOfSpeech, meaning, "", undefined, 95);

    sanitized.push({
      word,
      meaning,
      phonetic,
      partOfSpeech,
      context,
      explanation,
      shortExplanation,
    });
  }

  const words: Omit<WordItem, "id">[] = sanitized.map((item, idx) => {
    const seenChoices = new Set<string>([item.meaning]);
    const distractors: string[] = [];

    for (let offset = 1; offset < sanitized.length && distractors.length < 3; offset++) {
      const otherMeaning = sanitized[(idx + offset) % sanitized.length].meaning;
      if (!seenChoices.has(otherMeaning)) {
        seenChoices.add(otherMeaning);
        distractors.push(otherMeaning);
      }
    }

    for (let f = 0; f < FALLBACK_GLOSSES.length && distractors.length < 3; f++) {
      const gloss = cleanNfc(FALLBACK_GLOSSES[(idx + f) % FALLBACK_GLOSSES.length]);
      if (gloss && gloss.length <= 95 && !seenChoices.has(gloss)) {
        seenChoices.add(gloss);
        distractors.push(gloss);
      }
    }

    for (let k = 1; distractors.length < 3; k++) {
      const variant = cleanNfc(`${item.meaning.slice(0, 80)}（选项 ${k}）`);
      if (variant.length <= 95 && !seenChoices.has(variant)) {
        seenChoices.add(variant);
        distractors.push(variant);
      }
    }

    const answerIndex = idx % 4;
    const choices = [...distractors.slice(0, 3)];
    choices.splice(answerIndex, 0, item.meaning);

    return {
      word: item.word,
      meaning: item.meaning,
      phonetic: item.phonetic,
      partOfSpeech: item.partOfSpeech,
      context: item.context,
      prompt: `结合上下文，${item.word} 在句中最接近什么意思？`.slice(0, 200),
      choices,
      answerIndex,
      explanation: item.explanation,
      unit,
    };
  });

  // Guard total serialized size well below MAX_IMPORT_BYTES (180_000 bytes) even for 100 dense CJK entries.
  const payloadEstimate = () => utf8Encoder.encode(JSON.stringify(words)).length + words.length * 180;
  if (payloadEstimate() > 145_000) {
    for (let i = 0; i < words.length; i++) {
      words[i].explanation = sanitized[i].shortExplanation;
    }
  }
  if (payloadEstimate() > 145_000) {
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (w.context.length > 180) {
        w.context = `In context, "${w.word}" means ${w.meaning}.`.slice(0, 180);
      }
      if (w.explanation.length > 40) {
        w.explanation = "";
      }
    }
  }

  return words;
}
