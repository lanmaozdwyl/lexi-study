// Only validated, fixed labels and integer counts may enter the report.
export const limits = { files: 200, each: 128 * 1024, total: 8 * 1024 * 1024 };

const header = ["format", "schemaVersion", "materialsSha256", "mode", "seed", "includeNotes", "counts", "responses"];
const columns = ["order", "code", "version", "round", "options", "status", "selectedAnswers", "targetIncluded"];
const notes = { guess: 100, clue: 180, opinion: 400 };
const withNotes = [...columns, ...Object.keys(notes)];
const categories = ["single", "double", "uncertain", "skipped", "unanswered"];

function exactKeys(value, keys) {
  return value !== null && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

function categoryOf(row, meaning) {
  const { selectedAnswers: answers, options, status, targetIncluded } = row;
  if (!Array.isArray(answers)) return null;
  if (status === "answered") {
    if (answers.length < 1 || answers.length > 2 || new Set(answers).size !== answers.length ||
        !answers.every(value => options.includes(value)) || targetIncluded !== answers.includes(meaning)) return null;
    return answers.length === 1 ? "single" : "double";
  }
  if (answers.length || targetIncluded !== null) return null;
  if (status === "cannot-judge") return "uncertain";
  return status === "skipped" || status === "unanswered" ? status : null;
}

function validate(data, materials, createPlan) {
  if (!exactKeys(data, header) || data.format !== "lexi-content-trial-results") return "format";
  if (data.schemaVersion !== 1) return "version";
  if (data.materialsSha256 !== materials.materialsSha256) return "materials";
  if (!["demo", "review"].includes(data.mode) || typeof data.includeNotes !== "boolean" ||
      !Number.isInteger(data.seed) || data.seed < 0 || data.seed > 0xffffffff) return "format";
  if (!Array.isArray(data.responses) || data.responses.length !== 22) return "plan";

  // Replay the exporter's own schedule, including both versions and all four option positions.
  const plan = createPlan(data.seed, materials);
  const counts = { single: 0, double: 0, uncertain: 0, skipped: 0, unanswered: 0 };
  for (const [index, item] of plan.entries()) {
    const row = data.responses[index];
    if (!exactKeys(row, data.includeNotes ? withNotes : columns)) return "format";
    if (data.includeNotes && Object.entries(notes).some(([key, max]) =>
      typeof row[key] !== "string" || row[key].length > max)) return "format";
    if (row.order !== index + 1 || row.code !== item.code || row.version !== item.version ||
        row.round !== item.round) return "plan";
    if (!Array.isArray(row.options) || row.options.length !== 4 ||
        !item.options.every((value, i) => row.options[i] === value)) return "options";
    const category = categoryOf(row, item.draft.meaning);
    if (!category) return "answer";
    counts[category]++;
  }
  if (!exactKeys(data.counts, categories) ||
      categories.some(key => data.counts[key] !== counts[key])) return "counts";
  // The source requires at least one choice or "cannot judge" before revealing.
  if (!counts.single && !counts.double && !counts.uncertain) return "empty";
  return null;
}

async function readResult(file, materials, createPlan) {
  if (file.size > limits.each) return { error: "size" };
  let bytes;
  try {
    bytes = await file.arrayBuffer();
    if (bytes.byteLength !== file.size) return { error: "read" };
  } catch {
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
  const error = validate(data, materials, createPlan);
  if (error) return { error };

  // JSON.parse keeps the last duplicate key. A valid record has exactly this
  // many members. Count colons outside JSON strings to reject ambiguous input.
  const keys = data.includeNotes ? withNotes : columns;
  const members = header.length + categories.length + data.responses.length * keys.length;
  if (text.replace(/"(?:[^"\\]|\\.)*"/g, "").split(":").length - 1 !== members) return { error: "format" };

  // Include every field (even optional notes). Ignore whitespace and object key
  // order only. The digest never leaves this batch and is not an identity.
  const canonical = JSON.stringify(data, [...header, ...categories, ...keys]);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical));
  return { data, key: new Uint8Array(hash).join(".") };
}

function cell() {
  return {
    planned: 0, selected: 0, single: 0, double: 0,
    singleHit: 0, doubleHit: 0, miss: 0, uncertain: 0, skipped: 0, unanswered: 0,
  };
}

function comparison() {
  return {
    original: { first: cell(), second: cell() },
    proposed: { first: cell(), second: cell() },
  };
}

function group(pairs) {
  return {
    included: 0, duplicates: 0, complete: 0, partial: 0, totals: cell(), byVersion: comparison(),
    items: Object.fromEntries(pairs.map(({ code }) => [code, comparison()])),
  };
}

function count(target, row) {
  target.planned++;
  if (row.status === "answered") {
    const kind = row.selectedAnswers.length === 1 ? "single" : "double";
    target.selected++;
    target[kind]++;
    target[row.targetIncluded ? kind + "Hit" : "miss"]++;
  } else {
    target[row.status === "cannot-judge" ? "uncertain" : row.status]++;
  }
}

function include(group, data) {
  group.included++;
  if (data.counts.skipped || data.counts.unanswered) group.partial++;
  else group.complete++;
  for (const row of data.responses) {
    const round = row.round === 1 ? "first" : "second";
    count(group.totals, row);
    count(group.byVersion[row.version][round], row);
    count(group.items[row.code][row.version][round], row);
  }
}

// Process sequentially so file contents can be discarded after each result.
// Oversized batches fail before the first read. Other errors reject one file.
export async function summarizeBatch(files, materials, createPlan, signal) {
  if (files.length > limits.files) throw new RangeError("files");
  let bytes = 0;
  for (const file of files) {
    bytes += file.size;
    if (bytes > limits.total) throw new RangeError("total");
  }
  const report = {
    format: "lexi-trial-summary", schemaVersion: 1, materialsSha256: materials.materialsSha256,
    files: { selected: files.length, included: 0, duplicates: 0, rejected: 0 }, issues: {},
    demo: group(materials.pairs), review: group(materials.pairs),
  };
  const seen = new Set();
  for (const file of files) {
    signal?.throwIfAborted();
    const { error, data, key } = await readResult(file, materials, createPlan);
    signal?.throwIfAborted();
    if (error) {
      report.files.rejected++;
      report.issues[error] = (report.issues[error] || 0) + 1;
    } else if (seen.has(key)) {
      report.files.duplicates++;
      report[data.mode].duplicates++;
    } else {
      seen.add(key);
      report.files.included++;
      include(report[data.mode], data);
    }
  }
  return report;
}
