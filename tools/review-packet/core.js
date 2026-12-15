// Fixed contract of the v1 exporter. Only return counts needed for the paper checklist.
export const maxBytes = 128 * 1024;
export const digest = "c140de2025624ba22783cf17955b204f89a90b850b5792cb1d1e1839d639b32e";
export const codes = ["D05", "D09", "D13", "D16", "D30", "D36", "D38", "D43", "D49", "S23", "S41"];
const versions = ["original", "proposed"];
const rounds = ["first", "second"];
const metrics = ["planned", "selected", "single", "double", "singleHit", "doubleHit",
  "miss", "uncertain", "skipped", "unanswered"];
const reasons = ["size", "read", "encoding", "json", "format", "version", "materials",
  "plan", "options", "answer", "counts", "empty"];

function check(condition, error = "counts") {
  if (!condition) throw new Error(error);
}

function record(value) {
  check(value !== null && typeof value === "object" && !Array.isArray(value), "format");
}

function fields(value, keys) {
  record(value);
  check(Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key)), "format");
}

function counts(value, keys, limit) {
  for (const key of keys) {
    check(Number.isSafeInteger(value[key]) && value[key] >= 0 && value[key] <= limit);
  }
}

function cell(value, limit) {
  fields(value, metrics);
  counts(value, metrics, limit);
  check(value.singleHit <= value.single && value.doubleHit <= value.double);
  check(value.single + value.double === value.selected);
  check(value.singleHit + value.doubleHit + value.miss === value.selected);
  check(value.selected + value.uncertain + value.skipped + value.unanswered === value.planned);
}

function comparison(value, limit) {
  fields(value, versions);
  for (const version of versions) {
    fields(value[version], rounds);
    for (const round of rounds) cell(value[version][round], limit);
  }
}

function verifySum(total, parts) {
  for (const key of metrics) check(total[key] === parts.reduce((n, part) => n + part[key], 0));
}

const missing = value => value.skipped + value.unanswered;

function verifyGroup(group) {
  const sizeKeys = ["included", "duplicates", "complete", "partial"];
  fields(group, [...sizeKeys, "totals", "byVersion", "items"]);
  counts(group, sizeKeys, 200);
  const { included, complete, partial, totals, byVersion, items } = group;
  check(complete + partial === included && (!group.duplicates || included > 0));
  cell(totals, 22 * included);
  check(totals.planned === 22 * included);
  // A partial export has a gap but still needs a selection or a cannot-judge response.
  check(missing(totals) >= partial && missing(totals) <= 21 * partial);
  comparison(byVersion, 6 * included);
  fields(items, codes);
  for (const code of codes) {
    const pair = items[code];
    comparison(pair, included);
    // Every file schedules each version once and switches versions at the second encounter.
    for (const [a, b] of [
      [pair.original.first, pair.original.second], [pair.proposed.first, pair.proposed.second],
      [pair.original.first, pair.proposed.first], [pair.original.second, pair.proposed.second],
    ]) {
      check(a.planned + b.planned === included && missing(a) + missing(b) <= partial);
    }
  }
  // A file assigned original first also has proposed second for that code.
  // Gaps in either slot require a partial file with that same assignment.
  for (const [first, second] of [["original", "proposed"], ["proposed", "original"]]) {
    const required = codes.reduce((sum, code) => {
      const a = items[code][first].first;
      const b = items[code][second].second;
      return sum + Math.max(missing(a), missing(b), a.planned - complete);
    }, 0);
    const planned = byVersion[first].first.planned;
    check(required <= 6 * partial && planned - required >= 5 * complete);
  }
  const cells = [];
  for (const version of versions) {
    for (const round of rounds) {
      const slot = byVersion[version][round];
      verifySum(slot, codes.map(code => items[code][version][round]));
      // The old scheduler assigns 5 or 6 items per version per round in every file.
      check(slot.planned >= 5 * included);
      cells.push(slot);
    }
  }
  verifySum(totals, cells);
}

function verifyReport(report) {
  fields(report, ["format", "schemaVersion", "materialsSha256", "files", "issues", "demo", "review"]);
  check(report.format === "lexi-trial-summary", "format");
  check(report.schemaVersion === 1, "version");
  check(report.materialsSha256 === digest, "materials");
  const { files, issues, demo, review } = report;
  const fileKeys = ["selected", "included", "duplicates", "rejected"];
  fields(files, fileKeys);
  counts(files, fileKeys, 200);
  check(files.selected === files.included + files.duplicates + files.rejected);
  record(issues);
  const keys = Object.keys(issues);
  check(keys.every(key => reasons.includes(key)), "format");
  counts(issues, keys, files.rejected);
  check(keys.every(key => issues[key] > 0) && keys.reduce((sum, key) => sum + issues[key], 0) === files.rejected);
  // At 64 oversized inputs the upstream 8 MiB batch cap would prevent any export.
  check((issues.size ?? 0) < 64);
  verifyGroup(demo);
  verifyGroup(review);
  check(files.included === demo.included + review.included && files.duplicates === demo.duplicates + review.duplicates);
  check(files.included > 0, "empty");
}

export async function readSummary(file, signal) {
  check(file.size > 0, "empty");
  check(file.size <= maxBytes, "size");
  signal?.throwIfAborted();
  const bytes = await file.arrayBuffer().catch(() => { throw new Error("read"); });
  signal?.throwIfAborted();
  check(bytes.byteLength === file.size, "read");
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("encoding");
  }
  let report;
  try {
    report = JSON.parse(text);
  } catch {
    throw new Error("json");
  }
  verifyReport(report);
  // After validation no accepted string contains a colon. Detect duplicate keys
  // lost by JSON.parse, and reject rounded fractions or exponential spellings.
  const structure = text.replace(/"(?:[^"\\]|\\.)*"/g, "");
  check(!/[^{}:,\s0-9]/.test(structure) &&
    structure.split(":").length === JSON.stringify(report).split(":").length, "format");

  const { included, complete, partial, items } = report.review;
  return { included, complete, partial, demoCount: report.demo.included, items };
}
