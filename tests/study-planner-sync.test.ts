import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test, { type TestContext } from "node:test";
import { accountProgressSnapshot, flushSync, queueLocalImport, refreshAndSync, requestAccountExport } from "../lib/account-sync.ts";
import { applyOperations, createAccount, openDatabase, readServerProgress } from "../lib/server/database.ts";
import { validateOperations } from "../lib/server/validation.ts";
import { officialAnswerIndex } from "../lib/official-catalog.ts";
import { applySpelling, spellingTotals } from "../lib/spelling-progress.ts";
import { createProgress, normalizeProgress } from "../lib/study-engine.ts";
import { defaultPlan } from "../lib/study-planner.ts";
import { recordSpelling, saveStudyPlan } from "../lib/study-progress.ts";
import { applyPending, mergeProgress } from "../lib/sync-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";
import { updateCollection } from "../lib/word-collection-client.ts";
import { operationPrefix } from "../public/offline-store.js";

const user = { id: "one", username: "one", displayName: "练习" };
const other = { id: "two", username: "two", displayName: "练习" };
const base = (second: number) => ({ id: randomUUID(), timezone: "UTC", at: new Date(Date.UTC(2026, 1, 1, 1, 0, second)).toISOString() });
const plan = { ...defaultPlan, order: "new-first" as const, strategy: "priority" as const, newLimit: 2, reviewLimit: 1 };
const settings = () => ({ ...base(1), type: "study-plan", plan, dailyGoal: 4 });
const enable = () => ({ ...base(2), type: "spelling-attempt", enabled: true });
const attempt = (outcome = "correct") => ({ ...base(3), type: "spelling-attempt", wordId: "dict-allocate", outcome, retry: false });

function setup() {
  const db = openDatabase(":memory:");
  createAccount(db, user, "unused");
  createAccount(db, other, "unused");
  return db;
}

test("late plan, old preferences and two devices keep goal, plan, book and spelling independent", t => {
  const db = setup();
  t.after(() => db.close());
  const seed = [{ ...base(0), type: "answer", wordId: "dict-retain", choiceIndex: (officialAnswerIndex("dict-retain") + 1) % 4 }, settings(), enable(), attempt("wrong")];
  const initial = validateOperations(seed);
  const first = applyOperations(db, user, initial);
  assert.deepEqual(first.progress, applyPending(createProgress(), initial));
  const correction = { ...attempt("corrected"), ...base(4) };
  const recent = { ...settings(), ...base(6), plan: defaultPlan, dailyGoal: 6 };
  const second = validateOperations([recent, correction, { ...base(8), type: "preferences", activeWordbook: "official-cet6", dailyGoal: 12 }]);
  applyOperations(db, user, second);
  const old = { ...settings(), ...base(5) };
  const latest = applyOperations(db, user, validateOperations([old, correction, ...seed, attempt()]));
  assert.equal(latest.progress.dailyGoal, 12);
  assert.equal(latest.progress.activeWordbook, "official-cet6");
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
  assert.equal(result.progress.spelling?.words["dict-allocate"].first.correct, 1);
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

function mockBrowser(t: TestContext) {
  const entries = new Map<string, string>();
  const storage = { denied: false };
  const localStorage = {
    get length() { return entries.size; },
    key: (index: number) => [...entries.keys()][index] ?? null,
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => { if (storage.denied) throw new Error("storage unavailable"); entries.set(key, value); },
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
  return { storage, navigator, entries };
}

test("offline client, lost commit response, retry, owner check and JSON export share one queue", async t => {
  const db = setup();
  t.after(() => db.close());
  const { storage, navigator, entries } = mockBrowser(t);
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
  recordSpelling({ wordId: "dict-allocate", retry: false, outcome: "wrong" }, user.id);
  await flushSync();
  assert.equal([...entries.keys()].filter(k => k.startsWith(operationPrefix(user.id))).length, 3);
  assert.equal(updateCollection(other.id, { wordId: "dict-allocate", field: "favorite", value: true }), false);
  assert.equal(updateCollection(user.id, { wordId: "dict-allocate", field: "favorite", value: true }), true);
  storage.denied = true;
  assert.equal(updateCollection(user.id, { wordId: "dict-allocate", field: "familiarity", value: "unknown" }), true);
  recordSpelling({ wordId: "dict-allocate", retry: false, outcome: "corrected" }, user.id);
  await flushSync();
  storage.denied = false;
  const offline = JSON.parse(accountProgressSnapshot()!);
  assert.equal(offline.spelling.words["dict-allocate"].first.corrected, 1);
  assert.equal(offline.wordCollection["dict-allocate"].favorite.value, true);
  assert.equal(offline.wordCollection["dict-allocate"].familiarity.value, "unknown");
  assert.equal(offline.studyPlan.reviewLimit, 1);
  assert.equal(saved().revision, 0);
  await assert.rejects(requestAccountExport(user.id), /离线/);
  navigator.onLine = true;
  await refreshAndSync();
  assert.equal(saved().revision, 6);
  loseReply = false;
  const copy = await requestAccountExport(user.id);
  assert.deepEqual(batches[0], batches[1]);
  assert.deepEqual(copy.progress, offline);
  assert.deepEqual(copy.progress, saved().progress);
  assert.deepEqual(JSON.parse(accountProgressSnapshot()!), offline);
  assert.equal(copy.revision, 6);
  assert.equal([...entries.keys()].filter(k => k.startsWith(operationPrefix(user.id))).length, 0);
});

test("guest import splits 500 words with spelling without changing the server request limit", async t => {
  const db = setup();
  t.after(() => db.close());
  mockBrowser(t);
  const sizes: number[] = [];
  const saved = () => readServerProgress(db, other);
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    if (url === "/api/account") return Response.json(saved());
    const body = String(options.body);
    sizes.push(Buffer.byteLength(body));
    const ops = validateOperations(JSON.parse(body).operations, Date.now(), saved().progress);
    return Response.json(applyOperations(db, other, ops));
  });
  await refreshAndSync();
  const at = base(1).at;
  let p = applySpelling(createProgress(), { enabled: true }, at);
  p.activity["2026-02-01"] = [];
  p.customBooks = [];
  for (let book = 0; book < 5; book++) {
    const rows = Array.from({ length: 100 }, (_, i) => {
      const word = "term" + String.fromCharCode(97 + book, 97 + Math.floor(i / 10), 97 + i % 10);
      return [word, "释义" + i, "Example " + word + "."].join(",");
    });
    const preview = previewWordbook(["word,meaning,context", ...rows].join("\n"));
    assert.deepEqual(preview.issues, []);
    const imported = makeImportedBook("测试" + book, "容量测试", preview.words, at);
    p.customBooks!.push(imported);
    for (const wordId of imported.wordIds) {
      p.words[wordId] = { attempts: 1, correct: 1, mistaken: false, lastAnsweredAt: at, dueAt: at, stage: 1 };
      p.activity["2026-02-01"].push(wordId);
      p = applySpelling(p, { wordId, outcome: "correct", retry: false }, at);
    }
  }
  p.studyPlan = { ...plan, updatedAt: at };
  p.wordCollection = Object.fromEntries(Object.keys(p.words).map(id => [id, {
    favorite: { value: true, at }, familiarity: { value: "unknown", at },
  }]));
  for (let day = 10; day <= 16; day++) p.activity["2026-02-" + day] = Object.keys(p.words);
  assert.ok(Buffer.byteLength(JSON.stringify({ ...p, customBooks: undefined })) > 500_000);
  assert.equal(queueLocalImport(p), true);
  await flushSync();
  assert.ok(sizes.length >= 2 && sizes.every(size => size <= 256_000));
  assert.equal(saved().progress.customBooks?.length, 5);
  assert.deepEqual(saved().progress.wordCollection, p.wordCollection);
  assert.deepEqual(saved().progress.studyPlan, p.studyPlan);
  assert.deepEqual(saved().progress.activity, p.activity);
  assert.deepEqual(saved().progress.words, p.words);
  assert.equal(spellingTotals(saved().progress.spelling).attempts, 500);
  assert.equal(Object.keys(saved().progress.words).length, 500);
  assert.equal(saved().progress.activity["2026-02-01"].length, 500);
  assert.deepEqual(JSON.parse(accountProgressSnapshot()!), saved().progress);
});

test("server screens future guest timestamps, slow device reads accepted dates without resetting them", () => {
  const future = new Date(Date.now() + 60 * 60_000).toISOString();
  const imported = applySpelling({ ...createProgress(), studyPlan: { ...plan, updatedAt: future } }, { enabled: true }, future);
  assert.deepEqual(normalizeProgress(imported), imported);
  const [safe] = validateOperations([{ ...base(0), type: "import", progress: imported }]);
  assert.ok(safe.type === "import");
  assert.deepEqual(safe.progress, createProgress());
});

test("0.8 activity, independent 0.9 operations, replay and opt-out survive a stale guest import", t => {
  const db = setup();
  t.after(() => db.close());
  const submit = (raw: unknown[]) => applyOperations(db, user,
    validateOperations(raw, Date.now(), readServerProgress(db, user).progress));
  const legacy = submit([{ ...base(0), type: "answer", wordId: "dict-allocate", choiceIndex: (officialAnswerIndex("dict-allocate") + 1) % 4 }]).progress;
  const favorite = { ...base(1), type: "word-collection", wordId: "dict-allocate", field: "favorite", value: true };
  const rating = { ...favorite, ...base(2), field: "familiarity", value: "unsure" };
  const marked = submit([favorite, rating]).progress;
  const planned = submit([settings(), enable(), attempt("wrong")]).progress;
  assert.deepEqual(planned.wordCollection, marked.wordCollection);
  const removal = { ...favorite, ...base(5), value: false };
  const removed = submit([removal]).progress;
  assert.deepEqual(removed.studyPlan, planned.studyPlan);
  assert.deepEqual(removed.spelling, planned.spelling);
  const mix = [
    { ...base(6), type: "spelling-attempt", enabled: false },
    { ...base(7), type: "import", progress: marked },
    { ...base(8), type: "import", progress: legacy },
    { ...base(9), type: "preferences", dailyGoal: 11 },
    { ...favorite, ...base(3) },
  ];
  const first = submit(mix);
  assert.deepEqual(submit(mix), first);
  assert.deepEqual(first.progress, applyPending(removed, validateOperations(mix)));
  assert.deepEqual(first.progress.words, legacy.words);
  assert.deepEqual(first.progress.activity, legacy.activity);
  assert.equal(first.progress.wordCollection?.["dict-allocate"].favorite?.value, false);
  assert.equal(first.progress.wordCollection?.["dict-allocate"].familiarity?.value, "unsure");
  assert.equal(first.progress.spelling?.enabled, false);
  assert.equal(first.progress.spelling?.words["dict-allocate"].first.wrong, 1);
  assert.deepEqual(first.progress.studyPlan, planned.studyPlan);
  assert.equal(first.progress.dailyGoal, 11);
  assert.deepEqual(readServerProgress(db, other).progress, createProgress());
});
