import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { OFFICIAL_BOOKS, officialAnswerIndex } from "../lib/official-catalog.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { createProgress } from "../lib/study-engine.ts";
import { validateOperations } from "../lib/server/validation.ts";
import { applyPending } from "../lib/sync-engine.ts";
import { ACCESS_KEY, ACTIVE_KEY, BOOK_PREFIX, CACHE_PREFIX, offlineOwner, offlineBooks, operationPrefix,
  prepareBook, removeBook, saveChoice, pendingCount, reconnect } from "../public/offline-store.js";

const originalFetch = globalThis.fetch;
const entries = new Map<string, string>();
let denied = "";
const mockStorage = {
  get length() { return entries.size; },
  key: (index: number) => [...entries.keys()][index] ?? null,
  setItem(key: string, value: string) {
    if (denied && key.startsWith(denied)) throw new DOMException("Storage full", "QuotaExceededError");
    entries.set(key, value);
  },
  getItem: (key: string) => entries.get(key) ?? null,
  removeItem: (key: string) => entries.delete(key),
};
const meta = OFFICIAL_BOOKS.find((b) => b.id === "official-cet4")!;
const sampleWords = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet4.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 8);
const sampleBookId = meta.id;
const rightChoice = officialAnswerIndex(sampleWords[0].id);

const account = (id: string) => ({ account: { id }, progress: createProgress(), revision: 0 });
function login(id: string) {
  localStorage.setItem(ACTIVE_KEY, id);
  localStorage.setItem(ACCESS_KEY, id);
  localStorage.setItem(CACHE_PREFIX + id, JSON.stringify(account(id)));
}
function prepare() { prepareBook("a", { id: sampleBookId, name: meta.name }, sampleWords); }
const first = () => offlineBooks("a")[0].words[0];
function choose() { saveChoice("a", sampleBookId, first().operationId, rightChoice); }
beforeEach(() => {
  entries.clear();
  denied = "";
  Object.defineProperty(globalThis, "localStorage", { value: mockStorage, configurable: true });
  login("a");
});
afterEach(() => {
  globalThis.fetch = originalFetch;
  Reflect.deleteProperty(globalThis, "localStorage");
});

test("a prepared round survives reopening, rejects stale clicks and keeps its outbox on removal", () => {
  prepare();
  const initial = first();
  assert.equal(initial.pick, null);
  choose();
  assert.equal(first().pick, rightChoice);
  assert.throws(choose, /题目已变化/);
  assert.equal(pendingCount("a"), 1);
  const raw = localStorage.getItem(operationPrefix("a") + initial.operationId)!;
  const [operation] = validateOperations([JSON.parse(raw)]);
  assert.equal(applyPending(createProgress(), [operation]).words[initial.id].correct, 1);
  removeBook("a", sampleBookId);
  assert.deepEqual(offlineBooks("a"), []);
  assert.equal(pendingCount("a"), 1);
  prepare();
  assert.notEqual(first().operationId, initial.operationId);
});

test("guests, switched accounts and known expired sessions cannot open or write another space", async () => {
  prepare();
  const word = first();
  choose();
  localStorage.removeItem(ACTIVE_KEY);
  assert.equal(offlineOwner(), null);
  assert.throws(() => offlineBooks("a"));
  login("b");
  assert.deepEqual(offlineBooks("b"), []);
  assert.throws(() => saveChoice("a", sampleBookId, word.operationId, 0));
  assert.throws(() => removeBook("a", sampleBookId));
  assert.equal(pendingCount("b"), 0);
  login("a");
  globalThis.fetch = async (path) => {
    assert.equal(path, "/api/account");
    return Response.json({ account: null });
  };
  await assert.rejects(reconnect("a"));
  assert.equal(offlineOwner(), null);
  login("a");
  assert.equal(pendingCount("a"), 1);
});

test("storage denial never marks a failed preparation or answer as saved", () => {
  denied = BOOK_PREFIX;
  assert.throws(prepare, /Storage full/);
  assert.deepEqual(offlineBooks("a"), []);
  denied = operationPrefix("a");
  prepare();
  assert.throws(choose, /Storage full/);
  assert.equal(first().pick, null);
  assert.equal(pendingCount("a"), 0);
  denied = BOOK_PREFIX;
  assert.throws(choose, /答案已进入待同步队列/);
  assert.equal(first().pick, rightChoice);
  assert.equal(pendingCount("a"), 1);
});

test("a saved answer repairs an interrupted position write before it leaves the outbox", async () => {
  prepare();
  denied = BOOK_PREFIX;
  assert.throws(choose, /练习位置未保存/);
  denied = "";
  globalThis.fetch = async (path, init) => {
    if (path === "/api/account") return Response.json(account("a"));
    const { operations } = JSON.parse(String(init?.body));
    return Response.json({ ...account("a"), revision: 1, acknowledged: [operations[0].id] });
  };
  await reconnect("a");
  assert.equal(pendingCount("a"), 0);
  assert.equal(first().pick, rightChoice);
  assert.throws(choose, /题目已变化/);
});

test("archiving or damaging a local copy blocks practice without destroying the outbox", () => {
  prepare();
  choose();
  localStorage.setItem(CACHE_PREFIX + "a", JSON.stringify({
    ...account("a"), progress: { ...createProgress(), bookMetadata: { [sampleBookId]: { archived: true } } },
  }));
  assert.equal(offlineBooks("a")[0].unavailable, "已归档");
  localStorage.setItem(BOOK_PREFIX + "a:" + sampleBookId, "{bad");
  assert.match(offlineBooks("a")[0].unavailable, /重新准备/);
  removeBook("a", sampleBookId);
  assert.equal(pendingCount("a"), 1);
});

test("a lost reply or invalid acknowledgement retains the exact operation until confirmed", async () => {
  prepare();
  choose();
  const sent: string[] = [];
  globalThis.fetch = async (path, init) => {
    assert.equal(init?.cache, "no-store");
    if (path === "/api/account") return Response.json(account("a"));
    const { accountId, operations } = JSON.parse(String(init?.body));
    assert.equal(accountId, "a");
    sent.push(JSON.stringify(operations));
    if (sent.length === 1) throw new Error("lost reply");
    const acknowledged = [sent.length === 2 ? "wrong" : operations[0].id];
    return Response.json({ ...account("a"), revision: 1, acknowledged });
  };
  await assert.rejects(reconnect("a"), /lost reply/);
  await assert.rejects(reconnect("a"), /确认/);
  assert.equal(pendingCount("a"), 1);
  await reconnect("a");
  await reconnect("a");
  assert.equal(sent.length, 3);
  assert.equal(new Set(sent).size, 1);
  assert.equal(pendingCount("a"), 0);
  assert.equal(first().pick, rightChoice);
});

test("a late reply after a cross-tab switch cannot clear or replace either account's records", async () => {
  prepare();
  choose();
  globalThis.fetch = async (path, init) => {
    if (path === "/api/account") return Response.json(account("a"));
    login("b");
    return Response.json({ ...account("a"), revision: 1, acknowledged: [JSON.parse(String(init?.body)).operations[0].id] });
  };
  await assert.rejects(reconnect("a"), /学习空间已变化/);
  assert.equal(offlineOwner(), "b");
  assert.equal(pendingCount("b"), 0);
  login("a");
  assert.equal(pendingCount("a"), 1);
});
