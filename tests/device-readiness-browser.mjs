// Run only against a disposable production preview. See docs/device-readiness.md.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const origin = new URL(process.env.LEXI_PWA_ORIGIN);
assert.equal(origin.origin, process.env.LEXI_APP_ORIGIN);
assert.equal(origin.protocol, "http:");
assert.equal(origin.hostname, "127.0.0.1");
assert.ok(origin.port && !["3000", "3404", "41932", "41945", "41961", "41965", "41985"].includes(origin.port));
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/tmp\/lexi-[^/]+\//);
const output = process.env.LEXI_TEST_OUTPUT;
if (output) await mkdir(output, { recursive: true });
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ headless: true, executablePath: process.env.LEXI_PWA_CHROME });
const errors = [];
const headers = { Origin: origin.origin };
const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const button = (tab, name) => tab.getByRole("button", { name, exact: true });
const toggle = tab => button(tab, "检查这台设备");
const retry = tab => button(tab, "重新检查");
const display = tab => tab.locator("#device-check");
const values = tab => display(tab).locator("dd").allTextContents();
const text = (tab, value) => display(tab).getByText(value, { exact: true }).first().waitFor();
async function until(test, message) {
  for (let i = 0; i < 160; i++) {
    if (await test()) return;
    await delay(50);
  }
  assert.fail(message);
}
async function device(mobile = false) {
  const context = await browser.newContext({
    baseURL: origin.origin, isMobile: mobile, hasTouch: mobile,
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 },
  });
  context.setDefaultTimeout(8000);
  context.on("page", tab => {
    tab.on("pageerror", err => errors.push(err.message));
    tab.on("download", () => errors.push("unexpected download"));
  });
  return context;
}
async function signup(context) {
  const data = { action: "signup", username: "check_" + randomUUID().slice(0, 8), displayName: "测试用户", password: randomUUID() };
  assert.equal((await context.request.post("/api/account", { headers, data })).status(), 200);
}
async function server(tab) {
  const response = await tab.context().request.get("/api/progress");
  assert.equal(response.status(), 200);
  const { progress, revision } = await response.json();
  return { progress: hash(progress), revision };
}
async function shot(tab, name, width, height, size = 16) {
  await tab.setViewportSize({ width, height });
  await tab.evaluate(async size => {
    document.documentElement.style.fontSize = size + "px";
    await document.fonts.ready;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, size);
  assert.deepEqual(await tab.evaluate(() => [innerWidth, document.documentElement.scrollWidth]), [width, width]);
  for (const target of [toggle(tab), retry(tab)]) {
    assert.ok(await target.evaluate(el => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return r.width >= 44 && r.height >= 44 && r.left >= 0 && r.right <= innerWidth &&
        el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }), "clipped or covered touch control");
  }
  await display(tab).evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  if (output) await tab.screenshot({ path: join(output, "device-" + name + ".png"), animations: "disabled" });
}

// The test harness fingerprints only its own disposable fixture. Compare all
// bytes, including the original outbox IDs, picks, and cached response bodies.
async function state(tab) {
  const snapshot = await tab.evaluate(async () => {
    const saved = Object.entries(localStorage).sort();
    const cache = [];
    for (const name of await caches.keys()) {
      const bucket = await caches.open(name);
      const items = [];
      for (const request of await bucket.keys()) {
        const response = await bucket.match(request);
        const digest = await crypto.subtle.digest("SHA-256", await response.arrayBuffer());
        items.push([request.url, response.status, [...response.headers], [...new Uint8Array(digest)]]);
      }
      cache.push([name, items]);
    }
    return {
      saved, session: Object.entries(sessionStorage).sort(), cache,
      queue: saved.filter(([k]) => k.startsWith("lexi-pending-v1:")),
      rounds: saved.filter(([k]) => k.startsWith("lexi-offline-book-v1:")),
    };
  });
  return {
    ...Object.fromEntries(Object.entries(snapshot).map(([k, v]) => [k, hash(v)])),
    count: snapshot.queue.length, copies: snapshot.rounds.length,
  };
}

// Observe direct effects as well as net changes. Existing background sync,
// setup, deliberate offline transitions and fixture reads stay outside the window.
async function readOnly(tab, action, label, expected, signedIn = true) {
  // Bring the control into view before measuring. Next prefetches unrelated
  // library links on scroll. Keep the request assertion strict during clicks.
  const control = await display(tab).isVisible() ? retry(tab) : toggle(tab);
  // Let the day/night control finish its focusout read before auditing
  // the device check. Keep the storage allowlist unchanged.
  await control.focus();
  await control.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await delay(650);
  const before = await state(tab);
  const remote = signedIn && await server(tab);
  const traffic = [];
  const request = req => traffic.push([req.method(), new URL(req.url()).pathname, req.headers()["next-router-prefetch"]]);
  const navigate = () => traffic.push("navigation");
  await tab.evaluate(() => {
    const unexpected = [];
    const restores = [];
    function observe(proto, method, forbidden = () => true) {
      if (!proto?.[method]) return;
      const original = proto[method];
      restores.push(() => { proto[method] = original; });
      proto[method] = function (...args) {
        if (forbidden(...args)) unexpected.push(method === "getItem" ? "read " + args[0].split(":")[0] : method);
        return original.apply(this, args);
      };
    }
    for (const method of ["clear", "setItem", "removeItem"]) observe(Storage.prototype, method);
    observe(Storage.prototype, "getItem", key => !["lexi-active-account-v1", "lexi-offline-access-v1"].includes(key));
    for (const method of ["put", "delete", "add", "addAll"]) observe(Cache.prototype, method);
    for (const method of ["open", "delete"]) observe(CacheStorage.prototype, method);
    observe(globalThis.ServiceWorkerContainer?.prototype, "register");
    for (const method of ["update", "unregister"]) observe(globalThis.ServiceWorkerRegistration?.prototype, method);
    observe(globalThis.ServiceWorker?.prototype, "postMessage", msg => JSON.stringify(msg) !== '{"type":"CHECK_OFFLINE_STUDY"}');
    observe(globalThis.StorageManager?.prototype, "estimate");
    observe(globalThis.Permissions?.prototype, "query");
    window.endAudit = () => {
      restores.forEach(restore => restore());
      delete window.endAudit;
      return unexpected;
    };
  });
  tab.context().on("request", request);
  tab.on("framenavigated", navigate);
  let calls;
  try {
    await action();
    await text(tab, expected);
    await delay(120);
  } finally {
    tab.context().off("request", request);
    tab.off("framenavigated", navigate);
    calls = await tab.evaluate(() => window.endAudit());
  }
  assert.deepEqual(traffic, [], label);
  assert.deepEqual(calls, [], label);
  assert.deepEqual(await state(tab), before, label);
  if (signedIn) assert.deepEqual(await server(tab), remote, label);
  console.log("PASS", label, { copies: before.copies, pending: before.count, revision: remote?.revision, requests: traffic.length, unexpectedCalls: calls.length });
}

async function desktop() {
  const context = await device();
  const tab = await context.newPage();
  await tab.goto("/account");
  await toggle(tab).waitFor();
  assert.equal(await toggle(tab).getAttribute("aria-expanded"), "false");
  await until(() => tab.evaluate(() => !!navigator.serviceWorker.controller), "worker did not claim page");
  await toggle(tab).focus();
  await readOnly(tab, () => tab.keyboard.press("Enter"), "guest keyboard", "已就绪", false);
  assert.deepEqual((await values(tab)).slice(2, 5), ["游客", "未知", "未知"]);
  await tab.keyboard.press("Tab");
  assert.ok(await retry(tab).evaluate(el => document.activeElement === el));
  await readOnly(tab, () => tab.keyboard.press("Space"), "guest retry", "已就绪", false);
  await shot(tab, "guest", 1280, 900);
  await toggle(tab).press("Space");
  assert.equal(await display(tab).isVisible(), false);

  await signup(context);
  await tab.goto("/account");
  await tab.getByLabel("离线词书", { exact: true }).selectOption("official-cet4");
  await button(tab, "准备离线学习").click();
  await button(tab, "移除离线副本").waitFor();
  await readOnly(tab, () => toggle(tab).press("Enter"), "prepared", "已就绪");
  assert.deepEqual(await values(tab), ["支持离线功能", "已就绪", "本机已确认", "1 本", "0 条", "浏览器显示在线"]);
  await shot(tab, "prepared", 1280, 900);

  // Same-document edits have no storage event. A stale summary must not
  // continue to advertise a copy after the corresponding key disappears.
  await tab.evaluate(() => {
    const key = Object.keys(localStorage).find(key => key.startsWith("lexi-offline-book-v1:"));
    const copy = localStorage.getItem(key);
    localStorage.removeItem(key);
    window.restoreCopy = () => { localStorage.setItem(key, copy); delete window.restoreCopy; };
  });
  await readOnly(tab, () => retry(tab).click(), "missing local copy key", "已就绪");
  assert.deepEqual((await values(tab)).slice(3, 5), ["未知", "未知"]);
  assert.equal(await tab.getByRole("link", { name: /打开离线练习/ }).count(), 0);
  await tab.evaluate(() => window.restoreCopy());
  await retry(tab).click();
  await text(tab, "1 本");

  // A missing shell is distinct from no reply. Only the test removes a
  // public asset, in this disposable context, before starting the audit.
  assert.equal(await tab.evaluate(async () => (await caches.open("lexi-pwa-public-v8")).delete("/offline-study.js")), true);
  await readOnly(tab, () => retry(tab).click(), "missing shell", "尚未就绪");
  assert.equal(await tab.getByRole("link", { name: /打开离线练习/ }).count(), 0);
  assert.equal((await values(tab))[3], "1 本");
  await tab.evaluate(() => {
    const post = ServiceWorker.prototype.postMessage;
    ServiceWorker.prototype.postMessage = function (msg, ports) {
      if (msg.type !== "CHECK_OFFLINE_STUDY") return post.call(this, msg, ports);
    };
  });
  await readOnly(tab, () => retry(tab).click(), "timeout", "未知");
  assert.equal((await values(tab))[1], "未知");
  tab.once("dialog", dialog => dialog.accept());
  await button(tab, "移除离线副本").click();
  await text(tab, "0 本");
  assert.equal((await state(tab)).copies, 0);
  await context.close();
}

async function unsupported() {
  const context = await device(true);
  await context.addInitScript(() => { delete Navigator.prototype.serviceWorker; });
  await signup(context);
  const tab = await context.newPage();
  await tab.goto("/account");
  await toggle(tab).waitFor();
  await readOnly(tab, () => toggle(tab).tap(), "no service worker API", "不支持离线功能");
  assert.deepEqual((await values(tab)).slice(1, 5), ["未知", "本机已确认", "0 本", "0 条"]);
  assert.ok(await button(tab, "准备离线学习").isDisabled());
  await shot(tab, "unsupported", 390, 844);
  await context.close();
}

async function mobile() {
  const context = await device(true);
  await signup(context);
  const tab = await context.newPage();
  const word = "a".repeat(80);
  const title = "手机测试" + "x".repeat(36);
  const csv = [
    "word,meaning,context,distractor1,distractor2,distractor3",
    [word, "长".repeat(100), word + " " + "b".repeat(418) + ".", "测试二", "测试三", "测试四"].join(","),
    "trail,小路,The trail leads to the beach.,椅子,外套,糖",
  ].join("\n");
  await tab.goto("/wordbooks/import");
  await tab.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
  await tab.getByLabel("选择 CSV 或 TSV 词表").setInputFiles({ name: "fixture.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await tab.getByText("fixture.csv", { exact: true }).waitFor();
  await tab.getByLabel("词书名称").fill(title);
  await tab.getByLabel("内容来源").fill("本机边界测试");
  await tab.getByRole("checkbox").check();
  await button(tab, "生成词书并设为当前").tap();
  await tab.getByText("已加入我的词书").waitFor();
  await until(async () => !(await state(tab)).count, "import still pending");
  await tab.goto("/account");
  await button(tab, "准备离线学习").tap();
  await button(tab, "移除离线副本").waitFor();
  await readOnly(tab, () => toggle(tab).tap(), "mobile long book", "已就绪");
  assert.doesNotMatch(await display(tab).innerText(), /手机测试|aaaaa|测试用户|check_/);
  await shot(tab, "320", 320, 680);
  await shot(tab, "large", 320, 680, 24);
  await shot(tab, "landscape", 844, 390);
  await readOnly(tab, () => retry(tab).tap(), "landscape touch", "已就绪");

  const initial = await server(tab);
  const practice = await context.newPage();
  await context.setOffline(true);
  await practice.goto("/app");
  await practice.locator(".row").filter({ hasText: title }).getByRole("button", { name: "开始练习" }).tap();
  assert.equal(await practice.locator("h3").innerText(), word);
  await practice.locator(".choice").first().tap();
  await practice.reload();
  await practice.getByRole("heading", { name: "trail", exact: true }).waitFor();
  await practice.close();
  await text(tab, "1 条");
  await text(tab, "浏览器显示离线");
  await shot(tab, "pending", 390, 844);
  const pending = await state(tab);
  assert.equal(pending.count, 1);
  assert.equal(pending.copies, 1);
  await readOnly(tab, () => retry(tab).tap(), "offline with original pick and outbox", "已就绪");
  assert.deepEqual(await server(tab), initial);

  // Delay a real reply after the server commits, then check while the
  // browser reports online but the durable operation is still pending.
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  let posted = 0;
  await tab.route("**/api/progress", async route => {
    const response = await route.fetch();
    posted++;
    await hold;
    await route.fulfill({ response });
  });
  try {
    await context.setOffline(false);
    await until(() => posted > 0, "missing progress receipt");
    await text(tab, "浏览器显示在线");
    await text(tab, "1 条");
    await readOnly(tab, () => retry(tab).tap(), "online with delayed acknowledgement", "已就绪");
    assert.equal((await state(tab)).queue, pending.queue);
    assert.equal((await state(tab)).rounds, pending.rounds);
    assert.equal((await server(tab)).revision, initial.revision + 1);
    await shot(tab, "delayed", 390, 844);
  } finally { release(); }
  await text(tab, "0 条");
  assert.equal(posted, 1);
  assert.equal((await server(tab)).revision, initial.revision + 1);
  assert.equal((await state(tab)).rounds, pending.rounds);
  console.log("PASS 320/390/844, 150% root text, 80 letters, one delayed POST, exact position retained");

  // Storage can become unreadable without an event. Retry must fail closed.
  await tab.evaluate(() => {
    const original = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      if (key === "lexi-offline-access-v1") throw new DOMException("test", "SecurityError");
      return original.call(this, key);
    };
    window.restore = () => { Storage.prototype.getItem = original; };
  });
  await readOnly(tab, () => retry(tab).tap(), "access denied", "未知");
  assert.deepEqual((await values(tab)).slice(2, 5), ["未知", "未知", "未知"]);
  assert.doesNotMatch(await tab.locator("#offline").innerText(), /手机测试/);
  await shot(tab, "denied", 390, 844);
  await tab.evaluate(() => window.restore());
  await retry(tab).tap();
  await text(tab, "1 本");

  // Simulate the other tab locking the original account during a late SW
  // reply. Stay offline so background account refresh cannot undo the lock.
  const peer = await context.newPage();
  await peer.goto("/account");
  await button(peer, "移除离线副本").waitFor();
  await context.setOffline(true);
  await tab.evaluate(() => {
    const post = ServiceWorker.prototype.postMessage;
    ServiceWorker.prototype.postMessage = function (data, ports) {
      if (data.type !== "CHECK_OFFLINE_STUDY") return post.call(this, data, ports);
      window.answer = () => { ports[0].postMessage(true); ServiceWorker.prototype.postMessage = post; };
    };
  });
  await retry(tab).tap();
  await text(tab, "检查中…");
  await peer.evaluate(() => localStorage.removeItem("lexi-offline-access-v1"));
  await text(tab, "未知");
  await tab.evaluate(() => window.answer());
  await text(tab, "已就绪");
  assert.deepEqual((await values(tab)).slice(2, 5), ["未知", "未知", "未知"]);
  assert.doesNotMatch(await tab.locator("#offline").innerText(), /手机测试/);
  await peer.close();
  assert.equal((await context.request.delete("/api/account", { headers, data: {} })).status(), 200);
  await context.setOffline(false);
  await tab.locator("#offline > p").filter({ hasText: /登录已过期/ }).waitFor();
  if (!(await display(tab).isVisible())) await toggle(tab).tap();
  await text(tab, "登录已过期");
  assert.deepEqual((await values(tab)).slice(3, 5), ["未知", "未知"]);
  await shot(tab, "expired", 390, 844);

  await signup(context);
  await tab.goto("/account");
  await button(tab, "准备离线学习").waitFor();
  await readOnly(tab, () => toggle(tab).tap(), "second account, previous copy untouched", "已就绪");
  assert.deepEqual((await values(tab)).slice(2, 5), ["本机已确认", "0 本", "0 条"]);
  assert.doesNotMatch(await tab.locator("#offline").innerText(), /手机测试/);
  assert.equal((await state(tab)).rounds, pending.rounds);
  await shot(tab, "switched", 390, 844);
  console.log("PASS locked during late reply, expired, switched account, original copy unchanged");
  await context.close();
}

try {
  console.log("Chrome", browser.version());
  await desktop();
  await unsupported();
  await mobile();
  assert.deepEqual(errors, []);
} catch (error) {
  console.error("Page errors", errors);
  for (const context of browser.contexts()) {
    for (const tab of context.pages()) {
      console.error(new URL(tab.url()).pathname, await values(tab));
      if (output) await tab.screenshot({ path: join(output, "device-failure.png") });
    }
  }
  throw error;
} finally {
  await browser.close();
}
