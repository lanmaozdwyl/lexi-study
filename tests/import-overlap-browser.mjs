// Run only against a disposable loopback production build with the parallel preview settings.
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
assert.ok(origin.port && !["3000", "3404", "3462", "41932", "41945", "41961", "41965", "41985",
  "41991", "41992", "41995", "42031", "42032", "42033", "42034", "42035"].includes(origin.port));
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/tmp\/lexi-/);
const shots = process.env.LEXI_IMPORT_SHOTS ?? process.env.LEXI_PWA_SHOTS;
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const headers = { Origin: origin.origin };
const button = (page, name) => page.getByRole("button", { name, exact: true });
const picker = page => page.getByLabel("选择 CSV 或 TSV 词表");
const compare = page => button(page, "查看已有同形词");
const list = page => page.getByRole("region", { name: "同形词与来源词书" });
const submit = page => button(page, "生成词书并设为当前");
const agree = page => page.locator(".import-main").getByRole("checkbox");
const synced = page => page.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
const same = (actual, expected, message) => assert.ok(isDeepStrictEqual(actual, expected), message);
const storage = page => page.evaluate(() => [localStorage, sessionStorage].map(store => Object.entries(store).sort()));
const queue = page => page.evaluate(() => Object.entries(localStorage)
  .filter(([key]) => key.startsWith("lexi-pending-v1:")).map(([, value]) => JSON.parse(value)));
const credential = () => ({ username: "io_" + randomUUID().slice(0, 8), password: randomUUID() });
const header = "单词,中文释义,英文例句,干扰项1,干扰项2,干扰项3\n";
const line = (word, meaning, sentence) => [word, meaning, sentence ?? "We study " + word + ".", "估算", "约定", "跟随"].join(",");
const csv = header + "\n" + [
  line("BANK", "河岸", "We rest on the river bank."),
  line("Allocate", "划拨款项", "We allocate funds for repairs."),
  line("meadowlark", "草地鹨"),
].join("\n");
const filename = "语境练习-" + randomUUID().slice(0, 8);
const book = (title, ...rows) => makeImportedBook(title, "自编", previewWordbook(header + rows.join("\n")).words, new Date().toISOString());
const active = book("旧标题", line("bank", "银行"), line("allocate", "拨给"));
const archive = book("归档用书", line("Bank", "储存"));
const other = book("另一册", line("bank", "倾斜转弯"));
const markers = [filename, "meadowlark", "划拨款项", "河岸", "草地鹨"];
const privateData = value => markers.some(text => value.includes(text) || value.includes(encodeURIComponent(text)));
const violations = [];
let requests = 0, mutations = 0, downloads = 0;
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });

async function profile(user, items = []) {
  const context = await browser.newContext({ baseURL: origin.origin, hasTouch: true, viewport: { width: 390, height: 844 } });
  context.setDefaultTimeout(10000);
  context.on("page", page => {
    page.on("pageerror", () => violations.push("page error"));
    page.on("console", event => { if (privateData(event.text())) violations.push("console"); });
  });
  context.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== origin.origin || privateData(request.url())) violations.push("url");
    requests++;
    if (request.method() !== "GET") mutations++;
  });
  if (user) {
    const signed = await context.request.post("/api/account", { headers, data: { action: "signup", displayName: "小舟", ...user } });
    assert.equal(signed.status(), 200);
    const { account } = await signed.json();
    const operations = items.map(item => ({ ...item, id: randomUUID(), timezone: "UTC", at: new Date().toISOString() }));
    const seed = await context.request.post("/api/progress", { headers, data: { accountId: account.id, operations } });
    assert.equal(seed.status(), 200);
  }
  const page = await context.newPage();
  await page.goto("/wordbooks/import");
  await picker(page).waitFor();
  if (user) await synced(page);
  return page;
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
    await button(tab, "导出学习数据").click();
    exported = JSON.parse(await readFile(await (await event).path(), "utf8"));
    await tab.close();
    downloads++;
  } else {
    const response = await page.request.get("/api/account/export");
    assert.equal(response.status(), 200);
    exported = await response.json();
  }
  const { exportedAt, ...file } = exported;
  assert.ok(Number.isFinite(Date.parse(exportedAt)));
  same(file, { ...saved, schemaVersion: 1 }, "full export matches server");
  return saved;
}

async function fit(page, label, widths = [320, 390, 1280]) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 860 });
    await page.locator(".import-validation").evaluate(async el => {
      await document.fonts.ready;
      el.scrollIntoView({ block: "start", behavior: "instant" });
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "page overflow " + width);
    assert.ok(await list(page).evaluate(el => el.scrollWidth <= el.clientWidth), "comparison overflow " + width);
    assert.ok(await button(page, "收起同形词对照").evaluate(el => el.offsetHeight >= 44 && el.offsetWidth >= 44));
    if (shots) await page.screenshot({ path: join(shots, label + "-" + width + ".png"), animations: "disabled" });
  }
}

async function select(page, text = csv, ext = "csv") {
  await picker(page).setInputFiles({ name: filename + "." + ext, mimeType: "text/plain", buffer: Buffer.from(text) });
}

async function valid(page, text, ext) {
  await select(page, text, ext);
  await compare(page).waitFor();
  assert.equal(await compare(page).getAttribute("aria-expanded"), "false");
  assert.equal(await list(page).count(), 0);
  assert.ok(!await agree(page).isChecked() && await submit(page).isDisabled());
}

async function cleared(page) {
  await picker(page).waitFor();
  await page.getByText("选择你的词表", { exact: true }).waitFor();
  assert.equal(await page.locator(".import-validation, .import-preview, .import-main [aria-expanded], .import-main [role=alert]").count(), 0);
  assert.ok(await picker(page).evaluate(input => !input.files.length));
  assert.ok(!await page.getByLabel("词书名称").inputValue() && !await page.getByLabel("内容来源").inputValue());
  assert.ok(!await agree(page).isChecked() && await submit(page).isDisabled());
}

// Hold only the next File read, allowing a second selection to finish first.
async function holdRead(page) {
  await page.evaluate(() => {
    const read = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = async function () {
      File.prototype.arrayBuffer = read;
      const bytes = await read.call(this);
      return new Promise((resolve, reject) => {
        window.finishRead = fail => fail ? reject(new Error("late read")) : resolve(bytes);
      });
    };
  });
  await select(page);
  await page.waitForFunction(() => typeof window.finishRead === "function");
}

async function releaseRead(page, fail = false) {
  await page.evaluate(async reject => {
    window.finishRead(reject);
    delete window.finishRead;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, fail);
}

async function guestCases(page) {
  const start = await storage(page);
  const initial = mutations;
  await valid(page);
  await compare(page).press("Enter");
  await list(page).waitFor();
  assert.equal(await list(page).getByRole("article").count(), 1);
  await agree(page).check();
  await page.getByLabel("内容来源").fill("自编");
  assert.ok(await submit(page).isEnabled());
  const hundred = Array.from({ length: 99 }, (_, i) => line("term " + String.fromCharCode(97 + Math.floor(i / 26), 97 + i % 26), "释义" + i));
  hundred.unshift(line("Allocate", "长".repeat(100), "Allocate " + "z".repeat(480)));
  for (const [text, ext, error] of [
    [csv + "\n" + line("bank", "重复"), "csv", /在词表中重复/],
    ["", "csv", /至少一条词汇/],
    [Buffer.from([0xff, 0x80]), "tsv", /文件编码不是 UTF-8/],
    [csv, "xlsx", /请选择 CSV 或 TSV/],
    ["x".repeat(200001), "csv", /文件超过 200 KB/],
    [header + hundred.concat(line("extra", "多余")).join("\n"), "csv", /每本最多 100 个词/],
  ]) {
    await select(page, text, ext);
    await page.locator(".import-main").getByText(error).waitFor();
    assert.equal(await page.locator(".import-main [aria-expanded], .import-preview").count(), 0);
    assert.ok(!await agree(page).isChecked() && await submit(page).isDisabled());
  }
  await valid(page, (header + hundred.join("\n")).replaceAll(",", "\t"), "tsv");
  await button(page, "检查全部 100 道题").tap();
  assert.equal(await page.locator(".import-preview-grid article").count(), 100);
  await compare(page).tap();
  await fit(page, "hundred");
  await button(page, "取消选择").tap();
  await cleared(page);
  assert.ok(await picker(page).evaluate(input => document.activeElement === input));

  await holdRead(page);
  await valid(page, header + line("sail", "航行"));
  await compare(page).click();
  await page.getByText("在用词书中未找到同形词").waitFor();
  await releaseRead(page);
  assert.equal(await list(page).count(), 0);
  assert.equal(await page.locator(".import-preview-grid article").count(), 1);
  await picker(page).dispatchEvent("cancel");
  await cleared(page);
  await holdRead(page);
  await button(page, "取消选择").click();
  await releaseRead(page, true);
  await cleared(page);

  await valid(page);
  await compare(page).click();
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })));
  await cleared(page);
  await valid(page);
  await compare(page).click();
  await page.getByRole("link", { name: "返回我的词书" }).click();
  await page.waitForURL("**/wordbooks");
  await page.goBack();
  await cleared(page);
  await holdRead(page);
  await page.getByRole("link", { name: "返回我的词书" }).click();
  await page.waitForURL("**/wordbooks");
  await releaseRead(page);
  await page.goBack();
  await cleared(page);
  same(await storage(page), start, "guest preview changed browser storage");
  assert.equal(mutations, initial);
  console.log("PASS guest, invalid files, 100 TSV, late reads, cancel, pagehide, navigation, storage and requests");
}

async function readOnly(page, expected) {
  const local = await storage(page);
  const initial = mutations;
  await valid(page);
  assert.ok(!privateData(JSON.stringify(await storage(page))));
  await page.waitForLoadState("networkidle");
  const before = requests;
  await compare(page).press("Space");
  await list(page).waitFor();
  await page.getByText("文件 2 行 · 已有 3 个同形词条", { exact: true }).waitFor();
  const entries = await list(page).innerText();
  assert.ok(["文件第 3 行", "文件第 4 行", "银行", "河岸", "日常核心 · 大学英语四级 · 考研核心", "拨给", "金融术语"]
    .every(text => entries.includes(text)));
  assert.ok(!["旧标题", "储存", archive.name, other.name, "倾斜转弯"].some(text => entries.includes(text)));
  assert.equal(await list(page).getByRole("article").count(), 2);
  assert.equal(await list(page).getByText("已有", { exact: true }).count(), 3);
  assert.equal(requests, before, "opening the comparison sent a request");
  await page.keyboard.press("Tab");
  assert.ok(await list(page).evaluate(el => el === document.activeElement));
  await fit(page, "comparison");
  await button(page, "收起同形词对照").tap();
  assert.equal(await list(page).count(), 0);
  await compare(page).tap();
  await list(page).waitFor();
  assert.ok(await submit(page).isDisabled());
  assert.equal(mutations, initial);
  same(await storage(page), local, "preview wrote browser data");
  same(await queue(page), [], "preview queued an operation");
  same(await snapshot(page, true), expected, "preview modified revision, export or progress");
  console.log("PASS 2 lines, 3 IDs, shared sources, renamed/archived entries, keyboard, touch, no request on expand, export and storage");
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

async function identityChanges(page, peer, primary, secondary, before, independent) {
  // Keep the preview open across confirmed session expiry, then log back in on another tab.
  const revoked = await page.request.delete("/api/account", { headers, data: {} });
  assert.equal(revoked.status(), 200);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.locator(".import-page").getByText(/登录已过期/).waitFor();
  assert.equal(await list(page).count(), 0);
  assert.equal(await picker(page).count(), 0);
  assert.equal((await page.request.get("/api/account/export")).status(), 401);
  await login(peer, primary);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await synced(page);
  await cleared(page);
  same(await snapshot(page), before, "expiry modified progress");

  await valid(page);
  await compare(page).tap();
  await list(page).waitFor();
  await button(peer, "退出登录").tap();
  await page.locator(".import-save-note").filter({ hasText: "保存在当前浏览器" }).waitFor();
  await cleared(page);
  await holdRead(page);
  await login(peer, secondary);
  await synced(page);
  await releaseRead(page);
  await cleared(page);
  await valid(page);
  await compare(page).tap();
  await list(page).waitFor();
  const text = await list(page).innerText();
  assert.ok(text.includes(other.name) && !text.includes("金融术语") && !text.includes("银行"));
  same(await snapshot(page), independent, "other account changed");
  await button(peer, "退出登录").tap();
  await page.locator(".import-save-note").filter({ hasText: "保存在当前浏览器" }).waitFor();
  await cleared(page);
  await login(peer, primary);
  await synced(page);
  await cleared(page);
  same(await snapshot(page), before, "switch changed primary");
  console.log("PASS expired session, sign out, delayed guest read, two users, two tabs and isolated profile");
}

async function liveCatalog(page, peer, before) {
  await valid(page);
  await compare(page).tap();
  await list(page).getByText("金融术语", { exact: true }).first().waitFor();
  await peer.goto("/wordbooks/" + active.id);
  await synced(peer);
  // The second tab's pending change must be respected before the server responds.
  const release = Promise.withResolvers();
  const endpoint = "**/api/progress";
  await page.context().route(endpoint, async route => {
    if (route.request().method() === "POST") await release.promise;
    await route.continue();
  });
  const sending = page.context().waitForEvent("request", request =>
    request.url().endsWith("/api/progress") && request.method() === "POST");
  try {
    await button(peer, "归档词书").click();
    await sending;
    await button(peer, "恢复词书").waitFor();
    await list(page).getByText("金融术语", { exact: true }).first().waitFor({ state: "detached" });
    const pending = await queue(page);
    assert.equal(pending.length, 1);
    assert.equal(pending[0].type, "wordbook-update");
    assert.ok(pending[0].archived);
    await button(page, "收起同形词对照").tap();
    await compare(page).tap();
    await page.getByText("文件 1 行 · 已有 1 个同形词条", { exact: true }).waitFor();
    same(await queue(page), pending, "comparison changed pending operations");
    same(await snapshot(page), before, "preview or held archive changed server data");
  } finally { release.resolve(); }
  await synced(peer);
  await list(page).getByText("金融术语", { exact: true }).first().waitFor({ state: "detached" });
  assert.equal(await list(page).getByText("已有", { exact: true }).count(), 1);
  await button(peer, "恢复词书").click();
  await button(peer, "归档词书").waitFor();
  await synced(peer);
  await list(page).getByText("金融术语", { exact: true }).first().waitFor();
  assert.equal(await list(page).getByText("已有", { exact: true }).count(), 3);
  await page.context().unroute(endpoint);
  await peer.close();
  const after = await snapshot(page);
  assert.equal(after.revision, before.revision + 2);
  same(after.progress.words, before.progress.words, "archive changed answers");
  same(await queue(page), [], "archive operations still pending");
  console.log("PASS held archive, read-only comparison with pending queue, restore refreshes open results");
}

async function importWithRetry(page) {
  const before = await snapshot(page);
  const held = Promise.withResolvers();
  const release = Promise.withResolvers();
  const attempts = [];
  // Let the server commit the first request but lose its response.
  await page.route("**/api/progress", async route => {
    if (route.request().method() !== "POST") return route.continue();
    attempts.push(route.request().postDataJSON().operations);
    if (attempts.length !== 1) return route.continue();
    const response = await route.fetch();
    held.resolve(response.status());
    await release.promise;
    await route.abort("failed");
  });
  await page.getByLabel("词书名称").fill("河流与预算");
  await page.getByLabel("内容来源").fill("自编");
  assert.ok(await submit(page).isDisabled());
  await agree(page).check();
  assert.ok(await submit(page).isEnabled());
  const posted = page.waitForRequest(req => req.method() === "POST" && req.url().endsWith("/api/progress"));
  await submit(page).tap();
  await posted;
  try {
    await page.getByText("已加入我的词书", { exact: true }).waitFor();
    await page.locator(".sync-badge:visible").filter({ hasText: "同步中" }).waitFor();
    assert.equal(await held.promise, 200);
    assert.equal(await submit(page).count(), 0);
    assert.equal(await list(page).count(), 0);
    assert.equal(attempts[0].length, 1);
    const [op] = attempts[0];
    assert.equal(op.type, "wordbook-import");
    assert.ok(!JSON.stringify(op).includes(filename));
    same(await queue(page), [op], "one operation pending while response is held");
    const committed = await snapshot(page);
    assert.equal(committed.revision, before.revision + 1);
    same(committed.progress, {
      ...before.progress, activeWordbook: op.book.id, customBooks: [...before.progress.customBooks, op.book],
    }, "only the new book and current book may change");
    const expected = makeImportedBook("河流与预算", "自编", previewWordbook(csv).words, op.book.importedAt);
    same(op.book, expected, "ordinary import payload including all three rows");
    assert.ok(expected.wordIds.every(id => !committed.progress.words[id]));
  } finally { release.resolve(); }
  await page.locator(".sync-badge:visible").filter({ hasText: "1 条待同步" }).waitFor();
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await synced(page);
  assert.equal(attempts.length, 2);
  same(attempts[0], attempts[1], "retry changed operation");
  same(await queue(page), [], "retry did not drain queue");
  const final = await snapshot(page, true);
  assert.equal(final.revision, before.revision + 1);
  const imported = attempts[0][0].book;
  same(final.progress, {
    ...before.progress, activeWordbook: imported.id, customBooks: [...before.progress.customBooks, imported],
  }, "retry changed existing history, scores or schedule");
  console.log("PASS one explicit import, dropped acknowledgement, identical retry, revision", before.revision, "->", final.revision, "queue 1 -> 0");
}

try {
  console.log("Chrome", browser.version());
  const guest = await profile();
  await guestCases(guest);
  await guest.context().close();
  const primary = credential(), secondary = credential();
  const page = await profile(primary, [
    { type: "wordbook-import", book: active },
    { type: "wordbook-import", book: archive },
    { type: "wordbook-update", bookId: archive.id, archived: true },
    { type: "wordbook-update", bookId: active.id, name: "金融术语" },
    { type: "answer", wordId: "allocate", choiceIndex: 0 },
    { type: "answer", wordId: active.wordIds[0], choiceIndex: 0 },
    { type: "word-collection", wordId: active.wordIds[0], field: "favorite", value: true },
    { type: "spelling-attempt", enabled: true },
    { type: "spelling-attempt", wordId: "allocate", outcome: "correct", retry: false },
  ]);
  const independent = await profile(secondary, [{ type: "wordbook-import", book: other }]);
  const before = await snapshot(page, true);
  const separate = await snapshot(independent);
  assert.notEqual(before.account.id, separate.account.id);
  assert.ok(before.progress.words.allocate.mistaken && before.progress.words.allocate.dueAt);
  assert.ok(before.progress.words[active.wordIds[0]].correct);
  await readOnly(page, before);
  const peer = await page.context().newPage();
  await identityChanges(page, peer, primary, secondary, before, separate);
  await liveCatalog(page, peer, before);
  await importWithRetry(page);
  same(await snapshot(independent), separate, "other account changed after import");
  same(await queue(independent), [], "other account queue affected");
  assert.equal(violations.length, 0, "page, console, URL or origin violation");
  console.log("PASS", downloads, "real JSON downloads, no page errors, no private markers in URLs or console");
} finally {
  await browser.close();
}
