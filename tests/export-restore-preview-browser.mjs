// Isolated loopback production build with disposable accounts and zero side effects.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_APP_ORIGIN);
const PROTECTED_PORTS = new Set([
  "3000", "3404", "3462", "3847", "41932", "41945", "41961", "41965",
  "41985", "42035", "42105", "42115", "42155", "42185",
]);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.protocol, "http:");
assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
assert.ok(origin.port && !PROTECTED_PORTS.has(origin.port), `Refusing protected port ${origin.port}`);
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR || ""), /^\/(?:private\/)?tmp\/lexi-/);

const shots = process.env.LEXI_RESTORE_PREVIEW_SHOTS || process.env.LEXI_EXPORT_CHECK_SHOTS;
if (shots) await mkdir(shots, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const context = await browser.newContext({
  baseURL: origin.origin,
  acceptDownloads: true,
  viewport: { width: 1280, height: 960 },
  hasTouch: true,
});
context.setDefaultTimeout(12_000);

const marker = "RESTORE_FILE_ONLY_" + randomUUID();
let errors = 0;
let leaks = 0;
let writes = 0;
let extraRequests = 0;
let downloads = 0;

context.on("page", (tab) => {
  tab.on("pageerror", () => errors++);
  tab.on("console", (msg) => {
    if (msg.text().includes(marker)) leaks++;
    if (msg.type() === "error" && !msg.text().startsWith("Failed to load resource:")) errors++;
  });
  tab.on("download", () => downloads++);
});
context.on("request", (request) => {
  const url = new URL(request.url());
  if (url.origin !== origin.origin || request.url().includes(marker) ||
      JSON.stringify(request.headers()).includes(marker) || request.postDataBuffer()?.includes(marker)) {
    leaks++;
  }
  if (request.method() !== "GET") writes++;
  if (url.pathname.startsWith("/api/") && url.pathname !== "/api/account") extraRequests++;
});
context.on("response", (response) => {
  if (response.status() >= 500) errors++;
});

const page = await context.newPage();
const other = await context.newPage();
const main = page.getByRole("main");
const button = (name, tab = page) => tab.getByRole("button", { name, exact: true });
const checkLink = (tab = page) => tab.getByRole("link", { name: "检查本地导出文件", exact: true });
const singleMode = button("检查单份");
const compareMode = button("对照两份文件");
const restoreMode = button("恢复预检");
const restoreInput = page.getByLabel("选择待预检备份 JSON 文件");
const clearRestore = button("清除预检结果");
const restoreResult = main.getByRole("region", { name: "恢复预检结果" });
const alertWith = (text) => main.getByRole("alert").filter({ hasText: text }).waitFor();
const digest = (obj) => createHash("sha256").update(JSON.stringify(obj)).digest("hex");
const jsonFile = (obj) => ({
  name: marker + ".json",
  mimeType: "application/json",
  buffer: Buffer.from(JSON.stringify(obj)),
});
const credentials = () => ({ username: "restore_" + randomUUID().slice(0, 8), password: randomUUID() });
const first = credentials();
const second = credentials();

async function signIn(tab, user, create) {
  await tab.goto("/account");
  if (create) {
    await tab.getByLabel("学习昵称").fill("预检验收");
    await tab.getByRole("checkbox").uncheck();
  } else {
    await button("已有账号", tab).click();
  }
  await tab.getByLabel("用户名", { exact: true }).fill(user.username);
  await tab.getByLabel("密码", { exact: true }).fill(user.password);
  await button(create ? "创建账号并开始同步" : "登录并同步", tab).click();
  await tab.getByLabel("密码", { exact: true }).waitFor({ state: "hidden" });
  await button("退出登录", tab).waitFor();
  await tab.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
}

async function server() {
  const response = await context.request.get("/api/progress");
  assert.equal(response.status(), 200);
  return response.json();
}

async function download(tab) {
  const [file] = await Promise.all([tab.waitForEvent("download"), button("导出学习数据", tab).click()]);
  const path = await file.path();
  const copy = JSON.parse(await readFile(path, "utf8"));
  const remote = await server();
  assert.equal(copy.revision, remote.revision);
  assert.equal(digest(copy.progress), digest(remote.progress));
  return { path, copy };
}

async function seedCurrentHistory(accountId) {
  const csvText = await readFile(new URL("../public/templates/wordbook-template.csv", import.meta.url), "utf8");
  const templateWords = previewWordbook(csvText).words;
  const book = makeImportedBook("当前已归档词书", "词舟模板", templateWords, "2026-11-01T10:00:00.000Z");
  const at = "2026-11-02T10:00:00.000Z";
  const operations = [
    { type: "wordbook-import", book },
    { type: "answer", wordId: book.wordIds[0], choiceIndex: book.words[0].answerIndex },
    { type: "wordbook-update", bookId: book.id, name: "当前已归档改名词书", archived: true },
    { type: "answer", wordId: "allocate", choiceIndex: 1 },
    { type: "answer", wordId: "retain", choiceIndex: 0, at: "2026-11-03T10:00:00.000Z" },
    { type: "preferences", dailyGoal: 10, activeWordbook: "cet4" },
    { type: "study-plan", plan: { newLimit: 5, reviewLimit: 10, order: "new-first", strategy: "priority" } },
    { type: "spelling-attempt", enabled: true },
    { type: "spelling-attempt", wordId: "allocate", outcome: "correct", retry: false, at: "2026-11-03T11:00:00.000Z" },
    { type: "word-collection", field: "favorite", wordId: "allocate", value: true },
    { type: "word-collection", field: "familiarity", wordId: "allocate", value: "known" },
  ].map((op) => ({ id: randomUUID(), at, timezone: "UTC", ...op }));
  const response = await context.request.post("/api/progress", {
    headers: { Origin: origin.origin },
    data: { accountId, operations },
  });
  assert.equal(response.status(), 200);
  assert.equal((await response.json()).acknowledged.length, operations.length);
  return book;
}

async function snapshot() {
  const remote = await server();
  const exportRes = await context.request.get("/api/account/export");
  assert.equal(exportRes.status(), 200);
  const exported = await exportRes.json();
  const stored = await page.evaluate(async () => {
    const entries = (storage) => Object.keys(storage).sort().map((key) => [key, storage.getItem(key)]);
    const local = entries(localStorage);
    const queue = local.filter(([key]) => key.startsWith("lexi-pending-v1:"));
    const cached = [];
    for (const name of (await caches.keys()).sort()) {
      const cache = await caches.open(name);
      cached.push([name, (await cache.keys()).map((req) => req.url).sort()]);
    }
    return { local, queue, session: entries(sessionStorage), cached, databases: await indexedDB.databases() };
  });
  return {
    revision: remote.revision,
    progress: digest(remote.progress),
    exportRevision: exported.revision,
    exportProgress: digest(exported.progress),
    storage: digest(stored),
    queue: digest(stored.queue),
    pending: stored.queue.length,
    writes,
    extraRequests,
    downloads,
    leaks,
  };
}

async function selectRestore(file, trigger) {
  if (trigger) {
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), trigger()]);
    await chooser.setFiles(file);
  } else {
    await restoreInput.setInputFiles(file);
  }
  assert.equal(await restoreInput.evaluate((el) => el.files.length), 0);
}

async function checkResponsiveAndTargets(width, height, shotName, scrollToResult = false) {
  await page.setViewportSize({ width, height });
  await page.evaluate(async () => {
    await document.fonts.ready;
    scrollTo(0, 0);
  });
  if (scrollToResult && (await restoreResult.isVisible())) {
    await restoreResult.evaluate((el) => {
      el.scrollIntoView({ block: "start" });
      if (innerWidth <= 550) scrollBy(0, -16);
    });
  }
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert.ok(overflow.scrollWidth <= overflow.innerWidth, `Horizontal overflow at ${width}px: ${overflow.scrollWidth} > ${overflow.innerWidth}`);

  const checkerSection = main.locator('section[aria-labelledby="checker-title"]');
  const controls = checkerSection.locator("button:visible, input[type='file']:visible");
  const count = await controls.count();
  assert.ok(count >= 4, `Expected checker controls at ${width}px, got ${count}`);
  for (let i = 0; i < count; i++) {
    const box = await controls.nth(i).boundingBox();
    assert.ok(box && box.height >= 44, `Control #${i} height < 44px at ${width}px: ${box?.height}`);
  }
  if (shots && shotName) {
    await page.screenshot({ path: join(shots, shotName + ".png"), animations: "disabled" });
  }
}

async function holdRestoreRead(file) {
  await page.evaluate(() => {
    const original = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = function () {
      File.prototype.arrayBuffer = original;
      return new Promise((resolve) => {
        window.finishRestoreRead = async () => resolve(await original.call(this));
      });
    };
  });
  await selectRestore(file);
  await page.getByText("正在本机读取并生成只读预检…").waitFor();
  assert.equal(await restoreResult.count(), 0);
}

async function releaseRestoreRead() {
  await page.evaluate(async () => {
    await window.finishRestoreRead();
    delete window.finishRestoreRead;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
  });
}

try {
  // 1. Guest boundary & account setup
  await page.goto("/account/check-export");
  await alertWith("请先登录账号");
  assert.equal(await restoreMode.count(), 0);

  await signIn(page, first, true);
  const initialExport = await download(page);
  await seedCurrentHistory(initialExport.copy.account.id);
  await page.reload();
  await page.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
  const currentExport = await download(page);

  await checkLink(page).press("Enter");
  await singleMode.waitFor();
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.active);

  // Verify the 3 mode buttons preserve exact existing labels + new restore button
  assert.deepEqual(
    await main.getByRole("group", { name: "检查方式" }).locator("button").allInnerTexts(),
    ["检查单份", "对照两份文件", "恢复预检"],
  );

  // Enter restore mode via keyboard Tab + Enter
  await singleMode.focus();
  await page.keyboard.press("Tab");
  assert.ok(await compareMode.evaluate((el) => el === document.activeElement));
  await page.keyboard.press("Tab");
  assert.ok(await restoreMode.evaluate((el) => el === document.activeElement));
  await page.keyboard.press("Enter");
  await restoreInput.waitFor();
  await page.getByText(/仅本机只读预检，当前不执行导入或覆盖/).waitFor();
  await checkResponsiveAndTargets(390, 844, "restore-empty-390");

  const baseline = await snapshot();
  assert.equal(baseline.pending, 0);

  // 2. Real older export vs rich current state
  await selectRestore(initialExport.path, () => restoreInput.press("Enter"));
  await restoreResult.waitFor();
  await restoreResult.getByText("仅本机只读预检，当前不执行导入或覆盖。").waitFor();
  await restoreResult.getByText(/修订号与导出时间仅作参考，无法证明备份最新或适合直接覆盖/).waitFor();
  await restoreResult.getByText(/若直接用旧备份覆盖恢复/).waitFor();
  assert.equal(await restoreResult.getByText(/本机尚有未同步操作/).count(), 0);
  await restoreResult.locator("strong", { hasText: "当前已归档改名词书" }).waitFor();
  await restoreResult.getByText("已归档", { exact: true }).first().waitFor();
  await restoreResult.locator("strong", { hasText: "每日目标" }).waitFor();
  await restoreResult.locator("strong", { hasText: "学习计划" }).waitFor();
  await restoreResult.locator("strong", { hasText: "听音默写开关" }).waitFor();

  // Keyboard navigation across filter buttons and section collapse controls
  const filterGroup = restoreResult.getByRole("group", { name: "预检分类筛选" });
  const filterAll = filterGroup.getByRole("button", { name: "全部", exact: true });
  const filterExport = filterGroup.getByRole("button", { name: "仅文件", exact: true });
  const filterConflicts = filterGroup.getByRole("button", { name: "双方差异", exact: true });
  const filterCurrent = filterGroup.getByRole("button", { name: "仅当前", exact: true });

  await filterAll.focus();
  await page.keyboard.press("Tab");
  assert.ok(await filterExport.evaluate((el) => el === document.activeElement));
  await page.keyboard.press("Enter");
  assert.equal(await restoreResult.getByRole("heading", { name: /1\) 仅导出文件中存在/ }).count(), 1);
  assert.equal(await restoreResult.getByRole("heading", { name: /2\) 双方共有但存在差异/ }).count(), 0);
  assert.equal(await restoreResult.getByRole("heading", { name: /3\) 仅当前在用进度或归档中存在/ }).count(), 0);

  await page.keyboard.press("Tab");
  assert.ok(await filterConflicts.evaluate((el) => el === document.activeElement));
  await page.keyboard.press("Enter");
  assert.equal(await restoreResult.getByRole("heading", { name: /2\) 双方共有但存在差异/ }).count(), 1);
  assert.equal(await restoreResult.getByRole("heading", { name: /3\) 仅当前在用进度或归档中存在/ }).count(), 0);

  await page.keyboard.press("Tab");
  assert.ok(await filterCurrent.evaluate((el) => el === document.activeElement));
  await page.keyboard.press("Enter");
  assert.equal(await restoreResult.getByRole("heading", { name: /3\) 仅当前在用进度或归档中存在/ }).count(), 1);
  assert.equal(await restoreResult.getByRole("heading", { name: /1\) 仅导出文件中存在/ }).count(), 0);

  // Collapse and expand section with keyboard
  const collapseCurrent = restoreResult.getByRole("button", { name: "折叠仅当前明细", exact: true });
  await collapseCurrent.focus();
  await page.keyboard.press("Enter");
  assert.equal(await restoreResult.getByRole("button", { name: "展开仅当前明细", exact: true }).getAttribute("aria-expanded"), "false");
  await page.keyboard.press("Enter");
  assert.equal(await collapseCurrent.getAttribute("aria-expanded"), "true");

  await filterAll.click();
  await checkResponsiveAndTargets(1280, 960, "restore-preview-1280");
  await checkResponsiveAndTargets(390, 844, "restore-preview-390", true);
  if (shots) {
    await restoreResult.getByRole("group", { name: "预检分类筛选" }).evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.screenshot({ path: join(shots, "restore-details-390.png"), animations: "disabled" });
  }
  await checkResponsiveAndTargets(320, 680, "restore-preview-320", true);

  // Verify zero server/export/queue/localStorage mutation
  assert.deepEqual(await snapshot(), baseline);
  console.log("PASS real older export vs current progress, 320/390/1280px zero overflow, >=44px touch targets, keyboard filter/collapse, zero state changes");

  // 3. Synthetic same-account payload with homograph ID, export-only archived book, >8 words pagination, legacy missing optional fields, and count warning
  const manyWords = Array.from({ length: 12 }, (_, idx) => ({
    word: idx === 0 ? "allocate" : `synth${String.fromCharCode(97 + idx)}`,
    meaning: `合成释义${idx + 1}`,
    context: `Sentence with ${idx === 0 ? "allocate" : `synth${String.fromCharCode(97 + idx)}`} inside.`,
    phonetic: "",
    partOfSpeech: "noun",
    explanation: "合成测试。",
    unit: "测试",
    prompt: "选出正确释义",
    choices: [`合成释义${idx + 1}`, "干扰甲", "干扰乙", "干扰丙"],
    answerIndex: 0,
  }));
  const exportOnlyBook = makeImportedBook("仅文件归档长词书", "测试夹具", manyWords, "2026-10-01T00:00:00.000Z");
  const synthetic = structuredClone(currentExport.copy);
  synthetic.revision = 999;
  synthetic.progress.customBooks.push(exportOnlyBook);
  synthetic.progress.bookMetadata[exportOnlyBook.id] = { archived: true, archivedAt: "2026-10-05T00:00:00.000Z" };
  for (const wid of exportOnlyBook.wordIds) {
    synthetic.progress.words[wid] = {
      attempts: 1,
      correct: 1,
      stage: 1,
      dueAt: "2026-10-10T00:00:00.000Z",
      lastAnsweredAt: "2026-10-06T00:00:00.000Z",
      mistaken: false,
    };
  }
  // Warning trigger & legacy missing optional fields
  synthetic.progress.words.allocate.correct = 99;
  delete synthetic.progress.studyPlan;
  delete synthetic.progress.spelling;
  delete synthetic.progress.wordCollection;

  await selectRestore(jsonFile(synthetic));
  await restoreResult.waitFor();
  await restoreResult.getByText(/建议切换“检查单份”核实/).waitFor();
  await restoreResult.locator("strong", { hasText: "仅文件归档长词书" }).waitFor();
  // Verify homograph wordId is rendered separately from built-in "allocate"
  await restoreResult.getByText(`ID: ${exportOnlyBook.wordIds[0]}`, { exact: true }).waitFor();
  const expandWordsBtn = restoreResult.getByRole("button", { name: /显示全部词条（展开其余 4 条）/ });
  await expandWordsBtn.click();
  await restoreResult.getByRole("button", { name: "收起至前 8 条" }).waitFor();

  // Re-select cancel clears previous result
  await selectRestore([], () => restoreInput.press("Enter"));
  assert.equal(await restoreResult.count(), 0);
  await selectRestore(jsonFile(synthetic));
  await restoreResult.waitFor();
  await clearRestore.press("Enter");
  assert.equal(await restoreResult.count(), 0);
  assert.deepEqual(await snapshot(), baseline);
  console.log("PASS homograph ID separation, export-only archived book, pagination expand/collapse, legacy missing fields, warning & cancel/clear");

  // 4. Offline pending queue alert + zero localStorage/queue mutation
  await other.goto("/study/retain");
  await other.locator(".answer-option:visible").first().waitFor();
  await other.locator(".sync-badge:visible").filter({ hasText: "已同步" }).waitFor();
  await context.setOffline(true);
  const uploadFailed = other.waitForEvent("requestfailed", (req) =>
    req.method() === "POST" && new URL(req.url()).pathname === "/api/progress");
  await other.locator(".answer-option:visible").first().click();
  await uploadFailed;
  await page.waitForFunction(() => !navigator.onLine && Object.keys(localStorage).some((k) => k.startsWith("lexi-pending-v1:")));
  const offlineBaseline = await snapshot();
  assert.equal(offlineBaseline.pending, 1);

  await selectRestore(initialExport.path);
  await restoreResult.waitFor();
  await restoreResult.getByRole("alert").filter({ hasText: "本机尚有未同步操作，请先联网同步归零后再评估差异" }).waitFor();
  await checkResponsiveAndTargets(390, 844, "restore-pending-390", true);
  assert.deepEqual(await snapshot(), offlineBaseline);

  await context.setOffline(false);
  await page.waitForFunction(() => !Object.keys(localStorage).some((k) => k.startsWith("lexi-pending-v1:")));
  assert.equal((await server()).revision, baseline.revision + 1);
  console.log("PASS offline pending queue alert, zero queue/localStorage mutation, reconnect sync", baseline.revision, "->", baseline.revision + 1);

  // 5. Clearing triggers: mode switch, pagehide, storage identity change, navigation back, logout, account switch, mismatch, session expiry + late reads
  // 5a. Mode switch clears restore result and cancels in-flight read
  await holdRestoreRead(initialExport.path);
  await singleMode.click();
  await releaseRestoreRead();
  await restoreMode.click();
  assert.equal(await restoreResult.count(), 0);

  // 5b. pagehide clears restore result
  await selectRestore(initialExport.path);
  await restoreResult.waitFor();
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })));
  await restoreInput.waitFor({ state: "hidden" });
  await restoreMode.click();
  assert.equal(await restoreResult.count(), 0);

  // 5c. storage identity key change clears restore result immediately
  await selectRestore(initialExport.path);
  await restoreResult.waitFor();
  await page.evaluate(() => window.dispatchEvent(new StorageEvent("storage", { key: "lexi-active-account-v1" })));
  assert.equal(await restoreResult.count(), 0);
  await singleMode.waitFor();
  await restoreMode.click();

  // 5d. Navigation away and back clears result
  await selectRestore(initialExport.path);
  await restoreResult.waitFor();
  await page.getByRole("link", { name: "返回账号页" }).click();
  await checkLink(page).waitFor();
  await page.goBack();
  await page.waitForURL("**/account/check-export");
  await singleMode.waitFor();
  assert.equal(await restoreResult.count(), 0);

  // 5e. Cross-tab sign-out & account switch + cross-account interception
  await restoreMode.click();
  await selectRestore(initialExport.path);
  await restoreResult.waitFor();

  await other.goto("/account");
  await button("退出登录", other).click();
  await alertWith("请先登录账号");
  assert.equal(await restoreResult.count(), 0);

  await signIn(other, second, true);
  await restoreMode.waitFor();
  const secondExport = await download(other);
  const secondBaseline = await snapshot();

  await restoreMode.click();
  // Cross-account file must be rejected with zero leaked data
  await selectRestore(initialExport.path);
  await alertWith("此文件不属于当前登录账号");
  assert.equal(await restoreResult.count(), 0);
  assert.equal(await main.locator("time, dd").count(), 0);
  const onlineNotice = button("知道了");
  if (await onlineNotice.isVisible()) await onlineNotice.click();
  await checkResponsiveAndTargets(390, 844, "restore-mismatch-390");

  // Same-account file works after mismatch
  await selectRestore(secondExport.path);
  await restoreResult.waitFor();
  assert.deepEqual(await snapshot(), secondBaseline);

  // Real session revocation during in-flight read
  await holdRestoreRead(secondExport.path);
  const delRes = await context.request.delete("/api/account", { data: {}, headers: { Origin: origin.origin } });
  assert.equal(delRes.status(), 200);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await alertWith("登录已过期");
  await releaseRestoreRead();
  assert.equal(await restoreResult.count(), 0);
  assert.equal(await restoreMode.count(), 0);

  assert.equal(downloads, 3);
  assert.equal(leaks, 0);
  assert.equal(errors, 0);
  console.log("PASS all clearing triggers, cross-account interception, session revocation, late read discard, zero leaks/errors", browser.version());
} finally {
  await other.close().catch(() => {});
  await context.close();
  await browser.close();
}
