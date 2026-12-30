import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { authenticate, accountProgressSnapshot, currentAccount, flushSync, operationBase, queueOperation, refreshAndSync, signOut } from "../lib/account-sync.ts";
import { readFileSync } from "node:fs";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";
import { DEFAULT_OFFICIAL_BOOK, officialAnswerIndex } from "../lib/official-catalog.ts";
import { applyPending } from "../lib/sync-engine.ts";
import { applyAnswer, createProgress } from "../lib/study-engine.ts";
import type { Account, SyncOperation } from "../lib/sync-types.ts";

// Exercises the real client store with a deterministic transport and browser storage.
test("client sync preserves pending answers through network failures, stale responses and account changes", async () => {
  const originalFetch = globalThis.fetch;
  const storage = new Map<string, string>();
  let writesDenied = false;
  let deletesDenied = false;
  const browser = Object.assign(new EventTarget(), {
    localStorage: {
      get length() { return storage.size; },
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { if (writesDenied) throw new Error("Quota exceeded"); storage.set(key, value); },
      removeItem: (key: string) => { if (deletesDenied) throw new Error("Storage blocked"); storage.delete(key); },
      key: (index: number) => [...storage.keys()][index] ?? null,
    },
  });
  Object.defineProperty(globalThis, "window", { value: browser, configurable: true });
  const first: Account = { id: "first", username: "first", displayName: "第一位" };
  const second: Account = { id: "second", username: "second", displayName: "第二位" };
  const server = new Map([first, second].map((account) => [account.id, { account, progress: createProgress(), revision: 0 }]));
  let session: Account | null = null;
  let online = true;
  let expired = false;
  let loseResponse = false;
  let staleRead = false;
  const processed = new Set<string>();
  const answer = (wordId = "dict-allocate", choiceIndex = officialAnswerIndex("dict-allocate")): SyncOperation => ({ ...operationBase(), type: "answer", wordId, choiceIndex });
  const wrongChoice = (id: string) => (officialAnswerIndex(id) + 1) % 4;
  const snapshot = () => JSON.parse(accountProgressSnapshot()!);
  globalThis.fetch = async (path, options) => {
    if (!online) throw new Error("Network disconnected");
    const body = options?.body ? JSON.parse(String(options.body)) : null;
    if (path === "/api/account" && options?.method === "POST") {
      session = body.username === first.username ? first : second;
      expired = false;
      return Response.json(server.get(session.id));
    }
    if (path === "/api/account" && options?.method === "DELETE") { session = null; return Response.json({ ok: true }); }
    if (expired || !session) {
      if (path === "/api/account") return Response.json({ account: null });
      return Response.json({ error: "登录过期" }, { status: 401 });
    }
    const accountState = server.get(session.id)!;
    if (path === "/api/account") return Response.json(staleRead ? { ...accountState, progress: createProgress(), revision: 0 } : accountState);
    if (body.accountId !== session.id) return Response.json({ error: "账号切换" }, { status: 409 });
    const operations = body.operations as SyncOperation[];
    for (const op of operations) {
      if (processed.has(op.id)) continue;
      processed.add(op.id);
      accountState.progress = applyPending(accountState.progress, [op]);
      accountState.revision++;
    }
    if (loseResponse) { loseResponse = false; throw new Error("Server accepted but response was lost"); }
    return Response.json({ ...accountState, acknowledged: operations.map((op) => op.id) });
  };
  try {
    await refreshAndSync();
    assert.equal(currentAccount(), null);
    await authenticate("login", { username: "first", password: "test-password" });
    online = false;
    queueOperation(answer());
    await flushSync();
    assert.equal(snapshot().words["dict-allocate"].attempts, 1);
    assert.equal(server.get(first.id)!.progress.words["dict-allocate"], undefined);
    assert.equal([...storage.keys()].filter((key) => key.startsWith("lexi-pending")).length, 1);
    await assert.rejects(signOut(), /未同步/);
    await assert.rejects(authenticate("login", { username: "second", password: "test-password" }), /待同步/);

    online = true;
    loseResponse = true;
    await refreshAndSync();
    assert.equal(server.get(first.id)!.progress.words["dict-allocate"].attempts, 1);
    await refreshAndSync();
    assert.equal(snapshot().words["dict-allocate"].attempts, 1);
    assert.equal([...storage.keys()].filter((key) => key.startsWith("lexi-pending")).length, 0);

    staleRead = true;
    await refreshAndSync();
    assert.equal(snapshot().words["dict-allocate"].attempts, 1);
    staleRead = false;

    // A second tab queued and acknowledged a record through shared localStorage.
    const remoteOp = answer("dict-vivid", officialAnswerIndex("dict-vivid"));
    const key = `lexi-pending-v1:first:${remoteOp.id}`;
    storage.set(key, JSON.stringify(remoteOp));
    assert.equal(snapshot().words["dict-vivid"].attempts, 1);
    await flushSync();
    assert.equal(snapshot().words["dict-vivid"].attempts, 1);

    expired = true;
    await refreshAndSync();
    queueOperation(answer("dict-retain", wrongChoice("dict-retain")));
    await flushSync();
    assert.equal(snapshot().words["dict-retain"].mistaken, true);
    await authenticate("login", { username: "first", password: "test-password" });
    assert.equal(snapshot().words["dict-retain"].attempts, 1);
    assert.equal(server.get(first.id)!.progress.words["dict-retain"].attempts, 1);

    // Import content and answer immediately while offline; both survive the same sync queue.
    online = false;
    const imported = makeImportedBook("离线词书", "原创", previewWordbook(readFileSync(new URL("../public/templates/wordbook-template.csv", import.meta.url), "utf8")).words, new Date().toISOString());
    queueOperation({ ...operationBase(), type: "wordbook-import", book: imported });
    queueOperation(answer(imported.wordIds[0], imported.words[0].answerIndex));
    await flushSync();
    assert.equal(snapshot().customBooks.length, 1);
    assert.equal(snapshot().words[imported.wordIds[0]].attempts, 1);
    online = true;
    await refreshAndSync();
    assert.equal(server.get(first.id)!.progress.customBooks?.length, 1);
    assert.equal(snapshot().words[imported.wordIds[0]].attempts, 1);
    online = false;
    queueOperation({ ...operationBase(), type: "wordbook-update", bookId: imported.id, name: "离线改名", archived: true });
    await flushSync();
    assert.equal(snapshot().bookMetadata[imported.id].name, "离线改名");
    assert.equal(snapshot().activeWordbook, DEFAULT_OFFICIAL_BOOK);
    online = true;
    await refreshAndSync();
    assert.equal(server.get(first.id)!.progress.bookMetadata?.[imported.id].archived, true);
    queueOperation({ ...operationBase(), type: "wordbook-update", bookId: imported.id, archived: false });
    await flushSync();
    assert.equal(snapshot().bookMetadata[imported.id].archived, false);
    assert.equal(snapshot().words[imported.wordIds[0]].attempts, 1);

    await signOut();
    assert.equal(accountProgressSnapshot(), null);
    await authenticate("login", { username: "second", password: "test-password" });
    assert.deepEqual(snapshot().words, {});
    queueOperation(answer("dict-glimpse", officialAnswerIndex("dict-glimpse")));
    await flushSync();
    assert.equal(server.get(first.id)!.progress.words["dict-glimpse"], undefined);
    assert.equal(snapshot().words["dict-glimpse"].attempts, 1);

    // A failed local removal must not cause an endless upload loop.
    deletesDenied = true;
    queueOperation(answer("dict-assess", wrongChoice("dict-assess")));
    await flushSync();
    assert.equal(snapshot().words["dict-assess"].attempts, 1);
    assert.equal(server.get(second.id)!.progress.words["dict-assess"].attempts, 1);
    deletesDenied = false;

    // Storage-denied answers remain in memory until the server accepts them.
    online = false;
    writesDenied = true;
    queueOperation(answer("dict-emerge", wrongChoice("dict-emerge")));
    await flushSync();
    assert.equal(snapshot().words["dict-emerge"].attempts, 1);
    online = true;
    writesDenied = false;
    await refreshAndSync();
    assert.equal(server.get(second.id)!.progress.words["dict-emerge"].attempts, 1);
    assert.equal(snapshot().words["dict-emerge"].attempts, 1);

    // An old offline answer contributes history but cannot replace a newer state.
    const current = applyAnswer(createProgress(), "dict-allocate", false, new Date("2026-12-12T12:00:00Z"));
    const result = applyPending(current, [{ id: randomUUID(), type: "answer", at: "2026-12-11T12:00:00Z", timezone: "UTC", wordId: "dict-allocate", choiceIndex: officialAnswerIndex("dict-allocate") }]);
    assert.equal(result.words["dict-allocate"].mistaken, true);
    assert.equal(result.words["dict-allocate"].attempts, 2);
  } finally {
    globalThis.fetch = originalFetch;
    Reflect.deleteProperty(globalThis, "window");
  }
});
