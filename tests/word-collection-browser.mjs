// Run with the isolated production build described in docs/parallel/word-collection.md.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { setTimeout as delay } from "node:timers/promises";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.ok(origin.port && !["3000", "3404", "3462", "3847", "41932"].includes(origin.port));
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.ok(process.env.LEXI_DATA_DIR?.startsWith("/tmp/lexi-"));
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const errors = [];
async function device(width, touch) {
  const context = await browser.newContext({
    baseURL: origin.origin, viewport: { width, height: 850 }, hasTouch: touch,
    acceptDownloads: true, serviceWorkers: "block",
  });
  context.setDefaultTimeout(8000);
  context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
  return context.newPage();
}
const button = (page, name) => page.getByRole("button", { name, exact: true });
const card = (page, word) => page.getByRole("article", { name: word, exact: true });
const tab = (page, name) => page.getByRole("group", { name: "浏览范围" }).getByRole("button", { name });
const lookup = page => page.getByRole("searchbox", { name: "搜索生词本" });
const books = page => page.getByLabel("按词书筛选");
const rating = page => page.getByLabel("按熟悉程度筛选");
const all = page => tab(page, /全部词条/).click();
const personal = page => tab(page, /我的收藏/).click();
const local = page => page.evaluate(() => JSON.parse(localStorage.getItem("lexi-study-progress-v2")));
const pending = page => page.evaluate(() => Object.keys(localStorage)
  .filter(key => key.startsWith("lexi-pending-v1:")).map(key => JSON.parse(localStorage.getItem(key))));
const state = async page => {
  const response = await page.request.get("/api/progress");
  assert.equal(response.status(), 200);
  return response.json();
};
const post = (page, accountId, operations) => page.request.post("/api/progress", {
  headers: { Origin: origin.origin }, data: { accountId, operations },
});
const synced = page => page.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
const user = () => ({ username: "wc_" + randomUUID().slice(0, 8), password: randomUUID() });
async function authenticate(page, credentials, signup = false, bring = false) {
  await page.goto("/account");
  if (signup) {
    await page.getByLabel("学习昵称").fill("收藏测试");
    await page.getByRole("checkbox").setChecked(bring);
  } else await button(page, "已有账号").click();
  await page.getByRole("textbox", { name: "用户名", exact: true }).fill(credentials.username);
  await page.getByLabel("密码", { exact: true }).fill(credentials.password);
  await button(page, signup ? "创建账号并开始同步" : "登录并同步").click();
  await Promise.race([
    button(page, "退出登录").waitFor(),
    page.locator(".auth-error").waitFor().then(async () => { throw new Error(await page.locator(".auth-error").innerText()); }),
  ]);
  await synced(page);
}
async function fit(page, widths) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 850 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), page.url() + " " + width);
  }
}
async function until(check, description) {
  for (let i = 0; i < 100; i++) {
    if (await check()) return;
    await delay(80);
  }
  assert.fail(description);
}
async function download(page) {
  await page.goto("/account");
  const file = page.waitForEvent("download");
  await button(page, "导出学习数据").click();
  const json = JSON.parse(await readFile(await (await file).path(), "utf8"));
  const server = await state(page);
  assert.equal(json.schemaVersion, 1);
  assert.equal(json.revision, server.revision);
  assert.equal(json.account.id, server.account.id);
  assert.deepEqual(json.progress, server.progress);
  return json.progress;
}

try {
  const phone = await device(390, true);
  const desktop = await device(1280, false);
  const primary = user();
  const other = user();
  console.log("Chrome", browser.version());
  await phone.goto("/wordbooks");
  await fit(phone, [390, 320]);
  await phone.getByRole("link", { name: "生词本" }).tap();
  await button(phone, "浏览全部词条").tap();
  assert.equal(await phone.getByRole("article").count(), 8);
  await button(phone, "收藏 allocate").tap();
  await button(card(phone, "allocate"), "认识").tap();
  await button(card(phone, "vivid"), "不认识").tap();
  await button(phone, "收藏 retain").tap();
  await phone.reload();
  await card(phone, "allocate").waitFor();
  const guest = await local(phone);
  assert.deepEqual(guest.words, {});
  assert.deepEqual(guest.activity, {});
  assert.equal(guest.wordCollection.vivid.favorite, undefined);
  assert.equal(guest.wordCollection.vivid.familiarity.value, "unknown");
  assert.equal(await phone.getByRole("article").count(), 2);
  await fit(phone, [320, 390, 768, 1024, 1280, 320]);
  await books(phone).selectOption("graduate");
  await rating(phone).selectOption("known");
  for (const query of ["ALLO", "分配", "committee"]) {
    await lookup(phone).fill(query);
    assert.equal(await phone.getByRole("article").count(), 1);
    assert.ok(await card(phone, "allocate").isVisible());
  }
  await rating(phone).selectOption("unmarked");
  await phone.getByText("没有符合条件的词").waitFor();
  await button(phone, "清除筛选").tap();
  await button(phone, "取消收藏 allocate").tap();
  assert.equal(await card(phone, "allocate").count(), 0);
  await button(phone, "撤销").tap();
  assert.equal(await button(card(phone, "allocate"), "认识").getAttribute("aria-pressed"), "true");
  await phone.getByRole("link", { name: "单词重练 allocate" }).tap();
  await phone.waitForURL("**/study/allocate");
  await phone.locator(".answer-option:visible").filter({ hasText: "隐藏" }).tap();
  await phone.getByText("本题已记录").waitFor();
  const answered = await local(phone);
  assert.equal(answered.words.allocate.attempts, 1);
  assert.equal(answered.words.allocate.mistaken, true);
  await phone.goto("/mistakes");
  await button(phone, "取消收藏 allocate").tap();
  await button(phone, "收藏 allocate").tap();
  await fit(phone, [320, 390]);
  await phone.getByRole("link", { name: "生词本" }).tap();
  await button(card(phone, "allocate"), "未标记").tap();
  assert.deepEqual((await local(phone)).words, answered.words);
  assert.deepEqual((await local(phone)).activity, answered.activity);
  console.log("Guest persistence, combined filters, undo, word practice, mistakes, touch and responsive widths passed.");

  await authenticate(phone, primary, true, true);
  const initial = await state(phone);
  assert.deepEqual(initial.progress, await local(phone));
  await authenticate(desktop, primary);
  assert.deepEqual(await state(desktop), initial);
  await desktop.goto("/collection");
  await button(card(desktop, "allocate"), "模糊").press("Space");
  await synced(desktop);
  await phone.goto("/collection");
  assert.equal(await button(card(phone, "allocate"), "模糊").getAttribute("aria-pressed"), "true");
  const before = await state(desktop);
  assert.deepEqual(before.progress.words, answered.words);
  await phone.context().setOffline(true);
  await button(phone, "取消收藏 allocate").tap();
  await all(phone);
  await button(phone, "收藏 allocate").tap();
  await button(card(phone, "retain"), "不认识").tap();
  await until(async () => (await pending(phone)).length === 3, "3 offline updates");
  const queued = await pending(phone);
  assert.ok(queued.every(op => op.type === "word-collection"));
  assert.deepEqual(await state(desktop), before);
  await button(desktop, "取消收藏 allocate").click();
  await button(card(desktop, "retain"), "认识").click();
  await synced(desktop);
  const removed = await state(desktop);
  assert.equal(removed.revision, before.revision + 2);
  await phone.context().setOffline(false);
  await until(async () => !(await pending(phone)).length, "online event drains queue");
  await synced(phone);
  const after = await state(phone);
  assert.equal(after.revision, removed.revision + 3);
  assert.deepEqual(after.progress, removed.progress);
  for (let retry = 0; retry < 2; retry++) {
    const response = await post(phone, after.account.id, queued);
    assert.equal(response.status(), 200);
    assert.equal((await response.json()).revision, after.revision);
  }
  assert.deepEqual(await state(desktop), after);
  assert.equal(after.progress.wordCollection.allocate.favorite.value, false);
  assert.equal(after.progress.wordCollection.allocate.familiarity.value, "unsure");
  assert.equal(after.progress.wordCollection.retain.familiarity.value, "known");
  console.log("Two devices, offline queue, newer cancellation, stale rating and duplicate replay passed.");

  await desktop.goto("/wordbooks/starter/daily-life");
  await button(desktop, "加入并开始学习").click();
  await desktop.waitForURL("**/study");
  await synced(desktop);
  const book = (await state(desktop)).progress.customBooks[0];
  const wordId = book.wordIds[0];
  await desktop.goto("/collection");
  await all(desktop);
  await books(desktop).selectOption(book.id);
  assert.equal(await desktop.getByRole("article").count(), 24);
  await desktop.getByRole("button", { name: /加载更多/ }).click();
  assert.equal(await desktop.getByRole("article").count(), 48);
  await lookup(desktop).fill("烧水壶");
  await button(desktop, "收藏 kettle").click();
  await button(card(desktop, "kettle"), "模糊").click();
  await synced(desktop);
  await personal(desktop);
  assert.equal(await desktop.getByRole("article").count(), 1);
  await desktop.getByRole("link", { name: "单词重练 kettle" }).click();
  await desktop.waitForURL("**/study/" + wordId);
  await desktop.locator(".answer-option:visible").filter({ hasText: "烧水壶" }).click();
  await desktop.getByText("本题已记录").waitFor();
  await synced(desktop);
  const practiced = (await state(desktop)).progress;
  assert.equal(practiced.words[wordId].correct, 1);
  assert.equal(practiced.words[wordId].attempts, 1);
  await phone.goto("/collection");
  await card(phone, "kettle").waitFor();
  await desktop.goto("/wordbooks/" + book.id);
  await button(desktop, "归档词书").click();
  await button(desktop, "恢复词书").waitFor();
  await synced(desktop);
  await phone.reload();
  await card(phone, "retain").waitFor();
  assert.equal(await card(phone, "kettle").count(), 0);
  await all(phone);
  await lookup(phone).fill("kettle");
  assert.equal(await phone.getByRole("article").count(), 0);
  const archived = await download(phone);
  assert.deepEqual(archived.wordCollection, practiced.wordCollection);
  assert.deepEqual(archived.words, practiced.words);
  assert.equal(archived.bookMetadata[book.id].archived, true);
  await button(desktop, "恢复词书").click();
  await button(desktop, "归档词书").waitFor();
  await synced(desktop);
  await phone.goto("/collection");
  assert.equal(await button(card(phone, "kettle"), "模糊").getAttribute("aria-pressed"), "true");
  await button(card(phone, "kettle"), "未标记").tap();
  await synced(phone);
  const exported = await download(phone);
  assert.deepEqual(exported.words, practiced.words);
  assert.deepEqual(exported.activity, practiced.activity);
  assert.equal(exported.wordCollection[wordId].familiarity.value, "unmarked");
  assert.equal(exported.wordCollection[wordId].favorite.value, true);
  assert.equal(exported.wordCollection.allocate.favorite.value, false);
  console.log("Custom book, pagination, practice, archive/restore and actual JSON downloads match the server.");

  const badOp = { id: randomUUID(), at: new Date().toISOString(), timezone: "UTC",
    type: "word-collection", wordId: "allocate", field: "favorite", value: true };
  const snapshot = await state(phone);
  for (const bad of [
    { value: 1 }, { field: "familiarity", value: "sometimes" }, { field: "attempts" },
    { wordId: "missing" }, { at: "invalid" }, { wordId: "__proto__" },
    { type: "import", progress: { version: 2, wordCollection: { fake: { favorite: true } } } },
  ]) {
    const response = await post(phone, snapshot.account.id, [badOp, { ...badOp, ...bad, id: randomUUID() }]);
    assert.equal(response.status(), 400);
  }
  assert.deepEqual(await state(phone), snapshot);
  const companion = await phone.context().newPage();
  await companion.goto("/collection");
  await lookup(companion).fill("kettle");
  await card(companion, "kettle").waitFor();
  await button(phone, "退出登录").click();
  await button(phone, "已有账号").waitFor();
  await card(companion, "allocate").waitFor();
  assert.equal(await lookup(companion).inputValue(), "");
  assert.equal(await card(companion, "kettle").count(), 0);
  await authenticate(phone, other, true, false);
  await companion.getByText("还没有收藏的词").waitFor();
  const isolated = await state(phone);
  assert.equal(isolated.progress.wordCollection, undefined);
  assert.equal((await post(phone, isolated.account.id, [{ ...badOp, wordId }])).status(), 400);
  assert.equal((await post(phone, snapshot.account.id, queued)).status(), 409);
  await all(companion);
  await button(companion, "收藏 emerge").tap();
  await synced(companion);
  const otherFile = await download(phone);
  assert.deepEqual(Object.keys(otherFile.wordCollection), ["emerge"]);
  assert.deepEqual(otherFile.words, {});
  assert.deepEqual(await state(desktop), snapshot);
  await companion.close();
  await button(phone, "退出登录").click();
  await button(phone, "已有账号").waitFor();
  await authenticate(phone, primary);
  await button(phone, "合并本地记录").click();
  await synced(phone);
  const merged = (await state(phone)).progress;
  assert.deepEqual(merged.wordCollection, exported.wordCollection);
  assert.deepEqual(merged.words, practiced.words);
  assert.deepEqual(merged.activity, practiced.activity);
  console.log("Invalid input, atomic rejection, cross-tab logout, account isolation and stale guest merge passed.");

  // Sign out the disposable test session on the server while the tab has a pending edit.
  await phone.goto("/collection");
  await card(phone, "kettle").waitFor();
  await phone.context().setOffline(true);
  await button(card(phone, "kettle"), "认识").tap();
  const held = await pending(phone);
  assert.equal(held.length, 1);
  const logout = await phone.request.delete("/api/account", { headers: { Origin: origin.origin }, data: {} });
  assert.equal(logout.status(), 200);
  await phone.context().setOffline(false);
  await phone.getByRole("heading", { name: "请重新登录" }).waitFor();
  assert.equal(await card(phone, "kettle").count(), 0);
  assert.deepEqual(await pending(phone), held);
  await phone.reload();
  await phone.getByRole("heading", { name: "请重新登录" }).waitFor();
  assert.deepEqual(await pending(phone), held);
  await authenticate(phone, primary);
  assert.deepEqual(await pending(phone), []);
  const recovered = (await state(desktop)).progress;
  assert.equal(recovered.wordCollection[wordId].familiarity.value, "known");
  assert.deepEqual(recovered.words, practiced.words);
  assert.deepEqual(recovered.activity, practiced.activity);
  console.log("Expired login hides the notebook and preserves the pending operation until original account reauth.");

  const longWord = "a".repeat(80);
  const csv = [
    "word,meaning,context,distractor1,distractor2,distractor3",
    "allocate,划拨,We allocate funds in March.,争夺,推测,回收",
    [longWord, "长词", "Spell " + longWord + " again.", "短词", "例句", "发音"].join(","),
  ].join("\n");
  await phone.goto("/wordbooks/import");
  await phone.getByLabel("选择 CSV 或 TSV 词表").setInputFiles({
    name: "two-words.csv", mimeType: "text/csv", buffer: Buffer.from(csv),
  });
  await phone.getByText("练习预览", { exact: true }).waitFor();
  await phone.getByLabel("词书名称").fill("不同语境");
  await phone.getByLabel("内容来源").fill("自编");
  await phone.getByRole("checkbox").check();
  await button(phone, "生成词书并设为当前").click();
  await phone.getByText("已加入我的词书", { exact: true }).waitFor();
  await synced(phone);
  await phone.goto("/collection");
  await all(phone);
  await lookup(phone).fill("allocate");
  assert.equal(await card(phone, "allocate").count(), 2);
  const custom = card(phone, "allocate").filter({ hasText: "划拨" });
  await button(custom, "收藏 allocate").tap();
  await button(custom, "不认识").tap();
  await lookup(phone).fill(longWord);
  await card(phone, longWord).waitFor();
  await fit(phone, [320, 390, 1280]);
  await synced(phone);
  const final = await download(phone);
  const customId = final.customBooks.find(item => item.name === "不同语境").wordIds[0];
  assert.deepEqual(final.wordCollection.allocate, recovered.wordCollection.allocate);
  assert.equal(final.wordCollection[customId].favorite.value, true);
  assert.equal(final.wordCollection[customId].familiarity.value, "unknown");
  assert.deepEqual(final.words, recovered.words);
  assert.deepEqual(errors, []);
  console.log("Same spelling in different contexts, 80-character words and independent JSON records passed.");
} finally {
  await browser.close();
}
