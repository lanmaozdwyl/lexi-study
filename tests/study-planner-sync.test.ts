import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { accountProgressSnapshot, flushSync, refreshAndSync, requestAccountExport } from "../lib/account-sync.ts";
import { applyOperations, createAccount, openDatabase, readServerProgress } from "../lib/server/database.ts";
import { validateOperations } from "../lib/server/validation.ts";
import { spellingTotals } from "../lib/spelling-progress.ts";
import { createProgress, normalizeProgress } from "../lib/study-engine.ts";
import { defaultPlan } from "../lib/study-planner.ts";
import { recordSpelling, saveStudyPlan } from "../lib/study-progress.ts";
import { applyPending, mergeProgress } from "../lib/sync-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";
import { operationPrefix } from "../public/offline-store.js";

const user = { id: "one", username: "one", displayName: "练习" };
const other = { id: "two", username: "two", displayName: "练习" };
const base = (second: number) => ({ id: randomUUID(), timezone: "UTC", at: new Date(Date.UTC(2026, 1, 1, 1, 0, second)).toISOString() });
const plan = { ...defaultPlan, order: "new-first" as const, strategy: "priority" as const, newLimit: 2, reviewLimit: 1 };
const settings = () => ({ ...base(1), type: "study-plan", plan, dailyGoal: 4 });
const enable = () => ({ ...base(2), type: "spelling-attempt", enabled: true });
const attempt = (outcome = "correct") => ({ ...base(3), type: "spelling-attempt", wordId: "allocate", outcome, retry: false });

function setup() {
  const db = openDatabase(":memory:");
  createAccount(db, user, "unused");
  createAccount(db, other, "unused");
  return db;
}

test("late plan, old preferences and two devices keep goal, plan, book and spelling independent", t => {
  const db = setup();
  t.after(() => db.close());
  const seed = [{ ...base(0), type: "answer", wordId: "retain", choiceIndex: 0 }, settings(), enable(), attempt("wrong")];
  const initial = validateOperations(seed);
  const first = applyOperations(db, user, initial);
  assert.deepEqual(first.progress, applyPending(createProgress(), initial));
  const correction = { ...attempt("corrected"), ...base(4) };
  const recent = { ...settings(), ...base(6), plan: defaultPlan, dailyGoal: 6 };
  const second = validateOperations([recent, correction, { ...base(8), type: "preferences", activeWordbook: "cet6", dailyGoal: 12 }]);
  applyOperations(db, user, second);
  const old = { ...settings(), ...base(5) };
  const latest = applyOperations(db, user, validateOperations([old, correction, ...seed, attempt()]));
  assert.equal(latest.progress.dailyGoal, 12);
  assert.equal(latest.progress.activeWordbook, "cet6");
  assert.deepEqual(latest.progress.studyPlan, { ...defaultPlan, updatedAt: recent.at });
  assert.equal(latest.revision, 9);
  const totals = spellingTotals(latest.progress.spelling);
  assert.equal(totals.attempts, 2);
  assert.equal(totals.first.corrected, 1);
  assert.equal(totals.accuracy, 50);
  assert.deepEqual(latest.progress.words, first.progress.words);
  assert.deepEqual(latest.progress.activity, first.progress.activity);
  assert.deepEqual(readServerProgress(db, other).progress, createProgress());
  assert.deepEqual(mergeProgress(latest.progress, first.progress), latest.progress);
});

test("validate settings, word access and outcome whitelist, with no raw spelling in any stored payload", t => {
  const db = setup();
  t.after(() => db.close());
  for (const bad of [{ newLimit: -1 }, { newLimit: 101 }, { reviewLimit: 0 }, { reviewLimit: 1.5 }, { reviewLimit: "1" }, { strategy: "other" }, { order: false }]) {
    assert.throws(() => validateOperations([{ ...settings(), plan: { ...plan, ...bad } }]));
  }
  for (const bad of [{ dailyGoal: 0 }, { dailyGoal: 101 }, { dailyGoal: 0.5 }, { plan: null }]) assert.throws(() => validateOperations([{ ...settings(), ...bad }]));
  for (const bad of [{ wordId: "missing" }, { retry: 0 }, { outcome: "arbitrary-text" }, { enabled: true }]) {
    assert.throws(() => validateOperations([{ ...attempt(), ...bad }]));
  }
  const injected = [settings(), enable(), attempt()].map(op => ({ ...op, rawInput: "private-example" }));
  const result = applyOperations(db, user, validateOperations(injected));
  const payloads = db.prepare("SELECT payload FROM operations").all();
  assert.doesNotMatch(JSON.stringify([result, payloads]), /rawInput|private-example/);
  assert.equal(result.progress.spelling?.words.allocate.first.correct, 1);
  assert.deepEqual(result.progress.words, {});
});

test("custom spelling history survives archive, retries, guest normalization and old imports", t => {
  const db = setup();
  t.after(() => db.close());
  const book = makeImportedBook("回归", "模板", previewWordbook(readFileSync(new URL("../public/templates/wordbook-template.csv", import.meta.url), "utf8")).words, base(0).at);
  const op = { ...attempt("wrong"), wordId: book.wordIds[0] };
  const batch = [{ ...base(0), type: "wordbook-import", book }, settings(), enable(), op];
  const first = applyOperations(db, user, validateOperations(batch));
  const archived = applyOperations(db, user, validateOperations([{ ...base(5), type: "wordbook-update", bookId: book.id, archived: true }], Date.now(), first.progress));
  assert.throws(() => validateOperations([op], Date.now(), readServerProgress(db, other).progress));
  const later = validateOperations([op, { ...op, ...base(4), outcome: "corrected" }, { ...base(6), type: "import", progress: createProgress() }], Date.now(), archived.progress);
  const saved = applyOperations(db, user, later);
  assert.equal(saved.progress.spelling?.words[op.wordId].first.wrong, 1);
  assert.equal(saved.progress.spelling?.words[op.wordId].first.corrected, 1);
  assert.deepEqual(saved.progress.studyPlan, first.progress.studyPlan);
  assert.equal(saved.progress.bookMetadata?.[book.id].archived, true);
  const guest = normalizeProgress(saved.progress);
  const imported = mergeProgress(createProgress(), guest);
  assert.equal(imported.dailyGoal, 4);
  assert.deepEqual(imported.studyPlan, guest.studyPlan);
  assert.deepEqual(mergeProgress(imported, guest), imported);
});

test("offline client, lost commit response, retry, owner check and JSON export share one queue", async t => {
  const db = setup();
  t.after(() => db.close());
  const entries = new Map<string, string>();
  let denied = false;
  const localStorage = {
    get length() { return entries.size; },
    key: (index: number) => [...entries.keys()][index] ?? null,
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => { if (denied) throw new Error("storage unavailable"); entries.set(key, value); },
    removeItem: (key: string) => { entries.delete(key); },
  };
  const window = Object.assign(new EventTarget(), { localStorage });
  const navigator = { onLine: true };
  for (const [name, value] of Object.entries({ localStorage, window, navigator })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  const saved = () => readServerProgress(db, user);
  const batches: string[][] = [];
  let loseReply = true;
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    if (!navigator.onLine) throw new Error("offline");
    if (url === "/api/account") return Response.json(saved());
    if (url === "/api/progress") {
      const body = JSON.parse(String(options.body));
      assert.equal(body.accountId, user.id);
      const result = applyOperations(db, user, validateOperations(body.operations, Date.now(), saved().progress));
      batches.push(result.acknowledged);
      if (loseReply) throw new Error("lost reply");
      return Response.json(result);
    }
    assert.equal(url, "/api/account/export");
    return Response.json({ schemaVersion: 1, exportedAt: new Date().toISOString(), ...saved() });
  });
  await refreshAndSync();
  navigator.onLine = false;
  assert.throws(() => saveStudyPlan(plan, 10, other.id));
  assert.equal(recordSpelling({ enabled: true }, other.id), false);
  saveStudyPlan(plan, 10, user.id);
  recordSpelling({ enabled: true }, user.id);
  recordSpelling({ wordId: "allocate", retry: false, outcome: "wrong" }, user.id);
  await flushSync();
  assert.equal([...entries.keys()].filter(k => k.startsWith(operationPrefix(user.id))).length, 3);
  denied = true;
  recordSpelling({ wordId: "allocate", retry: false, outcome: "corrected" }, user.id);
  await flushSync();
  denied = false;
  const offline = JSON.parse(accountProgressSnapshot()!);
  assert.equal(offline.spelling.words.allocate.first.corrected, 1);
  assert.equal(saved().revision, 0);
  await assert.rejects(requestAccountExport(user.id), /离线/);
  navigator.onLine = true;
  await refreshAndSync();
  assert.equal(saved().revision, 4);
  loseReply = false;
  const copy = await requestAccountExport(user.id);
  assert.deepEqual(batches[0], batches[1]);
  assert.deepEqual(copy.progress, offline);
  assert.deepEqual(copy.progress, saved().progress);
  assert.deepEqual(JSON.parse(accountProgressSnapshot()!), offline);
  assert.equal(copy.revision, 4);
  assert.equal([...entries.keys()].filter(k => k.startsWith(operationPrefix(user.id))).length, 0);
});
