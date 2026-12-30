// Disposable production preview only. See docs/parallel/report-overlap.md.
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
assert.ok(origin.port && !["3000", "3404", "3462", "41932", "41945", "41961", "41965", "41985", "41991", "41992", "41995"].includes(origin.port));
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/tmp\/lexi-/);
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const shots = process.env.LEXI_OVERLAP_SHOTS;
const west = "America/Los_Angeles";
const instant = "2025-01-01T20:00:00Z";
const button = (page, name) => page.getByRole("button", { name, exact: true });
const toggle = page => button(page, "对照两周词条");
const panel = page => page.getByRole("region", { name: "两周词条对照", exact: true });
const group = (page, name) => panel(page).getByRole("region", { name, exact: true });
const groups = ["两周都练过", "只在前周", "只在本周"];
const digest = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const errors = [];

const long = "w".repeat(80);
const words = ["allocate", long, ...Array.from({ length: 18 }, (_, i) => "item " + String.fromCharCode(97 + i))];
const preview = previewWordbook(["word,meaning,context", ...words.map((word, i) =>
  [word, i === 0 ? "划拨" : "测试词义" + i, "We read " + word + " again."].join(","))].join("\n"));
assert.deepEqual(preview.issues, []);
const book = makeImportedBook("两周对照", "自编", preview.words, "2024-12-18T18:00:00.000Z");
const common = ["allocate", ...book.wordIds.slice(0, 12)];
const earlier = ["assess", ...book.wordIds.slice(12, 16)];
const current = ["retain", ...book.wordIds.slice(16)];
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
  assert.equal(await page.locator("#overlap-panel li").count(), 0);
}

async function counts(page, expected) {
  const [shared, previous, selected] = expected;
  const total = shared + previous + selected;
  await panel(page).getByRole("heading", { name: "共 " + total + " 个不同词条", exact: true }).waitFor();
  const ranges = panel(page).locator("dl > div");
  const numbers = await ranges.locator("dd:last-child").allTextContents();
  assert.deepEqual(numbers, [shared + previous + " 词", shared + selected + " 词"]);
  for (const [index, title] of groups.entries()) {
    assert.equal(await group(page, title).locator("h4 span").innerText(), expected[index] + " 词");
  }
}

async function fit(page, width, name) {
  await page.setViewportSize({ width, height: 900 });
  await toggle(page).evaluate(el => window.scrollBy(0, el.getBoundingClientRect().top - 75));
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

async function guestCases() {
  const guest = await device();
  await openReport(guest);
  await toggle(guest).press("Enter");
  await counts(guest, [0, 0, 0]);
  await panel(guest).getByText(/两段都没有带日期/).waitFor();
  const legacy = { learnedIds: ["allocate"], mistakeIds: ["retain"] };
  await guest.evaluate(data => localStorage.setItem("lexi-study-progress-v1", JSON.stringify(data)), legacy);
  await openReport(guest);
  const before = await stored(guest);
  await toggle(guest).tap();
  await counts(guest, [0, 0, 0]);
  await panel(guest).getByText(/另有 2 个词只有进度/).waitFor();
  await fit(guest, 320, "undated");
  assert.deepEqual(await stored(guest), before);
  await guest.context().close();

  let progress = createProgress();
  const time = "2024-03-10T18:00:00Z";
  for (const [date, id] of [["2024-02-29", "allocate"], ["2024-03-04", "retain"], ["2024-03-10", "vivid"], ["2024-03-11", "retain"]]) {
    progress = applyAnswer(progress, id, true, new Date(time), date);
  }
  for (const [zone, today, expected] of [[west, "2024-03-10", [0, 1, 2]], ["Asia/Shanghai", "2024-03-11", [1, 0, 0]]]) {
    const tab = await device(zone, time);
    await tab.addInitScript(p => localStorage.setItem("lexi-study-progress-v2", JSON.stringify(p)), progress);
    await openReport(tab);
    assert.equal(await tab.getByLabel("回顾日期").inputValue(), today);
    await toggle(tab).tap();
    await counts(tab, expected);
    if (zone === west) {
      await panel(tab).getByText("allocate", { exact: true }).waitFor();
      await panel(tab).getByText("2024-03-10", { exact: true }).last().waitFor();
    } else {
      await panel(tab).getByText(/只看前 1 天/).waitFor();
      await group(tab, groups[0]).getByText("retain", { exact: true }).waitFor();
    }
    await fit(tab, 390, zone === west ? "disjoint" : "monday");
    await tab.context().close();
  }
  console.log("Empty, undated, leap day, DST Sunday and Monday at the same instant, no and full overlap passed.");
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
  await page.getByLabel("用户名", { exact: true }).fill("wk_" + randomUUID().slice(0, 8));
  await page.getByLabel("密码", { exact: true }).fill(randomUUID());
  await button(page, "创建账号并开始同步").click();
  await button(page, "退出登录").waitFor();
  const result = await page.request.get("/api/progress");
  assert.equal(result.status(), 200);
  return (await result.json()).account.id;
}

async function seed(page, id) {
  const operations = [
    operation("wordbook-import", { book }, "2024-12-18"),
    ...answers("2024-12-23", common), ...answers("2024-12-25", earlier),
    ...answers("2024-12-26", ["emerge", "retain"]), // Outside the comparison until Thursday.
    ...answers("2024-12-30", common),
    operation("preferences", { activeWordbook: "cet4" }, "2024-12-30"),
    ...answers("2024-12-30", ["allocate"]), ...answers("2024-12-31", ["allocate"]),
    ...answers("2025-01-01", current),
    operation("word-collection", { wordId: "retain", field: "favorite", value: true }),
    operation("word-collection", { wordId: "allocate", field: "familiarity", value: "unsure" }),
    operation("spelling-attempt", { enabled: true }),
    operation("spelling-attempt", { wordId: "retain", outcome: "wrong", retry: false }),
    operation("study-plan", { dailyGoal: 8, plan: { order: "review-first", strategy: "due", reviewLimit: 3, newLimit: 4 } }),
  ];
  const saved = await sync(page, id, operations);
  assert.equal(saved.revision, operations.length);
  assert.equal(saved.progress.words.allocate.attempts, 4);
  assert.equal(saved.progress.activity["2024-12-30"].length, common.length);
  return saved.revision;
}

async function checkGroups(page) {
  await audit(page, "Groups, full list, keyboard and touch", async () => {
    await toggle(page).press("Enter");
    await counts(page, [13, 5, 5]);
    assert.deepEqual(await panel(page).locator("dl time").allTextContents(),
      ["2024-12-23", "2024-12-25", "2024-12-30", "2025-01-01"]);
    assert.equal(await panel(page).getByText("allocate", { exact: true }).count(), 2);
    assert.equal(await panel(page).getByText("划拨", { exact: true }).count(), 1);
    assert.equal(await panel(page).getByText(long, { exact: true }).count(), 1);
    assert.equal(await panel(page).locator("li").count(), 12);
    assert.equal(await panel(page).locator('a[href*="study"]').count(), 0);
    for (const width of [1280, 390, 320]) await fit(page, width, "overlap");
    for (const [index, ids] of [common, earlier, current].entries()) {
      const section = group(page, groups[index]);
      assert.equal(await section.locator("li").count(), 4);
      if (!index) {
        await section.getByRole("button").press("Space");
        assert.equal(await section.locator("li").count(), 12);
        assert.equal(await section.locator("a:focus").getAttribute("href"), "/words/" + ids[4]);
        await section.getByRole("button").press("Enter");
        assert.equal(await section.locator("a:focus").getAttribute("href"), "/words/" + ids[12]);
      } else await section.getByRole("button").tap();
      assert.equal(await section.getByRole("button").count(), 0);
      const links = await section.getByRole("link").evaluateAll(nodes => nodes.map(node => node.getAttribute("href")));
      assert.deepEqual(links, ids.map(id => "/words/" + id));
    }
    assert.equal(await panel(page).locator("li").count(), 23);
    await toggle(page).tap();
    await collapsed(page);
    await toggle(page).press("Enter");
    assert.equal(await panel(page).locator("li").count(), 12);
  });
  const before = await server(page);
  await panel(page).locator('a[href="/words/' + book.wordIds[0] + '"]').tap();
  await page.waitForURL(origin.origin + "/words/" + book.wordIds[0]);
  await page.locator("main h1").filter({ hasText: "allocate" }).waitFor();
  assert.deepEqual(await server(page), before);
  // Put the existing advice links in view at load. On a narrow screen scrolling
  // to the day controls can trigger unrelated Next.js viewport prefetches.
  await page.setViewportSize({ width: 1280, height: 1600 });
  await openReport(page);
  await audit(page, "Date changes", async () => {
    await toggle(page).tap();
    await group(page, groups[0]).getByRole("button").tap();
    await button(page, "前一天").press("Enter");
    await collapsed(page);
    await toggle(page).tap();
    await counts(page, [13, 5, 5]);
    assert.equal(await group(page, groups[0]).locator("li").count(), 4);
    await button(page, "上一周").tap();
    await collapsed(page);
    await toggle(page).tap();
    await counts(page, [0, 0, 20]);
    await panel(page).getByText(/前周同期没有记录/).waitFor();
    await page.getByLabel("回顾日期").fill("2025-01-01");
    await collapsed(page);
    await toggle(page).press("Space");
    await counts(page, [13, 5, 5]);
  });
}

async function archive(page, id) {
  for (const archived of [true, false]) {
    await page.setViewportSize({ width: 1280, height: 1600 });
    await sync(page, id, [operation("wordbook-update", { bookId: book.id, archived }, archived ? "2025-01-02" : "2025-01-03")]);
    await openReport(page);
    await audit(page, archived ? "Archived" : "Restored", async () => {
      await toggle(page).tap();
      await counts(page, [13, 5, 5]);
      assert.equal(await panel(page).getByText("已归档").count(), archived ? 9 : 0);
      assert.equal(await panel(page).getByRole("link").count(), archived ? 3 : 12);
      assert.equal(await panel(page).getByText("划拨", { exact: true }).count(), archived ? 0 : 1);
      if (archived) {
        assert.doesNotMatch(await panel(page).innerHTML(), new RegExp(book.id + "|测试词义|" + long));
        await fit(page, 390, "archived");
        const section = group(page, groups[1]);
        await section.getByRole("button").press("Enter");
        assert.match(await section.locator("li :focus").innerText(), /已归档/);
        assert.equal(await section.getByRole("link").count(), 1);
      }
    });
  }
}

async function offline(page) {
  const initial = await server(page);
  const other = await page.context().newPage();
  await other.clock.setFixedTime(new Date(instant));
  await other.goto("/study/vivid");
  await other.getByRole("heading", { name: "vivid", exact: true }).waitFor();
  await page.context().setOffline(true);
  await other.locator(".answer-option").first().click();
  await page.getByText(/本机有 1 条记录待同步/).waitFor();
  await other.close();
  await counts(page, [13, 5, 6]);
  await audit(page, "Offline", async () => {
    await toggle(page).tap();
    await collapsed(page);
    await toggle(page).tap();
    await group(page, groups[2]).getByRole("button").tap();
    await group(page, groups[2]).getByText("vivid", { exact: true }).waitFor();
  }, 1);
  assert.deepEqual(await server(page), initial);
  await page.context().setOffline(false);
  await page.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
  assert.equal((await stored(page)).queue.length, 0);
  assert.equal((await server(page)).revision, initial.revision + 1);
  console.log("One pending answer synchronized once after reconnection.");
}

async function switchAccount(page, id) {
  const other = await page.context().newPage();
  await other.goto("/account");
  await button(other, "退出登录").click();
  await page.getByText(/本机体验 · 在用词书/).waitFor();
  await collapsed(page);
  await toggle(page).tap();
  await counts(page, [0, 0, 0]);
  assert.notEqual(await signup(other), id);
  await page.getByText(/当前账号 · 在用词书共 8/).waitFor();
  await other.close();
  await page.waitForLoadState("networkidle");
  await collapsed(page);
  assert.doesNotMatch(await page.locator("main").innerText(), /划拨|测试词义|vivid|allocate/);
  assert.equal((await server(page)).revision, 0);
  await audit(page, "Second account", async () => {
    await toggle(page).tap();
    await counts(page, [0, 0, 0]);
    assert.equal(await panel(page).locator("a, li").count(), 0);
  });
}

try {
  console.log("Chrome", browser.version());
  await guestCases();
  const page = await device();
  const id = await signup(page);
  console.log("Seeded revision", await seed(page, id));
  await openReport(page);
  await checkGroups(page);
  await archive(page, id);
  await offline(page);
  await switchAccount(page, id);
  assert.deepEqual(errors, []);
  console.log("Weekly word comparison passed.");
} finally {
  await browser.close();
}
