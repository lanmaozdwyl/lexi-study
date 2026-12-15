// Run against a disposable production build with a temporary database and synthetic users.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { demoWords } from "../lib/study-data.ts";
import { applyPending } from "../lib/sync-engine.ts";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.equal(origin.protocol, "http:");
assert.equal(origin.hostname, "127.0.0.1");
assert.ok(origin.port && ![3000, 3404, 3462, 41932, 41945, 41961, 41965, 41985, 41991, 41992, 41995,
  42031, 42032, 42033, 42034, 42035, 42101, 42102, 42103, 42104, 42105].includes(Number(origin.port)));
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/tmp\/lexi-/);
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const shots = process.env.LEXI_PWA_SHOTS;
const headers = { Origin: origin.origin };
const same = (actual, expected, label) => assert.ok(isDeepStrictEqual(actual, expected), label);
const button = (tab, name) => tab.getByRole("button", { name, exact: true });
const synced = tab => tab.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
const queued = tab => tab.evaluate(() => Object.entries(localStorage)
  .filter(([key]) => key.startsWith("lexi-pending-v1:")).sort().map(([, value]) => JSON.parse(value)));
const credentials = () => ({ username: "mp_" + randomUUID().slice(0, 8), password: randomUUID() });
const issues = [];
const writes = new Map();

const rows = Array.from({ length: 13 }, (_, i) => {
  const word = "harbor" + String.fromCharCode(97 + i);
  return word + ",港口" + (i + 1) + ",We stop at " + word + " by the sea.";
});
const preview = previewWordbook(["word,meaning,context,distractor1,distractor2,distractor3",
  ...["allocate,划拨经费,They allocate more funds.", "anchor,anchor,We anchor here.", ...rows]
    .map(row => row + ",甲,乙,丙"),
].join("\n"));
assert.deepEqual(preview.issues, []);
const custom = makeImportedBook("航海练习", "合成", preview.words, new Date().toISOString());
const [other, skipped, ...ports] = custom.wordIds;
const words = [...demoWords, ...custom.words];
const wrong = wordId => ({ type: "answer", wordId,
  choiceIndex: (words.find(item => item.id === wordId).answerIndex + 1) % 4 });
const mark = (wordId, value) => ({ type: "word-collection", field: "familiarity", value, wordId });
const seed = [{ type: "wordbook-import", book: custom },
  ...["allocate", "retain", ...custom.wordIds].map(wrong),
  mark("allocate", "unsure"), mark(other, "known"), mark(skipped, "unknown"), mark(ports[0], "unmarked")];

async function setup(browser, user, items) {
  const context = await browser.newContext({ baseURL: origin.origin, hasTouch: true, viewport: { width: 390, height: 844 } });
  context.setDefaultTimeout(10000);
  context.on("page", tab => {
    tab.on("pageerror", () => issues.push("page error"));
    tab.on("console", message => {
      if ([custom.id, custom.name, "划拨经费", other].some(s => message.text().includes(s))) issues.push("private log");
    });
  });
  context.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== origin.origin) issues.push("unexpected origin");
    if (request.method() === "GET" || url.pathname === "/api/account") return;
    if (url.pathname !== "/api/progress") issues.push("unexpected write");
    else for (const op of request.postDataJSON().operations) writes.set(op.id, op);
  });
  const auth = await context.request.post("/api/account", { headers,
    data: { action: "signup", displayName: "小舟", ...user } });
  assert.equal(auth.status(), 200);
  const { account } = await auth.json();
  const operations = items.map(item => ({ ...item, id: randomUUID(), timezone: "UTC", at: new Date().toISOString() }));
  const result = await context.request.post("/api/progress", { headers, data: { accountId: account.id, operations } });
  assert.equal(result.status(), 200);
  same((await result.json()).acknowledged, operations.map(op => op.id), "seed");
  const tab = await context.newPage();
  await tab.goto("/mistakes");
  await synced(tab);
  return tab;
}

async function snapshot(tab, download = false) {
  await tab.waitForFunction(() => !Object.keys(localStorage).some(key => key.startsWith("lexi-pending-v1:")));
  await synced(tab);
  const response = await tab.request.get("/api/progress");
  assert.equal(response.status(), 200);
  const saved = await response.json();
  let file;
  if (download) {
    const account = await tab.context().newPage();
    await account.goto("/account");
    await synced(account);
    const event = account.waitForEvent("download");
    await button(account, "导出学习数据").tap();
    file = JSON.parse(await readFile(await (await event).path(), "utf8"));
    await account.close();
  } else {
    const result = await tab.request.get("/api/account/export");
    assert.equal(result.status(), 200);
    file = await result.json();
  }
  const { exportedAt, ...rest } = file;
  assert.ok(Number.isFinite(Date.parse(exportedAt)));
  same(rest, { ...saved, schemaVersion: 1 }, "complete export and revision");
  assert.deepEqual(await queued(tab), []);
  return saved;
}

async function changed(tab, before, fields) {
  const after = await snapshot(tab);
  assert.equal(writes.size, 1);
  const [op] = writes.values();
  for (const key of Object.keys(fields)) same(op[key], fields[key], "explicit " + key);
  same(after, { ...before, progress: applyPending(before.progress, [op]), revision: before.revision + 1 },
    "only the explicit operation changes data");
  writes.clear();
  return after;
}

const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME,
  headless: true, args: ["--disable-speech-api"] });
try {
  console.log("Chrome", browser.version());
  const primary = credentials();
  const page = await setup(browser, primary, seed);
  const context = page.context();
  const main = page.getByRole("main");
  const panel = main.getByRole("region", { name: "筛选待巩固词" });
  const summary = panel.getByRole("status");
  const book = panel.getByRole("combobox", { name: "词书" });
  const rating = panel.getByRole("combobox", { name: "熟悉程度" });
  const play = panel.getByRole("region", { name: "筛选错题专项" });
  const mode = play.getByRole("combobox", { name: "练习题型" });
  const start = button(play, "练习筛选结果");
  const question = main.getByRole("region", { name: "练习题" });
  const options = main.getByRole("group", { name: "答案选项" });
  const focused = async locator => {
    await locator.waitFor();
    assert.ok(await locator.evaluate(el => document.activeElement === el));
  };
  const fit = async (name, width) => {
    await page.setViewportSize({ width, height: width === 320 ? 740 : 900 });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + " fits");
    assert.equal(page.url(), origin.origin + "/mistakes");
    if (shots) await page.screenshot({ path: join(shots, name + "-" + width + ".png"), animations: "disabled" });
  };
  const expectList = async (total, hits, available, shown = Math.min(12, hits)) => {
    await summary.filter({ hasText: "命中 " + hits + " 个 / 共 " + total + " 个待巩固" }).waitFor();
    await play.getByText("可练 " + available + " 个 · 本轮 " + available + " 题").waitFor();
    assert.equal(await main.getByRole("article").count(), shown);
    assert.equal(await start.isEnabled(), !!available);
    assert.equal(page.url(), origin.origin + "/mistakes");
  };
  const leave = async () => {
    await button(main, "退出本轮").tap();
    await button(main, "确认退出").tap();
    await focused(summary);
  };
  const choose = async (id, value) => {
    await book.selectOption(id);
    await rating.selectOption(value);
  };

  await expectList(17, 17, 16);
  const before = await snapshot(page, true);
  // Switching to the desktop sidebar prefetches its routes. Let it settle
  // before monitoring requests from filtering, answering and retrying.
  await choose(custom.id, "unmarked");
  for (const width of [320, 390, 1280]) {
    await panel.evaluate(el => el.scrollIntoView({ block: "start" }));
    await fit("filtered", width);
    assert.ok(await play.locator("select, button").evaluateAll(nodes => nodes.every(n => n.offsetHeight >= 44)));
  }
  await page.waitForLoadState("networkidle");
  const storage = () => page.evaluate(() => [Object.entries(localStorage).sort(), Object.entries(sessionStorage).sort(), history.length]);
  const initial = await storage();
  const traffic = [];
  const record = request => traffic.push(request.method() + " " + new URL(request.url()).pathname);
  page.on("request", record);
  await choose(custom.id, "unsure");
  await expectList(17, 0, 0);
  await rating.selectOption("unknown");
  await expectList(17, 1, 0);
  await play.getByText(/跳过 1 个/).waitFor();
  await rating.selectOption("unmarked");
  await expectList(17, 13, 13);
  await mode.selectOption("mixed");
  await start.press("Enter");
  await focused(main.locator("h1"));
  await main.getByText("第 1 / 13 题").waitFor();
  for (let i = 0; i < 13; i++) {
    await main.getByText("第 " + (i + 1) + " / 13 题").waitFor();
    if (i === 1) await question.getByRole("button", { name: /改用文字练习/ }).tap();
    await question.getByText("看中文选英文").waitFor();
    await button(question, "揭晓答案").press("Enter");
    await focused(question.getByRole("heading", { name: "已揭晓" }));
    await page.keyboard.press("Enter");
  }
  await focused(main.getByRole("heading", { name: "本轮结果" }));
  const results = await main.getByRole("article").getByRole("link").evaluateAll(links => links.map(l => l.getAttribute("href")));
  assert.deepEqual(results.sort(), ports.map(id => "/words/" + id + "?from=" + custom.id).sort());
  await main.getByRole("checkbox").first().check();
  await main.getByLabel("重练题型").selectOption("listen");
  await button(main, "重练所选 · 1 题").tap();
  await question.getByText("听发音选释义").waitFor();
  await leave();
  assert.equal(await mode.inputValue(), "mixed");
  await expectList(17, 13, 13);
  await button(main, "再显示 1 个").tap();
  await start.tap();
  await leave();
  await expectList(17, 13, 13, 13);
  assert.equal(await book.inputValue(), custom.id);
  assert.equal(await rating.inputValue(), "unmarked");
  page.off("request", record);
  assert.deepEqual(traffic, []);
  same(await storage(), initial, "filters and drill leave both stores, queue and history unchanged");
  console.log("PASS 17 mistakes, 13 matches on 12 cards, all 13 IDs, mixed, fallback, retry, keyboard, batch and zero requests");

  await mode.selectOption("text");
  const shared = demoWords.find(item => item.id === "allocate").meaning;
  for (const [id, value, meaning] of [["graduate", "unsure", shared], ["cet4", "unsure", shared],
    [custom.id, "known", "划拨经费"]]) {
    await choose(id, value);
    await expectList(17, 1, 1);
    await start.tap();
    await question.getByText(meaning, { exact: true }).waitFor();
    await fit(id === custom.id ? "custom" : "shared-" + id, id === custom.id ? 390 : 320);
    const choices = await options.locator("b").allInnerTexts();
    assert.equal(choices.filter(text => text === "allocate").length, 1);
    await page.keyboard.press(String(choices.indexOf("allocate") + 1));
    await focused(question.getByRole("heading", { name: "答对了" }));
    await page.keyboard.press("Enter");
    await button(main, "答对 1").waitFor();
    if (id !== custom.id) await button(main, "重新选词").tap();
  }
  same(await snapshot(page, true), before, "correct drill answers preserve progress, schedule and full export");
  assert.equal(writes.size, 0);
  console.log("PASS cross-book identity, separate homograph, three correct answers, same real downloads", before.revision);

  await button(main, "收藏 allocate").tap();
  await button(main, "取消收藏 allocate").waitFor();
  const saved = await changed(page, before, { type: "word-collection", field: "favorite", value: true, wordId: other });
  await button(main, "模糊").tap();
  const marked = await changed(page, saved, mark(other, "unsure"));
  await button(main, "重新选词").tap();
  await focused(summary);
  await expectList(17, 0, 0);
  same(marked.progress.words, before.progress.words, "marks alone preserve schedules");
  await choose(custom.id, "unsure");
  await start.tap();
  const peer = await context.newPage();
  await peer.goto("/study/" + other);
  await synced(peer);
  const answer = peer.locator(".answer-option:visible").filter({ hasText: custom.words[0].choices[custom.words[0].answerIndex] });
  await answer.waitFor();
  await context.setOffline(true);
  await answer.tap();
  await summary.filter({ hasText: "已移出错题本" }).waitFor();
  await focused(summary);
  await expectList(16, 0, 0);
  assert.equal(await options.count(), 0);
  const pending = await queued(peer);
  assert.equal(pending.length, 1);
  assert.equal(pending[0].type, "answer");
  assert.equal(pending[0].wordId, other);
  await choose("graduate", "unsure");
  await start.tap();
  await options.getByText("allocate", { exact: true }).tap();
  await button(main, "查看结果").tap();
  await button(main, "答对 1").waitFor();
  same(await queued(page), pending, "offline drill leaves the existing operation intact");
  await context.setOffline(false);
  const corrected = await changed(peer, marked, pending[0]);
  assert.equal(corrected.progress.words[other].mistaken, false);
  assert.equal(corrected.progress.words.allocate.mistaken, true);
  same(await snapshot(page), corrected, "both tabs converge");
  console.log("PASS explicit favorite and rating, immediate removal during a drill, offline answer retained and uploaded once");

  await peer.goto("/wordbooks/" + custom.id);
  await synced(peer);
  await button(peer, "归档词书").tap();
  await summary.filter({ hasText: "已归档或移除" }).waitFor();
  await focused(summary);
  await expectList(2, 1, 1);
  assert.equal(await main.getByRole("checkbox").count(), 0);
  assert.ok(!(await main.innerText()).includes(custom.name));
  const archive = { type: "wordbook-update", bookId: custom.id, archived: true };
  const hidden = await changed(peer, corrected, archive);
  await button(peer, "恢复词书").tap();
  const restored = await changed(peer, hidden, { ...archive, archived: false });
  await expectList(16, 1, 1);
  await start.tap();
  await button(main, "揭晓答案").tap();
  await button(main, "查看结果").tap();
  await main.getByRole("link", { name: "单词详情" }).tap();
  await page.waitForURL("**/words/allocate?from=graduate");
  await page.goBack();
  await expectList(16, 16, 15);
  assert.equal(await book.inputValue(), "");
  await choose(custom.id, "unmarked");
  await start.tap();
  await question.waitFor();
  await page.reload();
  await synced(page);
  await expectList(16, 16, 15);
  same(await snapshot(page, true), restored, "history and reload");
  console.log("PASS archive clears results even when a different book supplied targets, restore, navigation and reload");

  const secondary = credentials();
  const second = await setup(browser, secondary, [wrong("assess")]);
  const independent = await snapshot(second);
  await choose(custom.id, "unmarked");
  await start.tap();
  await question.waitFor();
  const revoke = await page.request.delete("/api/account", { headers, data: {} });
  assert.equal(revoke.status(), 200);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await main.getByRole("heading", { name: "请重新登录" }).waitFor();
  assert.equal(await options.count(), 0);
  assert.equal(await panel.count(), 0);
  const login = async user => {
    await peer.goto("/account");
    await button(peer, "已有账号").tap();
    await peer.getByLabel("用户名", { exact: true }).fill(user.username);
    await peer.getByLabel("密码", { exact: true }).fill(user.password);
    await button(peer, "登录并同步").tap();
    await button(peer, "退出登录").waitFor();
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await synced(page);
  };
  await login(primary);
  await expectList(16, 16, 15);
  same(await snapshot(page), restored, "same account after expiry");
  await choose(custom.id, "unmarked");
  await start.tap();
  await question.waitFor();
  await button(peer, "退出登录").tap();
  await main.getByRole("heading", { name: "这里暂时很清爽" }).waitFor();
  assert.equal(await question.count(), 0);
  await login(secondary);
  await expectList(1, 1, 1);
  assert.equal(await book.inputValue(), "");
  assert.equal(await rating.inputValue(), "");
  assert.equal(await mode.inputValue(), "text");
  assert.ok(!(await main.innerText()).includes(custom.name));
  same(await snapshot(page), independent, "unrelated account");
  same(await snapshot(second), independent, "independent profile");
  assert.equal(writes.size, 0);
  assert.deepEqual(issues, []);
  console.log("PASS expiry during a drill, re-login, peer logout, guest and second account, no stale questions or writes");
} finally {
  await browser.close();
}
