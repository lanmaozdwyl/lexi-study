export const LEDGER_SUMMARY_FORMAT = "lexi-review-ledger-summary";
export const TRIAL_SUMMARY_FORMAT = "lexi-trial-summary";
export const PATCH_DRAFT_FORMAT = "lexi-content-patch-draft";
export const SCHEMA_VERSION = 1;

export const PARTS = ["context", "second", "choices"];
export const PART_LABELS = { context: "原句", second: "第二例句", choices: "选项" };
export const STATUSES = ["pending", "approved", "revise", "uncertain"];
export const STATUS_LABELS = { pending: "待审", approved: "通过", revise: "需修订", uncertain: "存疑" };

export const DECISIONS = ["pending", "keep", "adopt-candidate", "custom", "defer"];
export const DECISION_LABELS = {
  pending: "待人工定稿",
  keep: "保留原题",
  "adopt-candidate": "采纳 11 候选参考",
  custom: "自定义待定草案",
  defer: "暂缓再议",
};

export const DRAFT_FIELDS = [
  "context", "second", "meaning", "explanation",
  "distractor1", "distractor2", "distractor3", "note",
];

export const FIELD_LIMITS = {
  context: 500,
  second: 500,
  meaning: 100,
  explanation: 500,
  distractor1: 100,
  distractor2: 100,
  distractor3: 100,
  note: 500,
};

export const limits = {
  files: 200,
  ledgerSummaryBytes: 16 * 1024 * 1024,
  trialSummaryBytes: 128 * 1024,
  patchDraftBytes: 2 * 1024 * 1024,
  reviewerTag: 40,
  tagLength: 24,
  ledgerNote: 240,
  ...FIELD_LIMITS,
};

const LEDGER_TOP_KEYS = [
  "format", "schemaVersion", "materialsSha256", "files", "issues", "reviewerTags", "summary",
];
const LEDGER_FILES_KEYS = ["selected", "included", "duplicates", "rejected"];
const LEDGER_ISSUE_CODES = [
  "empty", "size", "read", "encoding", "json", "format",
  "version", "materials", "reviewerTag", "entries", "part",
];
const LEDGER_SUMMARY_KEYS = ["included", "totals", "byBook", "byTopic", "items"];
const BUCKET_KEYS = [
  "items", "coveredItems", "conflictItems", "reviseItems", "uncertainItems",
  "partsTotal", "reviewed", "pending", "approved", "revise", "uncertain", "conflictParts",
];
const BOOK_BUCKET_KEYS = ["book", "title", ...BUCKET_KEYS];
const TOPIC_BUCKET_KEYS = ["book", "title", "unit", ...BUCKET_KEYS];
const ITEM_SUMMARY_KEYS = [
  "code", "covered", "hasConflict", "hasRevise", "hasUncertain", "hasApproved", "hasPending", "parts",
];
const PART_SUMMARY_KEYS = ["counts", "reviewed", "conflict", "tags", "notes"];
const COUNT_KEYS = ["pending", "approved", "revise", "uncertain"];
const TAG_STAT_KEYS = ["tag", "count"];
const NOTE_ENTRY_KEYS = ["reviewerTag", "status", "note"];

const TRIAL_CODES = ["D05", "D09", "D13", "D16", "D30", "D36", "D38", "D43", "D49", "S23", "S41"];
const TRIAL_VERSIONS = ["original", "proposed"];
const TRIAL_ROUNDS = ["first", "second"];
const TRIAL_METRICS = [
  "planned", "selected", "single", "double", "singleHit",
  "doubleHit", "miss", "uncertain", "skipped", "unanswered",
];
const TRIAL_REASONS = [
  "size", "read", "encoding", "json", "format", "version",
  "materials", "plan", "options", "answer", "counts", "empty",
];

const PATCH_TOP_KEYS = [
  "format", "schemaVersion", "materialsSha256", "ledgerMaterialsSha256", "drafts",
];
const PATCH_ENTRY_KEYS = ["decision", ...DRAFT_FIELDS];

const SINGLE_LINE_FORBIDDEN = /[\p{Cc}\p{Cf}\uFFFD]/u;
const MULTILINE_FORBIDDEN = /[\u0000-\u0009\u000B-\u001F\u007F\p{Cc}\p{Cf}\uFFFD]/u;
const FORMULA_RISK = /^[=+\-@\t\r]|^[\s\uFEFF]+[=+\-@\t\r]/;

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function exactKeys(value, keys) {
  return isPlainObject(value) && Object.keys(value).length === keys.length &&
    keys.every(key => Object.hasOwn(value, key));
}

function isSafeNonNegInt(value, max = Number.MAX_SAFE_INTEGER) {
  return Number.isSafeInteger(value) && value >= 0 && value <= max;
}

function isValidSingleLine(value, minLen, maxLen) {
  return typeof value === "string" && value.trim() === value &&
    value.length >= minLen && value.length <= maxLen && !SINGLE_LINE_FORBIDDEN.test(value);
}

function isValidMultiline(value, minLen, maxLen) {
  if (typeof value !== "string" || value.length < minLen || value.length > maxLen) return false;
  for (const ch of value) {
    if (ch !== "\n" && MULTILINE_FORBIDDEN.test(ch)) return false;
  }
  return true;
}

function countMembers(value) {
  return JSON.stringify(value).replace(/"(?:[^"\\]|\\.)*"/g, "").split(":").length - 1;
}

function hasDuplicateJsonKeys(text, parsed, allowBooleans) {
  const structure = text.replace(/"(?:[^"\\]|\\.)*"/g, "");
  const clean = allowBooleans ? structure.replace(/\b(?:true|false)\b/g, "") : structure;
  if (/[^{}:,[\]\s0-9]/.test(clean)) return true;
  return structure.split(":").length - 1 !== countMembers(parsed);
}

async function readStrictJsonFile(file, maxBytes, signal) {
  if (!file || typeof file.size !== "number" || file.size === 0) return { error: "empty" };
  if (file.size > maxBytes) return { error: "size" };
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
  return { text, data };
}

function validateBucketShape(bucket, expectedItems, included) {
  if (bucket.items !== expectedItems) return false;
  const partsTotal = expectedItems * PARTS.length * included;
  if (bucket.partsTotal !== partsTotal) return false;
  for (const key of BUCKET_KEYS) {
    if (!isSafeNonNegInt(bucket[key])) return false;
  }
  if (bucket.coveredItems > expectedItems || bucket.conflictItems > expectedItems ||
      bucket.reviseItems > expectedItems || bucket.uncertainItems > expectedItems) {
    return false;
  }
  if (bucket.conflictParts > expectedItems * PARTS.length) return false;
  if (bucket.reviewed !== bucket.approved + bucket.revise + bucket.uncertain) return false;
  if (bucket.reviewed + bucket.pending !== partsTotal) return false;
  return true;
}

function emptyVerifyAccumulator(expectedItems) {
  return {
    items: expectedItems,
    coveredItems: 0,
    conflictItems: 0,
    reviseItems: 0,
    uncertainItems: 0,
    partsTotal: 0,
    reviewed: 0,
    pending: 0,
    approved: 0,
    revise: 0,
    uncertain: 0,
    conflictParts: 0,
  };
}

function bucketMatches(actual, expected) {
  return BUCKET_KEYS.every(key => actual[key] === expected[key]);
}

export function validateLedgerSummaryData(data, materials) {
  if (!exactKeys(data, LEDGER_TOP_KEYS) || data.format !== LEDGER_SUMMARY_FORMAT) return "format";
  if (data.schemaVersion !== SCHEMA_VERSION) return "version";
  if (data.materialsSha256 !== materials.ledgerMaterialsSha256) return "materials";

  const { files, issues, reviewerTags, summary } = data;
  if (!exactKeys(files, LEDGER_FILES_KEYS)) return "format";
  for (const key of LEDGER_FILES_KEYS) {
    if (!isSafeNonNegInt(files[key], limits.files)) return "format";
  }
  if (files.selected !== files.included + files.duplicates + files.rejected) return "format";
  if (files.included < 1) return "empty";

  if (!isPlainObject(issues)) return "format";
  const issueKeys = Object.keys(issues);
  if (!issueKeys.every(k => LEDGER_ISSUE_CODES.includes(k))) return "format";
  let issueSum = 0;
  for (const k of issueKeys) {
    if (!isSafeNonNegInt(issues[k], files.rejected) || issues[k] < 1) return "format";
    issueSum += issues[k];
  }
  if (issueSum !== files.rejected) return "format";

  if (!Array.isArray(reviewerTags) || reviewerTags.length !== files.included) return "format";
  for (const tag of reviewerTags) {
    if (!isValidSingleLine(tag, 1, limits.reviewerTag)) return "reviewerTag";
  }

  if (!exactKeys(summary, LEDGER_SUMMARY_KEYS) || summary.included !== files.included) return "summary";
  const included = summary.included;

  if (!exactKeys(summary.totals, BUCKET_KEYS) ||
      !validateBucketShape(summary.totals, materials.items.length, included)) {
    return "summary";
  }

  const bookMeta = {
    D: { title: "日常生活", items: 50 },
    S: { title: "学习与校园", items: 50 },
    W: { title: "职场沟通", items: 50 },
  };
  if (!exactKeys(summary.byBook, ["D", "S", "W"])) return "summary";
  for (const book of ["D", "S", "W"]) {
    const b = summary.byBook[book];
    if (!exactKeys(b, BOOK_BUCKET_KEYS) || b.book !== book || b.title !== bookMeta[book].title ||
        !validateBucketShape(b, bookMeta[book].items, included)) {
      return "summary";
    }
  }

  const expectedTopics = [];
  const seenTopicKeys = new Set();
  for (const item of materials.items) {
    const key = item.book + "::" + item.unit;
    if (!seenTopicKeys.has(key)) {
      seenTopicKeys.add(key);
      expectedTopics.push({ book: item.book, title: item.title, unit: item.unit, items: 0 });
    }
    expectedTopics.find(t => t.book === item.book && t.unit === item.unit).items++;
  }
  if (!Array.isArray(summary.byTopic) || summary.byTopic.length !== expectedTopics.length) return "summary";
  for (const [idx, expected] of expectedTopics.entries()) {
    const actual = summary.byTopic[idx];
    if (!exactKeys(actual, TOPIC_BUCKET_KEYS) || actual.book !== expected.book ||
        actual.title !== expected.title || actual.unit !== expected.unit ||
        !validateBucketShape(actual, expected.items, included)) {
      return "summary";
    }
  }

  const codes = materials.items.map(item => item.code);
  if (!exactKeys(summary.items, codes)) return "entries";

  const totalsAcc = emptyVerifyAccumulator(materials.items.length);
  const bookAccs = {
    D: emptyVerifyAccumulator(50),
    S: emptyVerifyAccumulator(50),
    W: emptyVerifyAccumulator(50),
  };
  const topicAccs = new Map(
    expectedTopics.map(t => [t.book + "::" + t.unit, emptyVerifyAccumulator(t.items)]),
  );

  for (const item of materials.items) {
    const entry = summary.items[item.code];
    if (!exactKeys(entry, ITEM_SUMMARY_KEYS) || entry.code !== item.code) return "entries";
    for (const flag of ["covered", "hasConflict", "hasRevise", "hasUncertain", "hasApproved", "hasPending"]) {
      if (typeof entry[flag] !== "boolean") return "entries";
    }
    if (!exactKeys(entry.parts, PARTS)) return "entries";

    let covered = false;
    let hasConflict = false;
    let hasRevise = false;
    let hasUncertain = false;
    let hasApproved = false;
    let hasPending = false;
    const bAcc = bookAccs[item.book];
    const tAcc = topicAccs.get(item.book + "::" + item.unit);

    for (const partName of PARTS) {
      const part = entry.parts[partName];
      if (!exactKeys(part, PART_SUMMARY_KEYS)) return "part";
      if (!exactKeys(part.counts, COUNT_KEYS)) return "part";
      const c = part.counts;
      for (const k of COUNT_KEYS) {
        if (!isSafeNonNegInt(c[k], included)) return "part";
      }
      if (c.pending + c.approved + c.revise + c.uncertain !== included) return "part";
      const reviewed = c.approved + c.revise + c.uncertain;
      if (part.reviewed !== reviewed) return "part";
      const distinct = ["approved", "revise", "uncertain"].filter(st => c[st] > 0);
      const conflict = distinct.length >= 2;
      if (typeof part.conflict !== "boolean" || part.conflict !== conflict) return "part";

      if (!Array.isArray(part.tags)) return "part";
      const seenTags = new Set();
      for (const tagEntry of part.tags) {
        if (!exactKeys(tagEntry, TAG_STAT_KEYS) ||
            !isValidSingleLine(tagEntry.tag, 1, limits.tagLength) ||
            seenTags.has(tagEntry.tag) ||
            !isSafeNonNegInt(tagEntry.count, included) || tagEntry.count < 1) {
          return "part";
        }
        seenTags.add(tagEntry.tag);
      }

      if (!Array.isArray(part.notes) || part.notes.length > included) return "part";
      for (const noteEntry of part.notes) {
        if (!exactKeys(noteEntry, NOTE_ENTRY_KEYS) ||
            !isValidSingleLine(noteEntry.reviewerTag, 1, limits.reviewerTag) ||
            !STATUSES.includes(noteEntry.status) ||
            !isValidMultiline(noteEntry.note, 1, limits.ledgerNote) ||
            !noteEntry.note.trim()) {
          return "part";
        }
      }

      if (reviewed > 0) covered = true;
      if (conflict) hasConflict = true;
      if (c.revise > 0) hasRevise = true;
      if (c.uncertain > 0) hasUncertain = true;
      if (c.approved > 0) hasApproved = true;
      if (c.pending > 0) hasPending = true;

      for (const acc of [totalsAcc, bAcc, tAcc]) {
        acc.partsTotal += included;
        acc.approved += c.approved;
        acc.revise += c.revise;
        acc.uncertain += c.uncertain;
        acc.reviewed += reviewed;
        acc.pending += c.pending;
        if (conflict) acc.conflictParts++;
      }
    }

    if (entry.covered !== covered || entry.hasConflict !== hasConflict ||
        entry.hasRevise !== hasRevise || entry.hasUncertain !== hasUncertain ||
        entry.hasApproved !== hasApproved || entry.hasPending !== hasPending) {
      return "entries";
    }

    for (const acc of [totalsAcc, bAcc, tAcc]) {
      if (covered) acc.coveredItems++;
      if (hasConflict) acc.conflictItems++;
      if (hasRevise) acc.reviseItems++;
      if (hasUncertain) acc.uncertainItems++;
    }
  }

  if (!bucketMatches(summary.totals, totalsAcc)) return "summary";
  for (const book of ["D", "S", "W"]) {
    if (!bucketMatches(summary.byBook[book], bookAccs[book])) return "summary";
  }
  for (const [idx, expected] of expectedTopics.entries()) {
    if (!bucketMatches(summary.byTopic[idx], topicAccs.get(expected.book + "::" + expected.unit))) {
      return "summary";
    }
  }

  return null;
}

export async function readLedgerSummaryFile(file, materials, signal) {
  const raw = await readStrictJsonFile(file, limits.ledgerSummaryBytes, signal);
  if (raw.error) return { error: raw.error };
  const error = validateLedgerSummaryData(raw.data, materials);
  if (error) return { error };
  if (hasDuplicateJsonKeys(raw.text, raw.data, true)) return { error: "format" };
  return { data: raw.data };
}

function validateTrialCell(cell, limit) {
  if (!exactKeys(cell, TRIAL_METRICS)) return false;
  for (const key of TRIAL_METRICS) {
    if (!isSafeNonNegInt(cell[key], limit)) return false;
  }
  if (cell.singleHit > cell.single || cell.doubleHit > cell.double) return false;
  if (cell.single + cell.double !== cell.selected) return false;
  if (cell.singleHit + cell.doubleHit + cell.miss !== cell.selected) return false;
  if (cell.selected + cell.uncertain + cell.skipped + cell.unanswered !== cell.planned) return false;
  return true;
}

function validateTrialComparison(cmp, limit) {
  if (!exactKeys(cmp, TRIAL_VERSIONS)) return false;
  for (const version of TRIAL_VERSIONS) {
    if (!exactKeys(cmp[version], TRIAL_ROUNDS)) return false;
    for (const round of TRIAL_ROUNDS) {
      if (!validateTrialCell(cmp[version][round], limit)) return false;
    }
  }
  return true;
}

function validateTrialGroup(group) {
  const sizeKeys = ["included", "duplicates", "complete", "partial"];
  if (!exactKeys(group, [...sizeKeys, "totals", "byVersion", "items"])) return false;
  for (const key of sizeKeys) {
    if (!isSafeNonNegInt(group[key], limits.files)) return false;
  }
  const { included, complete, partial, totals, byVersion, items } = group;
  if (complete + partial !== included || (group.duplicates > 0 && included === 0)) return false;
  if (!validateTrialCell(totals, 22 * included) || totals.planned !== 22 * included) return false;
  const missing = cell => cell.skipped + cell.unanswered;
  if (missing(totals) < partial || missing(totals) > 21 * partial) return false;
  if (!validateTrialComparison(byVersion, 6 * included)) return false;
  if (!exactKeys(items, TRIAL_CODES)) return false;
  for (const code of TRIAL_CODES) {
    if (!validateTrialComparison(items[code], included)) return false;
    const pair = items[code];
    for (const [a, b] of [
      [pair.original.first, pair.original.second], [pair.proposed.first, pair.proposed.second],
      [pair.original.first, pair.proposed.first], [pair.original.second, pair.proposed.second],
    ]) {
      if (a.planned + b.planned !== included || missing(a) + missing(b) > partial) return false;
    }
  }
  for (const version of TRIAL_VERSIONS) {
    for (const round of TRIAL_ROUNDS) {
      const slot = byVersion[version][round];
      if (slot.planned < 5 * included) return false;
      for (const metric of TRIAL_METRICS) {
        const sum = TRIAL_CODES.reduce((acc, code) => acc + items[code][version][round][metric], 0);
        if (slot[metric] !== sum) return false;
      }
    }
  }
  for (const metric of TRIAL_METRICS) {
    const sum = TRIAL_VERSIONS.reduce(
      (acc, v) => acc + TRIAL_ROUNDS.reduce((rAcc, r) => rAcc + byVersion[v][r][metric], 0),
      0,
    );
    if (totals[metric] !== sum) return false;
  }
  return true;
}

export function validateTrialSummaryData(data, materials) {
  if (!exactKeys(data, ["format", "schemaVersion", "materialsSha256", "files", "issues", "demo", "review"]) ||
      data.format !== TRIAL_SUMMARY_FORMAT) {
    return "format";
  }
  if (data.schemaVersion !== SCHEMA_VERSION) return "version";
  if (data.materialsSha256 !== materials.trialMaterialsSha256) return "materials";
  const { files, issues, demo, review } = data;
  if (!exactKeys(files, LEDGER_FILES_KEYS)) return "format";
  for (const key of LEDGER_FILES_KEYS) {
    if (!isSafeNonNegInt(files[key], limits.files)) return "format";
  }
  if (files.selected !== files.included + files.duplicates + files.rejected) return "format";
  if (!isPlainObject(issues)) return "format";
  const issueKeys = Object.keys(issues);
  if (!issueKeys.every(k => TRIAL_REASONS.includes(k))) return "format";
  let issueSum = 0;
  for (const k of issueKeys) {
    if (!isSafeNonNegInt(issues[k], files.rejected) || issues[k] < 1) return "format";
    issueSum += issues[k];
  }
  if (issueSum !== files.rejected) return "format";
  if (!validateTrialGroup(demo) || !validateTrialGroup(review)) return "counts";
  if (files.included !== demo.included + review.included ||
      files.duplicates !== demo.duplicates + review.duplicates) {
    return "counts";
  }
  if (files.included < 1) return "empty";
  return null;
}

export async function readTrialSummaryFile(file, materials, signal) {
  const raw = await readStrictJsonFile(file, limits.trialSummaryBytes, signal);
  if (raw.error) return { error: raw.error };
  const error = validateTrialSummaryData(raw.data, materials);
  if (error) return { error };
  if (hasDuplicateJsonKeys(raw.text, raw.data, false)) return { error: "format" };
  return { data: raw.data };
}

/**
 * @returns {{ decision: string, context: string, second: string, meaning: string, explanation: string, distractor1: string, distractor2: string, distractor3: string, note: string }}
 */
export function createEmptyDraftEntry() {
  return {
    decision: "pending",
    context: "",
    second: "",
    meaning: "",
    explanation: "",
    distractor1: "",
    distractor2: "",
    distractor3: "",
    note: "",
  };
}

/**
 * @returns {{ format: string, schemaVersion: number, materialsSha256: string, ledgerMaterialsSha256: string, drafts: Record<string, { decision: string, context: string, second: string, meaning: string, explanation: string, distractor1: string, distractor2: string, distractor3: string, note: string }> }}
 */
export function createEmptyPatchDraft(materials) {
  return {
    format: PATCH_DRAFT_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    materialsSha256: materials.materialsSha256,
    ledgerMaterialsSha256: materials.ledgerMaterialsSha256,
    drafts: {},
  };
}

export function hasDraftContent(entry) {
  if (!entry) return false;
  if (entry.decision && entry.decision !== "pending") return true;
  return DRAFT_FIELDS.some(field => typeof entry[field] === "string" && entry[field].trim().length > 0);
}

function normalizeDraftEntry(entry) {
  const out = { decision: entry.decision || "pending" };
  for (const field of DRAFT_FIELDS) {
    const raw = typeof entry[field] === "string" ? entry[field] : "";
    out[field] = field === "note" ? raw.replace(/\r/g, "").trim() : raw.trim();
  }
  return out;
}

export function validatePatchDraftData(data, materials) {
  if (!exactKeys(data, PATCH_TOP_KEYS) || data.format !== PATCH_DRAFT_FORMAT) return "format";
  if (data.schemaVersion !== SCHEMA_VERSION) return "version";
  if (data.materialsSha256 !== materials.materialsSha256 ||
      data.ledgerMaterialsSha256 !== materials.ledgerMaterialsSha256) {
    return "materials";
  }
  if (!isPlainObject(data.drafts)) return "drafts";

  const itemByCode = new Map(materials.items.map(item => [item.code, item]));
  for (const [code, entry] of Object.entries(data.drafts)) {
    const item = itemByCode.get(code);
    if (!item || !exactKeys(entry, PATCH_ENTRY_KEYS)) return "drafts";
    if (!DECISIONS.includes(entry.decision)) return "draftEntry";
    if (entry.decision === "adopt-candidate" && !item.candidate) return "draftEntry";
    for (const field of DRAFT_FIELDS) {
      const val = entry[field];
      const maxLen = FIELD_LIMITS[field];
      if (field === "note") {
        if (typeof val !== "string" || val.trim() !== val || !isValidMultiline(val, 0, maxLen)) {
          return "draftEntry";
        }
      } else if (!isValidSingleLine(val, 0, maxLen)) {
        return "draftEntry";
      }
    }
  }
  return null;
}

/**
 * @returns {{ format: string, schemaVersion: number, materialsSha256: string, ledgerMaterialsSha256: string, drafts: Record<string, { decision: string, context: string, second: string, meaning: string, explanation: string, distractor1: string, distractor2: string, distractor3: string, note: string }> }}
 */
export function canonicalizePatchDraft(data, materials) {
  /** @type {Record<string, { decision: string, context: string, second: string, meaning: string, explanation: string, distractor1: string, distractor2: string, distractor3: string, note: string }>} */
  const drafts = {};
  for (const item of materials.items) {
    const src = data.drafts[item.code];
    if (!src) continue;
    const normalized = normalizeDraftEntry(src);
    if (hasDraftContent(normalized)) drafts[item.code] = normalized;
  }
  return {
    format: PATCH_DRAFT_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    materialsSha256: materials.materialsSha256,
    ledgerMaterialsSha256: materials.ledgerMaterialsSha256,
    drafts,
  };
}

export function serializePatchDraft(data, materials) {
  const canonical = canonicalizePatchDraft(data, materials);
  const error = validatePatchDraftData(canonical, materials);
  if (error) throw new Error(error);
  return JSON.stringify(canonical, null, 2) + "\n";
}

/**
 * @returns {Promise<{ error: string, data?: undefined } | { error?: undefined, data: ReturnType<typeof canonicalizePatchDraft> }>}
 */
export async function readPatchDraftFile(file, materials, signal) {
  const raw = await readStrictJsonFile(file, limits.patchDraftBytes, signal);
  if (raw.error) return { error: raw.error };
  const error = validatePatchDraftData(raw.data, materials);
  if (error) return { error };
  if (hasDuplicateJsonKeys(raw.text, raw.data, false)) return { error: "format" };
  return { data: canonicalizePatchDraft(raw.data, materials) };
}

export function escapeCsvCell(value) {
  const text = String(value ?? "");
  const safe = FORMULA_RISK.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export const CSV_COLUMNS = [
  "code", "book", "file", "line", "word", "decision", "decisionLabel",
  "hasCandidate", "reviewFlags",
  "draftContext", "draftSecond", "draftMeaning", "draftExplanation",
  "draftDistractor1", "draftDistractor2", "draftDistractor3", "draftNote",
  "originalContext", "originalSecond", "originalMeaning", "originalExplanation",
  "originalDistractor1", "originalDistractor2", "originalDistractor3",
  "materialsSha256", "ledgerMaterialsSha256",
];

function formatReviewFlags(summaryItem) {
  if (!summaryItem) return "未载入汇总";
  const flags = [];
  if (summaryItem.hasConflict) flags.push("存在分歧");
  if (summaryItem.hasRevise) flags.push("需修订");
  if (summaryItem.hasUncertain) flags.push("存疑");
  if (!flags.length) flags.push(summaryItem.covered && !summaryItem.hasPending ? "已记录通过" : "含待审");
  return flags.join(";");
}

export function serializePatchDraftCsv(draftData, materials, ledgerSummary = null) {
  const canonical = canonicalizePatchDraft(draftData, materials);
  const error = validatePatchDraftData(canonical, materials);
  if (error) throw new Error(error);

  const lines = [CSV_COLUMNS.join(",")];
  for (const item of materials.items) {
    const entry = canonical.drafts[item.code];
    if (!entry) continue;
    const summaryItem = ledgerSummary?.items?.[item.code] ?? null;
    const row = [
      item.code,
      item.book,
      item.file,
      String(item.line),
      item.word,
      entry.decision,
      DECISION_LABELS[entry.decision],
      item.candidate ? "yes" : "no",
      formatReviewFlags(summaryItem),
      entry.context,
      entry.second,
      entry.meaning,
      entry.explanation,
      entry.distractor1,
      entry.distractor2,
      entry.distractor3,
      entry.note,
      item.context,
      item.second,
      item.meaning,
      item.explanation,
      item.distractor1,
      item.distractor2,
      item.distractor3,
      materials.materialsSha256,
      materials.ledgerMaterialsSha256,
    ];
    lines.push(row.map(escapeCsvCell).join(","));
  }
  return lines.join("\r\n") + "\r\n";
}

export function diffTokens(originalText, proposedText) {
  const aText = String(originalText ?? "");
  const bText = String(proposedText ?? "");
  if (aText === bText) return [{ type: "eq", text: aText }];
  const a = aText.match(/[A-Za-z0-9'’-]+|\s+|./gu) || [];
  const b = bText.match(/[A-Za-z0-9'’-]+|\s+|./gu) || [];
  const m = a.length;
  const n = b.length;
  const width = n + 1;
  const dp = new Int32Array((m + 1) * width);
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i * width + j] = a[i] === b[j]
        ? dp[(i + 1) * width + (j + 1)] + 1
        : Math.max(dp[(i + 1) * width + j], dp[i * width + (j + 1)]);
    }
  }
  const ops = [];
  let i = 0;
  let j = 0;
  function push(type, token) {
    const last = ops.at(-1);
    if (last && last.type === type) last.text += token;
    else ops.push({ type, text: token });
  }
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      push("eq", a[i]);
      i++;
      j++;
    } else if (dp[(i + 1) * width + j] >= dp[i * width + (j + 1)]) {
      push("del", a[i]);
      i++;
    } else {
      push("ins", b[j]);
      j++;
    }
  }
  while (i < m) push("del", a[i++]);
  while (j < n) push("ins", b[j++]);
  return ops;
}

export function normalizeCodeQuery(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/^([DSW]?)(\d)$/, (_, prefix, n) => prefix + "0" + n);
}

function isCodeLikeQuery(raw) {
  return /^(?:[DSWdsw]|[DSWdsw]\d{1,2}|\d{1,2})$/.test(raw);
}

export function isNeedsFinalItem(item, summaryItem, draftEntry) {
  const flagged = Boolean(
    item.candidate ||
    summaryItem?.hasRevise ||
    summaryItem?.hasConflict ||
    summaryItem?.hasUncertain,
  );
  return flagged && !hasDraftContent(draftEntry);
}

export function computePreviewStats(materials, ledgerSummary, draftMap) {
  const emptyStats = (label, total) => ({
    label,
    total,
    candidates: 0,
    revise: 0,
    conflict: 0,
    uncertain: 0,
    needsFinal: 0,
    drafted: 0,
  });
  const totals = emptyStats("全部三册", materials.items.length);
  const byBook = {
    D: emptyStats("D · 日常生活", 50),
    S: emptyStats("S · 学习与校园", 50),
    W: emptyStats("W · 职场沟通", 50),
  };
  for (const item of materials.items) {
    const sItem = ledgerSummary?.items?.[item.code] ?? null;
    const dEntry = draftMap?.[item.code] ?? null;
    const needsFinal = isNeedsFinalItem(item, sItem, dEntry);
    const drafted = hasDraftContent(dEntry);
    for (const bucket of [totals, byBook[item.book]]) {
      if (item.candidate) bucket.candidates++;
      if (sItem?.hasRevise) bucket.revise++;
      if (sItem?.hasConflict) bucket.conflict++;
      if (sItem?.hasUncertain) bucket.uncertain++;
      if (needsFinal) bucket.needsFinal++;
      if (drafted) bucket.drafted++;
    }
  }
  return { totals, byBook };
}

export function filterPreviewItems(materials, ledgerSummary, draftMap, filters = {}) {
  const book = filters.book || "";
  const status = filters.status || "";
  const rawQuery = String(filters.query || "").trim();
  const codeMode = rawQuery ? isCodeLikeQuery(rawQuery) : false;
  const codeQuery = codeMode ? normalizeCodeQuery(rawQuery) : "";
  const needle = rawQuery.toLowerCase();

  return materials.items.filter(item => {
    if (book && item.book !== book) return false;

    const sItem = ledgerSummary?.items?.[item.code] ?? null;
    const dEntry = draftMap?.[item.code] ?? null;

    if (status === "revise" && !sItem?.hasRevise) return false;
    if (status === "conflict" && !sItem?.hasConflict) return false;
    if (status === "candidate" && !item.candidate) return false;
    if (status === "needs-final" && !isNeedsFinalItem(item, sItem, dEntry)) return false;
    if (status === "drafted" && !hasDraftContent(dEntry)) return false;

    if (rawQuery) {
      if (codeMode) {
        if (![item.code, item.book, item.code.slice(1)].includes(codeQuery)) return false;
      } else {
        const haystacks = [
          item.code, item.word, item.meaning, item.unit, item.context, item.second,
          item.explanation, item.distractor1, item.distractor2, item.distractor3,
        ];
        if (item.candidate) {
          haystacks.push(
            item.candidate.reason,
            item.candidate.proposed.context,
            item.candidate.proposed.explanation,
            item.candidate.proposed.distractor1,
            item.candidate.proposed.distractor2,
            item.candidate.proposed.distractor3,
          );
        }
        if (sItem) {
          for (const partName of PARTS) {
            const p = sItem.parts[partName];
            for (const t of p.tags) haystacks.push(t.tag);
            for (const n of p.notes) haystacks.push(n.reviewerTag, n.note);
          }
        }
        if (dEntry) {
          for (const field of DRAFT_FIELDS) haystacks.push(dEntry[field]);
        }
        if (!haystacks.some(text => String(text || "").toLowerCase().includes(needle))) {
          return false;
        }
      }
    }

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

export function checkDraftHints(item, entry) {
  const hints = [];
  if (!entry) return hints;
  const wordRegex = new RegExp("(^|[^a-zA-Z])" + item.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?=[^a-zA-Z]|$)", "i");
  if (entry.context.trim() && !wordRegex.test(entry.context)) {
    hints.push("提示：待定原句尚未包含目标词「" + item.word + "」");
  }
  if (entry.second.trim() && !wordRegex.test(entry.second)) {
    hints.push("提示：待定第二例句尚未包含目标词「" + item.word + "」");
  }
  const effectiveMeaning = entry.meaning.trim() || item.meaning;
  const distractors = [
    entry.distractor1.trim() || item.distractor1,
    entry.distractor2.trim() || item.distractor2,
    entry.distractor3.trim() || item.distractor3,
  ];
  const normalizedSet = new Set([effectiveMeaning, ...distractors].map(s => s.normalize("NFKC").replace(/\s/gu, "")));
  if (normalizedSet.size < 4) {
    hints.push("提示：当前释义与三个干扰项存在重复");
  }
  return hints;
}

export { TRIAL_CODES };
