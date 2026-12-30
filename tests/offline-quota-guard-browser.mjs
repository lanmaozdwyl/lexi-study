// Run only against a disposable production preview. See docs/parallel/offline-quota-guard.md.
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
assert.ok(
  origin.port &&
    !["3000", "3404", "41932", "41945", "41961", "41965", "41985", "42035", "42105", "42115", "42155", "42185"].includes(
      origin.port,
    ),
);
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/(?:private\/)?tmp\/lexi-[^/]+\//);

const output = process.env.LEXI_TEST_OUTPUT;
if (output) await mkdir(output, { recursive: true });

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ headless: true, executablePath: process.env.LEXI_PWA_CHROME });
const errors = [];
const headers = { Origin: origin.origin };
const hash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const button = (page, name) => page.getByRole("button", { name, exact: true });
const queueToggle = (page) => button(page, "待同步明细");
const deviceToggle = (page) => button(page, "检查这台设备");
const quotaToggle = (page) => button(page, "本机存储与安全清理");
const quotaPanel = (page) => page.locator("#offline-quota-guard");

async function until(check, message) {
  for (let i = 0; i < 160; i++) {
    if (await check()) return;
    await delay(50);
  }
  assert.fail(message);
}

async function createProfile(mobile = false) {
  const context = await browser.newContext({
    baseURL: origin.origin,
    isMobile: mobile,
    hasTouch: mobile,
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 },
  });
  context.setDefaultTimeout(10_000);
  context.on("page", (tab) => {
    tab.on("pageerror", (err) => errors.push(err.message));
    tab.on("download", () => errors.push("unexpected download"));
  });
  return context;
}

async function signup(context, prefix = "quota_") {
  const data = {
    action: "signup",
    username: prefix + randomUUID().slice(0, 8),
    displayName: "存储保护测试",
    password: randomUUID(),
  };
  const response = await context.request.post("/api/account", { headers, data });
  assert.equal(response.status(), 200);
  return (await response.json()).account.id;
}

async function serverState(context) {
  const response = await context.request.get("/api/account");
  assert.equal(response.status(), 200);
  const { account, progress, revision } = await response.json();
  return account ? { account: hash(account.id), progress: hash(progress), revision } : null;
}

async function localState(page) {
  const snapshot = await page.evaluate(async () => {
    const local = Object.entries(localStorage).sort();
    const cache = [];
    for (const name of await caches.keys()) {
      const bucket = await caches.open(name);
      for (const req of await bucket.keys()) {
        const res = await bucket.match(req);
        const digest = await crypto.subtle.digest("SHA-256", await res.arrayBuffer());
        cache.push([name, req.url, res.status, [...res.headers], [...new Uint8Array(digest)]]);
      }
    }
    return {
      local,
      session: Object.entries(sessionStorage).sort(),
      cache,
      pending: local.filter(([k]) => k.startsWith("lexi-pending-v1:")),
      books: local.filter(([k]) => k.startsWith("lexi-offline-book-v1:")),
    };
  });
  return {
    hash: hash(snapshot),
    pending: snapshot.pending,
    books: snapshot.books,
  };
}

async function readOnlyAudit(page, label, targetControl, action, checkAfter) {
  // Moving focus triggers the global day/night clock. Settle it before
  // measuring the toggle itself, without allowing any extra storage reads.
  await targetControl.focus();
  await targetControl.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await delay(600);
  const before = await localState(page);
  const remote = await serverState(page.context());
  const traffic = [];
  const onRequest = (req) => traffic.push([req.method(), new URL(req.url()).pathname]);
  const onNav = () => traffic.push("navigation");

  await page.evaluate(() => {
    const unexpected = [];
    const restores = [];
    function watch(proto, method, forbidden = () => true) {
      if (!proto?.[method]) return;
      const original = proto[method];
      restores.push(() => {
        proto[method] = original;
      });
      proto[method] = function (...args) {
        if (forbidden(...args)) {
          unexpected.push(method === "getItem" ? "read " + String(args[0]).split(":")[0] : method);
        }
        return original.apply(this, args);
      };
    }
    for (const method of ["setItem", "removeItem", "clear"]) watch(Storage.prototype, method);
    watch(Storage.prototype, "getItem", (key) => !["lexi-active-account-v1", "lexi-offline-access-v1"].includes(key));
    for (const method of ["put", "delete", "add", "addAll"]) watch(Cache.prototype, method);
    for (const method of ["open", "delete"]) watch(CacheStorage.prototype, method);
    watch(globalThis.ServiceWorkerContainer?.prototype, "register");
    for (const method of ["update", "unregister"]) watch(globalThis.ServiceWorkerRegistration?.prototype, method);
    watch(globalThis.ServiceWorker?.prototype, "postMessage", (msg) => JSON.stringify(msg) !== '{"type":"CHECK_OFFLINE_STUDY"}');
    watch(globalThis.StorageManager?.prototype, "estimate");
    watch(globalThis.Permissions?.prototype, "query");
    watch(globalThis.IDBFactory?.prototype, "open");
    watch(globalThis, "fetch");
    watch(Navigator.prototype, "sendBeacon");
    watch(XMLHttpRequest.prototype, "send");
    window.endQuotaAudit = () => {
      for (const restore of restores) restore();
      delete window.endQuotaAudit;
      return unexpected;
    };
  });

  page.context().on("request", onRequest);
  page.on("framenavigated", onNav);
  let calls;
  try {
    await action();
    await checkAfter();
    await delay(140);
  } finally {
    page.context().off("request", onRequest);
    page.off("framenavigated", onNav);
    calls = await page.evaluate(() => window.endQuotaAudit());
  }

  assert.deepEqual(traffic, [], `${label} triggered network traffic`);
  assert.deepEqual(calls, [], `${label} triggered forbidden APIs: ${calls.join(", ")}`);
  assert.equal((await localState(page)).hash, before.hash, `${label} mutated client storage`);
  assert.deepEqual(await serverState(page.context()), remote, `${label} mutated server state`);
  console.log("PASS audit", label, { traffic: traffic.length, forbidden: calls.length });
}

async function checkLayoutAndShot(page, name, width, height, fontSize = 16) {
  await page.setViewportSize({ width, height });
  await page.evaluate(async (size) => {
    document.documentElement.style.fontSize = size + "px";
    await document.fonts.ready;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, fontSize);
  assert.deepEqual(
    await page.evaluate(() => [window.innerWidth, document.documentElement.scrollWidth]),
    [width, width],
    `Horizontal overflow at ${width}x${height} font ${fontSize}px (${name})`,
  );
  const badTargets = await page.evaluate(() => {
    const controls = document.querySelectorAll("#offline :is(select, button, a)");
    return [...controls]
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        if (!rect.width && !rect.height) return false;
        el.scrollIntoView({ block: "center", behavior: "instant" });
        const box = el.getBoundingClientRect();
        const centerVisible = el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
        return box.width < 44 || box.height < 44 || box.left < -1 || box.right > window.innerWidth + 1 || !centerVisible;
      })
      .map((el) => el.outerHTML.slice(0, 120));
  });
  assert.deepEqual(badTargets, [], `Touch target check failed at ${name}`);
  await quotaPanel(page).evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  if (output) {
    await page.screenshot({ path: join(output, `${name}.png`), animations: "disabled" });
  }
}

try {
  console.log("Chrome", browser.version());

  // 1. Guest mode: Tab order, read-only audit, masked private info, screenshot
  const guestCtx = await createProfile(false);
  try {
    const page = await guestCtx.newPage();
    await page.goto("/account#offline");
    await quotaToggle(page).waitFor();
    await until(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), "worker did not claim page");

    await queueToggle(page).focus();
    await page.keyboard.press("Tab");
    assert.equal(await deviceToggle(page).evaluate((el) => el === document.activeElement), true);
    await page.keyboard.press("Tab");
    assert.equal(await quotaToggle(page).evaluate((el) => el === document.activeElement), true);

    await readOnlyAudit(page, "guest open quota guard", quotaToggle(page), () => page.keyboard.press("Enter"), async () => {
      assert.equal(await quotaToggle(page).getAttribute("aria-expanded"), "true");
      await quotaPanel(page).getByText(/请保留本页并勿清空站点数据/).waitFor();
      await quotaPanel(page).getByText(/仅估算当前源 localStorage 键级可见数据/).waitFor();
      assert.equal(await quotaPanel(page).getByRole("button", { name: /移除/ }).count(), 0);
      assert.doesNotMatch(await quotaPanel(page).innerText(), /\d+\s*(KiB|MiB|B\b|本|条)/);
    });
    await checkLayoutAndShot(page, "quota-guest-1280", 1280, 900);
    await readOnlyAudit(page, "guest collapse quota guard", quotaToggle(page), () => quotaToggle(page).press("Space"), async () => {
      assert.equal(await quotaToggle(page).getAttribute("aria-expanded"), "false");
    });
  } finally {
    await guestCtx.close();
  }

  // 2. Signed-in Account A: prepare 2 books, audit existing panels + quota guard, simulate QuotaExceededError,
  //    answer offline (pending > 0), check layouts, per-book safe removal preserving pending answers,
  //    denied/expired/switched isolation.
  const ctx = await createProfile(true);
  try {
    const acctA = await signup(ctx, "quota_a_");
    const page = await ctx.newPage();
    await page.setViewportSize({ width: 1280, height: 900 });
    const longWord = "q".repeat(80);
    const customTitle = "手机测试" + "x".repeat(36);
    const csv = [
      "word,meaning,context,distractor1,distractor2,distractor3",
      [longWord, "长释义".repeat(30), longWord + " " + "c".repeat(418) + ".", "干扰一", "干扰二", "干扰三"].join(","),
      "harbor,海港,Boats rest in the quiet harbor.,沙漠,森林,列车",
    ].join("\n");

    await page.goto("/wordbooks/import");
    await page.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
    await page.getByLabel("选择 CSV 或 TSV 词表").setInputFiles({
      name: "quota-fixture.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(csv),
    });
    await page.getByText("quota-fixture.csv", { exact: true }).waitFor();
    await page.getByLabel("词书名称").fill(customTitle);
    await page.getByLabel("内容来源").fill("本机配额测试");
    await page.getByRole("checkbox").check();
    await button(page, "生成词书并设为当前").tap();
    await page.getByText("已加入我的词书").waitFor();
    await until(async () => (await localState(page)).pending.length === 0, "import pending did not drain");

    await page.goto("/wordbooks");
    await page.getByRole("link", { name: "离线包管理", exact: true }).tap();
    await page.waitForURL("**/account#offline");
    await button(page, "准备离线学习").tap();
    await button(page, "移除离线副本").waitFor();
    await page.getByRole("link", { name: "打开离线练习 · " + customTitle, exact: true }).waitFor();
    await page.getByLabel("离线词书", { exact: true }).selectOption("official-zk");
    await button(page, "准备离线学习").tap();
    await button(page, "移除离线副本").waitFor();

    // Existing controls must remain zero-request and zero-forbidden-API
    await readOnlyAudit(page, "accountA queue details", queueToggle(page), () => queueToggle(page).tap(), async () => {
      await page.locator("#queue-details").getByText("本机待同步 0 条", { exact: true }).waitFor();
    });
    await queueToggle(page).tap();
    await readOnlyAudit(page, "accountA device check", deviceToggle(page), () => deviceToggle(page).tap(), async () => {
      await page.locator("#device-check").getByText("已就绪", { exact: true }).waitFor();
      assert.deepEqual(await page.locator("#device-check dd").allTextContents(), [
        "支持离线功能",
        "已就绪",
        "本机已确认",
        "2 本",
        "0 条",
        "浏览器显示在线",
      ]);
    });
    await deviceToggle(page).tap();

    await readOnlyAudit(page, "accountA quota guard", quotaToggle(page), () => quotaToggle(page).tap(), async () => {
      await quotaPanel(page).getByText("状态：正常", { exact: true }).waitFor();
      await quotaPanel(page).getByText(customTitle).waitFor();
      await quotaPanel(page).getByText("中考核心词", { exact: true }).waitFor();
      assert.equal(await quotaPanel(page).getByRole("button", { name: /移除副本/ }).count(), 2);
      assert.equal(await quotaPanel(page).getByRole("button", { name: /全部|一键/ }).count(), 0);
    });
    await checkLayoutAndShot(page, "quota-prepared-1280", 1280, 900);
    await quotaToggle(page).tap();

    // Simulate QuotaExceededError when preparing cet4
    await page.getByLabel("离线词书", { exact: true }).selectOption("official-cet4");
    await page.evaluate(() => {
      const original = Storage.prototype.setItem;
      window.restoreQuotaError = () => {
        Storage.prototype.setItem = original;
        delete window.restoreQuotaError;
      };
      Storage.prototype.setItem = function (key, value) {
        if (String(key).startsWith("lexi-offline-book-v1:")) {
          throw new DOMException("simulated quota exceeded", "QuotaExceededError");
        }
        return original.call(this, key, value);
      };
    });
    await button(page, "准备离线学习").tap();
    await page.locator("#offline").getByText(/存储失败/).waitFor();
    assert.equal(await quotaToggle(page).getAttribute("aria-expanded"), "true");
    await quotaPanel(page).getByText("状态：存储受限", { exact: true }).waitFor();
    await quotaPanel(page).getByText(/QuotaExceededError/).waitFor();
    await page.evaluate(() => window.restoreQuotaError());

    // Answer offline so pending > 0 while restricted guidance is active
    await ctx.setOffline(true);
    const practice = await ctx.newPage();
    await practice.goto("/app");
    await practice.locator(".row").filter({ hasText: customTitle }).getByRole("button", { name: "开始练习" }).tap();
    assert.equal(await practice.locator("h3").innerText(), longWord);
    await practice.locator(".choice").first().tap();
    await practice.reload();
    await practice.getByRole("heading", { name: "harbor", exact: true }).waitFor();
    await practice.close();

    await quotaPanel(page).getByText(/请勿清除站点数据，先联网确认待同步记录归零/).waitFor();
    await quotaPanel(page).getByText(/1 条 · /).waitFor();

    await checkLayoutAndShot(page, "quota-restricted-320", 320, 680, 16);
    await checkLayoutAndShot(page, "quota-restricted-large-320", 320, 680, 24);
    await checkLayoutAndShot(page, "quota-restricted-390", 390, 844, 16);
    await checkLayoutAndShot(page, "quota-restricted-1280", 1280, 900, 16);

    const beforeRemoval = await localState(page);
    assert.equal(beforeRemoval.pending.length, 1);
    assert.equal(beforeRemoval.books.length, 2);

    // Dismissing confirmation must keep both books and pending intact
    page.once("dialog", (dialog) => dialog.dismiss());
    const remove = quotaPanel(page).getByRole("button", { name: "移除副本 · 中考核心词", exact: true });
    await remove.tap();
    const cancelled = await localState(page);
    assert.deepEqual(cancelled.books, beforeRemoval.books);
    assert.deepEqual(cancelled.pending, beforeRemoval.pending);

    // Accepting confirmation removes only the selected copy and keeps the pending answer.
    page.once("dialog", (dialog) => dialog.accept());
    await remove.tap();
    await quotaPanel(page).getByText(/已移除《中考核心词》的本机副本/).waitFor();

    const afterRemoval = await localState(page);
    assert.equal(afterRemoval.books.length, 1);
    assert.deepEqual(afterRemoval.books, beforeRemoval.books.filter(([k]) => k !== `lexi-offline-book-v1:${acctA}:official-zk`));
    assert.deepEqual(afterRemoval.pending, beforeRemoval.pending);
    assert.equal(await quotaPanel(page).getByRole("button", { name: /移除副本/ }).count(), 1);
    await checkLayoutAndShot(page, "quota-after-remove-390", 390, 844, 16);

    // Storage access denied must hide all private book names & counts
    await page.evaluate(() => {
      const original = Storage.prototype.getItem;
      window.restoreAccess = () => {
        Storage.prototype.getItem = original;
        delete window.restoreAccess;
      };
      Storage.prototype.getItem = function (key) {
        if (key === "lexi-offline-access-v1") throw new DOMException("denied", "SecurityError");
        return original.call(this, key);
      };
      window.dispatchEvent(new Event("lexi-offline-change"));
    });
    await quotaPanel(page).getByText(/请保留本页并勿清空站点数据/).waitFor();
    assert.doesNotMatch(await page.locator("#offline").innerText(), /手机测试|harbor/);
    await page.evaluate(() => {
      window.restoreAccess();
      window.dispatchEvent(new Event("lexi-offline-change"));
    });
    await quotaPanel(page).getByText(customTitle).waitFor();

    // Expired session must hide all private book names & counts
    assert.equal((await ctx.request.delete("/api/account", { headers, data: {} })).status(), 200);
    await ctx.setOffline(false);
    await page.locator("#offline > p").filter({ hasText: /登录已过期/ }).waitFor();
    if (!(await quotaPanel(page).isVisible())) await quotaToggle(page).tap();
    assert.doesNotMatch(await page.locator("#offline").innerText(), /手机测试/);
    await quotaPanel(page).getByText(/请保留本页并勿清空站点数据/).waitFor();
    await checkLayoutAndShot(page, "quota-expired-390", 390, 844, 16);

    // Account switch: Account B must never read Account A's keys or leak Account A's book name
    const acctB = await signup(ctx, "quota_b_");
    assert.notEqual(acctA, acctB);
    // The request context changed the cookie. Revisiting the same hash
    // would leave the old document and its expired client session intact.
    await page.reload();
    await page.waitForFunction(
      (id) =>
        localStorage.getItem("lexi-active-account-v1") === id &&
        localStorage.getItem("lexi-offline-access-v1") === id,
      acctB,
    );
    await button(page, "准备离线学习").waitFor();

    // Observe snapshot + toggle reads once Account B is active, including an unreadable foreign key
    await page.evaluate((foreignId) => {
      const original = Storage.prototype.getItem;
      window.__foreignQuotaReads = 0;
      Storage.prototype.getItem = function (key) {
        if (String(key).includes(foreignId)) window.__foreignQuotaReads++;
        return original.call(this, key);
      };
      window.dispatchEvent(new Event("lexi-offline-change"));
    }, acctA);

    await readOnlyAudit(page, "accountB open quota guard", quotaToggle(page), () => quotaToggle(page).tap(), async () => {
      await quotaPanel(page).getByText("0 本 · 0 B", { exact: true }).waitFor();
      await quotaPanel(page).getByText("3 项（未读取内容）", { exact: true }).waitFor();
      const text = await page.locator("#offline").innerText();
      assert.doesNotMatch(text, /手机测试/);
      assert.equal(text.includes(acctA), false);
    });
    assert.equal(await page.evaluate(() => window.__foreignQuotaReads), 0);

    // Even an unreadable JSON foreign key must only increment key count without any getItem
    await page.evaluate((foreignId) => {
      localStorage.setItem("lexi-pending-v1:" + foreignId + ":bad", "{");
      window.dispatchEvent(new Event("lexi-offline-change"));
    }, acctA);
    await quotaPanel(page).getByText("4 项（未读取内容）", { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => window.__foreignQuotaReads), 0);
    await page.evaluate((foreignId) => {
      localStorage.removeItem("lexi-pending-v1:" + foreignId + ":bad");
      window.dispatchEvent(new Event("lexi-offline-change"));
    }, acctA);
    await quotaPanel(page).getByText("3 项（未读取内容）", { exact: true }).waitFor();

    const switchedState = await localState(page);
    assert.deepEqual(switchedState.pending, beforeRemoval.pending);
    assert.deepEqual(switchedState.books, afterRemoval.books);
    await checkLayoutAndShot(page, "quota-switched-390", 390, 844, 16);

    console.log("PASS quota guard: zero traffic/forbidden APIs, QuotaExceededError, pending protection, safe per-book removal, expired & account-switch isolation, 320/390/1280 layouts");
  } finally {
    await ctx.close();
  }

  assert.deepEqual(errors, []);
} catch (error) {
  console.error("Page errors", errors);
  throw error;
} finally {
  await browser.close();
}
