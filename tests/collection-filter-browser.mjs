// Run on an isolated production build. See docs/parallel/collection-filter.md.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.protocol, "http:");
assert.ok(origin.port && !["3000", "3404", "3462", "41932", "41945", "41961", "41965", "41985", "41991", "41992", "41995"].includes(origin.port));
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/tmp\/lexi-/);
const shots = process.env.LEXI_PWA_SHOTS;
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const headers = { Origin: origin.origin };
const credentials = () => ({ username: "cf_" + randomUUID().slice(0, 8), password: randomUUID() });
const button = (page, name) => page.getByRole("button", { name, exact: true });
const heading = (page, name) => page.getByRole("heading", { name, exact: true });
const search = page => page.getByRole("searchbox", { name: "搜索生词本" });
const books = page => page.getByLabel("按词书筛选");
const rating = page => page.getByLabel("按熟悉程度筛选");
const mode = page => page.getByLabel("练习题型", { exact: true });
const launch = page => button(page, "练习筛选结果");
const articles = page => page.getByRole("article");
const choices = page => page.getByRole("group", { name: "答案选项" }).getByRole("button");
const all = page => page.getByRole("button", { name: /^全部词条/ }).tap();
const synced = page => page.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
const pending = page => page.evaluate(() => Object.entries(localStorage)
  .filter(([key]) => key.startsWith("lexi-pending-v1:")).sort().map(([, value]) => JSON.parse(value)));
const storage = page => page.evaluate(() => [localStorage, sessionStorage].map(store => Object.entries(store).sort()));
const same = (actual, expected, message) => assert.ok(isDeepStrictEqual(actual, expected), message);

function makeBook(name, rows) {
  const parsed = previewWordbook(["word,meaning,context,distractor1,distractor2,distractor3",
    ...rows.map(row => row + ",甲,乙,丙")].join("\n"));
  assert.equal(parsed.issues.length, 0);
  return makeImportedBook(name, "合成测试", parsed.words, new Date().toISOString());
}

const rows = Array.from({ length: 103 }, (_, i) => {
  const word = "beacon" + String.fromCharCode(97 + Math.floor(i / 26), 97 + i % 26);
  return word + ",航标" + (i + 1) + ",Look at the " + word + " in the bay.";
});
const first = makeBook("航标练习一", rows.slice(0, 33));
const second = makeBook("航标练习二", rows.slice(33));
const custom = makeBook("航海练习", ["allocate,划拨经费,We allocate funds.", "anchor,anchor,We anchor here."]);
const collision = makeBook("海上练习", [
  "sail,分配、有韧性的、一瞥、深思熟虑的、生动的、保留、评估、出现,We sail home.",
  "pier,分配、有韧性的、一瞥、深思熟虑的、生动的、保留、评估,We visit the pier.",
]);
const id = custom.wordIds[0];
const query = "FuNdS";
const errors = [];
const writes = [];
// The marker appears only in a search input. Never log page data on failure.
const marker = "no-match-" + randomUUID();
const privateText = [marker, query, "划拨经费", "We allocate funds.", "航标1"];
const containsPrivateText = value => privateText.some(text => value.includes(text) || value.includes(encodeURIComponent(text)));
let downloads = 0;

async function profile(browser, user, items) {
  const context = await browser.newContext({ baseURL: origin.origin, hasTouch: true, viewport: { width: 390, height: 844 } });
  context.setDefaultTimeout(12000);
  context.on("page", page => {
    page.on("pageerror", () => errors.push("page error"));
    page.on("console", event => {
      if (containsPrivateText(event.text()) || event.text().includes(id)) errors.push("console");
    });
  });
  context.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== origin.origin || containsPrivateText(request.url() + (request.postData() ?? ""))) errors.push("request");
    if (request.method() !== "GET") {
      if (url.pathname === "/api/progress") writes.push(...request.postDataJSON().operations);
      else if (url.pathname !== "/api/account") errors.push("unexpected write");
    }
  });
  const auth = await context.request.post("/api/account", { headers, data: { action: "signup", displayName: "小舟", ...user } });
  assert.equal(auth.status(), 200);
  const { account } = await auth.json();
  const operations = items.map(item => ({ ...item, id: randomUUID(), timezone: "UTC", at: new Date().toISOString() }));
  const seeded = await context.request.post("/api/progress", { headers, data: { accountId: account.id, operations } });
  assert.equal(seeded.status(), 200);
  return context.newPage();
}

async function snapshot(page, download = false) {
  const response = await page.request.get("/api/progress");
  assert.equal(response.status(), 200);
  const saved = await response.json();
  let exported;
  if (download) {
    const tab = await page.context().newPage();
    await tab.goto("/account");
    await synced(tab);
    const event = tab.waitForEvent("download");
    await button(tab, "导出学习数据").tap();
    exported = JSON.parse(await readFile(await (await event).path(), "utf8"));
    await tab.close();
    downloads++;
  } else {
    const result = await page.request.get("/api/account/export");
    assert.equal(result.status(), 200);
    exported = await result.json();
  }
  const { exportedAt, ...file } = exported;
  assert.ok(Number.isFinite(Date.parse(exportedAt)));
  same(file, { ...saved, schemaVersion: 1 }, "complete account export");
  return saved;
}

async function open(page) {
  await page.goto("/collection");
  await synced(page);
  await launch(page).waitFor();
  assert.equal(await page.getByRole("main").getByRole("link", { name: "专项练习", exact: true }).getAttribute("href"), "/practice");
}

async function preview(page, hits, available = hits) {
  await page.getByText(new RegExp("^命中 " + hits + " 个词条")).waitFor();
  await page.getByText("可练 " + available + " 个词条 · 本轮 " + Math.min(100, available) + " 题", { exact: true }).waitFor();
  assert.equal(await launch(page).isDisabled(), available === 0);
  assert.equal(page.url(), origin.origin + "/collection");
}

async function fit(page, label, widths = [320, 390, 1280]) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: width === 320 ? 720 : 860 });
    await page.evaluate(async () => {
      window.scrollTo(0, 0);
      await document.fonts.ready;
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), label + " " + width);
    const controls = page.getByRole("region", { name: "筛选结果练习" }).locator("button,select");
    assert.ok(await controls.evaluateAll(items => items.every(el => el.offsetHeight >= 44 && el.offsetWidth >= 44)));
    if (shots) await page.screenshot({ path: join(shots, "filter-" + label + "-" + width + ".png"), animations: "disabled" });
  }
}

async function question(page, index, count, listening = false) {
  await page.getByText("第 " + index + " / " + count + " 题", { exact: true }).waitFor();
  await heading(page, listening ? "听发音选释义" : "看中文选英文").waitFor();
  assert.equal(page.url(), origin.origin + "/collection");
  assert.equal(await search(page).count(), 0);
  const labels = await choices(page).locator("b").allTextContents();
  assert.ok(labels.length >= 2 && labels.length <= 4 && new Set(labels).size === labels.length);
  return labels;
}

async function reveal(page) {
  await button(page, "揭晓答案").tap();
  await button(page, "查看结果").tap();
  await button(page, "重新选词").waitFor();
}

async function cleared(page) {
  assert.equal(await choices(page).count(), 0);
  assert.equal(await page.getByRole("checkbox").count(), 0);
  assert.equal(await button(page, "整轮重练").count(), 0);
  assert.equal((await pending(page)).length, 0);
}

async function pages(page) {
  await all(page);
  await search(page).fill(marker);
  await preview(page, 0);
  await page.getByText("没有符合条件的词").waitFor();
  await books(page).selectOption(custom.id);
  await search(page).fill("");
  await preview(page, 2, 1);
  await search(page).fill("anchor");
  await preview(page, 1, 0);
  await page.getByText(/缺少合适的中文提示或干扰项/).waitFor();
  await fit(page, "skipped", [320]);
  await button(page, "清除筛选").tap();
  await search(page).fill("in the bay");
  await preview(page, 103);
  await page.getByText(/每轮上限 100 题/).waitFor();
  assert.equal(await articles(page).count(), 24);
  await fit(page, "limit");
  await launch(page).press("Enter");
  await question(page, 1, 100);
  await button(page, "退出本轮").click();
  await button(page, "确认退出").click();
  await preview(page, 103);
  await books(page).selectOption(first.id);
  await rating(page).selectOption("unmarked");
  await preview(page, 33);
  assert.equal(await articles(page).count(), 24);
  assert.equal(await page.getByRole("main").getByRole("link", { name: "专项练习", exact: true }).getAttribute("href"),
    "/practice?book=" + first.id);
  await launch(page).press("Enter");
  const unseen = new Map(first.words.map(word => [word.meaning, word.word]));
  for (let i = 1; i <= 33; i++) {
    const labels = await question(page, i, 33);
    const meaning = await page.getByRole("region", { name: "练习题" }).locator("p").first().innerText();
    const correct = labels.indexOf(unseen.get(meaning));
    assert.ok(correct >= 0 && unseen.delete(meaning), "unexpected or repeated target");
    await page.keyboard.press(String(correct + 1));
    await heading(page, "答对了").waitFor();
    await page.keyboard.press("Enter");
  }
  assert.equal(unseen.size, 0);
  await button(page, "答对 33").waitFor();
  const hrefs = await articles(page).getByRole("link").evaluateAll(items => items.map(item => item.getAttribute("href")));
  same(new Set(hrefs), new Set(first.wordIds.map(wordId => "/words/" + wordId + "?from=" + first.id)), "all 33 detail links");
  await button(page, "重新选词").click();
  await preview(page, 33);
  assert.equal(await books(page).inputValue(), first.id);
  assert.equal(await rating(page).inputValue(), "unmarked");
  assert.equal(await search(page).inputValue(), "in the bay");
  assert.ok(await page.getByRole("region", { name: "生词本筛选" }).evaluate(el => el === document.activeElement));
  await page.getByRole("button", { name: /^加载更多/ }).click();
  assert.equal(await articles(page).count(), 33);
  await launch(page).click();
  await button(page, "退出本轮").click();
  await button(page, "确认退出").click();
  await preview(page, 33);
  assert.equal(await articles(page).count(), 33);
  await cleared(page);
  console.log("PASS empty, partial, skipped, 103 to 100, all 33 IDs from 24 rendered, keyboard, focus, filters and loaded count");
}

async function homographs(page, peer) {
  await open(page);
  await search(page).fill(query);
  await rating(page).selectOption("unsure");
  await preview(page, 2);
  await mode(page).selectOption("mixed");
  await fit(page, "mixed");
  await search(peer).fill("划拨");
  await books(peer).selectOption(custom.id);
  await rating(peer).selectOption("unsure");
  await preview(peer, 1);
  await mode(peer).selectOption("listen");
  await launch(peer).tap();
  const single = await question(peer, 1, 1, true);
  assert.ok(single.includes(custom.words[0].meaning) && !single.includes("分配；分派"));
  await peer.getByText(/浏览器不支持语音朗读/).waitFor();
  await button(peer, "改用文字练习（本题及后续）").tap();
  await peer.getByText(custom.words[0].meaning, { exact: true }).waitFor();
  await reveal(peer);
  await peer.getByRole("checkbox").tap();
  await page.context().setOffline(true);
  await launch(page).tap();
  const labels = await question(page, 1, 2);
  assert.equal(labels.filter(text => text === "allocate").length, 1);
  const meaning = await page.getByRole("region", { name: "练习题" }).locator("p").first().innerText();
  const alternatives = ["分配；分派", "划拨经费"];
  assert.ok(alternatives.includes(meaning));
  const other = alternatives.find(item => item !== meaning);
  await choices(page).nth(labels.findIndex(label => label !== "allocate")).tap();
  await heading(page, "答错了").waitFor();
  await button(page, "下一题").tap();
  const listening = await question(page, 2, 2, true);
  assert.ok(listening.includes(other) && !listening.includes(meaning));
  await page.getByText(/浏览器不支持语音朗读/).waitFor();
  assert.ok(await button(page, "朗读单词").isDisabled());
  await fit(page, "listening", [390]);
  await button(page, "改用文字练习（本题及后续）").tap();
  await page.getByText(other, { exact: true }).waitFor();
  await reveal(page);
  await button(page, "答错 1").waitFor();
  await button(page, "已揭晓 1").waitFor();
  assert.equal(await page.getByRole("checkbox", { checked: true }).count(), 0);
  assert.ok(await peer.getByRole("checkbox").isChecked());
  const row = articles(page).filter({ has: page.getByText("划拨经费", { exact: true }) });
  await row.getByRole("checkbox").press("Space");
  await fit(page, "results");
  await page.getByRole("button", { name: /^重练所选/ }).tap();
  await question(page, 1, 1);
  await page.getByText("划拨经费", { exact: true }).waitFor();
  await reveal(page);
  assert.ok(await peer.getByRole("checkbox").isChecked());
  assert.equal((await pending(page)).length, 0);
  await button(page, "重新选词").tap();
  await preview(page, 2);
  assert.equal(await mode(page).inputValue(), "mixed");
  assert.equal(await search(page).inputValue(), query);
  assert.equal(await rating(page).inputValue(), "unsure");
  assert.equal(await page.getByRole("button", { name: /^我的收藏/ }).getAttribute("aria-pressed"), "true");
  await page.context().setOffline(false);
  await synced(page);
  await synced(peer);
  console.log("PASS independent tabs, homographs, single, mixed, disabled speech, offline retry and original filters");
}

async function explicitMarks(page, peer, before) {
  await page.context().setOffline(true);
  await button(peer, "取消收藏 allocate").tap();
  await button(peer, "认识").tap();
  await preview(page, 1);
  const queued = await pending(peer);
  assert.equal(queued.length, 2);
  assert.ok(queued.every(op => op.type === "word-collection" && op.wordId === id));
  same(queued.map(op => [op.field, op.value]).sort(), [["familiarity", "known"], ["favorite", false]], "only explicit marks");
  await launch(page).tap();
  await question(page, 1, 1);
  await page.getByText("分配；分派", { exact: true }).waitFor();
  await reveal(page);
  await button(page, "重新选词").tap();
  await button(peer, "重新选词").tap();
  await preview(peer, 0);
  for (const tab of [page, peer]) same(await pending(tab), queued, "held queue unchanged");
  await page.context().setOffline(false);
  await synced(page);
  await synced(peer);
  const expected = structuredClone(before);
  for (const op of queued) expected.progress.wordCollection[id][op.field] = { value: op.value, at: op.at };
  expected.revision += 2;
  same(await snapshot(page, true), expected, "only two marks changed the export");
  for (const tab of [page, peer]) await cleared(tab);
  same(new Set(writes.map(op => op.id)), new Set(queued.map(op => op.id)), "only two distinct operations");
  console.log("PASS two explicit marks held, original queue preserved, revisions", before.revision, expected.revision);
  return expected;
}

async function selectCustom(page) {
  await open(page);
  await all(page);
  await books(page).selectOption(custom.id);
  await search(page).fill(query);
  await rating(page).selectOption("known");
  await preview(page, 1);
  await launch(page).tap();
  await question(page, 1, 1);
  await page.getByText(custom.words[0].meaning, { exact: true }).waitFor();
  await reveal(page);
  await page.getByRole("checkbox").tap();
}

async function leaveAndArchive(page, peer, before) {
  await selectCustom(page);
  await articles(page).getByRole("link", { name: "单词详情" }).tap();
  // The result row already has a heading with the same word. Wait for the actual detail route.
  await page.waitForURL(origin.origin + "/words/" + id + "?from=" + custom.id);
  await heading(page, "allocate").waitFor();
  await page.goBack();
  await page.waitForURL(origin.origin + "/collection");
  await launch(page).waitFor();
  await cleared(page);
  await selectCustom(page);
  await page.reload();
  await synced(page);
  await launch(page).waitFor();
  await cleared(page);
  same(await snapshot(page), before, "detail/back and reload");
  await peer.goto("/wordbooks/" + custom.id);
  await synced(peer);
  for (const retry of [false, true]) {
    await selectCustom(page);
    if (retry) {
      await page.getByRole("button", { name: /^重练所选/ }).tap();
      await question(page, 1, 1);
    }
    await button(peer, "归档词书").tap();
    await button(peer, "恢复词书").waitFor();
    await synced(peer);
    await page.getByText(/本轮已结束/).waitFor();
    await preview(page, 0);
    await page.getByText(/请更换词书或到/).waitFor();
    assert.equal(await books(page).inputValue(), custom.id);
    await cleared(page);
    assert.equal(await articles(page).count(), 0);
    await fit(page, retry ? "archive-retry" : "archive-results", [390]);
    await button(peer, "恢复词书").tap();
    await button(peer, "归档词书").waitFor();
    await synced(peer);
    await preview(page, 1);
    await cleared(page);
  }
  const after = await snapshot(page);
  assert.equal(after.revision, before.revision + 4);
  assert.equal(after.progress.bookMetadata[custom.id].archived, false);
  same(after.progress, { ...before.progress, activeWordbook: "daily", bookMetadata: after.progress.bookMetadata },
    "archive and restore changed only metadata and active book");
  console.log("PASS detail/back, reload, archive while selecting and retrying, restore without stale choices", after.revision);
  return after;
}

async function login(page, user) {
  await page.goto("/account");
  await button(page, "已有账号").click();
  await page.getByLabel("用户名", { exact: true }).fill(user.username);
  await page.getByLabel("密码", { exact: true }).fill(user.password);
  await button(page, "登录并同步").click();
  await button(page, "退出登录").waitFor();
  await synced(page);
}

async function switchAccounts(page, peer, other, primary, secondary, current, independent) {
  await selectCustom(page);
  const revoke = await page.request.delete("/api/account", { headers, data: {} });
  assert.equal(revoke.status(), 200);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await heading(page, "请重新登录").waitFor();
  await cleared(page);
  assert.equal((await page.request.get("/api/account/export")).status(), 401);
  await login(peer, primary);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await synced(page);
  await launch(page).waitFor();
  await cleared(page);
  assert.equal(await search(page).inputValue(), "");
  same(await snapshot(page), current, "expired account reauthentication");
  await selectCustom(page);
  await button(peer, "退出登录").tap();
  await page.getByText("本机体验", { exact: true }).waitFor();
  await cleared(page);
  await login(peer, secondary);
  await synced(page);
  await cleared(page);
  await preview(page, 0);
  assert.equal(await books(page).inputValue(), "");
  assert.equal(await rating(page).inputValue(), "");
  assert.equal(await search(page).inputValue(), "");
  assert.ok(!(await page.getByRole("main").innerText()).includes(custom.name));
  for (const tab of [page, peer, other]) {
    same(await snapshot(tab), independent, "independent account unchanged");
    assert.equal((await pending(tab)).length, 0);
  }
  console.log("PASS confirmed expiry, re-login, logout and different account in a sibling tab");
}

async function weakNetwork(page) {
  await open(page);
  await all(page);
  await books(page).selectOption(collision.id);
  await search(page).fill("sail");
  await preview(page, 1, 0);
  await page.getByText(/干扰项/).waitFor();
  await button(page, "清除筛选").tap();
  await search(page).fill("allocate");
  await preview(page, 1);
  const before = await storage(page);
  // Hold a real account refresh open throughout the round.
  const gate = Promise.withResolvers();
  await page.route("**/api/account", async route => {
    await gate.promise;
    await route.continue();
  }, { times: 1 });
  const pendingRead = page.waitForRequest("**/api/account");
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  const request = await pendingRead;
  try {
    await launch(page).tap();
    await question(page, 1, 1);
    await reveal(page);
    await page.getByRole("checkbox").tap();
    same(await storage(page), before, "no local or session changes while refresh held");
  } finally {
    gate.resolve();
  }
  assert.equal((await request.response()).status(), 200);
  await synced(page);
  assert.ok(await page.getByRole("checkbox").isChecked());
  await button(page, "重新选词").tap();
  await preview(page, 1);
  await cleared(page);
  console.log("PASS no compatible distractor and delayed account response during a complete round");
}

// Only one original distractor is compatible. A late import must supply a
// third option on retry, and that option must disappear on archive.
async function lateArchive(page, peer, independent) {
  await all(page);
  await books(page).selectOption(collision.id);
  await search(page).fill("pier");
  await preview(page, 1);
  await launch(page).tap();
  assert.equal((await question(page, 1, 1)).length, 2);
  await reveal(page);
  await page.getByRole("checkbox").tap();
  const book = makeBook("新加入的词书", ["shore,海岸,We walk along the shore."]);
  const imported = await peer.request.post("/api/progress", { headers, data: {
    accountId: independent.account.id,
    operations: [{ type: "wordbook-import", book, id: randomUUID(), timezone: "UTC", at: new Date().toISOString() }],
  } });
  assert.equal(imported.status(), 200);
  await peer.goto("/wordbooks/" + book.id);
  await synced(peer);
  await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).progress.customBooks.length === 2,
    "lexi-account-cache-v1:" + independent.account.id);
  await page.getByRole("button", { name: /^重练所选/ }).tap();
  const labels = await question(page, 1, 1);
  assert.ok(labels.includes("shore") && labels.length === 3);
  await button(peer, "归档词书").tap();
  await button(peer, "恢复词书").waitFor();
  await synced(peer);
  await page.getByText(/本轮已结束/).waitFor();
  await preview(page, 1);
  await cleared(page);
  await launch(page).tap();
  const next = await question(page, 1, 1);
  assert.ok(!next.includes("shore") && next.length === 2);
  await reveal(page);
  const after = await snapshot(page);
  assert.equal(after.revision, independent.revision + 2);
  assert.ok(after.progress.bookMetadata[book.id].archived);
  same(after.progress.words, independent.progress.words, "retry has no formal answers");
  console.log("PASS added a book during review, retried with its option, archived and restarted without it");
}

const browser = await chromium.launch({
  executablePath: process.env.LEXI_PWA_CHROME, headless: true, args: ["--disable-speech-api"],
});
try {
  console.log("Chrome", browser.version());
  const primary = credentials(), secondary = credentials();
  const page = await profile(browser, primary, [
    ...[first, second, custom].map(book => ({ type: "wordbook-import", book })),
    { type: "answer", wordId: "allocate", choiceIndex: 0 },
    { type: "study-plan", plan: { newLimit: 2, reviewLimit: 3, order: "review-first", strategy: "due" }, dailyGoal: 4 },
    { type: "spelling-attempt", enabled: true },
    { type: "spelling-attempt", wordId: "allocate", outcome: "correct", retry: false },
    ...["allocate", id].flatMap(wordId => [
      { type: "word-collection", field: "favorite", wordId, value: true },
      { type: "word-collection", field: "familiarity", wordId, value: "unsure" },
    ]),
  ]);
  const other = await profile(browser, secondary, [{ type: "wordbook-import", book: collision }]);
  const peer = await page.context().newPage();
  const before = await snapshot(page, true);
  const independent = await snapshot(other);
  assert.notEqual(before.account.id, independent.account.id);
  assert.ok(before.progress.words.allocate.mistaken && before.progress.words.allocate.dueAt);
  assert.equal(before.progress.dailyGoal, 4);
  assert.equal(before.progress.studyPlan.newLimit, 2);
  assert.equal(before.progress.spelling.words.allocate.first.correct, 1);
  await open(page);
  await open(peer);
  const initialStorage = await storage(page);
  await pages(page);
  await homographs(page, peer);
  await weakNetwork(other);
  for (const tab of [page, peer]) {
    same(await storage(tab), initialStorage, "unchanged browser storage");
    same(await snapshot(tab, tab === page), before, "full progress, schedule, plan, spelling, revision and export unchanged");
    assert.equal((await pending(tab)).length, 0);
  }
  same(await snapshot(other), independent, "second profile progress and export");
  assert.equal(writes.length, 0);
  assert.equal(errors.length, 0);
  console.log("PASS full progress, schedule, goal, spelling, queue, export and revision unchanged", before.revision, independent.revision);
  const marked = await explicitMarks(page, peer, before);
  const restored = await leaveAndArchive(page, peer, marked);
  await switchAccounts(page, peer, other, primary, secondary, restored, independent);
  await lateArchive(page, peer, independent);
  assert.ok(writes.every(op => ["word-collection", "wordbook-update"].includes(op.type)));
  assert.equal(new Set(writes.map(op => op.id)).size, 7);
  assert.deepEqual(errors, []);
  assert.equal(downloads, 3);
  console.log("PASS private markers absent from request and console checks, three real downloads, seven distinct UI operations");
} finally {
  await browser.close();
}
