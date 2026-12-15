// Dedicated production preview with disposable accounts and a separate database.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { applyAnswer, createProgress, getStudyQueue } from "../lib/study-engine.ts";
import { reviewPlan } from "../lib/study-insights.ts";
import { applyPending } from "../lib/sync-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.equal(origin.protocol, "http:");
assert.equal(origin.hostname, "127.0.0.1");
assert.ok(origin.port && !/^(3000|3404|3462|419\d\d|4203[1-5])$/.test(origin.port));
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/tmp\/lexi-/);
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const shots = process.env.LEXI_DUE_SHOTS;
const headers = { Origin: origin.origin };
const errors = [];
const button = (tab, name) => tab.getByRole("button", { name, exact: true });
const toggle = tab => tab.locator('[aria-controls="due-details"]:visible');
const calendar = tab => tab.getByRole("region", { name: "复习日历", exact: true });
const group = (tab, name) => calendar(tab).getByRole("region", { name, exact: true });
const synced = tab => tab.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
const focus = tab => tab.evaluate(() => window.dispatchEvent(new Event("focus")));
const browser = await chromium.launch({ headless: true, executablePath: process.env.LEXI_PWA_CHROME });

async function device() {
  const context = await browser.newContext({
    baseURL: origin.origin, hasTouch: true, timezoneId: "America/Los_Angeles", viewport: { width: 1280, height: 900 },
  });
  context.setDefaultTimeout(10000);
  context.on("page", tab => tab.on("pageerror", error => errors.push(error.message)));
  context.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== origin.origin || url.pathname.startsWith("/api/ai")) errors.push("unexpected request");
  });
  return context.newPage();
}

async function fit(tab, name) {
  const overflow = await calendar(tab).evaluate(el => [document.documentElement, el,
    ...el.querySelectorAll("li, a, button, section, p")].filter(node => node.scrollWidth > node.clientWidth + 1)
    .map(node => node.tagName));
  assert.deepEqual(overflow, [], name);
  if (shots) await tab.screenshot({ path: join(shots, name + ".png"), animations: "disabled" });
}

async function counts(tab, current, later) {
  await toggle(tab).getByText("本轮 " + current + " · 后续 " + later, { exact: true }).waitFor();
  assert.equal(await calendar(tab).locator("strong").first().innerText(), (current + later) + " 词");
  if (await toggle(tab).getAttribute("aria-expanded") === "true") {
    assert.equal(await group(tab, "本轮优先").locator("h3 span").innerText(), current + " 词");
    assert.equal(await group(tab, "后续批次").locator("h3 span").innerText(), later + " 词");
  }
}

async function boundaries() {
  const tab = await device();
  const start = Date.parse("2024-02-28T23:59:55-08:00");
  let p = applyAnswer(createProgress(), "allocate", false, new Date(start - 598000));
  p = applyAnswer(p, "retain", false, new Date(start - 593000));
  p.words.unknown = { ...p.words.retain };
  await tab.addInitScript(progress => localStorage.setItem("lexi-study-progress-v2", JSON.stringify(progress)), p);
  // Hydrate with a running clock before pausing to advance one millisecond at a time.
  await tab.clock.install({ time: new Date(start - 15000) });
  await tab.goto("/stats", { waitUntil: "networkidle" });
  await toggle(tab).press("Enter");
  await tab.clock.pauseAt(new Date(start));
  await counts(tab, 0, 0);
  assert.equal(await calendar(tab).getByRole("link", { name: "查看错题本" }).getAttribute("href"), "/mistakes");
  await button(tab, "2024-02-28 新到期 1 词").waitFor();
  await button(tab, "2024-02-29 新到期 1 词").waitFor();
  await tab.clock.runFor(1999);
  await counts(tab, 0, 0);
  await tab.clock.runFor(1);
  await counts(tab, 1, 0);
  await button(tab, "2024-02-28 新到期 0 词").waitFor();
  await tab.clock.runFor(3000);
  await calendar(tab).getByText("2024-02-29 00:00:00").waitFor();
  assert.equal(await calendar(tab).getByRole("button", { name: /新到期/ }).first().getAttribute("aria-label"),
    "2024-02-29 新到期 1 词");
  await tab.clock.setSystemTime(new Date(start + 7000));
  await focus(tab);
  await counts(tab, 2, 0);
  await button(tab, "2024-02-29 新到期 0 词").waitFor();
  await tab.clock.setSystemTime(new Date(start + 5500));
  await tab.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await counts(tab, 1, 0);
  assert.deepEqual(await tab.evaluate(() => JSON.parse(localStorage.getItem("lexi-study-progress-v2"))), p);
  await tab.context().close();
  console.log("PASS exact due millisecond, leap midnight, focus, clock correction, unknown ID and unchanged guest progress");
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

// Request context checks the real server even while the browser is offline.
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

async function audit(tab, label, action, pending = 0) {
  const state = await snapshot(tab);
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
    assert.equal(await tab.evaluate(() => window.restoreStorage()), 0, label);
  }
  assert.deepEqual(requests, [], label);
  assert.deepEqual(await stored(tab), local);
  assert.deepEqual(await snapshot(tab), state);
  console.log("PASS", label, "0 requests, 0 storage writes, unchanged progress, export, revision", state.revision, "pending", pending);
}

async function download(tab) {
  await tab.goto("/account");
  await synced(tab);
  const event = tab.waitForEvent("download");
  await button(tab, "导出学习数据").tap();
  const file = JSON.parse(await readFile(await (await event).path(), "utf8"));
  const state = await saved(tab);
  checkExport(file, state);
  return state;
}

const longWord = "w".repeat(80);
const terms = [
  ["allocate", "划拨"], ["reserve", "预订"], ["schedule", "日程"], ["routine", "惯例"], ["postpone", "推迟"],
  ["confirm", "确认"], ["promptly", "及时地"], ["delay", "延误"], ["prioritize", "优先处理"], [longWord, "长词测试"],
  ...Array.from({ length: 11 }, (_, i) => ["term " + String.fromCharCode(97 + i), "自编释义" + i]),
];
const source = previewWordbook(["word,meaning,context", ...terms.map(([word, meaning]) =>
  [word, meaning, "We read " + word + " again."].join(","))].join("\n"));
assert.deepEqual(source.issues, []);
const book = makeImportedBook("复习明细样本", "自编", source.words, new Date(Date.now() - 172800000).toISOString());
const operation = (type, fields, minutes = 0) => ({
  type, id: randomUUID(), timezone: "America/Los_Angeles", at: new Date(Date.now() - minutes * 60000).toISOString(), ...fields,
});

async function sync(tab, accountId, operations) {
  const response = await tab.request.post("/api/progress", { headers, data: { accountId, operations } });
  assert.equal(response.status(), 200);
  const data = await response.json();
  assert.deepEqual(data.acknowledged, operations.map(op => op.id));
  return data;
}

async function seed(tab, id) {
  const operations = [
    operation("wordbook-import", { book }, 2880),
    operation("answer", { wordId: "allocate", choiceIndex: 1 }, 1465),
    operation("answer", { wordId: "resilient", choiceIndex: 1 }, 20),
    ...book.words.map(word => operation("answer", { wordId: word.id, choiceIndex: (word.answerIndex + 1) % 4 }, 13)),
    operation("answer", { wordId: "glimpse", choiceIndex: 0 }, 1),
    operation("preferences", { activeWordbook: "cet4" }),
    operation("study-plan", { plan: { strategy: "priority", order: "new-first", reviewLimit: 6, newLimit: 0 } }),
  ];
  const data = await sync(tab, id, operations);
  assert.equal(data.revision, operations.length);
  assert.equal(data.progress.activeWordbook, "cet4");
  assert.equal(reviewPlan(data.progress, new Date()).due.length, 23);
  return data.progress;
}

async function lists(tab, progress) {
  const now = new Date();
  const planned = reviewPlan(progress, now);
  const batch = getStudyQueue(progress, "review-all", now);
  const later = planned.due.slice(batch.length);
  await counts(tab, batch.length, later.length);
  for (const [title, expected] of [["本轮优先", batch], ["后续批次", later]]) {
    const block = group(tab, title);
    const links = block.getByRole("link");
    const more = block.getByRole("button");
    while (await more.count()) {
      const start = await links.count();
      await more.press("Enter");
      await links.nth(start).evaluate(row => {
        if (document.activeElement !== row) throw new Error("keyboard lost the next word");
      });
      assert.equal(await links.count(), Math.min(start + 8, expected.length));
    }
    assert.deepEqual(await links.evaluateAll(rows => rows.map(a => a.getAttribute("href"))),
      expected.map(word => "/words/" + word.id));
  }
  const days = await calendar(tab).getByRole("button", { name: /新到期/ }).evaluateAll(rows => rows.map(b => +b.lastChild.textContent));
  assert.equal(days.length, 7);
  assert.equal(days.reduce((sum, count) => count + sum), planned.days.flatMap(day => day.ids).length);
}

async function view(tab, progress) {
  const link = calendar(tab).getByRole("link", { name: "跨词书复习", exact: true });
  assert.equal(await link.getAttribute("href"), "/study?mode=review-all");
  assert.deepEqual(getStudyQueue(progress, "review", new Date()).map(word => word.id), ["allocate"]);
  for (const width of [320, 390, 1280]) {
    await tab.setViewportSize({ width, height: 900 });
    await calendar(tab).evaluate(el => window.scrollBy(0, el.getBoundingClientRect().top - 72));
    await tab.waitForLoadState("networkidle");
    await audit(tab, "Calendar " + width, async () => {
      assert.equal(await toggle(tab).getAttribute("aria-expanded"), "false");
      if (width === 1280) await toggle(tab).press("Space");
      else await toggle(tab).tap();
      await counts(tab, 6, 17);
      assert.equal(await group(tab, "本轮优先").getByRole("link").count(), 4);
      assert.equal(await group(tab, "后续批次").getByRole("link").count(), 4);
      await calendar(tab).getByText("重点优先 · 每轮最多 6 词").waitFor();
      await fit(tab, "expanded-" + width);
      await group(tab, "后续批次").evaluate(el => window.scrollBy(0, el.getBoundingClientRect().top - 72));
      await fit(tab, "later-" + width);
      if (width === 1280) {
        await tab.keyboard.press("Tab");
        await group(tab, "本轮优先").locator("a:focus").waitFor();
        await group(tab, "本轮优先").getByRole("link").first().hover();
        await lists(tab, progress);
        assert.equal(await tab.locator("#due-details b").filter({ hasText: /^allocate$/ }).count(), 2);
      } else {
        await group(tab, "后续批次").getByRole("button").tap();
        assert.equal(await group(tab, "后续批次").getByRole("link").count(), 12);
      }
      await toggle(tab).tap();
      assert.equal(await tab.locator("#due-details a").count(), 0);
      assert.equal(tab.url(), origin.origin + "/stats");
    });
  }
  await toggle(tab).press("Enter");
  await group(tab, "本轮优先").getByRole("link").first().press("Enter");
  await tab.waitForURL("**/words/resilient");
  await tab.getByRole("heading", { name: "resilient", exact: true }).waitFor();
  await tab.goto("/stats", { waitUntil: "networkidle" });
  await toggle(tab).tap();
}

async function archive(tab, peer, id) {
  for (const archived of [true, false]) {
    await sync(peer, id, [operation("wordbook-update", { bookId: book.id, archived })]);
    await focus(peer);
    await counts(tab, archived ? 2 : 6, archived ? 0 : 17);
    await tab.waitForLoadState("networkidle");
    const progress = (await saved(tab)).progress;
    await audit(tab, archived ? "Archived" : "Restored", async () => {
      await lists(tab, progress);
      if (archived) {
        assert.doesNotMatch(await tab.locator("main").innerHTML(), new RegExp(book.id + "|自编释义|" + longWord));
        // Recent answers may be on the previous local date just after midnight.
        const day = Object.keys(progress.activity).find(key => progress.activity[key].includes(book.wordIds[0]));
        await button(tab, day + " 练习 " + progress.activity[day].length + " 词").tap();
        await tab.getByText(/历史词条 .*已归档/).first().waitFor();
        await fit(tab, "archived");
      }
    });
  }
}

async function review(tab, peer) {
  const before = await snapshot(tab);
  const batch = getStudyQueue(before.progress, "review-all", new Date());
  const href = await calendar(tab).getByRole("link", { name: "跨词书复习" }).getAttribute("href");
  await peer.goto(href);
  for (const [i, word] of batch.entries()) {
    await peer.getByRole("heading", { name: word.word, exact: true }).waitFor();
    await peer.locator(".answer-option:visible").getByText(word.choices[word.answerIndex], { exact: true }).tap();
    await button(peer, i === batch.length - 1 ? "查看本轮结果" : "下一题").tap();
  }
  await peer.locator(".finish-actions:visible").waitFor();
  await synced(peer);
  await counts(tab, 6, 11);
  const after = await snapshot(tab);
  assert.equal(after.revision, before.revision + batch.length);
  assert.equal(after.progress.activeWordbook, "cet4");
  for (const word of batch) {
    assert.equal(after.progress.words[word.id].attempts, before.progress.words[word.id].attempts + 1);
    assert.equal(after.progress.words[word.id].correct, before.progress.words[word.id].correct + 1);
    assert.ok(Date.parse(after.progress.words[word.id].dueAt) > Date.now());
  }
  await tab.waitForLoadState("networkidle");
  await audit(tab, "Updated round", () => lists(tab, after.progress));
  console.log("PASS formal cross-book review followed the displayed queue and advanced all six words");
  await peer.goto(href);
  const next = getStudyQueue(after.progress, "review-all", new Date())[0];
  await peer.getByRole("heading", { name: next.word, exact: true }).waitFor();
  await tab.context().setOffline(true);
  await peer.locator(".answer-option:visible").first().tap();
  await counts(tab, 6, 10);
  const { queue } = await stored(tab);
  assert.equal(queue.length, 1);
  assert.equal(queue[0].wordId, next.id);
  const projected = applyPending(after.progress, queue);
  await audit(tab, "Offline", async () => {
    await toggle(tab).tap();
    await toggle(tab).tap();
    await lists(tab, projected);
    await fit(tab, "offline");
  }, 1);
  assert.deepEqual(await snapshot(tab), after);
  await tab.context().setOffline(false);
  await synced(tab);
  await synced(peer);
  assert.deepEqual((await stored(tab)).queue, []);
  const final = await snapshot(tab);
  assert.equal(final.revision, after.revision + 1);
  assert.deepEqual(final.progress, projected);
  assert.deepEqual(await download(peer), final);
  console.log("PASS reconnect uploaded one queued answer once and downloaded the matching complete export");
}

async function accounts() {
  const tab = await device();
  const user = { username: "due_" + randomUUID().slice(0, 8), password: randomUUID(), displayName: "明细测试" };
  const auth = async action => {
    const response = await tab.request.post("/api/account", { headers, data: { action, ...user } });
    assert.equal(response.status(), 200);
    return (await response.json()).account.id;
  };
  const id = await auth("signup");
  const progress = await seed(tab, id);
  const peer = await tab.context().newPage();
  const first = await download(peer);
  await tab.goto("/stats", { waitUntil: "networkidle" });
  await synced(tab);
  await view(tab, progress);
  assert.deepEqual(await download(peer), first);
  await archive(tab, peer, id);
  await review(tab, peer);
  await tab.route("**/api/account", route => route.abort());
  assert.equal((await peer.request.delete("/api/account", { headers, data: {} })).status(), 200);
  await focus(peer);
  await tab.getByRole("heading", { name: "学习空间已变化" }).waitFor();
  assert.equal(await calendar(tab).count(), 0);
  assert.doesNotMatch(await tab.locator("main").innerText(), /自编释义|allocate|resilient/);
  await tab.unroute("**/api/account");
  assert.equal(await auth("login"), id);
  await focus(peer);
  await synced(peer);
  await focus(tab);
  await synced(tab);
  await counts(tab, 6, 10);
  assert.equal(await toggle(tab).getAttribute("aria-expanded"), "false");
  await toggle(tab).tap();
  await button(peer, "退出登录").tap();
  await peer.getByLabel("学习昵称").waitFor();
  await counts(tab, 0, 0);
  await toggle(tab).tap();
  await peer.getByLabel("学习昵称").fill("第二空间");
  await peer.getByRole("checkbox").uncheck();
  await peer.getByLabel("用户名", { exact: true }).fill("due_" + randomUUID().slice(0, 8));
  await peer.getByLabel("密码", { exact: true }).fill(randomUUID());
  await button(peer, "创建账号并开始同步").tap();
  await synced(peer);
  await synced(tab);
  await tab.waitForLoadState("networkidle");
  const second = await snapshot(tab);
  assert.notEqual(second.account.id, id);
  assert.equal(second.revision, 0);
  assert.equal(await toggle(tab).getAttribute("aria-expanded"), "false");
  await audit(tab, "New account", async () => {
    await toggle(tab).press("Enter");
    await counts(tab, 0, 0);
    assert.equal(await tab.locator("#due-details a").count(), 0);
    assert.doesNotMatch(await tab.locator("main").innerHTML(), new RegExp(book.id + "|自编释义|allocate|resilient"));
    await fit(tab, "empty");
  });
  await tab.context().close();
  console.log("PASS two tabs, revoked access, relogin, guest and new account");
}

try {
  console.log("Chrome", browser.version());
  await boundaries();
  await accounts();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
