// Isolated production build and disposable accounts only. See docs/parallel/study-reports.md.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { join } from "node:path";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.ok(origin.port && !["3000", "3404", "3462", "3847", "41932", "41941", "41945"].includes(origin.port));
assert.ok(process.env.LEXI_DATA_DIR?.startsWith("/tmp/lexi-"));
const browser = await chromium.launch({ headless: true, executablePath: process.env.LEXI_PWA_CHROME });
const errors = [];
const writes = [];
const localTime = "2025-01-01T20:00:00.000Z";
const long = "w".repeat(80);
const csv = [
  "word,meaning,context,distractor1,distractor2,distractor3",
  long + ",超长测试词,Read " + long + " again.,过去,冒险,返回",
  "allocate,划拨,We allocate a budget every year.,归还,增加,通知",
].join("\n");
const book = makeImportedBook("回顾测试", "自编", previewWordbook(csv).words, "2024-12-20T18:00:00.000Z");
const [longId, otherId] = book.wordIds;
const button = (page, name) => page.getByRole("button", { name, exact: true });
const heading = (page, name) => page.getByRole("heading", { name, exact: true });
const date = page => page.getByLabel("回顾日期");
const region = (page, name) => page.getByRole("region", { name, exact: true });
const queue = page => page.evaluate(() => Object.keys(localStorage)
  .filter(key => key.startsWith("lexi-pending-v1:")).sort().map(key => [key, localStorage.getItem(key)]));
const server = async page => {
  const response = await page.request.get("/api/progress");
  assert.equal(response.status(), 200);
  return response.json();
};

async function openPage(timezoneId = "America/Los_Angeles") {
  const context = await browser.newContext({
    baseURL: origin.origin, viewport: { width: 1280, height: 880 }, hasTouch: true, timezoneId,
  });
  context.setDefaultTimeout(9000);
  context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
  context.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== origin.origin || url.pathname.startsWith("/api/ai")) errors.push(url.pathname);
    if (url.pathname === "/api/progress" && request.method() !== "GET") writes.push(request.method());
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(localTime));
  return page;
}

async function checkLayout(page, name, widths) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 880 });
    await page.evaluate(() => scrollTo(0, 0));
    const overflow = await page.evaluate(() => {
      const nodes = [document.documentElement, ...document.querySelectorAll("main section, main li, main button, main a")];
      return nodes.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.tagName + "." + el.className);
    });
    assert.deepEqual(overflow, [], name + " at " + width + "px");
    if (process.env.LEXI_REPORTS_SHOTS) await page.screenshot({
      path: join(process.env.LEXI_REPORTS_SHOTS, name + "-" + width + ".png"), fullPage: true,
    });
  }
}

const operation = (type, fields, at = "2025-01-01T18:00:00.000Z") =>
  ({ id: randomUUID(), timezone: "America/Los_Angeles", at, type, ...fields });
const answer = (day, wordId, choiceIndex) => operation("answer", { wordId, choiceIndex }, day + "T17:00:00.000Z");
const mark = (wordId, field, value) => operation("word-collection", { wordId, field, value });
async function sync(page, accountId, operations) {
  const response = await page.request.post("/api/progress", {
    data: { accountId, operations }, headers: { Origin: origin.origin },
  });
  assert.equal(response.status(), 200, "submit test operations");
  assert.equal((await response.json()).acknowledged.length, operations.length);
}

async function signup(page) {
  await page.goto("/account");
  await page.getByLabel("学习昵称").fill("报告测试");
  await page.getByRole("checkbox").uncheck();
  await page.getByLabel("用户名", { exact: true }).fill("rep_" + randomUUID().slice(0, 8));
  await page.getByLabel("密码", { exact: true }).fill(randomUUID());
  await button(page, "创建账号并开始同步").click();
  await button(page, "退出登录").waitFor();
  return (await server(page)).account.id;
}

async function openReport(page) {
  await page.goto("/reports");
  await heading(page, "学习报告").waitFor();
}

async function checkOldData() {
  const guest = await openPage("Asia/Shanghai");
  await openReport(guest);
  assert.equal(await date(guest).inputValue(), "2025-01-02");
  await guest.getByText("还没有带日期的练习记录。", { exact: false }).waitFor();
  assert.doesNotMatch(await region(guest, "累计拼写").innerText(), /\d/);
  await checkLayout(guest, "empty", [320]);
  const legacy = JSON.stringify({ learnedIds: ["allocate"], mistakeIds: ["retain"] });
  await guest.evaluate(data => localStorage.setItem("lexi-study-progress-v1", data), legacy);
  await openReport(guest);
  await guest.getByText(/另有 2 个词只有进度/).waitFor();
  assert.match(await region(guest, "每日回顾").innerText(), /没有练习记录/);
  assert.deepEqual(await guest.evaluate(() => ["v1", "v2"].map(v => localStorage.getItem("lexi-study-progress-" + v))), [legacy, null]);
  await guest.context().close();
  console.log("Empty and legacy guest, Shanghai date and unchanged local snapshots passed.");
}

async function seed(page, id) {
  const operations = [
    operation("wordbook-import", { book }, book.importedAt),
    answer("2024-12-23", "allocate", 1), answer("2024-12-23", "assess", 0),
    answer("2024-12-24", "retain", 0), answer("2024-12-26", "deliberate", 1),
    answer("2024-12-30", "allocate", 0),
    operation("preferences", { activeWordbook: "cet4" }, "2024-12-30T17:05:00.000Z"),
    answer("2024-12-30", "allocate", 1), answer("2024-12-31", longId, 1),
    answer("2024-12-31", "allocate", 0),
    answer("2025-01-01", longId, (book.words[0].answerIndex + 1) % 4),
    answer("2025-01-01", otherId, book.words[1].answerIndex),
    answer("2025-01-01", "resilient", 0), answer("2025-01-01", "allocate", 0),
    mark(longId, "favorite", true), mark(otherId, "familiarity", "known"),
    mark("allocate", "familiarity", "unsure"), mark(longId, "familiarity", "unknown"),
    operation("study-plan", { plan: { order: "review-first", strategy: "due", reviewLimit: 2, newLimit: 4 } }),
    operation("spelling-attempt", { enabled: true }),
    operation("spelling-attempt", { wordId: longId, outcome: "wrong", retry: false }),
    operation("spelling-attempt", { wordId: longId, outcome: "corrected", retry: false }),
    operation("spelling-attempt", { enabled: false }, "2025-01-01T18:30:00.000Z"),
  ];
  await sync(page, id, operations);
  const snapshot = await server(page);
  assert.equal(snapshot.revision, operations.length);
  assert.equal(snapshot.progress.words.allocate.attempts, 5);
  assert.deepEqual(snapshot.progress.activity["2024-12-30"], ["allocate"]);
  assert.equal(snapshot.progress.activity["2025-01-01"].length, 4);
  return snapshot;
}

async function checkReport(page, snapshot) {
  const before = await queue(page);
  assert.deepEqual(before, []);
  await page.goto("/stats");
  await button(page, "近 30 天").click();
  assert.equal(await page.locator('[data-days="30"] button').count(), 30);
  await button(page, "近 7 天").click();
  assert.equal(await page.locator('[data-days="7"] button').count(), 7);
  assert.equal(await page.getByRole("group", { name: "未来到期日期" }).getByRole("button").count(), 7);
  await heading(page, "拼写记录").waitFor();
  await page.locator('main a[href="/reports"]').click();
  await heading(page, "学习报告").waitFor();
  const week = region(page, "学习周报");
  const day = region(page, "每日回顾");
  const current = region(page, "当前学习状态");
  const advice = region(page, "当前复习建议");
  const period = text => text.replace(/\s+/g, "");
  assert.equal(await date(page).inputValue(), "2025-01-01");
  assert.match(period(await week.innerText()), /活跃天数3天上周2·多1天不同词条4词上周3·多1词跨日再练2词上周0·多2词/);
  assert.match(await week.innerText(), /2024-12-30 至 2025-01-05/);
  assert.match(await week.innerText(), /对比 2024-12-23 至 2024-12-25/);
  assert.equal(await week.locator("button[aria-pressed]:disabled").count(), 4);
  assert.equal(await day.locator("li").count(), 4);
  assert.equal(await day.getByText("allocate", { exact: true }).count(), 2);
  assert.match(await day.innerText(), /首次有记录 2 词 · 此前练过 2 词/);
  const currentText = await current.innerText();
  const visibleDue = Object.values(snapshot.progress.words).filter(word => word.dueAt <= localTime).length;
  assert.ok(period(currentText).includes("到期复习" + visibleDue + "词"));
  assert.match(period(currentText), /已收藏1词.*认识1模糊1不认识1未标记7/);
  assert.match(period(await region(page, "累计拼写").innerText()), /记录已关闭首次拼对\/首答0\/1提示后拼对1/);
  assert.equal(await advice.getByRole("link").getAttribute("href"), "/study?mode=review-all");
  assert.match(await advice.innerText(), /先练 2 个/);
  await checkLayout(page, "reports", [1280, 390, 320]);

  await page.locator('main a[href="#advice-title"]').tap();
  await page.waitForFunction(() => {
    const target = document.querySelector("#advice-title").getBoundingClientRect();
    return target.top >= 0 && target.bottom < innerHeight - 80;
  });
  if (process.env.LEXI_REPORTS_SHOTS) await page.screenshot({
    path: join(process.env.LEXI_REPORTS_SHOTS, "advice-320.png"),
  });
  await button(page, "前一天").tap();
  assert.equal(await date(page).inputValue(), "2024-12-31");
  await button(page, "后一天").tap();
  await button(page, "上一周").focus();
  await page.keyboard.press("Enter");
  assert.equal(await date(page).inputValue(), "2024-12-25");
  assert.match(await week.innerText(), /上周 0 · 多 4 词/);
  assert.doesNotMatch(await week.innerText(), /%|NaN|Infinity/);
  await button(page, "下一周").tap();
  await button(page, "2024-12-30 练过 1 词，上周同日 2 词").tap();
  assert.equal(await day.locator("li").count(), 1);
  assert.match(await day.innerText(), /首次有记录 0 词/);
  // Type into the native year segment instead of setting a complete value.
  await button(page, "今天").tap();
  assert.equal(await date(page).inputValue(), "2025-01-01");
  await date(page).focus();
  await page.keyboard.type("2024");
  await page.keyboard.press("Tab");
  assert.equal(await date(page).inputValue(), "2024-01-01");
  await date(page).fill("2025-01-02");
  await date(page).blur();
  assert.equal(await date(page).inputValue(), "2024-01-01");
  await date(page).fill("2024-03-10");
  await button(page, "后一天").press("Space");
  assert.equal(await date(page).inputValue(), "2024-03-11");
  await date(page).fill("2024-11-03");
  await button(page, "前一天").click();
  assert.equal(await date(page).inputValue(), "2024-11-02");
  assert.equal(await current.innerText(), currentText);
  await button(page, "看最近一次练习").tap();
  assert.equal(await date(page).inputValue(), "2025-01-01");
  await date(page).fill("2024-12-23");
  await button(page, "今天").click();
  assert.equal(await date(page).inputValue(), "2025-01-01");
  await page.getByText("日期与统计说明", { exact: true }).press("Enter");
  await page.getByText(/America\/Los_Angeles/).waitFor();
  assert.deepEqual(await queue(page), before);
  assert.deepEqual(await server(page), snapshot);
  assert.deepEqual(writes, []);
  console.log("Stats, week over week, date navigation, keyboard, touch and 1280/390/320px passed. Read-only revision:", snapshot.revision);
}

async function checkLinks(page, snapshot) {
  const routes = [
    ["当前复习建议", "/study?mode=review-all", ".answer-option"],
    ["当前学习状态", "/mistakes", ".mistake-list"],
    ["当前学习状态", "/collection", "main article"],
    ["累计拼写", "/stats#spelling", "#spelling"],
    ["每日回顾", "/words/" + otherId, "main h1"],
  ];
  for (const [label, href, target] of routes) {
    await region(page, label).locator('a[href="' + href + '"]').tap();
    await page.waitForURL(origin.origin + href);
    await page.locator(target).first().waitFor();
    await openReport(page);
  }
  assert.deepEqual(await server(page), snapshot);
  assert.deepEqual(await queue(page), []);
  assert.deepEqual(writes, []);
  console.log("Review, mistakes, collection, spelling and word links opened. Progress and queue unchanged.");
}

async function checkArchive(page, id) {
  const day = region(page, "每日回顾");
  const status = region(page, "当前学习状态");
  for (const archived of [true, false]) {
    await sync(page, id, [operation("wordbook-update", { bookId: book.id, archived })]);
    const saved = await server(page);
    await openReport(page);
    assert.equal(await day.locator("li").count(), 4);
    assert.equal(await day.getByText("已归档").count(), archived ? 2 : 0);
    assert.equal(await page.locator('main a[href*="' + book.id + '"]').count(), archived ? 0 : 2);
    assert.equal(await day.locator('a[href="/wordbooks"]').count(), archived ? 1 : 0);
    assert.ok((await status.innerText()).replace(/\s+/g, "").includes("已收藏" + (archived ? 0 : 1) + "词"));
    assert.match((await region(page, "累计拼写").innerText()).replace(/\s+/g, ""), /首答0\/1/);
    if (archived) await checkLayout(page, "archived", [320, 390]);
    assert.deepEqual(await server(page), saved);
    assert.deepEqual(await queue(page), []);
  }
  assert.deepEqual(writes, []);
  console.log("Archived and restored the custom book. Daily counts, visibility and cumulative spelling passed.");
}

async function checkPending(page) {
  const initial = await server(page);
  const session = await page.context().newPage();
  await session.goto("/study/vivid");
  await heading(session, "vivid").waitFor();
  await page.context().setOffline(true);
  await session.locator(".answer-option").first().click();
  await page.getByText(/本机有 1 条记录待同步/).waitFor();
  const pending = await queue(page);
  assert.equal(pending.length, 1);
  assert.equal(JSON.parse(pending[0][1]).wordId, "vivid");
  await button(page, "上一周").tap();
  await button(page, "今天").tap();
  await region(page, "每日回顾").getByText("vivid", { exact: true }).waitFor();
  assert.deepEqual(await queue(page), pending);
  // Playwright's request client is independent of the browser's offline switch.
  assert.deepEqual(await server(page), initial);
  await session.close();
  await page.context().setOffline(false);
  await page.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
  assert.deepEqual(await queue(page), []);
  const after = await server(page);
  assert.equal(after.revision, initial.revision + 1);
  assert.equal(after.progress.words.vivid.attempts, 1);
  console.log("Offline answer stayed queued byte for byte during report interaction. Reconnected once:", initial.revision, "to", after.revision);
}

async function checkSwitch(page, id) {
  await date(page).fill("2024-12-31");
  const other = await page.context().newPage();
  await other.goto("/account");
  await button(other, "退出登录").click();
  await page.getByText(/本机体验 · 在用词书/).waitFor();
  assert.equal(await date(page).inputValue(), "2025-01-01");
  assert.doesNotMatch(await page.locator("main").innerText(), /超长测试词|划拨|allocate/);
  const newId = await signup(other);
  assert.notEqual(newId, id);
  await page.getByText(/当前账号 · 在用词书共 8/).waitFor();
  assert.match(await region(page, "每日回顾").innerText(), /没有练习记录/);
  assert.equal(await page.locator('main a[href*="' + book.id + '"]').count(), 0);
  const empty = await server(page);
  assert.equal(empty.revision, 0);
  assert.deepEqual(empty.progress.words, {});
  await date(page).fill("2024-12-31");
  assert.deepEqual(await server(page), empty);
  // One tab learns that the session expired. A failed refresh in the other
  // must not unlock the retained account cache.
  await page.context().clearCookies();
  await other.reload();
  await other.getByText(/登录已过期/).first().waitFor();
  await page.route("**/api/account", route => route.abort());
  await page.reload();
  await other.close();
  await heading(page, "请重新登录").waitFor();
  assert.equal(await date(page).count(), 0);
  await page.unroute("**/api/account");
  await page.reload();
  await heading(page, "请重新登录").waitFor();
  assert.equal(await date(page).count(), 0);
  console.log("Cross-tab logout, new account, date reset and expired session passed.");
}

try {
  console.log("Chromium", browser.version());
  await checkOldData();
  const page = await openPage();
  const id = await signup(page);
  const snapshot = await seed(page, id);
  await checkReport(page, snapshot);
  await checkLinks(page, snapshot);
  await checkArchive(page, id);
  await checkPending(page);
  await checkSwitch(page, id);
  assert.deepEqual(errors, []);
  console.log("Study reports browser checks passed.");
} finally {
  await browser.close();
}
