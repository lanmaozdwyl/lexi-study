// Disposable production preview only. See docs/parallel/weekly-books.md.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { applyAnswer, createProgress } from "../lib/study-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.protocol, "http:");
assert.ok(origin.port && !["3000", "3404", "3462", "41932", "41945", "41961", "41965", "41985", "41991", "41992", "41995", "42031", "42032", "42033", "42034", "42035", "42101", "42102", "42103", "42104", "42105"].includes(origin.port));
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/tmp\/lexi-/);
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const shots = process.env.LEXI_WEEKLY_BOOKS_SHOTS;
const west = "America/Los_Angeles";
const instant = "2025-01-01T20:00:00Z";
const button = (page, name) => page.getByRole("button", { name, exact: true });
const toggle = page => button(page, "按词书回看");
const panel = page => page.getByRole("region", { name: "周报词书明细", exact: true });
const group = (page, name) => panel(page).getByRole("region", { name, exact: true });
const digest = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const errors = [];

const long = "w".repeat(80);
const words = ["allocate", "tea", "suitcase", long, ...Array.from({ length: 9 }, (_, i) => "item " + String.fromCharCode(97 + i))];
const preview = previewWordbook(["word,meaning,context", ...words.map((word, i) =>
  [word, ["划拨", "茶", "行李箱", "长词测试"][i] ?? "演示词义" + i, "We read " + word + " again."].join(","))].join("\n"));
assert.deepEqual(preview.issues, []);
const book = makeImportedBook("周报自编", "自主创作", preview.words, "2024-12-18T18:00:00.000Z");
const renamed = "日常词汇与复习";
const count = (page, expected) => panel(page).getByRole("heading", { name: "全周共 " + expected + " 个不同词条", exact: true }).waitFor();
const expandBook = (page, name) => group(page, name).locator("h4 button");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });

async function device(timezoneId = west, time = instant) {
  const context = await browser.newContext({
    baseURL: origin.origin, viewport: { width: 1280, height: 900 }, hasTouch: true, timezoneId,
  });
  context.setDefaultTimeout(10000);
  context.on("page", tab => tab.on("pageerror", error => errors.push(error.message)));
  context.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== origin.origin || url.pathname.startsWith("/api/ai")) errors.push("unexpected request");
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(time));
  return page;
}

async function openReport(page) {
  await page.goto("/reports", { waitUntil: "networkidle" });
  await toggle(page).waitFor();
  await collapsed(page);
}

async function collapsed(page) {
  assert.equal(await toggle(page).getAttribute("aria-expanded"), "false");
  assert.equal(await page.locator("#weekly-books-panel section").count(), 0);
}

async function position(locator) {
  await locator.evaluate(async el => {
    window.scrollBy({ top: el.getBoundingClientRect().top - 75, behavior: "instant" });
    await document.fonts.ready;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
}

async function fit(page, width, name) {
  await page.setViewportSize({ width, height: 900 });
  await position(toggle(page));
  const overflow = await panel(page).evaluate(el => {
    const nodes = [document.documentElement, el, ...el.querySelectorAll("section, li, a, button, dl, dd")];
    return nodes.filter(node => node.scrollWidth > node.clientWidth + 1).map(node => node.tagName);
  });
  assert.deepEqual(overflow, [], name + " at " + width);
  if (shots) await page.screenshot({ path: join(shots, name + "-" + width + ".png"), animations: "disabled" });
}

async function stored(page) {
  return page.evaluate(() => {
    const keys = Object.keys(localStorage).sort();
    const entries = keys.map(key => [key, localStorage.getItem(key)]);
    return { entries, queue: entries.filter(([key]) => key.startsWith("lexi-pending-v1:")) };
  });
}

async function server(page) {
  // The request client can check the server independently while the page is offline.
  const result = await page.request.get("/api/progress");
  const file = await page.request.get("/api/account/export");
  assert.equal(result.status(), 200);
  assert.equal(file.status(), 200);
  assert.match(file.headers()["content-disposition"], /attachment/);
  const saved = await result.json();
  const { exportedAt, ...data } = await file.json();
  assert.equal(new Date(exportedAt).toISOString(), exportedAt);
  assert.equal(data.schemaVersion, 1);
  assert.equal(data.revision, saved.revision);
  assert.equal(digest(data.progress), digest(saved.progress));
  assert.equal(digest(data.account), digest(saved.account));
  return { revision: saved.revision, progress: digest(saved), exported: digest(data) };
}

async function audit(page, name, action, pending = 0) {
  const before = await server(page);
  const local = await stored(page);
  assert.equal(local.queue.length, pending);
  const requests = [];
  const record = request => requests.push([request.method(), new URL(request.url()).pathname]);
  page.on("request", record);
  await page.evaluate(() => {
    let writes = 0;
    const methods = ["setItem", "removeItem", "clear"];
    const originals = methods.map(key => Storage.prototype[key]);
    methods.forEach((key, i) => {
      Storage.prototype[key] = function (...args) {
        writes++;
        return originals[i].apply(this, args);
      };
    });
    window.finishWriteCheck = () => {
      methods.forEach((key, i) => { Storage.prototype[key] = originals[i]; });
      return writes;
    };
  });
  await action();
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  page.off("request", record);
  assert.deepEqual(requests, [], name);
  assert.equal(await page.evaluate(() => window.finishWriteCheck()), 0, name);
  const after = await stored(page);
  assert.equal(digest(after.queue), digest(local.queue));
  assert.equal(digest(after.entries), digest(local.entries));
  assert.deepEqual(await server(page), before);
  console.log(name, "no requests or storage writes, full export and progress unchanged, revision", before.revision, "pending", pending);
}

const operation = (type, fields, day = "2025-01-01") => ({
  id: randomUUID(), type, timezone: west, at: day + "T18:00:00.000Z", ...fields,
});
const answers = (day, ids) => ids.map(wordId => operation("answer", { wordId, choiceIndex: 1 }, day));

async function sync(page, accountId, operations) {
  const result = await page.request.post("/api/progress", {
    headers: { Origin: origin.origin }, data: { accountId, operations },
  });
  assert.equal(result.status(), 200);
  const snapshot = await result.json();
  assert.equal(snapshot.acknowledged.length, operations.length);
  return snapshot;
}

async function signup(page) {
  await page.goto("/account");
  await page.getByLabel("学习昵称").fill("周报测试");
  await page.getByRole("checkbox").uncheck();
  await page.getByLabel("用户名", { exact: true }).fill("wb_" + randomUUID().slice(0, 8));
  await page.getByLabel("密码", { exact: true }).fill(randomUUID());
  await button(page, "创建账号并开始同步").click();
  await button(page, "退出登录").waitFor();
  const result = await page.request.get("/api/progress");
  assert.equal(result.status(), 200);
  return (await result.json()).account.id;
}

async function calendar() {
  const guest = await device();
  await openReport(guest);
  await toggle(guest).press("Enter");
  await count(guest, 0);
  assert.match(await panel(guest).innerText(), /没有带日期/);
  await guest.evaluate(() => localStorage.setItem("lexi-study-progress-v1", JSON.stringify({ learnedIds: ["retain"] })));
  await openReport(guest);
  await toggle(guest).tap();
  await count(guest, 0);
  assert.match(await panel(guest).innerText(), /1 个词缺少练习日期/);
  await fit(guest, 320, "legacy");
  await guest.context().close();

  let progress = createProgress();
  const instant = "2024-03-10T18:00:00Z";
  for (const [date, word] of [["2024-02-29", "emerge"], ["2024-03-04", "allocate"], ["2024-03-10", "vivid"], ["2024-03-11", "retain"]]) {
    progress = applyAnswer(progress, word, true, new Date(instant), date);
  }
  for (const [zone, expected, today] of [[west, 2, "2024-03-10"], ["Asia/Shanghai", 1, "2024-03-11"]]) {
    const page = await device(zone, instant);
    await page.addInitScript(data => localStorage.setItem("lexi-study-progress-v2", JSON.stringify(data)), progress);
    await openReport(page);
    const before = await stored(page);
    await toggle(page).tap();
    await count(page, expected);
    assert.equal(await page.getByLabel("回顾日期").inputValue(), today);
    await expandBook(page, "日常核心").tap();
    assert.deepEqual(await group(page, "日常核心").locator("a strong").allTextContents(), zone === west ? ["allocate", "vivid"] : ["retain"]);
    if (zone === west) {
      await page.clock.setFixedTime(new Date("2024-03-11T07:01:00Z"));
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await page.locator('#report-date[max="2024-03-11"]').waitFor();
      await collapsed(page);
      await toggle(page).tap();
      await count(page, 1);
    }
    await page.getByLabel("回顾日期").fill("2024-02-29");
    await collapsed(page);
    await toggle(page).tap();
    await count(page, 1);
    assert.deepEqual(await panel(page).locator("time").allTextContents(), ["2024-02-26", "2024-03-03"]);
    assert.deepEqual(await stored(page), before);
    await page.context().close();
  }
  console.log("Empty, undated, leap day, spring forward, time zones and open-page rollover passed.");
}

async function reading(page, id) {
  const seed = [
    operation("wordbook-import", { book }, "2024-12-18"),
    ...answers("2024-12-29", ["emerge"]), ...answers("2024-12-30", ["allocate", ...book.wordIds]),
    operation("preferences", { activeWordbook: "cet4" }, "2024-12-30"),
    ...answers("2024-12-30", ["allocate"]), ...answers("2024-12-31", ["allocate"]),
    ...answers("2025-01-01", ["retain", book.wordIds[0]]),
    operation("wordbook-update", { bookId: book.id, name: renamed }),
    operation("word-collection", { wordId: "retain", field: "favorite", value: true }),
    operation("spelling-attempt", { enabled: true }),
    operation("spelling-attempt", { wordId: "retain", outcome: "wrong", retry: false }),
  ];
  const saved = await sync(page, id, seed);
  assert.equal(saved.revision, seed.length);
  assert.equal(saved.progress.words.allocate.attempts, 3);
  await openReport(page);
  await audit(page, "Reading", async () => {
    await toggle(page).press("Enter");
    await count(page, 15);
    assert.deepEqual(await panel(page).locator("time").allTextContents(), ["2024-12-30", "2025-01-01"]);
    assert.deepEqual(await panel(page).locator("h4 strong").allTextContents(), ["2 词", "2 词", "1 词", "1 词", "13 词"]);
    assert.equal(await panel(page).locator("a").count(), 0);
    for (const title of ["日常核心", "大学英语四级", "考研核心", "雅思精选"]) await expandBook(page, title).tap();
    assert.equal(await panel(page).locator('a[href="/words/allocate"]').count(), 3);
    await expandBook(page, renamed).press("Space");
    const section = group(page, renamed);
    assert.equal(await section.locator("li").count(), 4);
    assert.equal(await panel(page).getByText("allocate", { exact: true }).count(), 4);
    assert.equal(await section.getByText("划拨", { exact: true }).count(), 1);
    for (const title of ["大学英语四级", "考研核心", "雅思精选"]) await expandBook(page, title).tap();
    for (const width of [1280, 390, 320]) await fit(page, width, "books");
    await position(section.locator("h4"));
    if (shots) await page.screenshot({ path: join(shots, "long-320.png") });
    const more = section.getByRole("button", { name: /显示更多/ });
    for (const i of [4, 12]) {
      await more.press(i === 4 ? "Enter" : "Space");
      assert.equal(await section.locator("a:focus").getAttribute("href"), "/words/" + book.wordIds[i]);
    }
    assert.deepEqual(await section.locator("a").evaluateAll(links => links.map(el => el.getAttribute("href"))),
      book.wordIds.map(item => "/words/" + item));
    assert.equal(await more.count(), 0);
    await expandBook(page, renamed).tap();
    await expandBook(page, renamed).tap();
    assert.equal(await section.locator("li").count(), 4);
    await more.tap();
    assert.equal(await section.locator("li").count(), 12);
  });
  const before = await server(page);
  await group(page, renamed).locator("a").first().tap();
  await page.waitForURL(origin.origin + "/words/" + book.wordIds[0]);
  await page.locator("main h1").filter({ hasText: "allocate" }).waitFor();
  assert.deepEqual(await server(page), before);
  // Include existing dashboard links in the initial viewport to isolate this panel's network use.
  await page.setViewportSize({ width: 1280, height: 1600 });
  await openReport(page);
  await audit(page, "Week navigation", async () => {
    await toggle(page).tap();
    await expandBook(page, renamed).tap();
    await button(page, "上一周").press("Enter");
    await collapsed(page);
    await toggle(page).tap();
    await count(page, 1);
    assert.deepEqual(await panel(page).locator("time").allTextContents(), ["2024-12-23", "2024-12-29"]);
    assert.equal(await group(page, renamed).count(), 0);
    await button(page, "下一周").tap();
    await collapsed(page);
    await toggle(page).tap();
    await count(page, 15);
    assert.equal(await group(page, renamed).locator("li").count(), 0);
  });
}

async function archive(page, accountId) {
  for (const archived of [true, false]) {
    await sync(page, accountId, [operation("wordbook-update", { bookId: book.id, archived }, archived ? "2025-01-02" : "2025-01-03")]);
    await openReport(page);
    await audit(page, archived ? "Archived" : "Restored", async () => {
      await toggle(page).tap();
      await count(page, 15);
      if (archived) {
        assert.match(await panel(page).innerText(), /13 个词条已归档或无法识别/);
        for (const text of [book.id, book.name, renamed, long, "划拨", "演示词义"]) {
          assert.equal((await panel(page).innerHTML()).includes(text), false);
        }
        await fit(page, 390, "archived");
      } else {
        await expandBook(page, renamed).tap();
        assert.equal(await group(page, renamed).locator("li").count(), 4);
      }
    });
    await page.setViewportSize({ width: 1280, height: 1600 });
  }
}

async function pending(page) {
  const before = await server(page);
  const other = await page.context().newPage();
  await other.clock.setFixedTime(new Date(instant));
  await other.goto("/study/vivid");
  await other.getByRole("heading", { name: "vivid", exact: true }).waitFor();
  await page.context().setOffline(true);
  await other.locator(".answer-option").first().click();
  await page.getByText(/本机有 1 条记录待同步/).waitFor();
  await other.close();
  await count(page, 16);
  await audit(page, "Offline", async () => {
    await toggle(page).tap();
    await collapsed(page);
    await toggle(page).press("Enter");
    await expandBook(page, "大学英语六级").tap();
    assert.equal(await group(page, "大学英语六级").locator("a strong").innerText(), "vivid");
  }, 1);
  assert.deepEqual(await server(page), before);
  await page.context().setOffline(false);
  await page.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
  assert.equal((await stored(page)).queue.length, 0);
  assert.equal((await server(page)).revision, before.revision + 1);
  await count(page, 16);
  console.log("Pending answer uploaded once, weekly total unchanged after reconnection.");
}

async function switchAccount(page, id) {
  const other = await page.context().newPage();
  await other.goto("/account");
  await button(other, "退出登录").click();
  await page.getByText(/本机体验 · 在用词书/).waitFor();
  await collapsed(page);
  await toggle(page).tap();
  await count(page, 0);
  const second = await signup(other);
  assert.notEqual(second, id);
  await page.getByText(/当前账号 · 在用词书共 8/).waitFor();
  await page.waitForLoadState("networkidle");
  await collapsed(page);
  assert.doesNotMatch(await page.locator("main").innerText(), /划拨|演示词义|vivid|allocate/);
  assert.equal((await server(page)).revision, 0);
  await audit(page, "Second account", async () => {
    await toggle(page).tap();
    await count(page, 0);
    assert.equal(await panel(page).locator("a, li").count(), 0);
  });

  await sync(page, second, answers("2025-01-01", ["emerge"]));
  await openReport(page);
  await toggle(page).tap();
  await expandBook(page, "日常核心").tap();
  await group(page, "日常核心").getByText("emerge", { exact: true }).waitFor();
  await page.context().clearCookies();
  await other.reload();
  await other.getByText(/登录已过期/).first().waitFor();
  await page.getByRole("heading", { name: "请重新登录" }).waitFor();
  assert.equal(await page.locator("#weekly-books-panel").count(), 0);
  await other.close();
  console.log("Guest, account switch and cross-tab access expiry cleared the expanded list.");
}

try {
  console.log("Chrome", browser.version());
  await calendar();
  const page = await device();
  const id = await signup(page);
  await reading(page, id);
  await archive(page, id);
  await pending(page);
  await switchAccount(page, id);
  assert.deepEqual(errors, []);
  console.log("Weekly books passed.");
} finally {
  await browser.close();
}
