import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { authenticate, refreshAccount, signOut, startAccountSync } from "../lib/account-sync.ts";
import {
  AI_COURSE_STORAGE_KEY, createEmptyAiCourseState, readAiCourseState, recordAiMistake,
  recordAiStageResult, recordAiWordCompleted, removeAiMistake, resetAiCourseCache, subscribeAiCourseState,
} from "../lib/ai-course-store.ts";
import { BYOK_STORAGE_KEY, DEFAULT_BYOK_STORAGE, readByokConfig, saveByokConfig, type ByokConfig } from "../lib/byok-ai.ts";
import { currentLearningScope } from "../lib/learning-scope.ts";
import { createProgress } from "../lib/study-engine.ts";
import { ACCESS_KEY, ACTIVE_KEY } from "../public/offline-store.js";

const config: ByokConfig = {
  provider: "custom", baseUrl: "https://model.invalid/v1", model: "mock",
  apiKey: "synthetic-session", storage: DEFAULT_BYOK_STORAGE,
};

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

function browser(t: TestContext) {
  const original = Object.getOwnPropertyDescriptor(globalThis, "window");
  const localStorage = storage();
  const sessionStorage = storage();
  const target = Object.assign(new EventTarget(), { localStorage, sessionStorage, setInterval, clearInterval });
  Object.defineProperty(globalThis, "window", { configurable: true, value: target });
  resetAiCourseCache();
  t.after(() => {
    resetAiCourseCache();
    if (original) Object.defineProperty(globalThis, "window", original);
    else Reflect.deleteProperty(globalThis, "window");
  });
  function change(id: string | null) {
    for (const key of [ACTIVE_KEY, ACCESS_KEY]) {
      if (id) localStorage.setItem(key, id);
      else localStorage.removeItem(key);
    }
    target.dispatchEvent(Object.assign(new Event("storage"), { key: ACTIVE_KEY }));
  }
  return { localStorage, sessionStorage, target, change };
}

test("BYOK defaults to session, survives same-account refresh and failed logout, clears on switch and logout", async t => {
  const { localStorage, sessionStorage } = browser(t);
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  let id = "";
  let refuseLogout = false;
  globalThis.fetch = async (path, options) => {
    assert.equal(path, "/api/account");
    if (options?.method === "POST") id = JSON.parse(String(options.body)).username;
    if (options?.method === "DELETE") {
      if (refuseLogout) return Response.json({ error: "offline" }, { status: 503 });
      return Response.json({ ok: true });
    }
    return Response.json({ account: { id, username: id, displayName: id }, progress: createProgress(), revision: 0 });
  };
  const login = (username: string) => authenticate("login", { username, password: "unused" });
  assert.equal(DEFAULT_BYOK_STORAGE, "session");
  saveByokConfig(config);
  assert.equal(localStorage.getItem(BYOK_STORAGE_KEY), null);
  assert.ok(sessionStorage.getItem(BYOK_STORAGE_KEY));
  await login("first");
  assert.equal(sessionStorage.getItem(BYOK_STORAGE_KEY), null);
  saveByokConfig(config);
  recordAiStageResult("translation", true);
  await refreshAccount();
  assert.deepEqual(readByokConfig(), config);
  const draftOwner = currentLearningScope();
  await login("second");
  assert.equal(readByokConfig(), null);
  assert.throws(() => saveByokConfig(config, draftOwner), /学习账号/);
  assert.equal(sessionStorage.getItem(BYOK_STORAGE_KEY), null);
  assert.equal(readAiCourseState().abilities.translation.total, 0);
  saveByokConfig({ ...config, storage: "local" });
  refuseLogout = true;
  await assert.rejects(signOut(), /offline/);
  assert.equal(readByokConfig()?.storage, "local");
  sessionStorage.setItem(BYOK_STORAGE_KEY, localStorage.getItem(BYOK_STORAGE_KEY)!);
  refuseLogout = false;
  await signOut();
  assert.equal(localStorage.getItem(BYOK_STORAGE_KEY), null);
  assert.equal(sessionStorage.getItem(BYOK_STORAGE_KEY), null);
  assert.equal(readByokConfig(), null);
  assert.equal(currentLearningScope(), "guest");
});

test("an account change in another tab drops the old session without deleting the new owner's local key", async t => {
  const { localStorage, sessionStorage, change } = browser(t);
  const original = globalThis.fetch;
  let refreshes = 0;
  globalThis.fetch = async () => { refreshes++; return Response.json({ account: null }); };
  t.after(() => { globalThis.fetch = original; });
  change("first");
  saveByokConfig(config);
  const stop = startAccountSync();
  try {
    const next = JSON.stringify({ ...config, owner: "account:second", apiKey: "synthetic-second", storage: "local" });
    localStorage.setItem(BYOK_STORAGE_KEY, next);
    change("second");
    assert.equal(sessionStorage.getItem(BYOK_STORAGE_KEY), null);
    assert.equal(localStorage.getItem(BYOK_STORAGE_KEY), next);
    assert.equal(readByokConfig()?.apiKey, "synthetic-second");
    change(null);
    await refreshAccount();
    assert.equal(refreshes, 1);
    assert.equal(currentLearningScope(), "guest");
    assert.equal(readByokConfig(), null);
  } finally { stop(); }
});

test("guest and two account archives stay separate, including late grades, mistakes, deletion and event cleanup", t => {
  const { change, localStorage } = browser(t);
  let events = 0;
  const unsubscribe = subscribeAiCourseState(() => { events++; });
  const mistake = {
    wordId: "dict-test", word: "test", category: "grammar" as const, stageTitle: "翻译", prompt: "test",
    userAnswer: "guess", referenceAnswer: "测试", feedback: "试一试",
  };
  const complete = { ...mistake, phonetic: "", meaning: "测试", knowledgePoints: ["noun"], stagesPassed: 3 };
  for (const id of [null, "first", "second"]) {
    change(id);
    assert.deepEqual(readAiCourseState(), createEmptyAiCourseState());
    const name = id ?? "guest";
    recordAiStageResult("translation", id === "first");
    recordAiMistake({ ...mistake, userAnswer: name });
    recordAiWordCompleted({ ...complete, wordId: name });
    assert.equal(readAiCourseState(), readAiCourseState());
  }
  assert.equal(events, 12);
  const second = currentLearningScope();
  const before = localStorage.getItem(AI_COURSE_STORAGE_KEY + ":account:first");
  change("first");
  const first = readAiCourseState();
  recordAiStageResult("translation", false, second);
  recordAiMistake(mistake, second);
  recordAiWordCompleted(complete, second);
  removeAiMistake(first.mistakes[0].id, second);
  assert.equal(readAiCourseState(), first);
  assert.equal(localStorage.getItem(AI_COURSE_STORAGE_KEY + ":account:first"), before);
  unsubscribe();
  for (const id of ["second", "first", null]) {
    change(id);
    const state = readAiCourseState();
    assert.deepEqual(Object.keys(state.learned), [id ?? "guest"]);
    assert.deepEqual(state.mistakes.map(item => item.userAnswer), [id ?? "guest"]);
    assert.deepEqual(state.abilities.translation, { total: 1, passed: id === "first" ? 1 : 0 });
  }
  assert.equal(events, 13);
});

test("unknown legacy owners, expired access and damaged storage never expose or overwrite another scope", t => {
  const { change, localStorage } = browser(t);
  const old = createEmptyAiCourseState();
  old.abilities.translation.total = 77;
  const raw = JSON.stringify(old);
  localStorage.setItem(AI_COURSE_STORAGE_KEY, raw);
  localStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(config));
  for (const owner of [null, "first", "second"]) {
    change(owner);
    assert.equal(readByokConfig(), null);
    assert.equal(readAiCourseState().abilities.translation.total, 0);
    recordAiStageResult("translation", true);
    assert.equal(localStorage.getItem(AI_COURSE_STORAGE_KEY), raw);
  }
  saveByokConfig(config);
  localStorage.removeItem(ACCESS_KEY);
  assert.equal(currentLearningScope(), null);
  assert.equal(readByokConfig(), null);
  assert.throws(() => saveByokConfig(config), /学习账号/);
  recordAiStageResult("translation", true);
  assert.deepEqual(readAiCourseState(), createEmptyAiCourseState());
  localStorage.setItem(ACCESS_KEY, "first");
  assert.equal(currentLearningScope(), null);
  change("first");
  assert.equal(readByokConfig(), null);
  assert.equal(readAiCourseState().abilities.translation.total, 1);
  const key = AI_COURSE_STORAGE_KEY + ":account:first";
  localStorage.setItem(key, "{broken");
  recordAiStageResult("translation", true);
  assert.equal(localStorage.getItem(key), "{broken");
  change("second");
  assert.equal(readAiCourseState().abilities.translation.total, 1);
  localStorage.getItem = () => { throw new Error("storage blocked"); };
  assert.equal(readByokConfig(), null);
  assert.deepEqual(readAiCourseState(), createEmptyAiCourseState());
});

test("quota failure retains in-memory progress only until the learning scope changes", t => {
  const { change, localStorage } = browser(t);
  const set = localStorage.setItem;
  localStorage.setItem = (key, value) => {
    if (key.startsWith(AI_COURSE_STORAGE_KEY)) throw new Error("quota");
    set(key, value);
  };
  recordAiStageResult("usage", true);
  assert.equal(readAiCourseState().abilities.usage.total, 1);
  change("new");
  assert.equal(readAiCourseState().abilities.usage.total, 0);
  change(null);
  assert.equal(readAiCourseState().abilities.usage.total, 0);
});

test("a failed storage update cannot bind the new session to an intact old account pair", async t => {
  const { localStorage } = browser(t);
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  let id = "before";
  globalThis.fetch = async (_, options) => {
    if (options?.method === "DELETE") return Response.json({ ok: true });
    return Response.json({ account: { id, username: id, displayName: id }, progress: createProgress(), revision: 0 });
  };
  await authenticate("login", { username: id, password: "unused" });
  saveByokConfig({ ...config, storage: "local" });
  recordAiStageResult("translation", true);
  const { setItem, removeItem } = localStorage;
  localStorage.setItem = localStorage.removeItem = () => { throw new Error("blocked"); };
  id = "after";
  await authenticate("login", { username: id, password: "unused" });
  assert.equal(localStorage.getItem(ACTIVE_KEY), "before");
  assert.equal(localStorage.getItem(ACCESS_KEY), "before");
  assert.equal(currentLearningScope(), null);
  assert.equal(readByokConfig(), null);
  assert.deepEqual(readAiCourseState(), createEmptyAiCourseState());
  localStorage.setItem = setItem;
  localStorage.removeItem = removeItem;
  await refreshAccount();
  assert.equal(currentLearningScope(), "account:after");
  assert.equal(readByokConfig(), null);
  assert.equal(readAiCourseState().abilities.translation.total, 0);
  await signOut();
});
