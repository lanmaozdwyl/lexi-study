// Use two isolated production build copies. Only a freshly created temporary database is shared.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { readFile, mkdtemp, realpath } from "node:fs/promises";
import { join } from "node:path";
import { createServer } from "node:net";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const old = await realpath(process.env.LEXI_LEGACY_BUILD);
const next = await realpath(fileURLToPath(new URL("..", import.meta.url)));
for (const [folder, expected] of [[old, "0.10.0"], [next, "0.11.0"]]) {
  assert.match(folder, /^\/(private\/)?tmp\/lexi-/);
  assert.equal(JSON.parse(await readFile(join(folder, "package.json"), "utf8")).version, expected);
}
const data = await mkdtemp("/tmp/lexi-upgrade-011.");
const probe = createServer();
probe.listen(0, "127.0.0.1");
await once(probe, "listening");
const port = String(probe.address().port);
await new Promise(resolve => probe.close(resolve));
const origin = "http://127.0.0.1:" + port;
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const context = await browser.newContext({ baseURL: origin });
context.setDefaultTimeout(10000);
async function serve(cwd, fn) {
  const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], {
    cwd, env: { ...process.env, LEXI_ISOLATED_PREVIEW: "0", LEXI_DATA_DIR: data, LEXI_APP_ORIGIN: origin, LEXI_PWA_ORIGIN: origin },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const closed = once(child, "exit");
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("startup timeout")), 15000);
      child.stdout.on("data", bytes => { if (bytes.toString().includes("Ready")) { clearTimeout(timer); resolve(); } });
      child.once("exit", () => { clearTimeout(timer); reject(new Error("server exited")); });
    });
    await fn();
  } finally {
    child.kill("SIGTERM");
    await closed;
  }
}
const api = async (path, body) => {
  const response = body ? await context.request.post(path, { data: body, headers: { Origin: origin } }) : await context.request.get(path);
  assert.equal(response.status(), 200, path);
  return response.json();
};
// Prove a real build transition. Neither app may manufacture a new history on first load.
const button = (page, name) => page.getByRole("button", { name, exact: true });
const synced = page => page.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
const pending = page => page.evaluate(() => Object.keys(localStorage)
  .filter(key => key.startsWith("lexi-pending-v1:")).map(key => JSON.parse(localStorage.getItem(key))));
let before, queued, id;
try {
  await serve(old, async () => {
    await api("/api/account", {
      action: "signup", username: "prior_" + randomUUID().slice(0, 8), displayName: "旧版", password: randomUUID(),
    });
    const page = await context.newPage();
    await page.goto("/app");
    await page.locator(".goal-control summary").click();
    await page.getByLabel("每日新词上限").fill("1");
    await page.getByLabel("每轮复习量").fill("2");
    await page.getByLabel("复习排序").selectOption("priority");
    await button(page, "保存目标").click();
    await synced(page);
    await page.goto("/wordbooks/starter/workplace");
    await button(page, "加入并开始学习").click();
    await page.locator(".answer-option:visible").filter({ hasText: "财务室" }).click();
    await button(page, "收藏 reception").click();
    await button(page, "模糊").click();
    await button(page, "查看本轮结果").click();
    await button(page, "语境填空自测").click();
    await page.getByRole("switch").check();
    await page.getByLabel("填写目标词").fill("reception");
    await button(page, "检查拼写").click();
    await button(page, "查看自测结果").waitFor();
    await synced(page);
    before = await api("/api/account/export");
    id = before.progress.customBooks[0].wordIds[0];
    assert.equal(before.progress.words[id].mistaken, true);
    assert.ok(before.progress.words[id].dueAt);
    assert.equal(before.progress.wordCollection[id].favorite.value, true);
    assert.equal(before.progress.wordCollection[id].familiarity.value, "unsure");
    assert.equal(before.progress.studyPlan.newLimit, 1);
    assert.equal(before.progress.spelling.words[id].first.correct, 1);
    await page.goto("/words/" + id);
    await button(page, "取消收藏 reception").waitFor();
    assert.equal(await button(page, "换个语境").count(), 0);
    await page.goto("/study/allocate");
    await synced(page);
    await page.locator(".answer-option:visible").first().waitFor();
    await context.setOffline(true);
    await page.locator(".answer-option:visible").filter({ hasText: "隐藏" }).click();
    await page.getByText("本题已记录").waitFor();
    await button(page, "收藏 allocate").click();
    queued = await pending(page);
    assert.equal(queued.length, 2);
    assert.ok(queued.every(op => op.wordId === "allocate"));
    await page.close();
    console.log("0.10 account, workplace mistake, schedule, favorite, rating, spelling and plan saved. Two pending operations.", data, port);
  });
  await serve(next, async () => {
    await context.setOffline(false);
    const initial = await api("/api/account/export");
    assert.deepEqual(initial.account, before.account);
    assert.deepEqual(initial.progress, before.progress);
    assert.equal(initial.revision, before.revision);
    const page = await context.newPage();
    await page.goto("/reports");
    await page.getByRole("heading", { name: "学习周报" }).waitFor();
    await page.waitForFunction(() => !Object.keys(localStorage).some(k => k.startsWith("lexi-pending-v1:")));
    await synced(page);
    const after = await api("/api/account/export");
    assert.equal(after.schemaVersion, 1);
    assert.equal(after.progress.version, 2);
    assert.deepEqual(after.account, before.account);
    assert.equal(after.revision, before.revision + queued.length);
    for (const field of ["studyPlan", "dailyGoal", "activeWordbook", "customBooks", "spelling"]) {
      assert.deepEqual(after.progress[field], before.progress[field], field);
    }
    assert.deepEqual(after.progress.words[id], before.progress.words[id]);
    assert.deepEqual(after.progress.wordCollection[id], before.progress.wordCollection[id]);
    assert.equal(after.progress.words.allocate.attempts, 1);
    assert.equal(after.progress.words.allocate.mistaken, true);
    assert.equal(after.progress.wordCollection.allocate.favorite.value, true);
    for (const [date, ids] of Object.entries(before.progress.activity)) {
      assert.deepEqual(after.progress.activity[date].filter(key => key !== "allocate"), ids);
    }
    await page.goto("/words/" + id);
    await button(page, "换个语境").click();
    await page.getByText(/The courier left a parcel/).first().waitFor();
    const repeated = await api("/api/progress", { accountId: before.account.id, operations: queued });
    assert.equal(repeated.revision, after.revision);
    assert.deepEqual(repeated.progress, after.progress);
    assert.deepEqual(await pending(page), []);
    console.log("0.11 export matches old data, v1/v2, two operations exactly once, new workplace context, revision", before.revision, after.revision);
  });
} finally {
  await browser.close();
}
