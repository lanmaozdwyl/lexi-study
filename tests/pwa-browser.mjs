// Production browser verification. Uses an external Playwright installation;
// intentionally adds no application dependency. See docs/parallel/pwa-foundation.md.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { readFile, writeFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = process.env.LEXI_PWA_ORIGIN || "http://127.0.0.1:3404";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(origin).hostname), "Use an isolated loopback test origin");
assert.notEqual(new URL(origin).port, "3000", "Never run experimental SW tests on port 3000");
const workerFile = new URL("../public/sw.js", import.meta.url);
const originalWorker = await readFile(workerFile, "utf8");
// Only a disposable production copy may host this test. Keep the deployed
// previous worker unchanged, including the old atomic seven-file install.
assert.match(fileURLToPath(workerFile), /^\/(?:private\/)?tmp\/lexi-[^/]+\//, "Run inside a /tmp/lexi-* test copy");
assert.equal(origin, process.env.LEXI_APP_ORIGIN);
const v5Worker = await readFile(new URL('./fixtures/sw-v5.js', import.meta.url), 'utf8');
const v4Worker = v5Worker.replace('`${CACHE_PREFIX}v5`', '`${CACHE_PREFIX}v4`');
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
assert.equal(hash(v4Worker), "d7b34286efbabd21664ecfba256648bbed6d31e2f357917b79b81d8013ddb55d");
assert.equal(hash(v5Worker), "e0f6c6493c6b75d1250addad85e8aa023e969cb2951081ae83545820aa6829cb");
// Extract public/ from e51d8eb, b617267, 8abadf0 or 42e381f outside this copy.
// Without an archive, the original v5 worker smoke test is still available.
const v4 = process.env.LEXI_V4_PUBLIC;
const v5 = process.env.LEXI_V5_PUBLIC;
const v6 = process.env.LEXI_V6_PUBLIC;
const v7 = process.env.LEXI_V7_PUBLIC;
assert.ok([v4, v5, v6, v7].filter(Boolean).length <= 1, "Select one previous shell per run");
const legacy = v7 || v6 || v5 || v4;
const previousWorker = (v7 || v6) ? await readFile(join(legacy, "sw.js"), "utf8") : v4 ? v4Worker : v5Worker;
if (v7) assert.equal(hash(previousWorker), "7c6d2297f38d058be4ba4da8551d5c2293d19daea72cb2c31ad0d1d7a505f4d4");
if (v6) assert.equal(hash(previousWorker), "07582414aeefe8abb799b51694040d09d7bf7be6341f1493ad23360742fcc9f4");
const previousCache = "lexi-pwa-public-" + (v7 ? "v7" : v6 ? "v6" : v4 ? "v4" : "v5");
const assets = [];
if (legacy) {
  // The last v5 and v6 use identical study resources but different workers.
  for (const [file, expected] of !v4 ? [
    ["offline.html", "38b78a834ff5b33ef256818352ccb5429ec2ef6f4be00a5053946549545ad8a1"],
    ["offline-study.js", v7 ? "1ce0e9364d3af554986202edb7c6cf444440ba4d9477b29abfa45fdec8fee25f" : "80168d4dcf1b0471bef263cae0044c4afd179117bb4c3601a3e3fb1feab9a4c2"],
    ["offline-store.js", "12bf9255a93c49d68390cd88325fdf7d29c07b2dbd3fb53e419cabcc00b8f450"],
  ] : [
    ["offline.html", "1ada36e869a97894705fe16dda8c67b6ecd7522db8474eb90244436fe1330368"],
    ["offline-study.js", "3d8f30553b2b75e5ef0b8116370c8586cb4d15180c23c8da00c2583afc497edc"],
  ]) {
    const url = new URL("../public/" + file, import.meta.url);
    const previous = await readFile(join(legacy, file));
    assert.equal(hash(previous), expected);
    assets.push({ url, previous, current: await readFile(url) });
  }
}
async function restore() {
  for (const { url, current } of assets) await writeFile(url, current);
  await writeFile(workerFile, originalWorker);
}
const profile = await mkdtemp(join(tmpdir(), "lexi-pwa-browser-"));
const context = await chromium.launchPersistentContext(profile, { executablePath: process.env.LEXI_PWA_CHROME, headless: true, viewport: { width: 1365, height: 1000 } });
const browser = context.browser();
const page = await context.newPage();
const failures = [];
page.on("pageerror", (error) => failures.push(error.message));
const username = `pwa_${Date.now()}`;
const signup = async (name, label) => {
  await page.goto(origin + "/account");
  await page.getByRole("textbox", { name: "学习昵称" }).fill(label);
  await page.getByRole("textbox", { name: "用户名", exact: true }).fill(name);
  await page.getByLabel("密码", { exact: true }).fill("temporary-pwa-browser-password");
  await page.getByRole("button", { name: "创建账号并开始同步" }).click();
  await page.getByRole("button", { name: "退出登录" }).or(page.locator(".auth-error")).waitFor();
  assert.deepEqual(await page.locator(".auth-error").allTextContents(), [], "Temporary test account signup failed");
};
const pendingCount = () => page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("lexi-pending-v1:")).length);
const pendingEntries = () => page.evaluate(() => Object.keys(localStorage)
  .filter(key => key.startsWith("lexi-pending-v1:")).sort().map(key => [key, localStorage.getItem(key)]));
const savedWords = () => page.evaluate(async () => (await (await fetch("/api/progress", { cache: "no-store" })).json()).progress.words);
const cacheContents = () => page.evaluate(async () => {
  const result = {};
  for (const name of await caches.keys()) result[name] = (await (await caches.open(name)).keys()).map((r) => new URL(r.url).pathname);
  return result;
});
// Explicitly assert polling results: this host's bundled waitForFunction may
// resolve a false JSHandle, so a returned handle is insufficient evidence.
async function until(target, predicate, description = "browser condition") {
  for (let attempt = 0; attempt < 200; attempt++) {
    if (await target.evaluate(predicate)) return;
    await pause(50);
  }
  throw new Error("Timed out waiting for " + description);
}
let second;
try {
  for (const { url, previous } of assets) await writeFile(url, previous);
  await writeFile(workerFile, previousWorker);
  await mkdir(new URL("../data/pwa-test/", import.meta.url), { recursive: true });
  await page.goto(origin + "/app");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await until(page, () => Boolean(navigator.serviceWorker.controller));
  assert.equal(await page.getByText("新版已就绪，当前页面已保留").count(), 0, "First installation is not an update");
  const manifest = await (await context.request.get(origin + "/manifest.webmanifest")).json();
  assert.equal(manifest.id, "/"); assert.equal(manifest.scope, "/"); assert.equal(manifest.start_url, "/app");
  for (const size of ["192x192", "512x512"]) assert.ok(manifest.icons.some((icon) => icon.sizes === size && icon.type === "image/png"));
  assert.ok(manifest.icons.some((icon) => icon.purpose === "maskable"));
  const cdp = await context.newCDPSession(page);
  const installability = await cdp.send("Page.getInstallabilityErrors");
  assert.deepEqual(installability.installabilityErrors, []);
  assert.match((await context.request.get(origin + "/sw.js")).headers()["cache-control"], /max-age=0/);
  console.log("PASS first production visit, secure localhost SW control, manifest/icons and Chromium installability");

  await signup(username, "PWA 测试甲");
  const accountA = await page.evaluate(async () => (await (await fetch("/api/account", { cache: "no-store" })).json()).account.id);
  await page.goto(origin + "/study/dict-allocate?track=normal");
  await page.getByRole("heading", { name: "allocate", exact: true }).waitFor();
  await page.locator(".answer-option").first().waitFor();
  second = await context.newPage();
  await second.goto(origin + "/wordbooks/import");
  await second.getByLabel("选择 CSV 或 TSV 词表").setInputFiles(new URL("../public/templates/wordbook-template.csv", import.meta.url).pathname);
  await second.getByRole("textbox", { name: "词书名称" }).fill("尚未保存的测试草稿");
  await second.evaluate(() => { window.pwaDraftSentinel = "still-here"; });

  await context.setOffline(true);
  await page.getByText("当前处于离线状态", { exact: true }).waitFor();
  await page.locator(".answer-option").first().click();
  await page.getByText("本题已记录", { exact: true }).waitFor();
  await until(page, () => Object.keys(localStorage).some((key) => key.startsWith("lexi-pending-v1:")));
  assert.equal(await pendingCount(), 1);
  assert.equal(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("lexi-account-cache-v1:" + localStorage.getItem("lexi-active-account-v1"))).progress.words).length), 0);
  assert.equal(await page.evaluate(async () => { try { await fetch("/api/account", { cache: "no-store" }); return "unexpected response"; } catch { return "network error"; } }), "network error");
  const fallback = await context.newPage();
  await fallback.goto(origin + "/study/never-visited");
  assert.equal(await fallback.title(), "离线学习 · 词舟");
  assert.ok((await fallback.locator("body").innerText()).includes("还没有准备词书"));
  if (legacy && !v7) await fallback.getByText(/在“我的词书”选择“准备离线学习”/).waitFor();
  assert.equal(await fallback.getByText("PWA 测试甲").count(), 0);
  await fallback.reload();
  await fallback.getByRole("heading", { name: "离线学习" }).waitFor();
  const mobile = await context.newPage();
  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.goto(origin + "/account");
  await mobile.screenshot({ path: new URL("../data/pwa-test/offline-mobile.png", import.meta.url).pathname });
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await mobile.close();
  console.log("PASS loaded-page offline answer persisted, API fails as network, unvisited/reloaded navigation falls back, mobile offline page");

  await context.setOffline(false);
  await until(page, () => !Object.keys(localStorage).some((key) => key.startsWith("lexi-pending-v1:")));
  assert.equal((await savedWords())["dict-allocate"].attempts, 1);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await page.getByText("当前处于离线状态", { exact: true }).waitFor({ state: "hidden" });
  await fallback.getByRole("link", { name: "重新尝试当前页面" }).click();
  await until(fallback, () => document.title !== "离线学习 · 词舟");
  await fallback.close();
  console.log("PASS reconnect removes offline notice, automatically syncs once, and retry leaves offline fallback");

  // Keep a second answer pending while the browser remains online by failing only
  // progress requests. This exercises the refresh guard without changing sync code.
  await context.route("**/api/progress", (route) => route.abort("internetdisconnected"));
  await page.goto(origin + "/account#offline");
  await page.getByLabel("离线词书", { exact: true }).selectOption("official-cet4");
  await page.getByRole("button", { name: "准备离线学习" }).click();
  await page.getByRole("button", { name: "移除离线副本" }).waitFor();
  const savedCopy = () => page.evaluate(() => localStorage.getItem("lexi-offline-book-v1:" + localStorage.getItem("lexi-active-account-v1") + ":official-cet4"));
  const prepared = JSON.parse(await savedCopy());
  assert.equal(prepared.owner, accountA);
  assert.equal(prepared.words.length, 100);
  assert.deepEqual(prepared.words.slice(0, 2).map(w => w.id), ["dict-government", "dict-system"]);
  // Answer in the previous shell before activating v8. The original
  // online study tab also has its own unsynced operation below.
  await context.setOffline(true);
  const legacyRound = await context.newPage();
  await legacyRound.goto(origin + "/app");
  await legacyRound.getByRole("button", { name: "开始练习" }).click();
  await legacyRound.getByRole("heading", { name: "government", exact: true }).waitFor();
  await legacyRound.locator(".choice").first().click();
  await legacyRound.getByRole("button", { name: "下一题" }).waitFor();
  assert.equal(await pendingCount(), 1);
  await context.setOffline(false);
  const before = await savedCopy();
  assert.equal(JSON.parse(before).words[0].pick, 0);
  // Two intentional attempts at the same word must keep separate IDs,
  // even while the old shell and the normal page share a blocked outbox.
  await page.goto(origin + "/study/dict-government?track=normal");
  await page.getByRole("heading", { name: "government", exact: true }).waitFor();
  await page.locator(".answer-option").first().click();
  await until(page, () => Object.keys(localStorage).filter((key) => key.startsWith("lexi-pending-v1:")).length === 2);
  const pendingBefore = await pendingEntries();
  const operationIds = pendingBefore.map(([key, value]) => {
    const op = JSON.parse(value);
    assert.equal(key, "lexi-pending-v1:" + accountA + ":" + op.id);
    assert.equal(op.type, "answer");
    assert.equal(op.wordId, "dict-government");
    return op.id;
  });
  assert.equal(new Set(operationIds).size, 2);
  assert.ok(operationIds.includes(prepared.words[0].operationId));
  await page.evaluate(async () => {
    window.pwaPageSentinel = "still-here";
    await caches.open("lexi-pwa-public-obsolete");
    await caches.open("unrelated-test-cache");
  });
  await restore();
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
  await page.getByRole("button", { name: "启用新版", exact: true }).waitFor();
  assert.equal(await page.evaluate(() => window.pwaPageSentinel), "still-here");
  assert.ok(await page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration()).waiting)));
  assert.ok((await page.evaluate(() => caches.keys())).includes(previousCache));
  await page.setViewportSize({ width: 320, height: 620 });
  await page.screenshot({ path: new URL("../data/pwa-test/update.png", import.meta.url).pathname });
  await page.getByRole("button", { name: "稍后处理" }).click();
  await page.getByRole("button", { name: "查看更新" }).click();
  await page.getByRole("button", { name: "启用新版", exact: true }).waitFor();
  await page.getByRole("button", { name: "稍后处理" }).click();
  assert.ok(await page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration()).waiting)));
  // A later visit must rediscover the waiting update.
  const updatePage = await context.newPage();
  await updatePage.goto(origin + "/app");
  await updatePage.getByRole("button", { name: "启用新版", exact: true }).click();
  await page.getByText("新版已就绪，当前页面已保留", { exact: true }).waitFor();
  await updatePage.close();
  assert.equal(await page.evaluate(() => window.pwaPageSentinel), "still-here");
  assert.equal(await second.evaluate(() => window.pwaDraftSentinel), "still-here");
  assert.equal(await second.getByRole("textbox", { name: "词书名称" }).inputValue(), "尚未保存的测试草稿");
  assert.equal(await pendingCount(), 2);
  await legacyRound.getByRole("button", { name: "下一题" }).waitFor();
  await until(page, async () => (await navigator.serviceWorker.getRegistration()).active.state === "activated");
  const names = await page.evaluate(() => caches.keys());
  console.log("Update cache names", names);
  assert.ok(names.includes("lexi-pwa-public-v8"));
  assert.ok(names.includes("lexi-study-tools-v1"));
  assert.ok(names.includes("unrelated-test-cache"));
  assert.equal(await savedCopy(), before);
  assert.equal(await page.evaluate(async () => (await (await caches.match("/offline.html", { cacheName: "lexi-pwa-public-v8" })).text()).includes("viewport-fit=cover")), true);
  await context.setOffline(true);
  await legacyRound.reload();
  await legacyRound.getByRole("heading", { name: "system", exact: true }).waitFor();
  await legacyRound.getByText(/其中有 2 条答案/).waitFor();
  await legacyRound.getByRole("button", { name: "查词", exact: true }).waitFor();
  assert.equal(await savedCopy(), before);
  assert.deepEqual(await pendingEntries(), pendingBefore);
  await legacyRound.close();
  await context.setOffline(false);
  console.log("PASS", previousCache, "→ v8, unchanged copy, position, pending IDs and answer payloads, import draft retained");
  assert.ok(!names.includes(previousCache) && !names.includes("lexi-pwa-public-obsolete"));
  await page.getByRole("button", { name: "确认并刷新" }).click();
  await page.getByText("请先在账号页确认记录同步成功，再刷新。当前页面会继续保留。", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => window.pwaPageSentinel), "still-here");
  await context.unroute("**/api/progress");
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await until(page, () => !Object.keys(localStorage).some((key) => key.startsWith("lexi-pending-v1:")));
  const words = await savedWords();
  assert.deepEqual(Object.keys(words).sort(), ["dict-allocate", "dict-government"]);
  assert.equal(words["dict-allocate"].attempts, 1);
  assert.equal(words["dict-government"].attempts, 2);
  await second.getByRole("button", { name: "确认并刷新" }).click();
  await second.getByText(/本页还有已填写的内容/).waitFor();
  assert.equal(await second.evaluate(() => window.pwaDraftSentinel), "still-here");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "确认并刷新" }).click();
  assert.equal(await page.evaluate(() => window.pwaPageSentinel), "still-here");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "确认并刷新" }).click();
  await until(page, () => window.pwaPageSentinel === undefined);
  await page.locator(".answer-option").first().waitFor();
  assert.equal(await second.getByRole("textbox", { name: "词书名称" }).inputValue(), "尚未保存的测试草稿");
  console.log("PASS real waiting SW update, defer/revisit, opt-in activation, no multi-tab reload/draft loss, refresh blocked with pending answer, cancel/confirm refresh, owned-cache cleanup only");

  await second.close();
  await page.goto(origin + "/account");
  await page.getByRole("button", { name: "退出登录", exact: true }).click();
  await page.getByRole("button", { name: "创建账号并开始同步" }).waitFor();
  await signup(username + "b", "PWA 测试乙");
  const accountB = await page.evaluate(async () => (await (await fetch("/api/account", { cache: "no-store" })).json()).account.id);
  assert.notEqual(accountA, accountB);
  assert.deepEqual(await page.evaluate(async () => (await (await fetch("/api/progress", { cache: "no-store" })).json()).progress.words), {});
  const contents = await cacheContents();
  for (const [name, paths] of Object.entries(contents)) {
    if (!name.startsWith("lexi-pwa-public-")) continue;
    assert.deepEqual([...paths].sort(), ["/offline.html", "/offline-study.js", "/offline-store.js", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png", "/icons/apple-touch-icon.png"].sort());
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await context.setOffline(true);
  await page.getByText("当前处于离线状态", { exact: true }).waitFor();
  await page.screenshot({ path: new URL("../data/pwa-test/offline-notice-mobile.png", import.meta.url).pathname });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  // A new account must see the updated empty state, not the previous
  // account's book or the obsolete preparation instructions.
  const empty = await context.newPage();
  empty.on("pageerror", error => failures.push(error.message));
  await empty.setViewportSize({ width: 390, height: 844 });
  await empty.goto(origin + "/study");
  await empty.getByRole("heading", { name: "还没有准备词书" }).waitFor();
  assert.equal(await empty.evaluate(() => navigator.onLine), false);
  assert.equal(await empty.locator("#status").innerText(), "离线 · 0 条待同步");
  const instructions = await empty.locator("#practice").innerText();
  assert.match(instructions, /“我的词书”打开“离线包管理”，在账号页的“离线学习”中选书并点击“准备离线学习”/);
  assert.match(instructions, /已打开的练习可以继续作答，请留意原页面的暂存提示/);
  assert.doesNotMatch(instructions, /在“我的词书”选择“准备离线学习”|大学英语四级|PWA 测试甲/);
  assert.ok(await empty.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await empty.screenshot({ path: new URL("../data/pwa-test/updated-empty.png", import.meta.url).pathname });
  await empty.close();
  console.log("PASS v8 offline empty state in a new tab, browser offline, account preparation path and open practice reminder");
  await context.setOffline(false);
  assert.deepEqual(failures, []);
  console.log("PASS account switch isolation, API/pages/RSC absent from Cache Storage, mobile notice, no uncaught browser exceptions");
  console.log(JSON.stringify({ installability, caches: contents, browser: browser.version(), origin, screenshots: "data/pwa-test/" }, null, 2));
} finally {
  await restore();
  assert.equal(hash(await readFile(workerFile)), hash(originalWorker));
  for (const { url, current } of assets) assert.equal(hash(await readFile(url)), hash(current));
  await context.close();
  await rm(profile, { recursive: true, force: true });
}
