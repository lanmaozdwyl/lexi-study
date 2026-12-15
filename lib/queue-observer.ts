import type { SyncOperation, SyncStatus } from "./sync-types.ts";

type Kind = SyncOperation["type"];
export type QueueCounts = Record<Kind, number>;

// One row per stored operation type. The payload is never used to split rows.
export const queueLabels: Record<Kind, string> = {
  answer: "选择题作答",
  "word-collection": "收藏与自评",
  "spelling-attempt": "拼写记录与设置",
  "study-plan": "学习计划",
  preferences: "每日目标与当前词书",
  "wordbook-import": "添加词书",
  "wordbook-update": "词书管理",
  import: "带入本机进度",
};

const kinds = Object.keys(queueLabels) as Kind[];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Check for missing fields without looking inside an answer, book or progress.
function hasFields(record: object, kind: Kind) {
  const has = (name: string) => Object.hasOwn(record, name);
  switch (kind) {
    case "answer": return has("wordId") && has("choiceIndex");
    case "word-collection": return has("wordId") && has("field") && has("value");
    case "spelling-attempt": return has("enabled") || (has("wordId") && has("outcome") && has("retry"));
    case "study-plan": return has("plan");
    case "preferences": return has("dailyGoal") || has("activeWordbook");
    case "wordbook-import": return has("book");
    case "wordbook-update": return has("bookId") && (has("name") || has("archived"));
    case "import": return has("progress");
  }
}

// Called only by the preparation snapshot, in place of its answer-only pass.
// Reject the entire count on partial reads. Never return keys or operation data.
export function countOperations(prefix: string, keys: string[], read: (key: string) => unknown): QueueCounts | null {
  const counts = Object.fromEntries(kinds.map(kind => [kind, 0])) as QueueCounts;
  const zones = new Set<string>();
  if (!prefix || new Set(keys).size !== keys.length) return null;
  try {
    for (const key of keys) {
      if (!key.startsWith(prefix) || !uuid.test(key.slice(prefix.length))) return null;
      const op = read(key);
      if (!op || typeof op !== "object" || Array.isArray(op)) return null;
      const { id, type, at, timezone } = op as Record<string, unknown>;
      if (typeof id !== "string" || prefix + id !== key ||
          typeof type !== "string" || !Object.hasOwn(queueLabels, type) ||
          typeof at !== "string" || new Date(at).toISOString() !== at || Date.parse(at) < Date.UTC(2020, 0) ||
          Date.parse(at) > Date.now() + 300_000 || typeof timezone !== "string" || timezone.length > 80) return null;
      if (!zones.has(timezone)) {
        new Intl.DateTimeFormat("en", { timeZone: timezone });
        zones.add(timezone);
      }
      const kind = type as Kind;
      if (!hasFields(op, kind)) return null;
      counts[kind]++;
    }
    return counts;
  } catch { return null; }
}

export function queueRows(counts: QueueCounts | null, pending: number, syncPending: number) {
  if (!counts || !Number.isSafeInteger(pending) || pending < 0 || pending !== syncPending) return null;
  const rows = kinds.map(kind => ({ label: queueLabels[kind], count: counts[kind] }));
  if (rows.some(row => !Number.isSafeInteger(row.count) || row.count < 0) ||
      rows.reduce((sum, row) => sum + row.count, 0) !== pending) return null;
  return rows.filter(row => row.count > 0);
}

// A reconnect can start in another tab before this tab sees "syncing".
export function canShowQueue(phase: SyncStatus["phase"], pending: number, online: boolean | null) {
  return (phase === "ready" || phase === "offline") && (pending === 0 || online === false);
}
