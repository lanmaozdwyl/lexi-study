"use client";

import { useSyncExternalStore } from "react";
import { guestPreview } from "./guest-preview.ts";
import { clearByokConfig } from "./byok-ai.ts";
import { resetAiCourseCache } from "./ai-course-store.ts";
import { confirmLearningScope } from "./learning-scope.ts";
import { createProgress, normalizeProgress, type StudyProgress } from "./study-engine.ts";
import { addImportedBook, applyPending } from "./sync-engine.ts";
import type { Account, PublicAuthConfig, ServerProgress, SyncOperation, SyncStatus } from "./sync-types.ts";
import { ACTIVE_KEY, ACCESS_KEY, CACHE_PREFIX, checkAccountService, nextBatch, offlineOwner, operationPrefix, submitBatch, syncRequest as api, withSyncLock } from "../public/offline-store.js";

const EVENT = "lexi-progress-change";
type Cache = ServerProgress;
const caches = new Map<string, Cache>();
const pendingMemory = new Map<string, SyncOperation>();
const acknowledgedInMemory = new Set<string>();
let activeMemory: string | null = null;
let storageBroken = false;
let generation = 0;
let lastOperationTime = 0;
let flushPromise: Promise<void> | undefined;
let refreshPromise: Promise<void> | undefined;
let started = false;
// Share a single probe with the account read. A 503 suspends uploads until
// the account is revalidated. Manual retries can bypass the automatic delay.
let retryAt = 0;
let nextProbe = 0;
// The guest-only Worker has a fixed anonymous configuration. Don't put
// account discovery or periodic sync on the visitor's critical path.
let status: SyncStatus = guestPreview
  ? { phase: "guest", account: null, pending: 0, message: "", aiHidden: true, inviteRequired: true }
  : { phase: "loading", account: null, pending: 0, message: "" };
const serverStatus = status;

function emit() { if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT)); }
function setStatus(update: Partial<SyncStatus>) { status = { ...status, ...update }; emit(); }
function setItem(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
    return true;
  } catch { storageBroken = true; return false; }
}
function activeId() {
  if (guestPreview) return null;
  if (storageBroken) return activeMemory;
  try { return window.localStorage.getItem(ACTIVE_KEY); }
  catch { return activeMemory; }
}
function cacheFor(id: string | null): Cache | null {
  if (!id) return null;
  try {
    const saved = window.localStorage.getItem(CACHE_PREFIX + id);
    if (saved) {
      const cache: Cache = JSON.parse(saved);
      if (cache.account?.id === id && typeof cache.revision === "number") {
        cache.progress = normalizeProgress(cache.progress);
        const current = caches.get(id);
        if (!current || current.revision <= cache.revision) caches.set(id, cache);
      }
    }
  } catch { /* The last readable cache remains available in memory. */ }
  return caches.get(id) ?? null;
}
function storeCache(incoming: ServerProgress) {
  const current = cacheFor(incoming.account.id);
  const cache = current && current.revision > incoming.revision ? current : { ...incoming, progress: normalizeProgress(incoming.progress) };
  caches.set(cache.account.id, cache);
  setItem(CACHE_PREFIX + cache.account.id, JSON.stringify(cache));
  return cache;
}
function activate(account: Account) {
  if (activeId() !== account.id) {
    resetAiCourseCache();
    clearByokConfig();
  }
  activeMemory = account.id;
  // A failed account switch must not leave the previous offline space active.
  try {
    if (window.localStorage.getItem(ACTIVE_KEY) !== account.id && !setItem(ACTIVE_KEY, account.id)) {
      setItem(ACTIVE_KEY, null);
    }
    if (window.localStorage.getItem(ACCESS_KEY) !== account.id) setItem(ACCESS_KEY, account.id);
  } catch { storageBroken = true; }
  confirmLearningScope(account.id);
}
function operationsFor(id: string, requireReadable = false): SyncOperation[] {
  const prefix = operationPrefix(id);
  const result = new Map<string, SyncOperation>();
  for (const [key, op] of pendingMemory) if (key.startsWith(prefix)) result.set(key, op);
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key?.startsWith(prefix) || acknowledgedInMemory.has(key)) continue;
      const op: SyncOperation = JSON.parse(window.localStorage.getItem(key)!);
      if (typeof op.id === "string" && ["answer", "preferences", "study-plan", "spelling-attempt", "import", "wordbook-import", "wordbook-update", "word-collection"].includes(op.type)) result.set(key, op);
      else if (requireReadable) throw new Error("Invalid pending operation");
    }
  } catch {
    // Ordinary study can continue in memory. Export needs a verifiable empty queue.
    if (requireReadable) throw new Error("无法确认待同步记录。请保留此页，检查浏览器存储权限后重新同步。");
  }
  return [...result.values()].sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
}
function acknowledge(id: string, ids: string[]) {
  for (const operationId of ids) {
    const key = operationPrefix(id) + operationId;
    pendingMemory.delete(key);
    if (!setItem(key, null)) {
      // Avoid looping on an acknowledged record if storage deletion is blocked.
      // A reload may resend it; server-side deduplication still prevents double counting.
      acknowledgedInMemory.add(key);
    }
  }
}
export function accountProgressSnapshot(): string | null {
  if (typeof window === "undefined") return null;
  const cache = cacheFor(activeId());
  return cache ? JSON.stringify(applyPending(cache.progress, operationsFor(cache.account.id))) : null;
}
export function currentAccount() {
  return typeof window === "undefined" ? null : cacheFor(activeId())?.account ?? null;
}
export function queueOperation(operation: SyncOperation) {
  const account = currentAccount();
  if (!account) return false;
  activeMemory = account.id;
  const key = operationPrefix(account.id) + operation.id;
  if (!setItem(key, JSON.stringify(operation))) pendingMemory.set(key, operation);
  setStatus({ account, pending: operationsFor(account.id).length, message: storageBroken ? "此浏览器无法暂存，离开页面前请确认同步成功。" : status.message });
  void flushSync().then(() => {
    if (status.phase === "ready" && operationsFor(account.id).length) void flushSync();
  });
  return true;
}
function newOperationId() {
  // getRandomValues also works on HTTP LAN previews where randomUUID is unavailable.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = [...bytes].map((value) => value.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
export function operationBase() {
  lastOperationTime = Math.max(Date.now(), lastOperationTime + 1);
  return { id: newOperationId(), at: new Date(lastOperationTime).toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" };
}
function onSyncError(error: unknown, account: Account | null) {
  const code = (error as { status?: number }).status;
  if (error instanceof DOMException && ["QuotaExceededError", "SecurityError"].includes(error.name)) {
    setStatus({ phase: "offline", account, pending: account ? operationsFor(account.id).length : 0,
      message: "练习位置未能保存，待同步记录已保留。请检查浏览器空间和存储权限后重试。" });
    return;
  }
  if (code === 503) {
    retryAt = Date.now() + 30_000;
    const message = storageBroken
      ? "账号服务暂不可用，浏览器无法暂存。请保留此页，稍后重新连接。"
      : account ? "账号服务暂不可用。可继续在本机学习，待同步记录已保留，恢复后会自动重试。"
        : "账号服务暂不可用。可先在本机学习，进度仅保存在此浏览器。";
    setStatus({ phase: "offline", account, pending: account ? operationsFor(account.id).length : 0, message });
    return;
  }
  if (account && (code === 401 || code === 409) && activeId() === account.id) {
    setItem(ACCESS_KEY, null);
    confirmLearningScope(null);
  }
  setStatus({ phase: code === 401 ? "expired" : "offline", account, pending: account ? operationsFor(account.id).length : 0, message: code ? (error as Error).message : storageBroken ? "暂时无法同步，且浏览器无法暂存。请保留当前页面并恢复连接。" : "暂时连接不上服务器，记录已在此浏览器暂存，恢复连接后会重试。" });
}
export function refreshAccount(): Promise<void> {
  if (guestPreview) return Promise.resolve();
  if (refreshPromise) return refreshPromise;
  const epoch = generation;
  const previous = activeId();
  refreshPromise = (async () => {
    try {
      if (started && navigator.onLine !== false && (retryAt || Date.now() >= nextProbe)) {
        await checkAccountService();
        if (epoch !== generation || activeId() !== previous) return;
        nextProbe = Date.now() + 60_000;
      }
      const data = await api("/api/account") as (ServerProgress | { account: null }) & { publicConfig?: PublicAuthConfig };
      if (epoch !== generation || activeId() !== previous) return;
      retryAt = 0;
      const inviteRequired = typeof data.publicConfig?.inviteRequired === "boolean"
        ? data.publicConfig.inviteRequired
        : status.inviteRequired;
      const aiHidden = data.publicConfig !== undefined ? Boolean(data.publicConfig.aiHidden) : status.aiHidden;
      if (!data.account) {
        setItem(ACCESS_KEY, null);
        confirmLearningScope(null);
        const cached = currentAccount();
        setStatus({ phase: cached ? "expired" : "guest", account: cached, pending: cached ? operationsFor(cached.id).length : 0, message: cached ? "登录已过期，请重新登录后继续同步。" : "", inviteRequired, aiHidden });
        return;
      }
      const cache = storeCache(data as ServerProgress);
      activate(cache.account);
      setStatus({ phase: "ready", account: cache.account, pending: operationsFor(cache.account.id).length, message: "", inviteRequired, aiHidden });
    } catch (error) {
      if (epoch === generation && activeId() === previous) onSyncError(error, currentAccount());
    }
  })().finally(() => { refreshPromise = undefined; });
  return refreshPromise;
}
export function flushSync(): Promise<void> {
  if (flushPromise) return flushPromise;
  if (retryAt) return Promise.resolve();
  const epoch = generation;
  const id = activeId();
  if (!id) return Promise.resolve();
  flushPromise = withSyncLock(id, async () => {
    if (epoch !== generation || activeId() !== id) return;
    let cache = cacheFor(id);
    if (!cache) return;
    if (status.phase === "expired" || retryAt) return;
    try {
      let batch = nextBatch(operationsFor(cache.account.id));
      while (batch.length && !retryAt && epoch === generation) {
        setStatus({ phase: "syncing", account: cache.account, pending: operationsFor(cache.account.id).length, message: "" });
        const data = await submitBatch(cache.account.id, batch) as ServerProgress & { acknowledged: string[] };
        if (epoch !== generation || activeId() !== cache.account.id) return;
        acknowledge(cache.account.id, data.acknowledged);
        cache = storeCache(data);
        batch = nextBatch(operationsFor(cache.account.id));
      }
      if (epoch === generation && !retryAt) setStatus({ phase: "ready", account: cache.account, pending: operationsFor(cache.account.id).length, message: "" });
    } catch (error) {
      if (epoch === generation) {
        onSyncError(error, cache.account);
        if ((error as { status?: number }).status === 409) void refreshAccount();
      }
    }
  }).catch((error) => {
    if (epoch === generation && activeId() === id) onSyncError(error, currentAccount());
  }).finally(() => { flushPromise = undefined; });
  return flushPromise;
}
export async function refreshAndSync() {
  await refreshAccount();
  if (status.phase === "ready") await flushSync();
}
// React's click handler still holds the pre-sync snapshot. Check the live store
// again after the response, including operations queued by a different tab.
function checkExportState(accountId: string) {
  if (!navigator.onLine) throw new Error("当前已离线。请恢复网络，点击“立即同步”后再导出。");
  if (status.phase === "expired") throw new Error("登录已过期。请重新登录原账号，完成同步后再导出。");
  const cache = cacheFor(activeId());
  if (status.account?.id !== accountId || cache?.account.id !== accountId) {
    throw new Error("账号已切换。请确认当前账号后重新导出。");
  }
  if (status.phase !== "ready") throw new Error("同步未完成。请检查网络，点击“立即同步”后再导出。");
  if (status.pending || operationsFor(accountId, true).length) {
    throw new Error("还有待同步记录。请点击“立即同步”，待记录清零后再导出。");
  }
  // An offline tab can revoke access before its storage event reaches React.
  let owner: string | null;
  try { owner = offlineOwner(); }
  catch { throw new Error("无法确认当前账号。请检查浏览器存储权限后重新同步。"); }
  if (owner !== accountId) throw new Error("无法确认登录状态。请检查浏览器存储权限，重新登录原账号后再导出。");
  return cache.revision;
}

export async function requestAccountExport(accountId: string) {
  if (!navigator.onLine) throw new Error("当前已离线。请恢复网络，点击“立即同步”后再导出。");
  await refreshAndSync();
  const revision = checkExportState(accountId);
  let data: ServerProgress & { schemaVersion: number; exportedAt: string };
  try {
    data = await api("/api/account/export");
  } catch (error) {
    if ((error as { status?: number }).status === 401) {
      await refreshAccount();
      throw new Error("登录已过期。请重新登录原账号，完成同步后再导出。");
    }
    throw new Error("无法下载学习数据。请检查网络，确认同步成功后重试。");
  }
  const latest = checkExportState(accountId);
  if (data?.account?.id !== accountId || data.schemaVersion !== 1 || data.progress?.version !== 2 ||
      typeof data.exportedAt !== "string" || !Number.isFinite(Date.parse(data.exportedAt)) ||
      !Number.isSafeInteger(data.revision) || data.revision < Math.max(revision, latest)) {
    throw new Error("账号或学习数据已变化，未下载文件。请确认账号并重新同步后再导出。");
  }
  return data;
}

export function startAccountSync() {
  if (guestPreview || started) return () => {};
  started = true;
  void refreshAndSync();
  const update = () => { if (Date.now() >= retryAt) void refreshAndSync(); };
  const storage = (event: StorageEvent) => {
    if (event.key !== ACTIVE_KEY && event.key !== null) {
      emit();
      // Rendering another tab's cache or theme change must not write a new
      // server snapshot back to it. Only new outbox entries need an upload.
      const id = activeId();
      if (id && event.key.startsWith(operationPrefix(id))) update();
      return;
    }
    // Sign-out removes the offline access key first. Its in-flight refresh
    // cannot update this tab after the active account has changed.
    let id: string | null;
    try { id = window.localStorage.getItem(ACTIVE_KEY); }
    catch { update(); return; }
    generation++;
    nextProbe = retryAt = 0;
    activeMemory = id;
    confirmLearningScope(id);
    resetAiCourseCache();
    // The switching tab cleared shared storage. Drop only this tab's old key.
    clearByokConfig(true);
    setStatus({ phase: id ? "loading" : "guest", account: null, pending: 0, message: "" });
    // A second switch or logout can supersede this one while the old refresh settles.
    const epoch = generation;
    if (id) void Promise.resolve(refreshPromise).then(() => {
      if (started && epoch === generation && activeId() === id) update();
    });
  };
  window.addEventListener("online", update);
  window.addEventListener("focus", update);
  window.addEventListener("storage", storage);
  const timer = window.setInterval(update, 30_000);
  return () => {
    started = false;
    window.removeEventListener("online", update);
    window.removeEventListener("focus", update);
    window.removeEventListener("storage", storage);
    window.clearInterval(timer);
  };
}
export async function authenticate(action: "signup" | "login", credentials: { username: string; password: string; displayName?: string; inviteCode?: string; progress?: StudyProgress }) {
  const active = currentAccount();
  if (active && credentials.username.trim().toLowerCase() !== active.username && operationsFor(active.id).length) throw new Error("当前账号还有待同步记录，请先恢复连接完成同步，再切换账号。");
  const { progress: localProgress, ...fields } = credentials;
  const deferred = localProgress && (localProgress.customBooks?.length || new TextEncoder().encode(JSON.stringify(localProgress)).length > 208_000);
  let data: ServerProgress;
  try {
    data = await api("/api/account", "POST", { action, ...fields, progress: deferred ? undefined : localProgress }) as ServerProgress;
  } catch (error) {
    if (typeof window !== "undefined" && (error as { status?: number }).status === 403 && !status.inviteRequired) {
      void refreshAccount();
    }
    throw error;
  }
  generation++;
  retryAt = 0;
  const cache = storeCache(data);
  activate(cache.account);
  setStatus({ phase: "ready", account: cache.account, pending: operationsFor(cache.account.id).length, message: "" });
  if (localProgress && deferred) queueLocalImport(localProgress);
  await flushSync();
  if (status.phase === "ready" && operationsFor(cache.account.id).length) await flushSync();
  return data.account;
}
export async function changePassword(currentPassword: string, newPassword: string) {
  try {
    const data = await api("/api/account", "POST", { action: "change-password", currentPassword, newPassword }) as ServerProgress;
    if (activeId() !== data.account.id) generation++;
    const cache = storeCache(data);
    activate(cache.account);
    const pending = operationsFor(cache.account.id).length;
    if (status.phase !== "syncing") {
      setStatus({ phase: "ready", account: cache.account, pending, message: "" });
    }
    if (pending) void Promise.resolve(flushPromise).then(() => flushSync());
    return data.account;
  } catch (error) {
    if ((error as { status?: number }).status === 401) await refreshAccount();
    throw error;
  }
}
export function queueLocalImport(progress: StudyProgress) {
  let projected = normalizeProgress(JSON.parse(accountProgressSnapshot() ?? "{}"));
  for (const book of progress.customBooks ?? []) projected = addImportedBook(projected, book);
  for (const book of progress.customBooks ?? []) {
    if (!queueOperation({ ...operationBase(), type: "wordbook-import", book })) return false;
  }
  const snapshot = { ...progress, customBooks: undefined };
  const send = (part: StudyProgress) => queueOperation({ ...operationBase(), type: "import", progress: part });
  const fits = (part: StudyProgress) => new TextEncoder().encode(JSON.stringify(part)).length <= 208_000;
  if (fits(snapshot)) return send(snapshot);

  // nextBatch cannot split an individual operation. Keep the history, collection
  // and spelling snapshots independently replayable within the HTTP byte limit.
  const { wordCollection, spelling, ...history } = snapshot;
  if (fits(history)) {
    if (!send(history)) return false;
  } else {
    // normalizeProgress accepts activity IDs only with the matching word history.
    // Send that history with each date range. mergeProgress takes maxima, not sums.
    const dates = Object.entries(history.activity);
    const sendHistory = (entries: typeof dates): boolean => {
      const part = { ...history, activity: Object.fromEntries(entries) };
      if (fits(part)) return send(part);
      if (entries.length < 2) throw new Error("学习记录过大，请保留本机记录。");
      const middle = Math.floor(entries.length / 2);
      return sendHistory(entries.slice(0, middle)) && sendHistory(entries.slice(middle));
    };
    if (!sendHistory(dates)) return false;
  }
  if (wordCollection && !send({ ...createProgress(), wordCollection })) return false;
  if (spelling && !send({ ...createProgress(), spelling })) return false;
  return true;
}
export async function signOut() {
  await flushSync();
  const account = currentAccount();
  if (account && operationsFor(account.id).length) throw new Error("还有未同步记录，请恢复连接并同步后再退出。");
  await api("/api/account", "DELETE", {});
  resetAiCourseCache();
  clearByokConfig();
  generation++;
  activeMemory = null;
  setItem(ACCESS_KEY, null);
  setItem(ACTIVE_KEY, null);
  confirmLearningScope(null);
  setStatus({ phase: "guest", account: null, pending: 0, message: "" });
}
export function useAccountSync() {
  return useSyncExternalStore((callback) => { window.addEventListener(EVENT, callback); window.addEventListener("storage", callback); return () => { window.removeEventListener(EVENT, callback); window.removeEventListener("storage", callback); }; }, () => status, () => serverStatus);
}
