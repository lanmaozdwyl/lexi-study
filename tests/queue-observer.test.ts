import { strict as assert } from "node:assert";
import test from "node:test";
import { canShowQueue, countOperations, queueLabels, queueRows } from "../lib/queue-observer.ts";

const prefix = "lexi-pending-v1:fixture:";
const operation = (index: number, fields: object) => ({
  id: "c4ec029c-30be-4899-b2f6-" + String(index).padStart(12, "0"),
  at: "2025-09-12T15:14:11.000Z", timezone: "UTC", ...fields,
});
const fixtures = [
  { type: "answer", wordId: "private", choiceIndex: 0 },
  { type: "answer", wordId: "private", choiceIndex: 2 },
  { type: "word-collection", wordId: "private", field: "favorite", value: true },
  { type: "word-collection", wordId: "private", field: "familiarity", value: "known" },
  { type: "spelling-attempt", enabled: true },
  { type: "spelling-attempt", wordId: "private", outcome: "wrong", retry: false },
  { type: "study-plan", plan: {}, dailyGoal: 8 },
  { type: "preferences", activeWordbook: "private" },
  { type: "preferences", dailyGoal: 8 },
  { type: "wordbook-import", book: {} },
  { type: "wordbook-update", bookId: "private", archived: true },
  { type: "wordbook-update", bookId: "private", name: "private" },
  { type: "import", progress: {} },
].map((fields, i) => operation(i, fields));
const keys = fixtures.map(op => prefix + op.id);
const counts = countOperations(prefix, keys, key => fixtures[keys.indexOf(key)]);

test("the eight protocol types count operations, including repeat answers and settings", () => {
  assert.deepEqual(counts, { answer: 2, "word-collection": 2, "spelling-attempt": 2, "study-plan": 1,
    preferences: 2, "wordbook-import": 1, "wordbook-update": 2, import: 1 });
  const rows = queueRows(counts, fixtures.length, fixtures.length);
  assert.deepEqual(rows?.map(row => row.label), Object.values(queueLabels));
  assert.doesNotMatch(JSON.stringify(rows), /private|fixture|c4ec029c|2025|UTC/);
});

test("confirmed empty, unknown and partial categories stay distinct", () => {
  const empty = countOperations(prefix, [], () => assert.fail());
  assert.deepEqual(queueRows(empty, 0, 0), []);
  assert.equal(queueRows(null, 0, 0), null);
  const single = countOperations(prefix, [keys[0]], () => fixtures[0]);
  assert.deepEqual(queueRows(single, 1, 1), [{ label: "选择题作答", count: 1 }]);
});

test("an invalid or unrelated key cannot cause a read of its value", () => {
  for (const bad of ["", prefix, prefix + "bad", "other:" + keys[0], keys[0] + ":more"]) {
    let reads = 0;
    assert.equal(countOperations(prefix, [bad], () => { reads++; }), null);
    assert.equal(reads, 0);
  }
  assert.equal(countOperations(prefix, [keys[0], keys[0]], () => fixtures[0]), null);
});

test("key disagreement, unreadable entries, bad headers and unrecognized types mask all rows", () => {
  for (const changes of [{ id: fixtures[0].id }, { type: "new" }, { type: "constructor" },
    { type: "__proto__" }, { type: ["answer"] }, { timezone: "unknown" }, { at: "invalid" },
    { at: "2000-01-01T00:00:00.000Z" }, { at: "2999-01-01T00:00:00.000Z" }]) {
    assert.equal(countOperations(prefix, keys.slice(0, 2), key => key === keys[0] ? fixtures[0] :
      { ...fixtures[1], ...changes }), null);
  }
  for (const bad of [null, [], false, undefined, operation(0, { type: "answer" })]) {
    assert.equal(countOperations(prefix, [keys[0]], () => bad), null);
  }
  assert.equal(countOperations(prefix, keys, () => JSON.parse("{")), null);
  assert.equal(countOperations(prefix, keys, () => { throw new DOMException("denied", "SecurityError"); }), null);
});

test("no payload getter is consulted even for imported books and progress", () => {
  const protectedFields = fixtures.map(op => new Proxy(op, {
    get(target, prop, receiver) {
      if (!["id", "type", "at", "timezone"].includes(String(prop))) throw Error("unexpected payload read");
      return Reflect.get(target, prop, receiver);
    },
  }));
  assert.ok(counts);
  assert.deepEqual(countOperations(prefix, keys, key => protectedFields[keys.indexOf(key)]), counts);
});

test("memory, key total and category sum must agree in both directions", () => {
  assert.ok(counts);
  const n = fixtures.length;
  for (const mismatch of [n - 1, n + 1, 0, -1, n + 0.1, NaN, Infinity]) {
    assert.equal(queueRows(counts, n, mismatch), null);
    assert.equal(queueRows(counts, mismatch, mismatch), null);
  }
  for (const invalid of [-1, NaN, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(queueRows({ ...counts, answer: invalid }, n, n), null);
  }
});

test("an unresolved account, in-flight receipt or reconnect cannot advertise stale details", () => {
  for (const phase of ["guest", "expired", "loading", "syncing"] as const) {
    assert.equal(canShowQueue(phase, 0, true), false);
    assert.equal(canShowQueue(phase, 2, false), false);
  }
  for (const phase of ["offline", "ready"] as const) {
    assert.equal(canShowQueue(phase, 2, true), false);
    assert.equal(canShowQueue(phase, 2, null), false);
    assert.equal(canShowQueue(phase, 2, false), true);
    assert.equal(canShowQueue(phase, 0, true), true);
  }
});
