import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { refreshAndSync, requestAccountExport } from "../lib/account-sync.ts";
import { OFFICIAL_BOOKS } from "../lib/official-catalog.ts";
import { buildOfficialBookWords, type OfficialBookPayload } from "../lib/question-builder.ts";
import { applyOperations, createAccount, openDatabase, readServerProgress } from "../lib/server/database.ts";
import { validateOperations } from "../lib/server/validation.ts";
import { offlineBooks, pendingCount, prepareBook, reconnect, saveChoice } from "../public/offline-store.js";

test("after a lost SQLite commit response, export retries the offline answer without double counting", async (t) => {
  const db = openDatabase(":memory:");
  t.after(() => db.close());
  const account = { id: "learner", username: "local_test", displayName: "练习" };
  createAccount(db, account, "unused");
  const entries = new Map<string, string>();
  const localStorage = {
    get length() { return entries.size; },
    key: (index: number) => [...entries.keys()][index] ?? null,
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => { entries.set(key, value); },
    removeItem: (key: string) => { entries.delete(key); },
  };
  const window = Object.assign(new EventTarget(), { localStorage });
  const navigator = { onLine: true };
  for (const [name, value] of Object.entries({ localStorage, window, navigator })) {
    const before = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => {
      if (before) Object.defineProperty(globalThis, name, before);
      else Reflect.deleteProperty(globalThis, name);
    });
  }

  const saved = () => readServerProgress(db, account);
  const batches: string[][] = [];
  let downloads = 0;
  let dropReplies = true;
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    if (url === "/api/account") return Response.json(saved());
    if (url === "/api/progress") {
      const body = JSON.parse(String(options.body));
      assert.equal(body.accountId, account.id);
      const operations = validateOperations(body.operations, Date.now(), saved().progress);
      const result = applyOperations(db, account, operations);
      batches.push(result.acknowledged);
      if (dropReplies) throw new TypeError("response lost after commit");
      return Response.json(result);
    }
    assert.equal(url, "/api/account/export");
    downloads++;
    return Response.json({ schemaVersion: 1, exportedAt: new Date().toISOString(), ...saved() });
  });

  await refreshAndSync();
  navigator.onLine = false;
  const meta = OFFICIAL_BOOKS.find((b) => b.id === "official-cet4")!;
  const words = buildOfficialBookWords(JSON.parse(readFileSync(new URL("../public/catalog/books/official-cet4.json", import.meta.url), "utf8")) as OfficialBookPayload).slice(0, 8);
  prepareBook(account.id, { id: meta.id, name: meta.name }, words);
  const word = offlineBooks(account.id)[0].words[0];
  saveChoice(account.id, meta.id, word.operationId, word.answerIndex);
  const download = () => requestAccountExport(account.id);
  await assert.rejects(download, /离线/);
  assert.equal(saved().revision, 0);

  navigator.onLine = true;
  await assert.rejects(reconnect(account.id), /response lost/);
  assert.equal(saved().revision, 1);
  await assert.rejects(download, /同步未完成/);
  assert.equal(downloads, 0);
  assert.equal(pendingCount(account.id), 1);

  dropReplies = false;
  const file = await download();
  assert.deepEqual(batches, [[word.operationId], [word.operationId], [word.operationId]]);
  assert.equal(downloads, 1);
  assert.equal(pendingCount(account.id), 0);
  assert.equal(offlineBooks(account.id)[0].words[0].pick, word.answerIndex);
  assert.deepEqual(file.progress, saved().progress);
  assert.equal(file.revision, 1);
  assert.equal(file.progress.words[word.id].attempts, 1);
  assert.equal(file.progress.words[word.id].correct, 1);
});
