// Shared by the Next client and the static offline document. No private data
// lives in this file or Cache Storage. The durable outbox is the app's own.
export const ACTIVE_KEY = "lexi-active-account-v1";
export const CACHE_PREFIX = "lexi-account-cache-v1:";
export const ACCESS_KEY = "lexi-offline-access-v1";
export const BOOK_PREFIX = "lexi-offline-book-v1:";
export const operationPrefix = (id) => "lexi-pending-v1:" + id + ":";
const bookPrefix = (id) => BOOK_PREFIX + id + ":";
const changed = "学习空间已变化，请联网确认登录后重新打开。";

function keys(prefix) {
  const result = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(prefix)) result.push(key);
  }
  return result;
}

export function offlineOwner() {
  const id = localStorage.getItem(ACTIVE_KEY);
  return id && id === localStorage.getItem(ACCESS_KEY) ? id : null;
}

function requireOwner(id) {
  if (!id || id !== offlineOwner()) throw new Error(changed);
}

function accountCache(id) {
  requireOwner(id);
  const cache = JSON.parse(localStorage.getItem(CACHE_PREFIX + id));
  if (cache?.account?.id !== id || !cache.progress) throw new Error(changed);
  return cache;
}

export function pendingCount(id) {
  requireOwner(id);
  return keys(operationPrefix(id)).length;
}

function validChoice(n) {
  return Number.isInteger(n) && n >= 0 && n < 4;
}

function validBook(book, id, bookId) {
  return book?.owner === id && book.id === bookId && typeof book.name === "string" &&
    Array.isArray(book.words) && book.words.length > 0 && book.words.length <= 100 &&
    book.words.every((word) => word && typeof word.id === "string" &&
      typeof word.word === "string" && Array.isArray(word.choices) && word.choices.length === 4 &&
      word.choices.every((c) => typeof c === "string") && validChoice(word.answerIndex) &&
      /^[0-9a-f-]{36}$/.test(word.operationId) && (word.pick === null || validChoice(word.pick)));
}

function loadBook(id, key) {
  const raw = localStorage.getItem(key);
  let book;
  try { book = JSON.parse(raw); } catch { return null; }
  return validBook(book, id, key.slice(bookPrefix(id).length)) ? book : null;
}

function applyChoices(book, answers) {
  let dirty = false;
  for (const word of book.words) {
    const answer = answers.get(word.operationId);
    if (word.pick === null && answer?.wordId === word.id && validChoice(answer.choiceIndex)) {
      word.pick = answer.choiceIndex;
      dirty = true;
    }
  }
  return dirty;
}

// A bad snapshot can be removed without deleting the independent answer queue.
export function offlineBooks(id) {
  const { progress } = accountCache(id);
  const prefix = bookPrefix(id);
  const archived = new Set(Object.keys(progress.bookMetadata ?? {}).filter((key) => progress.bookMetadata[key].archived));
  const operations = readOperations(id);
  const awaiting = new Map(operations.filter((op) => op.type === "answer").map((op) => [op.id, op]));
  const updates = operations.filter((op) => op.type === "wordbook-update" && op.archived !== undefined);
  for (const op of updates) {
    if (op.archived) archived.add(op.bookId);
    else archived.delete(op.bookId);
  }
  return keys(prefix).map((key) => {
    const bookId = key.slice(prefix.length);
    const book = loadBook(id, key);
    if (!book) return { id: bookId, name: "损坏的离线副本", unavailable: "请移除后重新准备" };
    if (archived.has(bookId)) return { id: bookId, name: book.name, unavailable: "已归档" };
    applyChoices(book, awaiting);
    return book;
  });
}

// A round gets a fixed ID per question. Another tab or a retry after a lost
// response can only submit the same operation, never a second attempt.
export function prepareBook(id, book, words) {
  accountCache(id);
  const copy = {
    owner: id, id: book.id, name: book.name,
    words: words.map(({ id, word, context, contextZh, prompt, choices, answerIndex, explanation, phonetic, partOfSpeech,
      meaning, unit, hasExample, tatoebaId, enDef, forms }) => ({
      id, word, context, contextZh, prompt, choices, answerIndex, explanation, phonetic, partOfSpeech,
      meaning, unit, hasExample, tatoebaId, enDef, forms,
      operationId: crypto.randomUUID(), pick: null,
    })),
  };
  if (!validBook(copy, id, book.id)) throw new Error("词书内容不完整，请联网重新准备。");
  requireOwner(id);
  localStorage.setItem(bookPrefix(id) + book.id, JSON.stringify(copy));
}

export function removeBook(id, bookId) {
  requireOwner(id);
  localStorage.removeItem(bookPrefix(id) + bookId);
}

export function saveChoice(id, bookId, operationId, choiceIndex) {
  const book = offlineBooks(id).find((item) => item.id === bookId);
  const word = book?.words?.find((w) => w.pick === null);
  if (!word || word.operationId !== operationId || !validChoice(choiceIndex)) {
    throw new Error("题目已变化，请重新打开这本词书。");
  }
  const key = operationPrefix(id) + operationId;
  // Queue first. A full disk must never advance the round without an answer.
  requireOwner(id);
  localStorage.setItem(key, JSON.stringify({
    id: operationId, type: "answer", wordId: word.id, choiceIndex,
    at: new Date().toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  }));
  word.pick = choiceIndex;
  // Replacing null with a single digit shrinks the existing snapshot.
  try {
    requireOwner(id);
    localStorage.setItem(bookPrefix(id) + book.id, JSON.stringify(book));
  } catch {
    throw new Error("答案已进入待同步队列，但练习位置未保存。请保留页面，检查浏览器存储后重试。");
  }
}

function readOperations(id) {
  const prefix = operationPrefix(id);
  return keys(prefix).map((key) => {
    const op = JSON.parse(localStorage.getItem(key));
    if (!op || prefix + op.id !== key) throw new Error("待同步记录有误，请保留本机数据。");
    return op;
  }).sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
}

/** @param {import("../lib/sync-types").SyncOperation[]} operations */
export function nextBatch(operations) {
  const batch = [];
  let bytes = 0;
  for (const op of operations) {
    const length = new TextEncoder().encode(JSON.stringify(op)).length;
    if (batch.length && (bytes + length > 210_000 || batch.length >= 100)) break;
    batch.push(op);
    bytes += length;
  }
  return batch;
}

// A missing session cookie can yield a successful anonymous response even
// while the database is unavailable. Only an explicit 503 signals an outage.
export async function checkAccountService() {
  const response = await fetch("/api/health", {
    credentials: "omit", cache: "no-store", signal: AbortSignal.timeout(4_000),
  }).catch(() => null);
  if (response?.status === 503) {
    throw Object.assign(new Error("账号服务暂不可用，请稍后重试。"), { status: 503 });
  }
}

/** @param {unknown} [body] */
export async function syncRequest(path, method = "GET", body = undefined) {
  const response = await fetch(path, {
    method, credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(12_000),
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  // Reverse proxies may return an HTML error. Preserve the HTTP status so
  // callers can back off without treating a service outage as an expired login.
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw Object.assign(new Error(result?.error || (response.status === 503
      ? "账号服务暂不可用，请稍后重试。" : "请求未完成，请稍后重试。")), { status: response.status });
  }
  return response.json();
}

// Read the queue *inside* this lock. The first tab may already have drained
// it by the time the second one resumes. Older browsers rely on server IDs.
/** @param {() => Promise<void>} task */
export async function withSyncLock(id, task) {
  if (globalThis.navigator?.locks) {
    await navigator.locks.request("lexi-progress-sync:" + id, task);
  } else {
    await task();
  }
}

// A crash between the outbox and position writes must not put an already
// answered card back into the round once the server confirms its operation.
function repairPositions(id, operations) {
  const answers = new Map(operations.filter((op) => op.type === "answer").map((op) => [op.id, op]));
  if (!answers.size) return;
  // The regular app also supports memory-only answers when storage is blocked.
  try { if (offlineOwner() !== id) return; } catch { return; }
  for (const key of keys(bookPrefix(id))) {
    const book = loadBook(id, key);
    if (book && applyChoices(book, answers)) {
      requireOwner(id);
      localStorage.setItem(key, JSON.stringify(book));
    }
  }
}

export async function submitBatch(accountId, operations) {
  repairPositions(accountId, operations);
  const data = await syncRequest("/api/progress", "POST", { accountId, operations });
  if (data.account?.id !== accountId || !data.progress || !Number.isInteger(data.revision) ||
      !Array.isArray(data.acknowledged) || data.acknowledged.length !== operations.length ||
      !operations.every((op) => data.acknowledged.includes(op.id))) {
    throw new Error("无法确认同步结果，已保留待同步记录。");
  }
  return data;
}

function updateCache(id, { account, progress, revision }) {
  if (accountCache(id).revision < revision) {
    localStorage.setItem(CACHE_PREFIX + id, JSON.stringify({ account, progress, revision }));
  }
}

// The static page may be the only open tab. Never adopt a different account
// here. Revalidate before sending, and recheck ownership after each await.
export async function reconnect(id) {
  requireOwner(id);
  try {
    const current = await syncRequest("/api/account");
    requireOwner(id);
    if (current.account?.id !== id) throw Object.assign(new Error(changed), { status: 401 });
    await withSyncLock(id, async () => {
      requireOwner(id);
      let batch = nextBatch(readOperations(id));
      if (!batch.length) updateCache(id, current);
      while (batch.length) {
        const data = await submitBatch(id, batch);
        requireOwner(id);
        for (const key of data.acknowledged) localStorage.removeItem(operationPrefix(id) + key);
        updateCache(id, data);
        batch = nextBatch(readOperations(id));
      }
    });
  } catch (error) {
    if ([401, 409].includes(error.status) && offlineOwner() === id) localStorage.removeItem(ACCESS_KEY);
    throw error;
  }
}

// Imported CSVs assign the answer by row number. Vary the visible positions
// by word, retaining original indices for stored answers and server scoring.
// This order is stable across reloads, trial questions and offline practice.
export function choiceOrder(id) {
  const order = [0, 1, 2, 3];
  if (!id.startsWith("custom-")) return order;
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  for (let i = 3; i > 0; i--) {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    const j = (hash >>> 0) % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
