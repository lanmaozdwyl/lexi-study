import manifest from "../public/catalog/manifest.json" with { type: "json" };

export type OfficialStage = "school" | "college" | "graduate" | "abroad";

export const OFFICIAL_TIER_ORDER = [
  "official-zk",
  "official-gk",
  "official-cet4",
  "official-cet6",
  "official-ky",
  "official-ielts",
  "official-toefl",
  "official-gre",
] as const;

export type OfficialDifficultyMeta = {
  readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  readonly cefr: string;
  readonly stars: 1 | 2 | 3 | 4 | 5;
  readonly difficultyLabel: string;
  readonly englishTitle: string;
  readonly defaultSkipFloor: string | null;
};

const OFFICIAL_DIFFICULTY: Record<string, OfficialDifficultyMeta> = {
  "official-zk": {
    level: 1,
    cefr: "A2",
    stars: 1,
    difficultyLabel: "Lv.1 入门筑基",
    englishTitle: "JUNIOR CORE",
    defaultSkipFloor: null,
  },
  "official-gk": {
    level: 2,
    cefr: "B1",
    stars: 2,
    difficultyLabel: "Lv.2 高中进阶",
    englishTitle: "GAOKAO CORE",
    defaultSkipFloor: "official-zk",
  },
  "official-cet4": {
    level: 3,
    cefr: "B2",
    stars: 3,
    difficultyLabel: "Lv.3 大学核心",
    englishTitle: "CET-4 CORE",
    defaultSkipFloor: "official-zk",
  },
  "official-cet6": {
    level: 4,
    cefr: "B2+",
    stars: 3,
    difficultyLabel: "Lv.4 大学进阶",
    englishTitle: "CET-6 PLUS",
    defaultSkipFloor: "official-gk",
  },
  "official-ky": {
    level: 5,
    cefr: "B2+/C1",
    stars: 4,
    difficultyLabel: "Lv.5 考研思辨",
    englishTitle: "GRADUATE",
    defaultSkipFloor: "official-gk",
  },
  "official-ielts": {
    level: 6,
    cefr: "C1",
    stars: 4,
    difficultyLabel: "Lv.6 雅思学术",
    englishTitle: "IELTS CORE",
    defaultSkipFloor: "official-gk",
  },
  "official-toefl": {
    level: 7,
    cefr: "C1+",
    stars: 5,
    difficultyLabel: "Lv.7 托福学科",
    englishTitle: "TOEFL CORE",
    defaultSkipFloor: "official-gk",
  },
  "official-gre": {
    level: 8,
    cefr: "C2",
    stars: 5,
    difficultyLabel: "Lv.8 GRE 高阶",
    englishTitle: "GRE ELITE",
    defaultSkipFloor: "official-cet4",
  },
};

export type OfficialBookMeta = {
  readonly id: string;
  readonly tag: "zk" | "gk" | "cet4" | "cet6" | "ky" | "ielts" | "toefl" | "gre";
  readonly stage: OfficialStage;
  readonly stageLabel: string;
  readonly name: string;
  readonly subtitle: string;
  readonly category: string;
  readonly tint: "mint" | "sand" | "lavender" | "coral" | "blue";
  readonly mark: string;
  readonly wordCount: number;
  readonly unitCount: number;
  readonly exampleCount: number;
} & OfficialDifficultyMeta;

export const OFFICIAL_STAGES: readonly { id: OfficialStage; label: string; description: string }[] = [
  { id: "school", label: "中学筑基", description: "贴合中高考大纲，夯实核心基础词汇" },
  { id: "college", label: "大学考级", description: "大学英语四六级高频与进阶词汇" },
  { id: "graduate", label: "考研深造", description: "覆盖硕士研究生入学考试核心思辨词" },
  { id: "abroad", label: "出国留学", description: "雅思、托福与 GRE 学术高阶词汇" },
];

// Build and display counts from the same catalog, including words with examples.
export const OFFICIAL_BOOKS: readonly OfficialBookMeta[] = manifest.books.map(book => {
  const stage = OFFICIAL_STAGES.find(item => item.label === book.category);
  if (!stage) throw new Error("Unknown official book stage for " + book.id);
  const diff = OFFICIAL_DIFFICULTY[book.id];
  if (!diff) throw new Error("Missing difficulty metadata for " + book.id);
  return {
    ...book,
    ...diff,
    stage: stage.id,
    stageLabel: stage.label,
    tag: book.tag as OfficialBookMeta["tag"],
    tint: book.tint as OfficialBookMeta["tint"],
  };
});

export function lowerTierMaskFor(floorBookId: string | null): number {
  if (!floorBookId) return 0;
  const idx = (OFFICIAL_TIER_ORDER as readonly string[]).indexOf(floorBookId);
  if (idx < 0) return 0;
  return (1 << (idx + 1)) - 1;
}

export function lowestTierIndex(mask: number): number {
  if (!Number.isInteger(mask) || mask <= 0) return -1;
  for (let i = 0; i < OFFICIAL_TIER_ORDER.length; i++) {
    if ((mask & (1 << i)) !== 0) return i;
  }
  return -1;
}

export const DEFAULT_OFFICIAL_BOOK = "official-cet4";

const BOOK_SET = new Set(OFFICIAL_BOOKS.map((book) => book.id));

export function isOfficialBookId(id: unknown): id is string {
  return typeof id === "string" && BOOK_SET.has(id);
}

export function isOfficialWordId(id: unknown): id is string {
  return typeof id === "string" && /^dict-[a-z0-9][a-z0-9_-]{0,79}$/.test(id);
}

export function migrateLegacyBookId(id: unknown): string {
  if (typeof id !== "string") return DEFAULT_OFFICIAL_BOOK;
  if (BOOK_SET.has(id)) return id;
  if (id === "daily" || id === "cet4") return "official-cet4";
  if (id === "cet6") return "official-cet6";
  if (id === "graduate") return "official-ky";
  if (id === "ielts") return "official-ielts";
  return id;
}

export function fnv1a32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

export function entryShardOf(id: string): string {
  return (fnv1a32(id) & 0xff).toString(16).padStart(2, "0");
}

/** Deterministic answer position in [0, 3] shared between client choices and server grading. */
export function officialAnswerIndex(wordId: string): number {
  return fnv1a32(wordId) % 4;
}

export function officialBookMeta(bookId: string): OfficialBookMeta | undefined {
  return OFFICIAL_BOOKS.find((book) => book.id === bookId);
}

export const TAG_LABELS: Record<string, string> = {
  zk: "中考",
  gk: "高考",
  cet4: "四级",
  cet6: "六级",
  ky: "考研",
  ielts: "雅思",
  toefl: "托福",
  gre: "GRE",
};

export const TAG_BIT_ORDER = [
  [1, "中考"],
  [2, "高考"],
  [4, "四级"],
  [8, "六级"],
  [16, "考研"],
  [32, "雅思"],
  [64, "托福"],
  [128, "GRE"],
] as const;

export function decodeTagMask(mask: number): string[] {
  const result: string[] = [];
  for (const [bit, label] of TAG_BIT_ORDER) {
    if (mask & bit) result.push(label);
  }
  return result;
}
