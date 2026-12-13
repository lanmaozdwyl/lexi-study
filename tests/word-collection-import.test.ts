import test from "node:test";
import assert from "node:assert/strict";
import { queueLocalImport, flushSync } from "../lib/account-sync.ts";
import { createProgress, type StudyProgress } from "../lib/study-engine.ts";
import { applyPending } from "../lib/sync-engine.ts";
import { validateOperations } from "../lib/server/validation.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";
import { ACTIVE_KEY, CACHE_PREFIX } from "../public/offline-store.js";

test("500-word guest merge uploads books, history and collection within the existing HTTP limit", async () => {
  const at = "2026-01-01T00:00:00.000Z";
  const local: StudyProgress = { ...createProgress(), customBooks: [], wordCollection: {} };
  const rows = Array.from({ length: 100 }, (_, i) => {
    const word = "test" + String.fromCharCode(97 + Math.floor(i / 10), 97 + i % 10);
    return [word, "测试", "Try " + word, "陪同", "寻找", "起床"].join(",");
  });
  for (let i = 0; i < 5; i++) {
    const csv = ["word,meaning,context,distractor1,distractor2,distractor3", ...rows.map(row => row.replace("Try", "Book " + i + " try"))].join("\n");
    const book = makeImportedBook("书" + i, "自编", previewWordbook(csv).words, at);
    local.customBooks!.push(book);
    for (const id of book.wordIds) {
      local.words[id] = { attempts: 2, correct: 2, stage: 2, lastAnsweredAt: at, dueAt: at, mistaken: false };
      local.wordCollection![id] = { favorite: { value: true, at }, familiarity: { value: "known", at } };
    }
  }
  local.activity["2026-01-01"] = local.activity["2026-01-02"] = Object.keys(local.words);
  assert.ok(Buffer.byteLength(JSON.stringify({ ...local, customBooks: undefined })) > 256_000);
  const account = { id: "capacity", username: "capacity", displayName: "容量" };
  let server = { account, revision: 0, progress: createProgress() };
  const storage = new Map([[ACTIVE_KEY, account.id], [CACHE_PREFIX + account.id, JSON.stringify(server)]]);
  const browser = Object.assign(new EventTarget(), {
    localStorage: {
      get length() { return storage.size; },
      key: (i: number) => [...storage.keys()][i] ?? null,
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    },
  });
  const original = globalThis.fetch;
  Object.defineProperty(globalThis, "window", { value: browser, configurable: true });
  const sizes: number[] = [];
  globalThis.fetch = async (_, options) => {
    const body = String(options?.body);
    sizes.push(Buffer.byteLength(body));
    const ops = validateOperations(JSON.parse(body).operations, Date.now(), server.progress);
    server = { account, revision: server.revision + ops.length, progress: applyPending(server.progress, ops) };
    return Response.json({ ...server, acknowledged: ops.map(op => op.id) });
  };
  try {
    assert.equal(queueLocalImport(local), true);
    await flushSync();
    assert.ok(sizes.length > 1 && Math.max(...sizes) < 256_000);
    assert.equal(server.revision, 7);
    assert.deepEqual(server.progress.words, local.words);
    assert.deepEqual(server.progress.activity, local.activity);
    assert.deepEqual(server.progress.wordCollection, local.wordCollection);
  } finally {
    globalThis.fetch = original;
    Reflect.deleteProperty(globalThis, "window");
  }
});
