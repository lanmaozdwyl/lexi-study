// Dedicated production preview with disposable accounts and an isolated database.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { applyAnswer, createProgress } from "../lib/study-engine.ts";
import { applyPending } from "../lib/sync-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.equal(origin.protocol, "http:");
assert.equal(origin.hostname, "127.0.0.1");
assert.ok(origin.port && !/^(3000|3404|3462|419\d\d|4203[1-5]|4210[1-5]|4211[1-5]|4215[1345])$/.test(origin.port));
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/tmp\/lexi-/);

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const shots = process.env.LEXI_BOOK_MASTERY_SHOTS;
const headers = { Origin: origin.origin };
const errors = [];

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const synced = tab => tab.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
const focusWindow = tab => tab.evaluate(() => window.dispatchEvent(new Event("focus")));
const booksRegion = tab => tab.getByRole("region", { name: "各词书进度", exact: true });
const bookRegion = (tab, name) => booksRegion(tab).getByRole("region", { name, exact: true });
const toggleFor = (tab, name) => bookRegion(tab, name).getByRole("button", { name: new RegExp("^(掌握度明细|收起明细) · " + name + "$") });
const tabFor = (tab, name, label) => bookRegion(tab, name).getByRole("tab", { name: new RegExp("^" + label) });

const browser = await chromium.launch({ headless: true, executablePath: process.env.LEXI_PWA_CHROME });

async function newTab(viewport = { width: 1280, height: 900 }) {
  const context = await browser.newContext({
    baseURL: origin.origin,
    hasTouch: true,
    timezoneId: "America/Los_Angeles",
    viewport,
  });
  context.setDefaultTimeout(10000);
  context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
  context.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== origin.origin || url.pathname.startsWith("/api/ai")) errors.push("unexpected request");
  });
  return context.newPage();
}

async function fitAndMeasure(tab, name, width) {
  await tab.setViewportSize({ width, height: 900 });
  await booksRegion(tab).evaluate(async el => {
    window.scrollBy({ top: el.getBoundingClientRect().top - 72, behavior: "instant" });
    await document.fonts.ready;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  const problems = await booksRegion(tab).evaluate(el => {
    const issues = [];
    if (document.documentElement.scrollWidth > innerWidth) issues.push("page-overflow");
    for (const node of [el, ...el.querySelectorAll("section, li, a, button, dl, dd, dt, p, strong")]) {
      if (node.scrollWidth > node.clientWidth + 1) issues.push("overflow:" + node.tagName);
    }
    for (const control of el.querySelectorAll('section[aria-label] a, section[aria-label] button')) {
      if (control.closest("[hidden]")) continue;
      const rect = control.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && rect.height < 44) {
        issues.push("target<44:" + control.textContent?.trim() + ":" + rect.height);
      }
    }
    return issues;
  });
  assert.deepEqual(problems, [], name + " at " + width);
  if (shots) await tab.screenshot({ path: join(shots, name + "-" + width + ".png"), animations: "disabled" });
}

async function saved(tab) {
  const response = await tab.request.get("/api/progress");
  assert.equal(response.status(), 200);
  return response.json();
}

function checkExport(data, state) {
  const { exportedAt, schemaVersion, ...snapshot } = data;
  assert.equal(new Date(exportedAt).toISOString(), exportedAt);
  assert.equal(schemaVersion, 1);
  assert.deepEqual(snapshot, state);
}

async function snapshot(tab) {
  const state = await saved(tab);
  const file = await tab.request.get("/api/account/export");
  assert.equal(file.status(), 200);
  assert.match(file.headers()["content-disposition"], /attachment/);
  checkExport(await file.json(), state);
  return state;
}

async function stored(tab) {
  return tab.evaluate(() => {
    const entries = Object.keys(localStorage).sort().map(key => [key, localStorage.getItem(key)]);
    return { entries, queue: entries.filter(([key]) => key.startsWith("lexi-pending-v1:")).map(([, raw]) => JSON.parse(raw)) };
  });
}

async function audit(tab, label, action, { signedIn = true, pending = 0 } = {}) {
  const state = signedIn ? await snapshot(tab) : null;
  const local = await stored(tab);
  assert.equal(local.queue.length, pending);
  const requests = [];
  const record = request => requests.push([request.method(), new URL(request.url()).pathname]);
  tab.on("request", record);
  await tab.evaluate(() => {
    let writes = 0;
    const keys = ["setItem", "removeItem", "clear"];
    const methods = keys.map(key => Storage.prototype[key]);
    keys.forEach((key, i) => {
      Storage.prototype[key] = function (...args) {
        writes++;
        return methods[i].apply(this, args);
      };
    });
    window.restoreStorage = () => {
      keys.forEach((key, i) => { Storage.prototype[key] = methods[i]; });
      return writes;
    };
  });
  try {
    await action();
    await tab.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  } finally {
    tab.off("request", record);
    assert.equal(await tab.evaluate(() => window.restoreStorage()), 0, label + " storage writes");
  }
  assert.deepEqual(requests, [], label + " requests");
  assert.deepEqual(await stored(tab), local, label + " local storage");
  if (signedIn) assert.deepEqual(await snapshot(tab), state, label + " server export");
  console.log("PASS", label, "0 requests, 0 storage writes, unchanged export & queue", state ? "revision " + state.revision : "guest", "pending", pending);
}

const longWord = "w".repeat(80);
const customTerms = [
  ["allocate", "划拨资金"],
  [longWord, "长词测试"],
  ["harbor", "港口"],
  ...Array.from({ length: 11 }, (_, i) => ["term " + String.fromCharCode(97 + i), "自编释义" + i]),
];
const preview = previewWordbook([
  "word,meaning,context",
  ...customTerms.map(([word, meaning]) => [word, meaning, `We test ${word} in context.`].join(",")),
].join("\n"));
assert.deepEqual(preview.issues, []);
const customBook = makeImportedBook("港口同形测试", "自编样例", preview.words, new Date(Date.now() - 86_400_000).toISOString());

const operation = (type, fields, minutesAgo = 0) => ({
  type,
  id: randomUUID(),
  timezone: "America/Los_Angeles",
  at: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
  ...fields,
});

async function sync(tab, accountId, operations) {
  const response = await tab.request.post("/api/progress", { headers, data: { accountId, operations } });
  assert.equal(response.status(), 200);
  const data = await response.json();
  assert.deepEqual(data.acknowledged, operations.map(op => op.id));
  return data;
}

async function guestZeroRecords() {
  const tab = await newTab({ width: 320, height: 900 });
  await tab.goto("/stats", { waitUntil: "networkidle" });
  await booksRegion(tab).waitFor();

  for (const name of ["日常核心", "大学英语四级", "大学英语六级", "考研核心", "雅思精选"]) {
    assert.equal(await toggleFor(tab, name).getAttribute("aria-expanded"), "false");
  }
  assert.doesNotMatch(await tab.locator("main").innerHTML(), /\ballocate\b|\bresilient\b/);

  await audit(tab, "Guest zero records", async () => {
    const daily = bookRegion(tab, "日常核心");
    const bookLink = daily.locator('a[href="/wordbooks/daily"]');
    assert.equal(await bookLink.count(), 1);
    assert.match(await bookLink.innerText(), /已学 0 \/ 8/);
    assert.match(await bookLink.innerText(), /到期 0 词/);

    await toggleFor(tab, "日常核心").press("Enter");
    assert.equal(await toggleFor(tab, "日常核心").getAttribute("aria-expanded"), "true");

    const metrics = daily.getByLabel("日常核心掌握度概览");
    await metrics.waitFor();
    assert.match(await metrics.innerText(), /已学\s*0 \/ 8/);
    assert.match(await metrics.innerText(), /未学\s*8/);
    assert.match(await metrics.innerText(), /待巩固\s*0/);
    assert.match(await metrics.innerText(), /已到期\s*0/);
    assert.match(await metrics.innerText(), /已收藏\s*0/);
    assert.match(await daily.innerText(), /认识\s*0.*模糊\s*0.*不认识\s*0.*未标记\s*8/s);
    assert.match(await daily.innerText(), /跨书共用说明：本书有 8 个词条与当前其他在用词书共用/);

    assert.equal(await tabFor(tab, "日常核心", "未学").getAttribute("aria-selected"), "true");
    const wordLinks = daily.locator('a[href^="/words/"]');
    assert.equal(await wordLinks.count(), 4);

    const more = daily.getByRole("button", { name: /再看 4 词/ });
    await wordLinks.nth(3).focus();
    await tab.keyboard.press("Tab");
    await more.evaluate(el => {
      if (document.activeElement !== el) throw new Error("Tab did not reach batch expand button");
    });
    await tab.keyboard.press("Enter");
    assert.equal(await wordLinks.count(), 8);
    assert.equal(await more.count(), 0);
    await wordLinks.nth(4).evaluate(el => {
      if (document.activeElement !== el) throw new Error("keyboard Enter did not move focus to 5th row");
    });

    await tabFor(tab, "日常核心", "待巩固").press("Space");
    await daily.getByText("这本书当前没有待巩固错题。").waitFor();
    await tabFor(tab, "日常核心", "未学").press("Enter");
    assert.equal(await wordLinks.count(), 4);

    assert.equal(await daily.locator('a[href="/wordbooks/daily"]').count(), 2);
    assert.equal(await daily.locator('a[href="/study"]').count(), 1);
    assert.equal(await daily.locator('a[href="/practice?scope=all&book=daily"]').count(), 1);
  }, { signedIn: false });

  for (const width of [320, 390, 1280]) {
    await fitAndMeasure(tab, "guest", width);
  }
  await toggleFor(tab, "日常核心").tap();
  assert.equal(await toggleFor(tab, "日常核心").getAttribute("aria-expanded"), "false");
  assert.equal(await bookRegion(tab, "日常核心").locator('a[href^="/words/"]').count(), 0);
  await tab.context().close();
  console.log("PASS guest zero records, cross-book explanation, keyboard batching, and 320/390/1280 layouts");
}

async function midnightRollover() {
  const tab = await newTab({ width: 390, height: 900 });
  const start = Date.parse("2024-02-28T23:59:55-08:00");
  let p = applyAnswer(createProgress(), "allocate", false, new Date(start - 598_000));
  p = applyAnswer(p, "retain", false, new Date(start - 593_000));
  await tab.addInitScript(progress => localStorage.setItem("lexi-study-progress-v2", JSON.stringify(progress)), p);
  await tab.clock.install({ time: new Date(start - 15_000) });
  await tab.goto("/stats", { waitUntil: "networkidle" });
  await booksRegion(tab).waitFor();
  await toggleFor(tab, "大学英语四级").press("Enter");
  await tab.clock.pauseAt(new Date(start));

  assert.match(await bookRegion(tab, "大学英语四级").innerText(), /已到期\s*0/);
  await tab.clock.runFor(2000);
  assert.match(await bookRegion(tab, "大学英语四级").innerText(), /已到期\s*1/);

  // Cross local midnight (2024-02-28 -> 2024-02-29): panel resets to collapsed and recomputes.
  await tab.clock.runFor(4000);
  assert.equal(await toggleFor(tab, "大学英语四级").getAttribute("aria-expanded"), "false");
  await toggleFor(tab, "大学英语四级").press("Enter");
  assert.match(await bookRegion(tab, "大学英语四级").innerText(), /已到期\s*1/);
  await tab.clock.runFor(2000);
  assert.match(await bookRegion(tab, "大学英语四级").innerText(), /已到期\s*2/);

  await tab.context().close();
  console.log("PASS exact due millisecond live update and local midnight reset/recompute");
}

async function fullAccountFlow() {
  const tab = await newTab({ width: 1280, height: 900 });
  const user = { username: "bm_" + randomUUID().slice(0, 8), password: randomUUID(), displayName: "掌握度测试" };
  const auth = async (page, action, credentials = user) => {
    const response = await page.request.post("/api/account", { headers, data: { action, ...credentials } });
    assert.equal(response.status(), 200);
    return (await response.json()).account.id;
  };
  const id = await auth(tab, "signup");
  const operations = [
    operation("wordbook-import", { book: customBook }, 60),
    operation("answer", { wordId: "allocate", choiceIndex: 0 }, 20),
    operation("answer", { wordId: "resilient", choiceIndex: 0 }, 20),
    operation("word-collection", { wordId: "allocate", field: "favorite", value: true }, 18),
    operation("word-collection", { wordId: "allocate", field: "familiarity", value: "unsure" }, 18),
    operation("word-collection", { wordId: "resilient", field: "familiarity", value: "known" }, 18),
    // Custom homograph allocate: answered RIGHT, unknown, NOT favorite.
    operation("answer", { wordId: customBook.wordIds[0], choiceIndex: customBook.words[0].answerIndex }, 16),
    operation("word-collection", { wordId: customBook.wordIds[0], field: "familiarity", value: "unknown" }, 15),
    // Remaining 13 words in customBook answered WRONG 15m ago -> all 13 mistaken & due.
    ...customBook.words.slice(1).map((word) => operation("answer", { wordId: word.id, choiceIndex: (word.answerIndex + 1) % 4 }, 15)),
    operation("word-collection", { wordId: customBook.wordIds[1], field: "favorite", value: true }, 14),
    operation("preferences", { activeWordbook: "cet4" }, 10),
  ];
  await sync(tab, id, operations);

  const peer = await tab.context().newPage();
  await peer.goto("/account");
  await synced(peer);

  const downloadFile = async () => {
    const dl = peer.waitForEvent("download");
    await button(peer, "导出学习数据").click();
    const json = JSON.parse(await readFile(await (await dl).path(), "utf8"));
    const state = await saved(peer);
    checkExport(json, state);
    return state;
  };
  const initialExport = await downloadFile();

  await tab.goto("/stats", { waitUntil: "networkidle" });
  await synced(tab);

  await audit(tab, "Homograph, shared words, and multi-batch keyboard focus", async () => {
    // Built-in shared word allocate appears across daily and cet4.
    await toggleFor(tab, "日常核心").press("Enter");
    await toggleFor(tab, "大学英语四级").press("Enter");
    for (const bookName of ["日常核心", "大学英语四级"]) {
      const region = bookRegion(tab, bookName);
      assert.match(await region.getByLabel(bookName + "掌握度概览").innerText(), /待巩固\s*1.*已到期\s*1.*已收藏\s*1/s);
      const link = region.locator('a[href="/words/allocate"]');
      assert.equal(await link.count(), 1);
      assert.match(await link.innerText(), /分配；分派/);
    }

    // Custom homograph allocate stays separate by real word.id.
    await toggleFor(tab, "港口同形测试").press("Enter");
    const custom = bookRegion(tab, "港口同形测试");
    const customMetrics = custom.getByLabel("港口同形测试掌握度概览");
    assert.match(await customMetrics.innerText(), /已学\s*14 \/ 14.*未学\s*0.*待巩固\s*13.*已到期\s*13.*已收藏\s*1/s);
    assert.match(await custom.innerText(), /认识\s*0.*模糊\s*0.*不认识\s*1.*未标记\s*13/s);
    assert.match(await custom.innerText(), /跨书共用说明：本书词条均按独立词条 ID 统计，未与当前其他在用词书共用/);

    assert.equal(await tabFor(tab, "港口同形测试", "待巩固").getAttribute("aria-selected"), "true");
    const wordLinks = custom.locator('a[href^="/words/"]');
    assert.equal(await wordLinks.count(), 4);
    assert.equal(await custom.locator('a[href="/words/' + customBook.wordIds[0] + '"]').count(), 0);

    // Tab + Enter/Space multi-step pagination (4 -> 12 -> 13) preserves focus on first new row.
    const more1 = custom.getByRole("button", { name: /再看 8 词/ });
    await more1.focus();
    await more1.press("Enter");
    assert.equal(await wordLinks.count(), 12);
    await wordLinks.nth(4).evaluate(el => {
      if (document.activeElement !== el) throw new Error("focus did not land on row 5");
    });

    const more2 = custom.getByRole("button", { name: /再看 1 词/ });
    await more2.focus();
    await more2.press("Space");
    assert.equal(await wordLinks.count(), 13);
    assert.equal(await more2.count(), 0);
    await wordLinks.nth(12).evaluate(el => {
      if (document.activeElement !== el) throw new Error("focus did not land on row 13 after final batch");
    });

    // Switch to 已学 tab to verify homograph allocate has custom ID and custom meaning.
    await tabFor(tab, "港口同形测试", "已学").press("Enter");
    await custom.getByRole("button", { name: /再看/ }).waitFor();
    const customAllocLink = custom.locator('a[href="/words/' + customBook.wordIds[0] + '"]');
    assert.equal(await customAllocLink.count(), 1);
    assert.match(await customAllocLink.innerText(), /划拨资金/);
    assert.equal(await custom.locator('a[href="/words/allocate"]').count(), 0);

    // Check stable action links for custom book.
    assert.equal(await custom.locator('a[href="/practice?scope=all&book=' + customBook.id + '"]').count(), 1);
    assert.equal(await custom.locator('a[href="/practice?scope=mistaken&book=' + customBook.id + '"]').count(), 1);
  });

  for (const width of [320, 390, 1280]) {
    await fitAndMeasure(tab, "signedin", width);
  }
  await tab.setViewportSize({ width: 320, height: 900 });
  await bookRegion(tab, "港口同形测试").locator(".progress-track").evaluate(async el => {
    window.scrollBy({ top: el.getBoundingClientRect().top - 72, behavior: "instant" });
    await document.fonts.ready;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  await fitAndMeasure(tab, "longword", 320);
  if (shots) {
    await bookRegion(tab, "港口同形测试").locator('a[href^="/words/"]').first().evaluate(async el => {
      window.scrollBy({ top: el.getBoundingClientRect().top - 120, behavior: "instant" });
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    });
    await tab.screenshot({ path: join(shots, "longword-list-320.png"), animations: "disabled" });
  }
  assert.deepEqual(await downloadFile(), initialExport);

  // Archive custom book and verify zero leakage.
  await sync(peer, id, [operation("wordbook-update", { bookId: customBook.id, archived: true })]);
  await focusWindow(tab);
  await bookRegion(tab, "港口同形测试").waitFor({ state: "detached" });
  const htmlWhileArchived = await tab.locator("main").innerHTML();
  for (const forbidden of [customBook.id, "港口同形测试", "划拨资金", longWord, "自编释义"]) {
    assert.equal(htmlWhileArchived.includes(forbidden), false, "archived leak: " + forbidden);
  }
  await audit(tab, "Archived isolation", async () => {
    await tabFor(tab, "日常核心", "待巩固").tap();
    assert.match(await bookRegion(tab, "日常核心").innerText(), /本书有 8 个词条与当前其他在用词书共用/);
  });
  await fitAndMeasure(tab, "archived", 390);

  // Restore custom book and confirm counts recover.
  await sync(peer, id, [operation("wordbook-update", { bookId: customBook.id, archived: false })]);
  await focusWindow(tab);
  await bookRegion(tab, "港口同形测试").waitFor();
  assert.match(await bookRegion(tab, "港口同形测试").innerText(), /已学 14 \/ 14/);

  // Offline pending state: expand cet6, answer vivid wrong + favorite offline in another tab, verify live counts.
  await toggleFor(tab, "大学英语六级").press("Enter");
  const cet6 = bookRegion(tab, "大学英语六级");
  assert.match(await cet6.getByLabel("大学英语六级掌握度概览").innerText(), /已学\s*1 \/ 4.*未学\s*3.*待巩固\s*0.*已收藏\s*0/s);

  const studyTab = await tab.context().newPage();
  await studyTab.goto("/study/vivid", { waitUntil: "networkidle" });
  await synced(studyTab);
  const beforeOffline = await snapshot(tab);
  await tab.context().setOffline(true);
  // Choice 0 for vivid is "模糊而遥远的" (wrong; answerIndex is 1).
  await studyTab.locator(".answer-option:visible").first().tap();
  await studyTab.getByText("本题已记录").waitFor();
  await studyTab.getByRole("button", { name: "收藏 vivid", exact: true }).tap();
  await studyTab.close();

  // Stats tab updates live in offline pending state, reflecting both cet6 and shared daily.
  assert.match(await cet6.getByLabel("大学英语六级掌握度概览").innerText(), /已学\s*2 \/ 4.*未学\s*2.*待巩固\s*1.*已到期\s*0.*已收藏\s*1/s);
  assert.match(await bookRegion(tab, "日常核心").getByLabel("日常核心掌握度概览").innerText(), /已学\s*3 \/ 8.*待巩固\s*2.*已收藏\s*2/s);
  const offlineQueue = (await stored(tab)).queue;
  assert.equal(offlineQueue.length, 2);

  await audit(tab, "Offline live mastery", async () => {
    await tabFor(tab, "大学英语六级", "待巩固").tap();
    assert.equal(await cet6.locator('a[href="/words/vivid"]').count(), 1);
    await tabFor(tab, "大学英语六级", "已收藏").tap();
    assert.equal(await cet6.locator('a[href="/words/vivid"]').count(), 1);
  }, { signedIn: true, pending: 2 });
  assert.deepEqual(await snapshot(tab), beforeOffline);

  await tab.context().setOffline(false);
  await synced(tab);
  await synced(peer);
  assert.equal((await stored(tab)).queue.length, 0);
  const afterOnline = await snapshot(tab);
  assert.equal(afterOnline.revision, beforeOffline.revision + 2);
  assert.deepEqual(afterOnline.progress, applyPending(beforeOffline.progress, offlineQueue));

  // Dual-tab auth expiry clears and hides mastery details.
  await toggleFor(tab, "港口同形测试").tap();
  assert.equal(await toggleFor(tab, "港口同形测试").getAttribute("aria-expanded"), "true");
  await tab.route("**/api/account", route => route.abort());
  assert.equal((await peer.request.delete("/api/account", { headers, data: {} })).status(), 200);
  await focusWindow(peer);
  await tab.getByRole("heading", { name: "学习空间已变化" }).waitFor();
  assert.equal(await booksRegion(tab).count(), 0);
  assert.doesNotMatch(await tab.locator("main").innerText(), /港口同形测试|划拨资金|allocate|vivid/);

  // Re-login and then sign out + sign up a fresh second account in peer tab.
  await tab.unroute("**/api/account");
  await auth(tab, "login");
  await focusWindow(peer);
  await synced(peer);
  await focusWindow(tab);
  await synced(tab);
  assert.equal(await toggleFor(tab, "港口同形测试").getAttribute("aria-expanded"), "false");

  await toggleFor(tab, "港口同形测试").tap();
  await peer.goto("/account");
  await button(peer, "退出登录").tap();
  await peer.getByLabel("学习昵称").waitFor();
  await bookRegion(tab, "港口同形测试").waitFor({ state: "detached" });
  assert.equal(await toggleFor(tab, "日常核心").getAttribute("aria-expanded"), "false");

  // Sign up second account without importing guest progress.
  await peer.getByLabel("学习昵称").fill("第二账号");
  await peer.getByRole("checkbox").uncheck();
  await peer.getByLabel("用户名", { exact: true }).fill("bm2_" + randomUUID().slice(0, 8));
  await peer.getByLabel("密码", { exact: true }).fill(randomUUID());
  await button(peer, "创建账号并开始同步").tap();
  await synced(peer);
  await synced(tab);
  await tab.waitForLoadState("networkidle");

  const second = await snapshot(tab);
  assert.notEqual(second.account.id, id);
  assert.equal(second.revision, 0);
  assert.doesNotMatch(await tab.locator("main").innerHTML(), new RegExp(customBook.id + "|港口同形测试|划拨资金|" + longWord + "|\\ballocate\\b|\\bvivid\\b"));

  await audit(tab, "Second empty account", async () => {
    await toggleFor(tab, "日常核心").press("Enter");
    assert.match(await bookRegion(tab, "日常核心").getByLabel("日常核心掌握度概览").innerText(), /已学\s*0 \/ 8.*未学\s*8.*待巩固\s*0/s);
  });

  await tab.context().close();
  console.log("PASS archive isolation, offline live counts, auth expiry, dual-tab signout, and second account isolation");
}

try {
  console.log("Chrome", browser.version());
  await guestZeroRecords();
  await midnightRollover();
  await fullAccountFlow();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
