import {
  lookupExactToken,
  type DictionaryHit,
  type DictionaryShardLoader,
  type EnShard,
  type ZhRow,
} from "./dictionary-search.ts";
import type { WordItem } from "./study-data.ts";
import type { StudyProgress } from "./study-engine.ts";
import { ENGLISH_STOP_WORDS } from "./text-word-extractor.ts";

export type CuratedArticle = {
  id: string;
  title: string;
  level: string;
  topic: string;
  summary: string;
  body: string;
};

export type ReaderTokenStatus =
  | "mistaken"
  | "favorite"
  | "in-book"
  | "learned"
  | "new-dict"
  | "stop"
  | "plain";

export type ReaderHighlightFilter = "all" | "focus" | "book" | "clean";

export type ReaderToken =
  | { kind: "sep"; text: string }
  | { kind: "word"; text: string; lower: string; sentenceIndex: number; sentenceText: string };

export type ReaderParagraph = {
  index: number;
  tokens: ReaderToken[];
};

export type ReaderWordInfo = {
  lower: string;
  displayWord: string;
  status: ReaderTokenStatus;
  occurrences: number;
  sampleSentence: string;
  hit?: DictionaryHit;
  wordId?: string;
};

export type ReaderAnalysis = {
  paragraphs: ReaderParagraph[];
  sentences: string[];
  wordsByLower: Record<string, ReaderWordInfo>;
  orderedWords: ReaderWordInfo[];
  stats: {
    totalWords: number;
    uniqueContentWords: number;
    learnedCount: number;
    inBookCount: number;
    mistakenCount: number;
    favoriteCount: number;
    newDictCount: number;
    familiarityPercent: number;
  };
};

export const CURATED_ARTICLES: readonly CuratedArticle[] = [
  {
    id: "city-parks",
    title: "Green Corridors in Modern Cities",
    level: "中考",
    topic: "生态与城市",
    summary: "介绍城市绿色走廊如何连接零散公园、缓解夏季热岛效应，并为居民提供安全的步行与骑行空间。",
    body: [
      "Many modern cities are busy, crowded, and covered with wide roads and tall concrete buildings. During hot summer afternoons, dark streets absorb strong sunlight and keep neighborhoods uncomfortably warm long after sunset. To solve this problem, urban planners are building green corridors that connect small neighborhood parks through shaded paths and riverside gardens.",
      "Instead of leaving green spaces isolated like tiny islands, a continuous corridor allows people to walk or ride a bicycle safely across different districts. Tall trees provide cool shade for commuters, while native flowers and shrubs invite birds and butterflies back into the city center. After heavy rain, soft soil and plant roots also absorb extra water and reduce street flooding.",
      "When families have clean, quiet places to exercise outdoors, daily life feels healthier and calmer. Even a narrow strip of green space between two avenues can bring fresh air, friendly community gatherings, and lasting comfort to city residents.",
    ].join("\n\n"),
  },
  {
    id: "digital-habits",
    title: "Reclaiming Deep Attention",
    level: "高考",
    topic: "专注与习惯",
    summary: "探讨高频消息与碎片浏览如何削弱深度专注力，并给出可执行的物理隔离与时间块习惯。",
    body: [
      "Most students carry a mobile phone that delivers constant messages, short videos, and breaking alerts throughout the day. Each brief interruption seems harmless on its own, yet switching rapidly between tasks leaves attention fragmented and makes complex reading feel unexpectedly exhausting. When the brain grows accustomed to instant rewards, sitting quietly with a challenging chapter requires far more effort than before.",
      "Fortunately, deep concentration is not a fixed talent; it is a practical habit that anyone can rebuild through deliberate practice. Placing the phone in another room during study sessions immediately lowers visual temptation. Setting clear time blocks—for example, forty minutes of focused work followed by a short walk without screens—helps the mind settle into a steady rhythm.",
      "Over several weeks, protecting quiet boundaries reduces unnecessary anxiety and improves memory retention. By deciding when to connect and when to pause, young learners regain genuine control over their curiosity, time, and personal growth.",
    ].join("\n\n"),
  },
  {
    id: "renewable-grid",
    title: "Balancing a Renewable Power Grid",
    level: "四级",
    topic: "能源转型",
    summary: "围绕风电与光伏的波动特性，解析智能电网调度、储能设施与弹性基础设施如何支撑可持续供电。",
    body: [
      "Shifting from fossil fuels to wind and solar power is essential for a sustainable future, yet clean energy introduces a distinct engineering challenge. Unlike coal or gas plants that operate on fixed schedules, sunlight fades behind clouds and wind speeds fluctuate every hour. To keep lights steady and factories running, engineers must modernize the electrical grid so it can balance supply and demand in real time.",
      "Building a resilient power network requires coordinated investment in both physical infrastructure and smart software. Large battery banks store surplus electricity at noon and release it during evening peak hours, while automated sensors monitor voltage across distant regions. Utilities also allocate flexible backup resources across neighboring cities so a local shortage never triggers a widespread blackout.",
      "Meanwhile, dynamic pricing encourages households and businesses to charge vehicles or run heavy appliances when renewable output is abundant. Together, flexible storage, upgraded transmission lines, and intelligent forecasting transform clean energy into a dependable foundation for modern society.",
    ].join("\n\n"),
  },
  {
    id: "sleep-memory",
    title: "How Sleep Consolidates Memory",
    level: "六级",
    topic: "认知科学",
    summary: "阐释慢波睡眠与快速眼动期如何整理并整合新知，解释规律作息为何远胜于考前熬夜突击。",
    body: [
      "For decades, many learners treated sleep as passive downtime rather than an active stage of mental work. Neuroscience now demonstrates that a sleeping brain repeatedly replays fresh experiences, sorting fragile impressions into durable knowledge. During deep restorative sleep, neural signals travel from temporary storage regions toward the outer cortex, strengthening connections around concepts we encountered during the day.",
      "Later in the night, rapid eye movement sleep integrates those newly stabilized memories with older frameworks, allowing subtle patterns and creative analogies to emerge. This selective consolidation explains why recalling unfamiliar vocabulary feels noticeably easier after a full night of rest. Conversely, chronic sleep deprivation impairs attention, weakens emotional regulation, and blurs the distinction between relevant facts and background noise.",
      "Relying on late-night cramming may produce brief familiarity before an exam, yet it rarely builds lasting mastery. Spacing study sessions across consecutive days and protecting consistent sleep hours remain the most reliable strategies for enduring comprehension.",
    ].join("\n\n"),
  },
  {
    id: "urban-transit",
    title: "Designing Resilient Urban Transit",
    level: "考研",
    topic: "公共政策",
    summary: "从空间公平、多模式衔接与极端天气冗余切入，分析高效公共交通背后的政策规划逻辑。",
    body: [
      "Rapid urbanization often tempts municipal governments to relieve traffic congestion simply by widening highways. Yet decades of transport research reveal a stubborn paradox: expanded roads quickly attract additional private vehicles, restoring gridlock within a few years. Effective public policy therefore shifts attention from moving cars to moving people reliably across dense metropolitan regions.",
      "A resilient transit system depends on seamless integration rather than isolated flagship lines. When commuter rail, electric buses, shaded bike lanes, and safe pedestrian walkways share unified fares and clear schedules, citizens can complete complex trips without owning a vehicle. Targeted subsidies also ensure affordability for essential workers who live far from commercial centers, turning mobility into an instrument of social equity.",
      "Crucially, planners must anticipate extreme weather and unexpected disruptions through redundant routes and rapid maintenance protocols. Cities that treat public transit as essential civic infrastructure rather than a narrow commercial service consistently achieve lower emissions, stronger economic vitality, and fairer access to opportunity.",
    ].join("\n\n"),
  },
  {
    id: "scientific-method",
    title: "Why Replication Matters in Science",
    level: "雅思",
    topic: "学术研究",
    summary: "探讨独立重复实验在实证研究中的过滤机制，以及预注册与数据共享如何提升学术结论的可信度。",
    body: [
      "Breakthrough findings often capture public headlines, yet a single dramatic experiment rarely settles a scientific debate. In empirical research, genuine confidence emerges only when independent laboratories follow the same methodology and observe comparable outcomes. Replication serves as a vital filter, distinguishing durable natural principles from accidental statistical fluctuations or subtle measurement errors.",
      "Historically, academic journals favored novel claims over confirmation studies, creating incentives to publish striking correlations while leaving inconclusive trials unpublished. Under intense pressure to meet narrow significance thresholds, well-meaning researchers can unintentionally emphasize favorable variables and overlook alternative explanations. Such selective reporting distorts the broader record and wastes subsequent funding on fragile assumptions.",
      "In response, many disciplines now champion transparent practices, including registering hypotheses early, sharing raw datasets, and rewarding careful verification studies. Far from slowing innovation, rigorous replication accelerates authentic progress by ensuring that future discoveries rest upon solid, verifiable evidence rather than isolated coincidence.",
    ].join("\n\n"),
  },
];

const SENTENCE_REGEX = /[^.!?\n]+(?:[.!?]+["”'’)]*)?/g;
const WORD_REGEX = /([A-Za-z]+(?:['’-][A-Za-z]+)*)/g;
const MAX_LOOKUP_TOKENS = 260;
const LOOKUP_BATCH_SIZE = 16;

const ORDERED_STATUS_PRIORITY: Record<ReaderTokenStatus, number> = {
  mistaken: 0,
  "in-book": 1,
  favorite: 2,
  "new-dict": 3,
  learned: 4,
  plain: 5,
  stop: 6,
};

function normalizeTokenLower(token: string): string {
  return token.replace(/’/g, "'").toLowerCase();
}

function pushSepToken(tokens: ReaderToken[], text: string): void {
  if (!text) return;
  const last = tokens[tokens.length - 1];
  if (last && last.kind === "sep") {
    last.text += text;
  } else {
    tokens.push({ kind: "sep", text });
  }
}

/**
 * Split raw article text into paragraphs and verbatim token streams while recording
 * sentence indices and trimmed sentence context strings.
 */
export function splitArticleParagraphs(rawText: string): {
  paragraphs: ReaderParagraph[];
  sentences: string[];
} {
  const normalized = rawText.replace(/\r\n?/g, "\n").trim();
  if (!normalized) {
    return { paragraphs: [], sentences: [] };
  }

  const rawParagraphs = /\n\s*\n+/.test(normalized)
    ? normalized.split(/\n\s*\n+/)
    : normalized.split("\n");
  const paragraphTexts = rawParagraphs.map((paragraph) => paragraph.trim()).filter(Boolean);

  const paragraphs: ReaderParagraph[] = [];
  const sentences: string[] = [];

  for (let pIndex = 0; pIndex < paragraphTexts.length; pIndex++) {
    const paragraphText = paragraphTexts[pIndex];
    const tokens: ReaderToken[] = [];
    let cursor = 0;

    SENTENCE_REGEX.lastIndex = 0;
    let sentenceMatch: RegExpExecArray | null;
    while ((sentenceMatch = SENTENCE_REGEX.exec(paragraphText)) !== null) {
      const segStart = sentenceMatch.index;
      const rawSeg = sentenceMatch[0];
      if (segStart > cursor) {
        pushSepToken(tokens, paragraphText.slice(cursor, segStart));
      }
      cursor = segStart + rawSeg.length;

      const wordMatches = [...rawSeg.matchAll(WORD_REGEX)];
      if (wordMatches.length === 0) {
        pushSepToken(tokens, rawSeg);
        continue;
      }

      const sentenceText = rawSeg.replace(/\s+/g, " ").trim();
      const sentenceIndex = sentences.length;
      sentences.push(sentenceText);

      let wordCursor = 0;
      for (const wm of wordMatches) {
        const wordStart = wm.index ?? 0;
        const wordText = wm[0];
        if (wordStart > wordCursor) {
          pushSepToken(tokens, rawSeg.slice(wordCursor, wordStart));
        }
        tokens.push({
          kind: "word",
          text: wordText,
          lower: normalizeTokenLower(wordText),
          sentenceIndex,
          sentenceText,
        });
        wordCursor = wordStart + wordText.length;
      }
      if (wordCursor < rawSeg.length) {
        pushSepToken(tokens, rawSeg.slice(wordCursor));
      }
    }

    if (cursor < paragraphText.length) {
      pushSepToken(tokens, paragraphText.slice(cursor));
    }

    paragraphs.push({ index: pIndex, tokens });
  }

  return { paragraphs, sentences };
}

/**
 * Determine whether a token status should be highlighted under the active reader filter.
 */
export function shouldHighlightStatus(
  status: ReaderTokenStatus,
  filter: ReaderHighlightFilter,
): boolean {
  switch (filter) {
    case "clean":
      return false;
    case "all":
      return (
        status === "mistaken" ||
        status === "favorite" ||
        status === "in-book" ||
        status === "new-dict"
      );
    case "focus":
      return status === "mistaken" || status === "favorite" || status === "new-dict";
    case "book":
      return status === "in-book" || status === "mistaken";
  }
}

function memoizeShardLoader(loader: DictionaryShardLoader): DictionaryShardLoader {
  const enCache = new Map<string, Promise<EnShard | null>>();
  const zhCache = new Map<string, Promise<ZhRow[] | null>>();
  return {
    loadEnShard(letter: string) {
      const key = letter.toLowerCase();
      const cached = enCache.get(key);
      if (cached) return cached;
      const pending = Promise.resolve(loader.loadEnShard(key)).catch(() => null);
      enCache.set(key, pending);
      return pending;
    },
    loadZhBucket(bucket: string) {
      const cached = zhCache.get(bucket);
      if (cached) return cached;
      const pending = Promise.resolve(loader.loadZhBucket(bucket)).catch(() => null);
      zhCache.set(bucket, pending);
      return pending;
    },
  };
}

function resolveWordStatus(options: {
  lower: string;
  hit: DictionaryHit | null;
  activeBookMatch: WordItem | undefined;
  progress: StudyProgress;
}): { status: ReaderTokenStatus; wordId?: string } {
  const { lower, hit, activeBookMatch, progress } = options;
  const candidateIds = [hit?.id, activeBookMatch?.id].filter((id): id is string => Boolean(id));
  const wordId = activeBookMatch?.id ?? hit?.id;

  const isMistaken = candidateIds.some(
    (id) => Object.hasOwn(progress.words, id) && progress.words[id]?.mistaken === true,
  );
  if (isMistaken) return { status: "mistaken", wordId };

  const isFavorite = candidateIds.some(
    (id) =>
      Boolean(progress.wordCollection) &&
      Object.hasOwn(progress.wordCollection!, id) &&
      progress.wordCollection![id]?.favorite?.value === true,
  );
  if (isFavorite) return { status: "favorite", wordId };

  const isLearned = candidateIds.some(
    (id) => Object.hasOwn(progress.words, id) && Boolean(progress.words[id]),
  );
  if (isLearned) return { status: "learned", wordId };

  if (activeBookMatch) return { status: "in-book", wordId };

  if (ENGLISH_STOP_WORDS.has(lower) || lower.length < 3) {
    return { status: "stop", wordId };
  }

  if (hit) return { status: "new-dict", wordId };

  return { status: "plain", wordId };
}

/**
 * Analyze an English article against user study progress, active wordbook items,
 * and dictionary shards to annotate word statuses, vocabulary sidebar ordering, and stats.
 */
export async function analyzeArticleText(
  rawText: string,
  options: {
    progress: StudyProgress;
    activeBookWords: readonly WordItem[];
    loader: DictionaryShardLoader;
  },
): Promise<ReaderAnalysis> {
  const { paragraphs, sentences } = splitArticleParagraphs(rawText);
  const memoLoader = memoizeShardLoader(options.loader);

  const activeBookByLower = new Map<string, WordItem>();
  for (const item of options.activeBookWords) {
    const key = normalizeTokenLower(item.word.trim());
    if (key && !activeBookByLower.has(key)) {
      activeBookByLower.set(key, item);
    }
  }

  let totalWords = 0;
  const wordTracking = new Map<
    string,
    {
      lower: string;
      firstDisplay: string;
      occurrences: number;
      sampleSentence: string;
      order: number;
    }
  >();

  for (const paragraph of paragraphs) {
    for (const token of paragraph.tokens) {
      if (token.kind !== "word") continue;
      totalWords++;
      const existing = wordTracking.get(token.lower);
      if (existing) {
        existing.occurrences++;
      } else {
        wordTracking.set(token.lower, {
          lower: token.lower,
          firstDisplay: token.text,
          occurrences: 1,
          sampleSentence: token.sentenceText,
          order: wordTracking.size,
        });
      }
    }
  }

  // Prioritize content words within the 260-token lookup cap while still hydrating
  // stop/short tokens when budget remains so click-to-lookup works across the text.
  const contentLookups: string[] = [];
  const otherLookups: string[] = [];
  for (const lower of wordTracking.keys()) {
    if (lower.length < 2) continue;
    if (ENGLISH_STOP_WORDS.has(lower) || lower.length < 3) {
      otherLookups.push(lower);
    } else {
      contentLookups.push(lower);
    }
  }
  const lookupTargets = [...contentLookups, ...otherLookups].slice(0, MAX_LOOKUP_TOKENS);

  const hitsByLower = new Map<string, DictionaryHit | null>();
  for (let i = 0; i < lookupTargets.length; i += LOOKUP_BATCH_SIZE) {
    const batch = lookupTargets.slice(i, i + LOOKUP_BATCH_SIZE);
    const batchResults = await Promise.all(
      batch.map(async (lower) => ({
        lower,
        hit: await lookupExactToken(lower, memoLoader),
      })),
    );
    for (const { lower, hit } of batchResults) {
      hitsByLower.set(lower, hit);
    }
  }

  const wordEntries: Array<[string, ReaderWordInfo]> = [];
  const allInfosWithOrder: Array<{ info: ReaderWordInfo; order: number }> = [];

  let mistakenCount = 0;
  let favoriteCount = 0;
  let learnedCount = 0;
  let inBookCount = 0;
  let newDictCount = 0;

  for (const tracked of wordTracking.values()) {
    const hit = hitsByLower.get(tracked.lower) ?? null;
    const hitLower = hit ? normalizeTokenLower(hit.word.trim()) : "";
    const activeBookMatch =
      activeBookByLower.get(tracked.lower) ??
      (hitLower ? activeBookByLower.get(hitLower) : undefined);

    const { status, wordId } = resolveWordStatus({
      lower: tracked.lower,
      hit,
      activeBookMatch,
      progress: options.progress,
    });

    switch (status) {
      case "mistaken":
        mistakenCount++;
        break;
      case "favorite":
        favoriteCount++;
        break;
      case "learned":
        learnedCount++;
        break;
      case "in-book":
        inBookCount++;
        break;
      case "new-dict":
        newDictCount++;
        break;
      default:
        break;
    }

    const displayWord = activeBookMatch?.word ?? hit?.word ?? tracked.firstDisplay;
    const info: ReaderWordInfo = {
      lower: tracked.lower,
      displayWord,
      status,
      occurrences: tracked.occurrences,
      sampleSentence: tracked.sampleSentence,
      ...(hit ? { hit } : {}),
      ...(wordId ? { wordId } : {}),
    };

    wordEntries.push([tracked.lower, info]);
    allInfosWithOrder.push({ info, order: tracked.order });
  }

  const wordsByLower = Object.fromEntries(wordEntries) as Record<string, ReaderWordInfo>;

  const contentInfos = allInfosWithOrder.filter(
    ({ info }) => info.status !== "stop" && info.status !== "plain",
  );
  const sortablePool = contentInfos.length > 0 ? contentInfos : allInfosWithOrder;
  const orderedWords = [...sortablePool]
    .sort(
      (a, b) =>
        ORDERED_STATUS_PRIORITY[a.info.status] - ORDERED_STATUS_PRIORITY[b.info.status] ||
        a.order - b.order,
    )
    .map(({ info }) => info);

  const uniqueContentWords =
    mistakenCount + favoriteCount + learnedCount + inBookCount + newDictCount;
  const familiarityPercent =
    uniqueContentWords > 0
      ? Math.min(100, Math.max(0, Math.round(((learnedCount + favoriteCount) / uniqueContentWords) * 100)))
      : 100;

  return {
    paragraphs,
    sentences,
    wordsByLower,
    orderedWords,
    stats: {
      totalWords,
      uniqueContentWords,
      learnedCount,
      inBookCount,
      mistakenCount,
      favoriteCount,
      newDictCount,
      familiarityPercent,
    },
  };
}
