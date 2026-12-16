export const FORMAT = "lexi-review-ledger";
export const SUMMARY_FORMAT = "lexi-review-ledger-summary";
export const SCHEMA_VERSION = 1;
export const PARTS = ["context", "second", "choices"];
export const PART_LABELS = { context: "原句", second: "第二例句", choices: "选项" };
export const STATUSES = ["pending", "approved", "revise", "uncertain"];
export const STATUS_LABELS = { pending: "待审", approved: "通过", revise: "需修订", uncertain: "存疑" };
export const PRESET_TAGS = {
  context: ["线索不足", "双解歧义", "搭配存疑", "目标词不突出", "难度偏高"],
  second: ["线索不足", "双解歧义", "词义偏移", "与原句雷同", "语体不符"],
  choices: ["干扰项偏易", "干扰项也成立", "释义不准确", "解析需补充", "跨度过大"],
};
export const limits = {
  files: 200,
  each: 768 * 1024,
  total: 16 * 1024 * 1024,
  reviewerTag: 40,
  tagsPerPart: 6,
  tagLength: 24,
  noteLength: 240,
};

const TOP_KEYS = ["format", "schemaVersion", "materialsSha256", "reviewerTag", "entries"];
const PART_KEYS = ["status", "tags", "note"];
const SINGLE_LINE_FORBIDDEN = /[\p{Cc}\p{Cf}\uFFFD]/u;
const NOTE_FORBIDDEN = /[\u0000-\u0009\u000B-\u001F\u007F\p{Cc}\p{Cf}\uFFFD]/u;

function exactKeys(value, keys) {
  return value !== null && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

function isValidNote(note) {
  if (typeof note !== "string" || note.length > limits.noteLength) return false;
  // Allow '\n' in multiline notes while rejecting '\r', '\t', C0/C1 controls, format chars, and U+FFFD.
  for (const ch of note) {
    if (ch !== "\n" && NOTE_FORBIDDEN.test(ch)) return false;
  }
  return true;
}

export function createBlankPart() {
  return { status: "pending", tags: [], note: "" };
}

export function createBlankEntry() {
  return { context: createBlankPart(), second: createBlankPart(), choices: createBlankPart() };
}

export function createEmptyDraft(materials, reviewerTag = "") {
  return {
    format: FORMAT,
    schemaVersion: SCHEMA_VERSION,
    materialsSha256: materials.materialsSha256,
    reviewerTag,
    entries: Object.fromEntries(materials.items.map(item => [item.code, createBlankEntry()])),
  };
}

export function validateLedgerData(data, materials) {
  if (!exactKeys(data, TOP_KEYS) || data.format !== FORMAT) return "format";
  if (data.schemaVersion !== SCHEMA_VERSION) return "version";
  if (data.materialsSha256 !== materials.materialsSha256) return "materials";
  if (typeof data.reviewerTag !== "string" || data.reviewerTag.trim() !== data.reviewerTag ||
      data.reviewerTag.length < 1 || data.reviewerTag.length > limits.reviewerTag ||
      SINGLE_LINE_FORBIDDEN.test(data.reviewerTag)) {
    return "reviewerTag";
  }

  const codes = materials.items.map(item => item.code);
  if (!exactKeys(data.entries, codes)) return "entries";

  for (const code of codes) {
    const entry = data.entries[code];
    if (!exactKeys(entry, PARTS)) return "entries";
    for (const partName of PARTS) {
      const part = entry[partName];
      if (!exactKeys(part, PART_KEYS)) return "part";
      if (!STATUSES.includes(part.status)) return "part";
      if (!Array.isArray(part.tags) || part.tags.length > limits.tagsPerPart) return "part";
      for (const tag of part.tags) {
        if (typeof tag !== "string" || tag.trim() !== tag || tag.length < 1 ||
            tag.length > limits.tagLength || SINGLE_LINE_FORBIDDEN.test(tag)) {
          return "part";
        }
      }
      if (new Set(part.tags).size !== part.tags.length) return "part";
      if (!isValidNote(part.note)) return "part";
    }
  }
  return null;
}

export function canonicalizeLedger(data, codes) {
  const entries = {};
  for (const code of codes) {
    const src = data.entries[code];
    const entry = {};
    for (const partName of PARTS) {
      const part = src[partName];
      entry[partName] = { status: part.status, tags: [...part.tags], note: part.note };
    }
    entries[code] = entry;
  }
  return {
    format: data.format,
    schemaVersion: data.schemaVersion,
    materialsSha256: data.materialsSha256,
    reviewerTag: data.reviewerTag,
    entries,
  };
}

export function serializeLedger(data, materials) {
  const error = validateLedgerData(data, materials);
  if (error) throw new Error(error);
  const codes = materials.items.map(item => item.code);
  return JSON.stringify(canonicalizeLedger(data, codes), null, 2) + "\n";
}

export async function readLedgerFile(file, materials, signal) {
  if (file.size === 0) return { error: "empty" };
  if (file.size > limits.each) return { error: "size" };
  let bytes;
  try {
    signal?.throwIfAborted();
    bytes = await file.arrayBuffer();
    signal?.throwIfAborted();
    if (bytes.byteLength !== file.size) return { error: "read" };
  } catch (err) {
    if (err && err.name === "AbortError") throw err;
    return { error: "read" };
  }
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return { error: "encoding" };
  }
  if (!text.trim()) return { error: "empty" };
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { error: "json" };
  }
  const error = validateLedgerData(data, materials);
  if (error) return { error };

  // Reject duplicate JSON keys shadowed by JSON.parse and reject non-ledger tokens.
  const codes = materials.items.map(item => item.code);
  const expectedColons = TOP_KEYS.length + codes.length * (1 + PARTS.length * (1 + PART_KEYS.length));
  const structure = text.replace(/"(?:[^"\\]|\\.)*"/g, "");
  if (/[^{}:,[\]\s0-9]/.test(structure) || structure.split(":").length - 1 !== expectedColons) {
    return { error: "format" };
  }

  const canonical = canonicalizeLedger(data, codes);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(canonical)));
  const key = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
  return { data: canonical, key };
}

function emptyBucket(itemCount, fileCount) {
  const partsTotal = itemCount * PARTS.length * fileCount;
  return {
    items: itemCount,
    coveredItems: 0,
    conflictItems: 0,
    reviseItems: 0,
    uncertainItems: 0,
    partsTotal,
    reviewed: 0,
    pending: partsTotal,
    approved: 0,
    revise: 0,
    uncertain: 0,
    conflictParts: 0,
  };
}

function addPartToBucket(bucket, counts, conflict) {
  bucket.approved += counts.approved;
  bucket.revise += counts.revise;
  bucket.uncertain += counts.uncertain;
  bucket.reviewed += counts.approved + counts.revise + counts.uncertain;
  bucket.pending = bucket.partsTotal - bucket.reviewed;
  if (conflict) bucket.conflictParts++;
}

function addItemFlagsToBucket(bucket, itemSummary) {
  if (itemSummary.covered) bucket.coveredItems++;
  if (itemSummary.hasConflict) bucket.conflictItems++;
  if (itemSummary.hasRevise) bucket.reviseItems++;
  if (itemSummary.hasUncertain) bucket.uncertainItems++;
}

export function aggregateLedgers(ledgers, materials) {
  const included = ledgers.length;
  const totals = emptyBucket(materials.items.length, included);
  const byBook = {
    D: { book: "D", title: "日常生活", ...emptyBucket(50, included) },
    S: { book: "S", title: "学习与校园", ...emptyBucket(50, included) },
    W: { book: "W", title: "职场沟通", ...emptyBucket(50, included) },
  };
  const topicMap = new Map();
  for (const item of materials.items) {
    const topicKey = item.book + "::" + item.unit;
    if (!topicMap.has(topicKey)) {
      topicMap.set(topicKey, { book: item.book, title: item.title, unit: item.unit, ...emptyBucket(0, included) });
    }
    const bucket = topicMap.get(topicKey);
    bucket.items++;
    bucket.partsTotal = bucket.items * PARTS.length * included;
    bucket.pending = bucket.partsTotal;
  }

  /** @type {Record<string, { code: string, covered: boolean, hasConflict: boolean, hasRevise: boolean, hasUncertain: boolean, hasApproved: boolean, hasPending: boolean, parts: Record<string, { counts: { pending: number, approved: number, revise: number, uncertain: number }, reviewed: number, conflict: boolean, tags: { tag: string, count: number }[], notes: { reviewerTag: string, status: string, note: string }[] }> }>} */
  const items = {};
  for (const item of materials.items) {
    const topicBucket = topicMap.get(item.book + "::" + item.unit);
    const bookBucket = byBook[item.book];
    /** @type {Record<string, { counts: { pending: number, approved: number, revise: number, uncertain: number }, reviewed: number, conflict: boolean, tags: { tag: string, count: number }[], notes: { reviewerTag: string, status: string, note: string }[] }>} */
    const parts = {};
    let covered = false;
    let hasConflict = false;
    let hasRevise = false;
    let hasUncertain = false;
    let hasApproved = false;
    let hasPending = included === 0;

    for (const partName of PARTS) {
      const counts = { pending: 0, approved: 0, revise: 0, uncertain: 0 };
      const tagMap = new Map();
      const notes = [];

      for (const ledger of ledgers) {
        const p = ledger.entries[item.code][partName];
        counts[p.status]++;
        for (const tag of p.tags) tagMap.set(tag, (tagMap.get(tag) || 0) + 1);
        if (p.note.trim()) {
          notes.push({ reviewerTag: ledger.reviewerTag, status: p.status, note: p.note });
        }
      }

      const reviewed = counts.approved + counts.revise + counts.uncertain;
      const distinctJudgments = ["approved", "revise", "uncertain"].filter(status => counts[status] > 0);
      // Explicit conflict whenever 2+ distinct non-pending decisions exist; never fabricate consensus.
      const conflict = distinctJudgments.length >= 2;
      const tags = [...tagMap.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([tag, count]) => ({ tag, count }));

      if (reviewed > 0) covered = true;
      if (conflict) hasConflict = true;
      if (counts.revise > 0) hasRevise = true;
      if (counts.uncertain > 0) hasUncertain = true;
      if (counts.approved > 0) hasApproved = true;
      if (counts.pending > 0) hasPending = true;

      parts[partName] = { counts, reviewed, conflict, tags, notes };
      addPartToBucket(totals, counts, conflict);
      addPartToBucket(bookBucket, counts, conflict);
      addPartToBucket(topicBucket, counts, conflict);
    }

    const itemSummary = {
      code: item.code,
      covered,
      hasConflict,
      hasRevise,
      hasUncertain,
      hasApproved,
      hasPending,
      parts,
    };
    items[item.code] = itemSummary;
    addItemFlagsToBucket(totals, itemSummary);
    addItemFlagsToBucket(bookBucket, itemSummary);
    addItemFlagsToBucket(topicBucket, itemSummary);
  }

  return {
    included,
    totals,
    byBook,
    byTopic: [...topicMap.values()],
    items,
  };
}

export async function summarizeLedgers(files, materials, signal) {
  if (files.length > limits.files) throw new RangeError("files");
  let bytes = 0;
  for (const file of files) {
    bytes += file.size;
    if (bytes > limits.total) throw new RangeError("total");
  }

  const fileCounts = { selected: files.length, included: 0, duplicates: 0, rejected: 0 };
  const issues = {};
  const seen = new Set();
  const includedLedgers = [];

  for (const file of files) {
    signal?.throwIfAborted();
    const { error, data, key } = await readLedgerFile(file, materials, signal);
    signal?.throwIfAborted();
    if (error) {
      fileCounts.rejected++;
      issues[error] = (issues[error] || 0) + 1;
    } else if (seen.has(key)) {
      fileCounts.duplicates++;
    } else {
      seen.add(key);
      includedLedgers.push(data);
    }
  }

  fileCounts.included = includedLedgers.length;
  // Keep anonymous tags as an unordered reference list without inferring distinct human identities.
  return {
    format: SUMMARY_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    materialsSha256: materials.materialsSha256,
    files: fileCounts,
    issues,
    reviewerTags: includedLedgers.map(ledger => ledger.reviewerTag),
    summary: aggregateLedgers(includedLedgers, materials),
  };
}

export function normalizeCodeQuery(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/^([DSW]?)(\d)$/, (_, prefix, n) => prefix + "0" + n);
}

export function filterLedgerItems(materials, summary, filters = {}) {
  const book = filters.book || "";
  const topic = filters.topic || "";
  const status = filters.status || "";
  const conflict = filters.conflict || "";
  const query = normalizeCodeQuery(filters.code);

  return materials.items.filter(item => {
    if (book && item.book !== book) return false;
    if (topic && item.unit !== topic) return false;
    if (query && ![item.code, item.book, item.code.slice(1)].includes(query)) return false;
    const entry = summary.items[item.code];
    if (status) {
      const hasStatus = PARTS.some(partName => entry.parts[partName].counts[status] > 0);
      if (!hasStatus) return false;
    }
    if (conflict === "conflict" && !entry.hasConflict) return false;
    if (conflict === "revise-or-conflict" && !entry.hasConflict && !entry.hasRevise) return false;
    if (conflict === "actionable" && !entry.hasConflict && !entry.hasRevise && !entry.hasUncertain) return false;
    return true;
  });
}

export function formatCodeRanges(items) {
  const groups = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last && last.book === item.book && last.end.line + 1 === item.line) {
      last.end = item;
    } else {
      groups.push({ book: item.book, start: item.code, end: item });
    }
  }
  return groups.map(({ start, end }) => (start === end.code ? start : start + "–" + end.code)).join(" / ");
}
