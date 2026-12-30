// Production loopback archive with synthetic accounts only. See docs/queue-observer.md.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const origin = new URL(process.env.LEXI_PWA_ORIGIN);
assert.equal(origin.origin, process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.protocol, "http:");
assert.ok(origin.port && !["3000", "3404", "41932", "41945", "41961", "41965", "41985", "41991", "41992", "41995"].includes(origin.port));
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/tmp\/lexi-[^/]+\//);
const output = process.env.LEXI_TEST_OUTPUT;
if (output) await mkdir(output, { recursive: true });
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ headless: true, executablePath: process.env.LEXI_PWA_CHROME });
const headers = { Origin: origin.origin };
const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const errors = [];
const button = (page, name) => page.getByRole("button", { name, exact: true });
const control = page => button(page, "待同步明细");
const details = page => page.locator("#queue-details");
const unknown = "本机待同步数量未知";
const empty = "本机待同步 0 条";
const summary = (page, expected) => details(page).getByText(expected, { exact: true }).waitFor();

async function until(check, label) {
  for (let i = 0; i < 150; i++) {
    if (await check()) return;
    await delay(50);
  }
  assert.fail(label);
}
async function profile(mobile = false) {
  const context = await browser.newContext({
    baseURL: origin.origin, hasTouch: mobile, isMobile: mobile,
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 },
  });
  context.setDefaultTimeout(8000);
  context.on("page", page => {
    page.on("download", () => errors.push("unexpected download"));
    page.on("pageerror", error => errors.push(error.name));
  });
  return context;
}
async function signup(context) {
  const data = { action: "signup", username: "queue_" + randomUUID().slice(0, 8), displayName: "本机测试", password: randomUUID() };
  const response = await context.request.post("/api/account", { headers, data });
  assert.equal(response.status(), 200);
  return (await response.json()).account.id;
}
async function server(context) {
  const response = await context.request.get("/api/account");
  assert.equal(response.status(), 200);
  const { account, progress, revision } = await response.json();
  return account ? { progress: hash(progress), account: hash(account.id), revision } : null;
}
async function library(context) {
  const page = await context.newPage();
  await page.goto("/wordbooks");
  await control(page).waitFor();
  assert.equal(await control(page).getAttribute("aria-expanded"), "false");
  assert.equal(await details(page).textContent(), "");
  await until(() => page.evaluate(() => !!navigator.serviceWorker.controller), "missing controller");
  return page;
}

// Only the harness examines bytes in the disposable fixture, outside each audit.
async function state(page) {
  const data = await page.evaluate(async () => {
    const local = Object.entries(localStorage).sort();
    const cache = [];
    for (const name of await caches.keys()) {
      const bucket = await caches.open(name);
      for (const request of await bucket.keys()) {
        const response = await bucket.match(request);
        const bytes = await crypto.subtle.digest("SHA-256", await response.arrayBuffer());
        cache.push([name, request.url, response.status, [...response.headers], [...new Uint8Array(bytes)]]);
      }
    }
    return { local, cache, session: Object.entries(sessionStorage).sort(),
      queue: local.filter(([key]) => key.startsWith("lexi-pending-v1:")),
      copies: local.filter(([key]) => key.startsWith("lexi-offline-book-v1:")) };
  });
  return { count: data.queue.length, ...Object.fromEntries(Object.entries(data).map(([key, value]) => [key, hash(value)])) };
}
async function assertDetails(page, expected, rows = []) {
  await summary(page, expected);
  const panel = details(page);
  assert.deepEqual(await panel.locator("dl > div").evaluateAll(items =>
    items.map(item => [item.querySelector("dt").textContent, item.querySelector("dd").textContent])), rows);
  const text = await panel.innerText();
  assert.match(text, /在线.*即使本机队列为空.*不能确认服务器已收到全部记录/s);
  assert.match(text, /网络稳定后.*账号与同步/);
  if (expected === unknown) assert.doesNotMatch(text, /\d/);
  assert.doesNotMatch(await panel.innerHTML(), /[a-f0-9]{8}-[a-f0-9]{4}|lexi-|queue_|本机测试|私有|allocate|resilient|cet4|分配|daily|\.csv|UTC|password|cookie|token|devicePixelRatio/i);
  assert.equal(await panel.locator("button, a, input, form").count(), 0);
}
async function audit(page, label, action, expected, rows) {
  // Complete scrolling and automatic link prefetch before observing the interaction.
  await control(page).evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await delay(520);
  const context = page.context();
  const before = await state(page);
  const remote = await server(context);
  const url = page.url();
  const traffic = [];
  const request = req => traffic.push([req.method(), new URL(req.url()).pathname]);
  const navigate = () => traffic.push("navigation");
  await page.evaluate(() => {
    const unexpected = [];
    const restore = [];
    function watch(proto, method) {
      const original = proto?.[method];
      if (!original) return;
      restore.push(() => { proto[method] = original; });
      proto[method] = function (...args) {
        if (method !== "getItem" || !["lexi-active-account-v1", "lexi-offline-access-v1"].includes(args[0])) {
          unexpected.push(method === "getItem" ? "read " + args[0].split(":")[0] : method);
        }
        return original.apply(this, args);
      };
    }
    for (const method of ["setItem", "removeItem", "clear", "getItem"]) watch(Storage.prototype, method);
    for (const method of ["add", "addAll", "delete", "put"]) watch(Cache.prototype, method);
    for (const method of ["open", "delete"]) watch(CacheStorage.prototype, method);
    for (const method of ["update", "unregister"]) watch(ServiceWorkerRegistration.prototype, method);
    watch(ServiceWorkerContainer.prototype, "register");
    watch(ServiceWorker.prototype, "postMessage");
    watch(globalThis, "fetch");
    watch(Navigator.prototype, "sendBeacon");
    watch(XMLHttpRequest.prototype, "send");
    watch(globalThis.LockManager?.prototype, "request");
    watch(globalThis.Permissions?.prototype, "query");
    watch(globalThis.StorageManager?.prototype, "estimate");
    watch(globalThis.IDBFactory?.prototype, "open");
    window.finishAudit = () => {
      for (const undo of restore) undo();
      delete window.finishAudit;
      return unexpected;
    };
  });
  context.on("request", request);
  page.on("framenavigated", navigate);
  let calls;
  try {
    await action();
    if (expected === null) {
      assert.equal(await control(page).getAttribute("aria-expanded"), "false");
      assert.equal(await details(page).textContent(), "");
    } else {
      assert.equal(await control(page).getAttribute("aria-expanded"), "true");
      await assertDetails(page, expected, rows);
    }
    await delay(140);
  } finally {
    context.off("request", request);
    page.off("framenavigated", navigate);
    calls = await page.evaluate(() => window.finishAudit());
  }
  assert.deepEqual(traffic, [], label);
  assert.deepEqual(calls, [], label);
  assert.equal(page.url(), url);
  assert.deepEqual(await state(page), before, label);
  assert.deepEqual(await server(context), remote, label);
  console.log("PASS audit", label, { pending: before.count, revision: remote?.revision, requests: traffic.length, forbidden: calls.length });
}

async function shot(page, name, width, height, font = 16) {
  await page.setViewportSize({ width, height });
  await page.evaluate(async font => {
    document.documentElement.style.fontSize = font + "px";
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, font);
  assert.deepEqual(await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth]), [width, width]);
  assert.ok(await control(page).evaluate(el => {
    el.scrollIntoView({ block: "center", behavior: "instant" });
    const box = el.getBoundingClientRect();
    return box.width >= 44 && box.height >= 44 && box.left >= 0 && box.right <= innerWidth &&
      el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  }), "touch target");
  assert.ok(await details(page).evaluate(el => [el, ...el.querySelectorAll("dt, dd, strong, p")].every(item => {
    const box = item.getBoundingClientRect();
    return item.scrollWidth <= item.clientWidth + 1 && box.left >= 0 && box.right <= innerWidth;
  })));
  assert.ok(await details(page).locator("dd").evaluateAll(items => items.every(item =>
    Math.abs(item.getBoundingClientRect().top - item.previousElementSibling.getBoundingClientRect().top) <= 2
  )), "keep the count beside its label");
  await details(page).evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  if (output) await page.screenshot({ path: join(output, name + ".png"), animations: "disabled" });
}

async function desktop() {
  const context = await profile();
  const guest = await library(context);
  await control(guest).focus();
  await audit(guest, "guest, Enter", () => guest.keyboard.press("Enter"), unknown);
  await shot(guest, "guest-1280", 1280, 900);
  await audit(guest, "collapse, Space", () => guest.keyboard.press("Space"), null);
  await guest.keyboard.press("Tab");
  assert.ok(await button(guest, "检查这台设备").evaluate(el => el === document.activeElement));
  await guest.close();
  await signup(context);
  const page = await library(context);
  await audit(page, "confirmed empty queue", () => control(page).click(), empty);
  await shot(page, "empty-1280", 1280, 900);
  await context.close();
}

async function prepare(page) {
  await page.getByLabel("离线词书", { exact: true }).selectOption("daily");
  await button(page, "准备离线学习").tap();
  await button(page, "移除离线副本").waitFor();
}
const one = "本机待同步 1 条 · 1 类操作";
const oneRow = [["选择题作答", "1 条"]];
const multiple = "本机待同步 9 条 · 8 类操作";
const mixedRows = [
  ["选择题作答", "1 条"], ["收藏与自评", "2 条"], ["拼写记录与设置", "1 条"],
  ["学习计划", "1 条"], ["每日目标与当前词书", "1 条"], ["添加词书", "1 条"],
  ["词书管理", "1 条"], ["带入本机进度", "1 条"],
];

// Exercise the actual offline answer and current book controls. A synthetic
// fixture in the second tab adds the remaining six operation types.
async function answerOffline(context) {
  const practice = await context.newPage();
  await context.setOffline(true);
  await practice.goto("/app");
  await button(practice, "开始练习").tap();
  await practice.getByRole("heading", { name: "allocate", exact: true }).waitFor();
  await practice.locator(".choice").nth(1).tap();
  await practice.reload();
  await practice.getByRole("heading", { name: "resilient", exact: true }).waitFor();
  return practice;
}

async function addFixture(peer, accountId) {
  const preview = previewWordbook([
    "word,meaning,context,distractor1,distractor2,distractor3",
    "trail,小路,The trail leads to the beach.,椅子,外套,糖",
  ].join("\n"));
  const book = makeImportedBook("私有词书", "本机测试", preview.words, new Date().toISOString());
  const ops = [
    { type: "word-collection", wordId: "allocate", field: "favorite", value: true },
    { type: "word-collection", wordId: "allocate", field: "familiarity", value: "known" },
    { type: "spelling-attempt", enabled: true },
    { type: "study-plan", dailyGoal: 12, plan: { newLimit: 2, reviewLimit: 4, order: "review-first", strategy: "due" } },
    { type: "wordbook-import", book },
    { type: "wordbook-update", bookId: book.id, name: "私有改名" },
    { type: "import", progress: { version: 2, words: {}, dailyGoal: 6, activeWordbook: "daily", activity: {} } },
  ].map((item, index) => ({ ...item, at: new Date(Date.now() + index).toISOString(), id: randomUUID(), timezone: "UTC" }));
  await peer.evaluate(({ accountId, ops }) => {
    if (localStorage.getItem("lexi-active-account-v1") !== accountId) throw Error("wrong fixture owner");
    for (const op of ops) localStorage.setItem("lexi-pending-v1:" + accountId + ":" + op.id, JSON.stringify(op));
  }, { accountId, ops });
}

async function mobile() {
  const context = await profile(true);
  const accountId = await signup(context);
  const page = await library(context);
  await prepare(page);
  const initial = await server(context);
  const peer = await answerOffline(context);
  await page.locator("#offline").getByText(/本机 1 条待同步（答案 1 条）/).waitFor();
  await audit(page, "offline answer", () => control(page).tap(), one, oneRow);
  const card = page.locator(".library-card").filter({ hasText: "大学英语四级" });
  await card.getByRole("button", { name: "设为当前" }).tap();
  const two = "本机待同步 2 条 · 2 类操作";
  const pair = [...oneRow, ["每日目标与当前词书", "1 条"]];
  await assertDetails(page, two, pair);
  await control(page).tap();
  await audit(page, "answer and preference from UI", () => control(page).tap(), two, pair);
  await addFixture(peer, accountId);
  await assertDetails(page, multiple, mixedRows);
  await control(page).tap();
  await audit(page, "all eight operation types", () => control(page).tap(), multiple, mixedRows);
  await shot(page, "mixed-390", 390, 844);
  await shot(page, "mixed-320", 320, 680);
  await shot(page, "large-320", 320, 680, 24);
  await shot(page, "landscape", 844, 390);
  await audit(page, "landscape collapse", () => control(page).tap(), null);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.deepEqual(await server(context), initial);
  await control(page).tap();
  await assertDetails(page, multiple, mixedRows);
  const pending = await state(page);
  assert.equal(pending.count, 9);

  // Both tabs reconnect. Let the real server commit, withholding only the
  // response from the browser. Never infer a receipt from navigator.onLine.
  const posts = [];
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  await context.route("**/api/progress", async route => {
    const response = await route.fetch();
    posts.push({ response: response.status(), data: route.request().postDataJSON() });
    await hold;
    await route.fulfill({ response });
  });
  let committed;
  try {
    await context.setOffline(false);
    await until(() => posts.length > 0, "missing batch");
    assert.equal(posts[0].response, 200);
    assert.equal(posts[0].data.operations.length, 9);
    committed = await server(context);
    assert.equal(committed.revision, initial.revision + 9);
    await assertDetails(page, unknown);
    await page.locator("#offline").getByText("在线 · 本机待同步数量未知", { exact: true }).waitFor();
    await control(page).tap();
    await audit(page, "delayed receipt", () => control(page).tap(), unknown);
    await shot(page, "delayed", 390, 844);
    const waiting = await state(page);
    assert.equal(waiting.queue, pending.queue);
    assert.equal(waiting.copies, pending.copies);
  } finally { release(); }
  await assertDetails(page, empty);
  await peer.getByRole("heading", { name: "resilient", exact: true }).waitFor();
  for (let i = 0; i < 2; i++) {
    await context.setOffline(true);
    await context.setOffline(false);
    await page.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
    await assertDetails(page, empty);
  }
  assert.equal(posts.length, 1);
  assert.equal((await state(page)).count, 0);
  assert.equal((await state(page)).copies, pending.copies);
  assert.deepEqual(await server(context), committed);
  // Also replay the very same batch against the disposable API. A second
  // delivery of its IDs must not increment attempts or the revision.
  const replay = await context.request.post("/api/progress", { headers, data: posts[0].data });
  assert.equal(replay.status(), 200);
  const { progress } = await replay.json();
  assert.equal(progress.words.allocate.attempts, 1);
  assert.equal(progress.wordCollection.allocate.favorite.value, true);
  assert.equal(progress.wordCollection.allocate.familiarity.value, "known");
  assert.equal(progress.dailyGoal, 12);
  assert.deepEqual(await server(context), committed);
  await context.setOffline(true);
  await peer.reload();
  await peer.getByRole("heading", { name: "resilient", exact: true }).waitFor();
  await assertDetails(page, empty);
  console.log("PASS two tabs, delayed receipt, repeated reconnect and replay, revision +9, exact picks retained");
  await context.close();
}

async function faults() {
  const context = await profile(true);
  const accountId = await signup(context);
  const page = await library(context);
  await prepare(page);
  const peer = await answerOffline(context);
  const prefix = "lexi-pending-v1:" + accountId + ":";
  await control(page).tap();
  await assertDetails(page, one, oneRow);
  const before = await state(page);
  const original = await page.evaluate(prefix => Object.entries(localStorage).find(([key]) => key.startsWith(prefix)), prefix);
  const [key, value] = original;
  const restore = async () => {
    await peer.evaluate(([key, value]) => localStorage.setItem(key, value), original);
    await assertDetails(page, one, oneRow);
  };
  for (const [label, bad] of [
    ["invalid JSON", "{"],
    ["unknown type", JSON.stringify({ ...JSON.parse(value), type: "private" })],
    ["wrong operation ID", JSON.stringify({ ...JSON.parse(value), id: randomUUID() })],
  ]) {
    await peer.evaluate(([key, bad]) => localStorage.setItem(key, bad), [key, bad]);
    await assertDetails(page, unknown);
    await control(page).tap();
    await audit(page, label, () => control(page).tap(), unknown);
    await restore();
  }
  // A malformed key must not be mistaken for a second valid entry.
  await peer.evaluate(prefix => localStorage.setItem(prefix + "bad", "{}"), prefix);
  await assertDetails(page, unknown);
  await control(page).tap();
  await audit(page, "bad key", () => control(page).tap(), unknown);
  await peer.evaluate(prefix => localStorage.removeItem(prefix + "bad"), prefix);
  await assertDetails(page, one, oneRow);

  // No event accompanies an edit in this document. Replacing a key must
  // invalidate the summary even when the number of keys is unchanged.
  await control(page).tap();
  const swapped = randomUUID();
  await page.evaluate(({ key, prefix, swapped }) => {
    localStorage.removeItem(key);
    localStorage.setItem(prefix + swapped, JSON.stringify({
      id: swapped, type: "preferences", dailyGoal: 10, at: new Date().toISOString(), timezone: "UTC",
    }));
  }, { key, prefix, swapped });
  await audit(page, "same count with replaced key", () => control(page).tap(), unknown);
  await page.evaluate(({ prefix, swapped, key, value }) => {
    localStorage.removeItem(prefix + swapped);
    localStorage.setItem(key, value);
    window.dispatchEvent(new Event("lexi-offline-change"));
  }, { key, value, prefix, swapped });
  await control(page).tap();
  await audit(page, "restored snapshot", () => control(page).tap(), one, oneRow);
  // Deliberately change the observed key count without a sync status event.
  await page.evaluate(key => {
    localStorage.removeItem(key);
    window.dispatchEvent(new Event("lexi-offline-change"));
  }, key);
  await assertDetails(page, unknown);
  await control(page).tap();
  await audit(page, "memory and disk disagree", () => control(page).tap(), unknown);
  await restore();
  await page.evaluate(() => {
    const read = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      if (key.startsWith("lexi-pending-v1:")) throw new DOMException("test", "SecurityError");
      return read.call(this, key);
    };
    window.restoreRead = () => {
      Storage.prototype.getItem = read;
      delete window.restoreRead;
      window.dispatchEvent(new Event("lexi-offline-change"));
    };
    window.dispatchEvent(new Event("lexi-offline-change"));
  });
  await assertDetails(page, unknown);
  await control(page).tap();
  await audit(page, "queue read denied", () => control(page).tap(), unknown);
  await shot(page, "denied", 390, 844);
  await page.evaluate(() => window.restoreRead());
  await assertDetails(page, one, oneRow);
  assert.deepEqual(await state(page), before);

  await peer.evaluate(() => localStorage.removeItem("lexi-offline-access-v1"));
  await assertDetails(page, unknown);
  await control(page).tap();
  await audit(page, "locked by another tab", () => control(page).tap(), unknown);
  assert.equal(await page.getByRole("link", { name: /打开离线练习/ }).count(), 0);
  await shot(page, "locked", 390, 844);
  assert.equal((await context.request.delete("/api/account", { headers, data: {} })).status(), 200);
  await context.setOffline(false);
  await page.locator("#offline > p").filter({ hasText: /登录已过期/ }).waitFor();
  await audit(page, "expired session", () => control(page).tap(), unknown);
  await shot(page, "expired", 390, 844);
  assert.equal((await state(page)).queue, before.queue);
  assert.equal((await state(page)).copies, before.copies);
  await context.close();
}

async function switchWhileWaiting() {
  const context = await profile(true);
  const first = await signup(context);
  const page = await library(context);
  await prepare(page);
  const peer = await answerOffline(context);
  await control(page).tap();
  await assertDetails(page, one, oneRow);
  const pending = await state(page);
  // Leave the second tab free to open the next account while the first tab
  // alone is submitting the answer. Hold a real successful response.
  await peer.goto("about:blank");
  let release, committed = false;
  const hold = new Promise(resolve => { release = resolve; });
  await page.route("**/api/progress", async route => {
    const response = await route.fetch();
    committed = response.status() === 200;
    await hold;
    await route.fulfill({ response });
  });
  let second, initial;
  const late = page.waitForResponse("**/api/progress");
  try {
    await context.setOffline(false);
    await until(() => committed, "no committed response");
    await assertDetails(page, unknown);
    assert.equal((await server(context)).revision, 1);
    second = await signup(context);
    assert.notEqual(first, second);
    initial = await server(context);
    assert.equal(initial.account, hash(second));
    assert.equal(initial.revision, 0);
    await peer.goto("/wordbooks");
    await button(peer, "准备离线学习").waitFor();
    await page.waitForFunction(id =>
      localStorage.getItem("lexi-active-account-v1") === id &&
      localStorage.getItem("lexi-offline-access-v1") === id, second);
    await button(page, "准备离线学习").waitFor();
    assert.equal(await control(page).getAttribute("aria-expanded"), "false");
    assert.equal(await details(page).innerText(), "");
    await control(page).tap();
    await assertDetails(page, empty);
  } finally { release(); }
  assert.equal((await late).status(), 200);
  await assertDetails(page, empty);
  await control(page).tap();
  await audit(page, "second account after first receipt", () => control(page).tap(), empty);
  await shot(page, "switched", 390, 844);
  assert.deepEqual(await server(context), initial);
  assert.equal((await state(page)).queue, pending.queue);
  assert.equal((await state(page)).copies, pending.copies);
  assert.equal(await page.getByRole("link", { name: /打开离线练习/ }).count(), 0);

  // Observe reads of the inactive namespace across a new snapshot, including
  // an unrelated storage event. Only the harness inspects the saved bytes.
  await context.setOffline(true);
  await page.evaluate(first => {
    const read = Storage.prototype.getItem;
    window.foreignReads = 0;
    Storage.prototype.getItem = function (key) {
      if (key.includes(first)) window.foreignReads++;
      return read.call(this, key);
    };
    window.dispatchEvent(new Event("lexi-offline-change"));
  }, first);
  await peer.evaluate(first => localStorage.setItem("lexi-pending-v1:" + first + ":bad", "{"), first);
  await control(page).tap();
  await audit(page, "unreadable foreign queue ignored", () => control(page).tap(), empty);
  assert.equal(await page.evaluate(() => window.foreignReads), 0);
  await peer.evaluate(first => localStorage.removeItem("lexi-pending-v1:" + first + ":bad"), first);
  assert.equal((await state(page)).queue, pending.queue);
  console.log("PASS old receipt after account switch, no prior-account data read, both outboxes isolated");
  await context.close();
}

try {
  console.log("Chrome", browser.version());
  await desktop();
  await mobile();
  await faults();
  await switchWhileWaiting();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
