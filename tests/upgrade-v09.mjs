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
for (const [folder, expected] of [[old, "0.8.0"], [next, "0.9.0"]]) {
  assert.match(folder, /^\/(private\/)?tmp\/lexi-/);
  assert.equal(JSON.parse(await readFile(join(folder, "package.json"), "utf8")).version, expected);
}
const data = await mkdtemp("/tmp/lexi-upgrade-09.");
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
let previous, oldOp;
try {
  await serve(old, async () => {
    const { account } = await api("/api/account", {
      action: "signup", username: "old_" + randomUUID().slice(0, 8), displayName: "旧版体验", password: randomUUID(),
    });
    const page = await context.newPage();
    await page.goto("/wordbooks/starter/daily-life");
    await page.getByRole("button", { name: "加入并开始学习" }).click();
    await page.locator(".answer-option:visible").filter({ hasText: "烧水壶" }).click();
    await page.getByText("本题已记录").waitFor();
    await page.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
    previous = await api("/api/account/export");
    assert.equal(previous.account.id, account.id);
    const book = previous.progress.customBooks[0];
    assert.equal(previous.progress.words[book.wordIds[0]].correct, 1);
    assert.equal(previous.progress.wordCollection, undefined);
    await page.goto("/study/allocate");
    await page.locator(".answer-option:visible").first().waitFor();
    await context.setOffline(true);
    await page.locator(".answer-option:visible").filter({ hasText: "隐藏" }).click();
    await page.getByText("本题已记录").waitFor();
    oldOp = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.startsWith("lexi-pending-v1:")))));
    assert.equal(oldOp.wordId, "allocate");
    await page.close();
    console.log("0.8.0 created one saved answer and one pending offline answer", data, port);
  });
  await serve(next, async () => {
    await context.setOffline(false);
    assert.deepEqual((await api("/api/account/export")).progress, previous.progress);
    const page = await context.newPage();
    const id = previous.progress.customBooks[0].wordIds[0];
    await page.goto("/words/" + id);
    await page.getByRole("button", { name: "收藏 kettle", exact: true }).click();
    await page.getByRole("button", { name: "模糊", exact: true }).click();
    await page.getByRole("button", { name: "换个语境" }).click();
    await page.getByText(/At the campsite/).first().waitFor();
    await page.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
    await page.waitForFunction(() => !Object.keys(localStorage).some(key => key.startsWith("lexi-pending-v1:")));
    await page.getByRole("link", { name: "单词练习", exact: true }).click();
    await page.locator(".answer-option:visible").filter({ hasText: "烧水壶" }).click();
    await page.getByRole("button", { name: "查看本轮结果" }).click();
    await page.getByRole("button", { name: "语境填空自测" }).click();
    await page.getByRole("button", { name: "换个语境" }).click();
    const sentence = await page.locator("blockquote:visible").innerText();
    assert.match(sentence, /At the campsite.*______/);
    assert.doesNotMatch(sentence, /kettle/i);
    await page.getByLabel("填写目标词").fill("kettle");
    await page.getByRole("button", { name: "检查拼写" }).click();
    await page.getByRole("button", { name: "查看自测结果" }).waitFor();
    await page.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
    const upgraded = await api("/api/account/export");
    assert.equal(upgraded.schemaVersion, 1);
    assert.equal(upgraded.progress.version, 2);
    assert.equal(upgraded.revision, previous.revision + 4);
    assert.equal(upgraded.progress.spelling, undefined);
    assert.deepEqual(upgraded.progress.customBooks, previous.progress.customBooks);
    assert.equal(upgraded.progress.words[id].dueAt, previous.progress.words[id].dueAt);
    assert.equal(upgraded.progress.words[id].correct, 2);
    assert.equal(upgraded.progress.words.allocate.attempts, 1);
    assert.equal(upgraded.progress.words.allocate.mistaken, true);
    assert.equal(upgraded.progress.wordCollection[id].familiarity.value, "unsure");
    const repeat = await api("/api/progress", { accountId: previous.account.id, operations: [oldOp] });
    assert.deepEqual(repeat.progress, upgraded.progress);
    assert.equal(repeat.revision, upgraded.revision);
    assert.equal(await page.evaluate(() => Object.keys(localStorage).some(key => key.startsWith("lexi-pending-v1:"))), false);
    console.log("0.9.0 reused the same account and DB, preserved book, schedule and correct answer, deduplicated the old pending answer, exported new marks.");
  });
} finally {
  await browser.close();
}
