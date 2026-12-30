import assert from "node:assert/strict";
import { test } from "node:test";
import { flushSync, operationBase, queueOperation, refreshAccount, refreshAndSync, startAccountSync } from "../lib/account-sync.ts";
import { createProgress } from "../lib/study-engine.ts";
import { ACCESS_KEY, ACTIVE_KEY, CACHE_PREFIX, operationPrefix } from "../public/offline-store.js";

function storage() {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    key: (index: number) => [...data.keys()][index] ?? null,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
}

test("a health 503 preserves the current space and suspends automatic requests until revalidation", async t => {
  const localStorage = storage();
  const target = Object.assign(new EventTarget(), { localStorage, setInterval, clearInterval });
  const original = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { value: target, configurable: true });
  const id = "recovering";
  const account = { id, username: id, displayName: id };
  const remote = { account, progress: createProgress(), revision: 0 };
  localStorage.setItem(CACHE_PREFIX + id, JSON.stringify(remote));
  localStorage.setItem(ACTIVE_KEY, id);
  localStorage.setItem(ACCESS_KEY, id);
  const calls: string[] = [];
  let down = true;
  let failUpload = false;
  t.mock.method(globalThis, "fetch", async (path: string, init: RequestInit) => {
    calls.push(path);
    if (path === "/api/health") {
      assert.equal(init.credentials, "omit");
      assert.equal(init.cache, "no-store");
      return down ? new Response("unavailable", { status: 503 }) : Response.json({ database: "ok" });
    }
    if (path === "/api/account") return Response.json(down ? { account: null } : remote);
    assert.equal(path, "/api/progress");
    if (failUpload) return new Response("<html>unavailable</html>", { status: 503 });
    const { operations } = JSON.parse(String(init.body));
    return Response.json({ ...remote, revision: 1, acknowledged: operations.map((op: { id: string }) => op.id) });
  });
  const stop = startAccountSync();
  t.after(() => {
    stop();
    if (original) Object.defineProperty(globalThis, "window", original);
    else Reflect.deleteProperty(globalThis, "window");
  });
  await refreshAccount();
  const submit = () => {
    const operation = { ...operationBase(), type: "preferences" as const, dailyGoal: 12 };
    assert.equal(queueOperation(operation), true);
    return operationPrefix(id) + operation.id;
  };
  const first = submit();
  for (let i = 0; i < 10; i++) {
    target.dispatchEvent(new Event("focus"));
    target.dispatchEvent(new Event("online"));
    target.dispatchEvent(Object.assign(new Event("storage"), { key: first }));
  }
  await flushSync();
  assert.deepEqual(calls, ["/api/health"]);
  assert.equal(localStorage.getItem(ACCESS_KEY), id);
  assert.ok(localStorage.getItem(first));
  down = false;
  failUpload = true;
  await refreshAndSync();
  assert.ok(localStorage.getItem(first));
  const second = submit();
  await flushSync();
  assert.deepEqual(calls, ["/api/health", "/api/health", "/api/account", "/api/progress"]);
  assert.ok(localStorage.getItem(second));
  failUpload = false;
  await Promise.all([refreshAndSync(), refreshAndSync()]);
  assert.equal(calls.length, 7);
  assert.equal(localStorage.getItem(first), null);
  assert.equal(localStorage.getItem(second), null);
  assert.equal(localStorage.getItem(ACCESS_KEY), id);
});
