// Use two isolated production build copies. Only a freshly created temporary database is shared.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, readdir, readFile, realpath } from "node:fs/promises";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const old = await realpath(process.env.LEXI_LEGACY_BUILD);
const next = await realpath(fileURLToPath(new URL("..", import.meta.url)));
for (const [folder, expected] of [[old, "0.16.0"], [next, "0.17.0"]]) {
  assert.match(folder, /^\/(private\/)?tmp\/lexi-/);
  assert.equal(JSON.parse(await readFile(join(folder, "package.json"), "utf8")).version, expected);
}
for (const folder of [old, next]) {
  const pkg = JSON.parse(await readFile(join(folder, "package.json"), "utf8"));
  const lock = JSON.parse(await readFile(join(folder, "package-lock.json"), "utf8"));
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[""].version, pkg.version);
}
const build = (folder) => readFile(join(folder, ".next", "BUILD_ID"), "utf8");
assert.notEqual(await build(old), await build(next));
const Database = createRequire(import.meta.url)("better-sqlite3");
const data = await mkdtemp("/tmp/lexi-upgrade-017.");
const probe = createServer();
probe.listen(0, "127.0.0.1");
await once(probe, "listening");
const port = String(probe.address().port);
await new Promise((resolve) => probe.close(resolve));
const origin = "http://127.0.0.1:" + port;
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const context = await browser.newContext({ baseURL: origin });
context.setDefaultTimeout(10000);

async function serve(cwd, fn) {
  const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], {
    cwd,
    env: { ...process.env, LEXI_ISOLATED_PREVIEW: "1", LEXI_DATA_DIR: data, LEXI_APP_ORIGIN: origin, LEXI_PWA_ORIGIN: origin },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const closed = once(child, "exit");
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("startup timeout")), 15000);
      child.stdout.on("data", (bytes) => { if (bytes.toString().includes("Ready")) { clearTimeout(timer); resolve(); } });
      child.once("exit", () => { clearTimeout(timer); reject(new Error("server exited")); });
    });
    assert.equal((await fetch(origin + "/app")).status, 200);
    await fn();
  } finally {
    if (child.exitCode === null && child.signalCode === null) child.kill("SIGTERM");
    await closed;
  }
}

async function runTool(args, cwd) {
  const child = spawn(process.execPath, args, { cwd, env: { ...process.env, LEXI_DATA_DIR: data }, stdio: "pipe" });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (c) => { stdout += c.toString(); });
  child.stderr.on("data", (c) => { stderr += c.toString(); });
  const code = await new Promise((resolve) => child.once("exit", resolve));
  return { code, stdout, stderr };
}

const api = async (path, body) => {
  const response = body ? await context.request.post(path, { data: body, headers: { Origin: origin } }) : await context.request.get(path);
  assert.equal(response.status(), 200, path);
  return response.json();
};
const button = (page, name) => page.getByRole("button", { name, exact: true });
const synced = (page) => page.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
const pending = (page) => page.evaluate(() => Object.keys(localStorage)
  .filter((key) => key.startsWith("lexi-pending-v1:")).map((key) => JSON.parse(localStorage.getItem(key))));
async function checkContext(page, id) {
  await page.goto("/words/" + id);
  await button(page, "取消收藏 reception").waitFor();
  await button(page, "换个语境").click();
  await page.getByText(/The courier left a parcel/).first().waitFor();
}
const due = (page) => page.getByRole("button", { name: /^查看到期明细/ });

const username = "u17_" + randomUUID().slice(0, 8);
const oldPassword = "u17-old-password-1";
const newPassword = "u17-new-password-2";
let before, queued, id, legacyFile;
let errors = 0;
context.on("page", (tab) => tab.on("pageerror", () => errors++));

try {
  await serve(old, async () => {
    await api("/api/account", { action: "signup", username, displayName: "十六旧版", password: oldPassword });
    const page = await context.newPage();
    await page.goto("/app");
    await page.locator(".app-footer").getByText("体验版 0.16.0", { exact: true }).waitFor();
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

    const workplace = (await api("/api/account/export")).progress.customBooks[0];
    id = workplace.wordIds[0];
    await checkContext(page, id);
    await page.goto("/wordbooks/starter/daily-life");
    await button(page, "加入并开始学习").click();
    await page.waitForURL("**/stats");
    await synced(page);

    const daily = (await api("/api/account/export")).progress.customBooks.find((book) => book.id !== workplace.id);
    await page.goto("/wordbooks/" + daily.id);
    await button(page, "归档词书").click();
    await button(page, "恢复词书").waitFor();
    await synced(page);

    await page.goto("/account");
    const download = page.waitForEvent("download");
    await button(page, "导出学习数据").click();
    legacyFile = await (await download).path();
    before = JSON.parse(await readFile(legacyFile, "utf8"));
    const remote = await api("/api/account/export");
    assert.deepEqual(before.progress, remote.progress);
    assert.equal(before.revision, remote.revision);

    await page.goto("/stats");
    await due(page).waitFor();
    await page.getByRole("button", { name: /^掌握度明细 · .*职场沟通/ }).click();
    await page.getByRole("region", { name: /职场沟通/ }).getByLabel(/职场沟通.*掌握度概览/).waitFor();

    await page.goto("/wordbooks#offline");
    await page.getByLabel("离线词书", { exact: true }).selectOption(workplace.id);
    await button(page, "准备离线学习").click();
    await button(page, "移除离线副本").waitFor();
    await page.goto("/study/allocate");
    await synced(page);
    await page.locator(".answer-option:visible").first().waitFor();
    await context.setOffline(true);
    await page.getByText("当前处于离线状态", { exact: true }).waitFor();
    assert.equal(await page.evaluate(async () => {
      try { await fetch("/api/account", { cache: "no-store" }); return "online"; }
      catch { return "offline"; }
    }), "offline");
    await page.locator(".answer-option:visible").filter({ hasText: "隐藏" }).click();
    await page.getByText("本题已记录").waitFor();
    await button(page, "收藏 allocate").click();
    queued = await pending(page);
    assert.equal(queued.length, 2);
    await page.close();
  });

  function snapshot(written) {
    const db = new Database(join(data, "lexi.sqlite"), { readonly: true, fileMustExist: true });
    try {
      const row = db.prepare("SELECT data, revision FROM progress WHERE user_id = ?").get(before.account.id);
      const operation = db.prepare("SELECT count(*) AS n FROM operations WHERE user_id = ? AND id = ?");
      for (const op of queued) assert.equal(operation.get(before.account.id, op.id).n, written);
      assert.equal(row.revision, before.revision + written * queued.length);
      return JSON.parse(row.data);
    } finally {
      db.close();
    }
  }
  assert.deepEqual(snapshot(0), before.progress);

  let accepted;
  await serve(next, async () => {
    const health = await fetch(origin + "/api/health");
    assert.equal(health.status, 200);
    assert.match(health.headers.get("cache-control") ?? "", /no-store/);
    assert.equal(health.headers.get("x-content-type-options"), "nosniff");
    assert.equal(health.headers.get("x-frame-options"), "DENY");

    const initial = await api("/api/account/export");
    assert.deepEqual(initial.account, before.account);
    assert.deepEqual(initial.progress, before.progress);
    assert.equal(initial.revision, before.revision);

    await context.setOffline(false);
    const page = await context.newPage();
    await page.goto("/stats");
    await page.waitForFunction(() => !Object.keys(localStorage).some((k) => k.startsWith("lexi-pending-v1:")));
    await synced(page);

    const after = await api("/api/account/export");
    accepted = after.progress;
    assert.equal(after.schemaVersion, 1);
    assert.equal(after.progress.version, 2);
    assert.equal(after.revision, before.revision + queued.length);
    for (const field of ["studyPlan", "dailyGoal", "activeWordbook", "customBooks", "bookMetadata", "spelling"]) {
      assert.deepEqual(after.progress[field], before.progress[field], field);
    }
    assert.deepEqual(after.progress.words[id], before.progress.words[id]);
    assert.equal(after.progress.words.allocate.attempts, 1);
    assert.equal(after.progress.words.allocate.mistaken, true);
    assert.equal(after.progress.wordCollection.allocate.favorite.value, true);

    await page.locator(".app-footer").getByText("体验版 0.17.0", { exact: true }).waitFor();
    const privacyLink = page.locator('.app-footer a[href="/privacy"]');
    await privacyLink.waitFor();
    await privacyLink.click();
    await page.waitForURL((u) => u.pathname === "/privacy");
    await page.getByRole("heading", { name: "账号与学习数据" }).waitFor();

    // Online password change on upgraded 0.16 account
    await page.goto("/account");
    await page.getByLabel("当前密码", { exact: true }).fill(oldPassword);
    await page.getByLabel("新密码", { exact: true }).fill(newPassword);
    await page.getByLabel("确认新密码", { exact: true }).fill(newPassword);
    await button(page, "保存新密码").click();
    await page.getByText("密码已更新，当前设备保持登录，其他设备需使用新密码重新登录。").waitFor();

    const peerCtx = await browser.newContext({ baseURL: origin });
    try {
      const badLogin = await peerCtx.request.post("/api/account", {
        headers: { Origin: origin },
        data: { action: "login", username, password: oldPassword },
      });
      assert.equal(badLogin.status(), 401);
      const okLogin = await peerCtx.request.post("/api/account", {
        headers: { Origin: origin },
        data: { action: "login", username, password: newPassword },
      });
      assert.equal(okLogin.status(), 200);
      const peerExport = await (await peerCtx.request.get("/api/account/export")).json();
      assert.equal(peerExport.revision, after.revision);
      assert.deepEqual(peerExport.progress, after.progress);
    } finally {
      await peerCtx.close();
    }

    // Export 0.17.0 JSON & compare against 0.16.0 JSON
    await page.goto("/account");
    const download = page.waitForEvent("download");
    await button(page, "导出学习数据").click();
    const currentFile = await (await download).path();
    const current = JSON.parse(await readFile(currentFile, "utf8"));
    assert.deepEqual(current.progress, after.progress);
    assert.equal(current.revision, after.revision);

    await page.goto("/account/check-export");
    await button(page, "对照两份文件").click();
    await page.getByLabel("选择左侧 JSON 文件").setInputFiles(legacyFile);
    await page.getByLabel("选择右侧 JSON 文件").setInputFiles(currentFile);
    const table = page.getByRole("table", { name: "导出数据对照" });
    await table.waitFor();
    const rows = await table.locator("tbody tr").evaluateAll((list) =>
      list.map((row) => Array.from(row.cells, (cell) => cell.textContent)));
    assert.deepEqual(rows.slice(0, 5), [
      ["修订号", String(before.revision), String(after.revision), "+2"],
      ["自定义词书", "2", "2", "0"], ["其中已归档", "1", "1", "0"],
      ["历史词数", "1", "2", "+1"], ["待巩固词数", "1", "2", "+1"],
    ]);

    // Backup & verify-backup on upgraded SQLite DB
    const backupOut = await runTool(["--experimental-strip-types", "scripts/backup.mts", "--checksum"], next);
    assert.equal(backupOut.code, 0, backupOut.stderr);
    const sqliteFile = (await readdir(join(data, "backups"))).find((f) => f.endsWith(".sqlite"));
    assert.ok(sqliteFile);
    const verifyOut = await runTool(["--experimental-default-type=module", "--experimental-strip-types", "scripts/verify-backup.mts", "--require-checksum", join(data, "backups", sqliteFile)], next);
    assert.equal(verifyOut.code, 0, verifyOut.stderr);
    assert.match(verifyOut.stdout, /user_version=1/);

    // Replay old queued operations -> zero duplicate counts
    const repeated = await api("/api/progress", { accountId: before.account.id, operations: queued });
    assert.deepEqual(repeated.acknowledged, queued.map((op) => op.id));
    assert.equal(repeated.revision, after.revision);
    assert.deepEqual(repeated.progress, after.progress);
    assert.equal(errors, 0);
    console.log("0.17 upgrade check passed: health, headers, /privacy, password change, backup verify, check-export diff, dedup revision", before.revision, after.revision);
  });

  assert.deepEqual(snapshot(1), accepted);
  console.log("PASS 0.16 -> 0.17 upgrade baseline, two operations once, password & backup verified", data);
} finally {
  await browser.close();
}
