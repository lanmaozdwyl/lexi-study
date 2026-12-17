export type OfficialStage = "school" | "college" | "graduate" | "abroad";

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
};

export const OFFICIAL_STAGES: readonly { id: OfficialStage; label: string; description: string }[] = [
  { id: "school", label: "中学筑基", description: "贴合中高考大纲，夯实核心基础词汇" },
  { id: "college", label: "大学考级", description: "大学英语四六级高频与进阶词汇" },
  { id: "graduate", label: "考研深造", description: "覆盖硕士研究生入学考试核心思辨词" },
  { id: "abroad", label: "出国留学", description: "雅思、托福与 GRE 学术高阶词汇" },
];

export const OFFICIAL_BOOKS: readonly OfficialBookMeta[] = [
  {
    id: "official-zk",
    tag: "zk",
    stage: "school",
    stageLabel: "中学筑基",
    name: "中考核心词",
    subtitle: "中学筑基 · 初中阶段高频必备",
    category: "中学筑基",
    tint: "mint",
    mark: "中",
    wordCount: 1601,
    unitCount: 33,
    exampleCount: 1536,
  },
  {
    id: "official-gk",
    tag: "gk",
    stage: "school",
    stageLabel: "中学筑基",
    name: "高考核心词",
    subtitle: "中学筑基 · 高中阶段考纲词汇",
    category: "中学筑基",
    tint: "sand",
    mark: "高",
    wordCount: 3674,
    unitCount: 74,
    exampleCount: 3224,
  },
  {
    id: "official-cet4",
    tag: "cet4",
    stage: "college",
    stageLabel: "大学考级",
    name: "大学英语四级",
    subtitle: "大学考级 · CET-4 考纲核心",
    category: "大学考级",
    tint: "lavender",
    mark: "4",
    wordCount: 3846,
    unitCount: 77,
    exampleCount: 3230,
  },
  {
    id: "official-cet6",
    tag: "cet6",
    stage: "college",
    stageLabel: "大学考级",
    name: "大学英语六级",
    subtitle: "大学考级 · CET-6 进阶词汇",
    category: "大学考级",
    tint: "coral",
    mark: "6",
    wordCount: 5406,
    unitCount: 109,
    exampleCount: 4044,
  },
  {
    id: "official-ky",
    tag: "ky",
    stage: "graduate",
    stageLabel: "考研深造",
    name: "考研英语核心",
    subtitle: "考研深造 · 硕士入学考纲词汇",
    category: "考研深造",
    tint: "blue",
    mark: "研",
    wordCount: 4801,
    unitCount: 97,
    exampleCount: 3796,
  },
  {
    id: "official-ielts",
    tag: "ielts",
    stage: "abroad",
    stageLabel: "出国留学",
    name: "雅思核心词汇",
    subtitle: "出国留学 · IELTS 高频学术生活",
    category: "出国留学",
    tint: "mint",
    mark: "雅思",
    wordCount: 5040,
    unitCount: 101,
    exampleCount: 3686,
  },
  {
    id: "official-toefl",
    tag: "toefl",
    stage: "abroad",
    stageLabel: "出国留学",
    name: "托福核心词汇",
    subtitle: "出国留学 · TOEFL 学术学科核心",
    category: "出国留学",
    tint: "sand",
    mark: "托福",
    wordCount: 6974,
    unitCount: 140,
    exampleCount: 4129,
  },
  {
    id: "official-gre",
    tag: "gre",
    stage: "abroad",
    stageLabel: "出国留学",
    name: "GRE 进阶词汇",
    subtitle: "出国留学 · GRE 高阶思辨词汇",
    category: "出国留学",
    tint: "lavender",
    mark: "GRE",
    wordCount: 7504,
    unitCount: 151,
    exampleCount: 3185,
  },
];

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
