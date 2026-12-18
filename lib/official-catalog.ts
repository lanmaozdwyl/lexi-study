import manifest from "../public/catalog/manifest.json" with { type: "json" };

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

// Build and display counts from the same catalog, including words with examples.
export const OFFICIAL_BOOKS: readonly OfficialBookMeta[] = manifest.books.map(book => {
  const stage = OFFICIAL_STAGES.find(item => item.label === book.category);
  if (!stage) throw new Error("Unknown official book stage for " + book.id);
  return {
    ...book,
    stage: stage.id,
    stageLabel: stage.label,
    tag: book.tag as OfficialBookMeta["tag"],
    tint: book.tint as OfficialBookMeta["tint"],
  };
});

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
