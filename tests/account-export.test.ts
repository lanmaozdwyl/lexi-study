import assert from "node:assert/strict";
import test from "node:test";
import { authenticate, flushSync, operationBase, queueOperation, requestAccountExport } from "../lib/account-sync.ts";
import { officialAnswerIndex } from "../lib/official-catalog.ts";
import { createProgress } from "../lib/study-engine.ts";
import { applyPending } from "../lib/sync-engine.ts";
import { offlineOwner, reconnect } from "../public/offline-store.js";
import type { SyncOperation } from "../lib/sync-types.ts";

test("export waits for a confirmed sync and rechecks the live queue, account and revision", async (t) => {
  const storage = new Map<string, string>();
  let online = true;
  let readable = true;
  const browser = Object.assign(new EventTarget(), {
    localStorage: {
      get length() {
        if (!readable) throw new Error("Storage unavailable");
        return storage.size;
      },
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
      key: (index: number) => [...storage.keys()][index] ?? null,
    },
  });
  for (const [key, value] of Object.entries({ window: browser, localStorage: browser.localStorage, navigator: { get onLine() { return online; } } })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else Reflect.deleteProperty(globalThis, key);
    });
  }

  const account = { id: "first", username: "export_test", displayName: "临时用户" };
  const remote = { account, progress: createProgress(), revision: 0 };
  let expired = false;
  let failSync = false;
  let downloads = 0;
  let duringDownload: () => void | Promise<void> = () => {};
  const response = () => ({ ...remote, schemaVersion: 1, exportedAt: new Date().toISOString() });
  let snapshot = response;
  t.mock.method(globalThis, "fetch", async (path: string, options: RequestInit) => {
    if (path === "/api/account") return Response.json(expired ? { account: null } : remote);
    if (path === "/api/progress") {
      if (failSync) return Response.json({ error: "同步失败" }, { status: 503 });
      const { operations } = JSON.parse(String(options.body)) as { operations: SyncOperation[] };
      remote.progress = applyPending(remote.progress, operations);
      remote.revision += operations.length;
      return Response.json({ ...remote, acknowledged: operations.map((op) => op.id) });
    }
    assert.equal(path, "/api/account/export");
    assert.equal(options.cache, "no-store");
    assert.equal(options.credentials, "same-origin");
    downloads++;
    const data = snapshot();
    await duringDownload();
    return expired ? Response.json({ error: "登录过期" }, { status: 401 }) : Response.json(data);
  });

  await authenticate("login", { username: account.username, password: "only-for-tests" });
  const download = () => requestAccountExport(account.id);
  online = false;
  await assert.rejects(download, /离线/);
  online = true;
  failSync = true;
  queueOperation({ ...operationBase(), type: "answer", wordId: "dict-allocate", choiceIndex: officialAnswerIndex("dict-allocate") });
  await flushSync();
  await assert.rejects(download, /同步未完成/);
  expired = true;
  await assert.rejects(download, /重新登录/);
  expired = false;
  failSync = false;
  readable = false;
  await assert.rejects(download, /浏览器存储/);
  assert.equal(downloads, 0);
  readable = true;
  const copy = await download();
  assert.equal(copy.progress.words["dict-allocate"].attempts, 1);
  assert.equal(copy.revision, 1);
  assert.equal(downloads, 1);

  // Another tab writes without a storage event reaching React yet.
  const extra = { ...operationBase(), type: "preferences", dailyGoal: 9 };
  duringDownload = () => { storage.set(`lexi-pending-v1:first:${extra.id}`, JSON.stringify(extra)); };
  await assert.rejects(download, /待同步记录/);
  duringDownload = () => {};
  assert.equal((await download()).progress.dailyGoal, 9);
  assert.equal(remote.revision, 2);

  snapshot = () => ({ ...response(), revision: 1 });
  await assert.rejects(download, /重新同步/);
  snapshot = () => ({ ...response(), account: { ...account, id: "second" } });
  await assert.rejects(download, /确认账号/);
  snapshot = response;
  duringDownload = () => { online = false; };
  await assert.rejects(download, /离线/);
  online = true;
  duringDownload = () => { expired = true; };
  await assert.rejects(download, /重新登录/);
  expired = false;
  // The offline tab can learn about expiry while the account tab still has
  // a successful export response in flight and no storage event yet.
  duringDownload = async () => {
    expired = true;
    await assert.rejects(reconnect(account.id), /学习空间已变化/);
    expired = false;
  };
  await assert.rejects(download, /重新登录/);
  assert.equal(offlineOwner(), null);
  duringDownload = () => {};
  assert.equal((await download()).account.id, account.id);
  assert.equal(offlineOwner(), account.id);
  duringDownload = () => { storage.delete("lexi-active-account-v1"); };
  await assert.rejects(download, /账号已切换/);
});
