// Production, disposable loopback build only. See docs/mobile-acceptance.md.
// Browser dimensions, touch, text size and insets are simulations, not a phone.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const base = new URL(process.env.LEXI_PWA_ORIGIN);
assert.equal(base.hostname, "127.0.0.1");
assert.ok(base.port && !["3000", "3404", "3847", "41932", "41941", "41945"].includes(base.port));
assert.equal(base.origin, process.env.LEXI_APP_ORIGIN);
assert.match(process.env.LEXI_DATA_DIR, /^\/tmp\/lexi-/);
const output = process.env.LEXI_TEST_OUTPUT;
if (output) await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const context = await browser.newContext({
  baseURL: base.origin, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
});
context.setDefaultTimeout(8000);
const errors = [];
context.on("page", (tab) => tab.on("pageerror", (error) => errors.push(error.message)));
const username = "mobile_" + randomUUID().slice(0, 8);
const password = randomUUID();
const word = "a".repeat(80);
const sentence = word + " " + "b".repeat(418) + ".";
const name = "私有词书" + "x".repeat(36);
const csv = [
  "word,meaning,context,distractor1,distractor2,distractor3",
  [word, "长".repeat(100), sentence, "测试二", "测试三", "测试四"].join(","),
  "trail,小路,The narrow trail leads to the beach.,椅子,外套,糖",
  "agenda,议程,We agreed on the meeting agenda.,绿茶,麋鹿,茶杯",
].join("\n");

let page = await context.newPage();
const button = (label, tab = page) => tab.getByRole("button", { name: label, exact: true });
const panel = () => page.locator('section[aria-label="离线学习"]');
const selector = () => page.getByLabel("离线词书", { exact: true });
const pending = () => page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("lexi-pending-v1:")).sort());
const progress = () => page.evaluate(async () => (await fetch("/api/progress", { cache: "no-store" })).json());
const shot = async (label, tab = page) => {
  if (!output) return;
  // Wait for Chrome to repaint after orientation and text-size changes.
  await tab.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await tab.screenshot({ path: join(output, "mobile-" + label + ".png") });
};
async function until(check, description) {
  for (let attempt = 0; attempt < 160; attempt++) {
    if (await check()) return;
    await pause(50);
  }
  assert.fail(description);
}
async function authenticate(action, user) {
  await page.goto("/account");
  if (action === "login") await button("已有账号").tap();
  else await page.getByLabel("学习昵称").fill("离线临时验收");
  await page.getByRole("textbox", { name: "用户名", exact: true }).fill(user);
  await page.getByLabel("密码", { exact: true }).fill(password);
  await button(action === "login" ? "登录并同步" : "创建账号并开始同步").tap();
  await button("退出登录").waitFor();
}
async function resize(width, height, rootSize = 16) {
  await page.setViewportSize({ width, height });
  await page.evaluate((px) => { document.documentElement.style.fontSize = px + "px"; }, rootSize);
  assert.equal(await page.evaluate(() => innerWidth), width, "Mobile layout widened the viewport");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  const issues = await page.evaluate(() => {
    const elements = document.querySelectorAll(
      'section[aria-label="离线学习"] :is(select,button,a), aside[aria-label*="网络"] :is(a,button), main:has(#practice) :is(a,button)',
    );
    return [...elements].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.height && (r.height < 44 || r.width < 44 || r.right > innerWidth + 1 || r.left < -1);
    }).map((el) => el.outerHTML.slice(0, 100));
  });
  assert.deepEqual(issues, [], "Touch targets are clipped or too small");
}
async function center(target) {
  assert.equal(await target.evaluate((el) => {
    el.scrollIntoView({ block: "center" });
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }), true, "Control is obscured");
}
async function deny(method, prefix, reason) {
  await page.evaluate(({ method, prefix, reason }) => {
    const original = Storage.prototype[method];
    window.restoreStorage = () => { Storage.prototype[method] = original; };
    Storage.prototype[method] = function (key, ...args) {
      if (key.startsWith(prefix)) throw new DOMException("simulated failure", reason);
      return original.call(this, key, ...args);
    };
  }, { method, prefix, reason });
}
const restore = () => page.evaluate(() => window.restoreStorage());
const repeatOnline = (tab) => tab.evaluate(() => {
  for (let i = 0; i < 4; i++) window.dispatchEvent(new Event("online"));
});

try {
  await authenticate("signup", username);
  // Seed boundary-length content on desktop. The shared CSV preview is outside
  // the offline surface and can expand the mobile layout for unbroken text.
  await page.goto("/wordbooks/import");
  await page.getByLabel("选择 CSV 或 TSV 词表").setInputFiles({ name: "mobile.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await page.getByLabel("词书名称").fill(name);
  await page.getByLabel("内容来源").fill("测试生成的边界数据");
  console.log("Shared CSV preview at 390px", await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth]));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole("checkbox").focus();
  await page.keyboard.press("Space");
  assert.ok(await page.getByRole("checkbox").isChecked());
  await button("生成词书并设为当前").press("Enter");
  await page.getByText("已加入我的词书").waitFor();
  await until(async () => !(await pending()).length, "Import still pending");
  const initial = await progress();
  const book = initial.progress.customBooks[0];
  assert.equal(book.name, name);
  assert.equal(book.words[0].context.length, 500);
  const key = "lexi-offline-book-v1:" + initial.account.id + ":" + book.id;
  const copy = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/account");
  await selector().waitFor();
  assert.equal(await selector().inputValue(), book.id);
  await deny("setItem", "lexi-offline-book-v1:", "SecurityError");
  await button("准备离线学习").tap();
  await panel().getByText(/存储失败/).waitFor();
  assert.equal(await copy(), null);
  await restore();
  // Hold the catalog response to prove no false success while downloading.
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  await page.route("**/api/account", async (route) => { await held; await route.continue(); }, { times: 1 });
  try {
    await button("准备离线学习").tap();
    await button("正在下载词书…").waitFor();
    assert.equal(await copy(), null);
    assert.equal(await selector().isDisabled(), true);
  } finally { release(); }
  await button("移除离线副本").waitFor();
  assert.equal((await copy()).words.length, 3);
  // These two official packs share words. Check the actual saved IDs,
  // independently of the counts reported by the two user interfaces.
  const distinct = new Set(book.wordIds);
  for (const id of ["official-zk", "official-gk"]) {
    await selector().selectOption(id);
    await button("准备离线学习").tap();
    await button("移除离线副本").waitFor();
    const ids = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).words.map(w => w.id),
      "lexi-offline-book-v1:" + initial.account.id + ":" + id);
    assert.equal(new Set(ids).size, 100);
    for (const wordId of ids) distinct.add(wordId);
  }
  const preparedWordCount = distinct.size;
  assert.ok(preparedWordCount > 100 && preparedWordCount < 203, "Expected overlapping official copies");
  await panel().getByText(`已准备 3 本 · 离线可练 ${preparedWordCount} 词`, { exact: true }).waitFor();
  assert.equal(await panel().getByRole("link", { name: /打开离线练习/ }).count(), 3);
  for (const [width, height, font] of [[320, 620, 16], [390, 844, 16], [320, 640, 24], [1280, 900, 16]]) {
    await resize(width, height, font);
    await center(selector());
    await shot("books-" + width + "-" + font);
  }
  await resize(740, 320);
  await context.setOffline(true);
  await page.getByText("当前处于离线状态", { exact: true }).waitFor();
  await center(button("移除离线副本"));
  await shot("landscape");
  page.once("dialog", (dialog) => dialog.dismiss());
  await button("移除离线副本").tap();
  assert.equal(await panel().locator("li").count(), 3);
  await page.close();
  console.log(`PASS denied preparation, held download, 3 copies / ${preparedWordCount} distinct IDs, 320/390/740/1280, 150% text, unobstructed touch`);

  page = await context.newPage();
  await page.goto("/app");
  await page.getByText(new RegExp(`可练 3 本 · ${preparedWordCount} 词`)).waitFor();
  await resize(320, 620);
  await shot("list");
  const row = () => page.locator(".row").filter({ hasText: name });
  await row().getByRole("button", { name: "开始练习" }).tap();
  assert.equal(await page.locator("h3").innerText(), word);
  assert.equal(await page.locator("blockquote").innerText(), sentence);
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { bottom: 34, left: 16, right: 16 } });
  assert.ok(await page.locator("main").evaluate((el) => parseInt(getComputedStyle(el).paddingBottom) >= 54));
  for (const [width, height, font] of [[320, 640, 24], [844, 390, 16], [1280, 900, 16], [390, 844, 16]]) {
    await resize(width, height, font);
    await page.locator("h3").evaluate((el) => el.scrollIntoView({ block: "start" }));
    await shot("long-" + width);
    await center(page.locator(".choice").last());
  }
  await cdp.detach();
  await context.setOffline(true);
  await deny("setItem", "lexi-pending-v1:", "QuotaExceededError");
  await page.locator(".choice").first().tap();
  await page.getByText(/本题未保存/).waitFor();
  assert.equal(await page.locator(".choice:disabled").count(), 0);
  assert.equal((await pending()).length, 0);
  assert.equal((await copy()).words[0].pick, null);
  await shot("quota");
  await restore();
  await page.keyboard.press("Control+1");
  assert.equal((await pending()).length, 0);
  await page.keyboard.press("2");
  await page.locator(".feedback:focus").waitFor();
  await shot("answer");
  await page.keyboard.press("3");
  assert.equal((await pending()).length, 1);
  assert.equal(await page.locator(".choice:disabled").count(), 4);
  await page.keyboard.press("Enter");
  await page.locator("h3:focus").waitFor();
  assert.equal(await page.locator("h3").innerText(), "trail");
  await page.reload();
  await page.getByRole("heading", { name: "trail", exact: true }).waitFor();
  const original = await pending();
  await deny("getItem", "lexi-active-account-v1", "SecurityError");
  await page.evaluate(() => window.dispatchEvent(new Event("storage")));
  await page.getByText("离线内容暂时不可用").waitFor();
  assert.equal(await page.locator(".choice").count(), 0);
  console.log("Storage denial network state", await page.evaluate(() => [navigator.onLine, document.querySelector("#status").innerText]));
  assert.equal(await page.locator("#status").innerText(), "离线");
  await restore();
  await button("重新检查存储").tap();
  assert.deepEqual(await pending(), original);
  await deny("setItem", "lexi-offline-book-v1:", "QuotaExceededError");
  await page.locator(".choice").first().tap();
  await page.getByText(/练习位置未保存/).waitFor();
  assert.equal((await pending()).length, 2);
  assert.equal((await copy()).words[1].pick, null);
  await restore();
  await page.reload();
  await page.getByRole("heading", { name: "agenda", exact: true }).waitFor();
  await page.getByText(/其中有 2 条答案/).waitFor();
  await shot("resume");
  console.log("PASS cold reopen, 80-letter word / 500-character sentence, simulated insets, keyboard focus, rejected storage, position-only write failure and reload");

  const peer = await context.newPage();
  await peer.goto("/study");
  await peer.locator(".row").filter({ hasText: name }).getByRole("button", { name: "继续练习" }).tap();
  await peer.getByRole("heading", { name: "agenda", exact: true }).waitFor();
  const batches = [];
  context.on("request", (req) => {
    if (req.method() === "POST" && req.url() === base.origin + "/api/progress") batches.push(req.postDataJSON().operations.map((op) => op.id));
  });
  const expected = (await pending()).map((item) => item.split(":").at(-1)).sort();
  let reply;
  const hold = new Promise((resolve) => { reply = resolve; });
  let received = false;
  await context.route("**/api/progress", async (route) => {
    const response = await route.fetch();
    received = true;
    await hold;
    await route.fulfill({ response });
  }, { times: 1 });
  try {
    await context.setOffline(false);
    await until(() => received, "No progress request");
    await Promise.all([repeatOnline(page), repeatOnline(peer)]);
    for (const tab of [page, peer]) {
      assert.match(await tab.locator("#status").innerText(), /2 条待同步/);
      assert.doesNotMatch(await tab.locator("#connection").innerText(), /已同步/);
    }
    assert.equal((await pending()).length, 2);
    assert.notEqual((await copy()).words[1].pick, null, "Position must be repaired before acknowledgement");
    await shot("waiting");
  } finally { reply(); }
  await until(async () => !(await pending()).length, "Outbox did not drain");
  await page.getByText(/答题记录已同步/).waitFor();
  await peer.getByText(/答题记录已同步/).waitFor();
  await Promise.all([repeatOnline(page), repeatOnline(peer)]);
  await page.getByText(/答题记录已同步/).waitFor();
  await peer.getByText(/答题记录已同步/).waitFor();
  const after = await progress();
  assert.equal(after.revision, initial.revision + 2);
  for (const id of book.wordIds.slice(0, 2)) assert.equal(after.progress.words[id].attempts, 1);
  assert.equal(batches.length, 1);
  assert.deepEqual(batches[0].sort(), expected);
  await shot("confirmed");
  console.log("PASS two tabs, delayed acknowledgement, repeated online events, two original IDs, one POST, one attempt each");

  // Keep a third answer pending while online. An invalid receipt must not look like success.
  await peer.close();
  await page.route("**/api/progress", async (route) => {
    const response = await route.fetch();
    const payload = await response.json();
    await route.fulfill({ response, json: { ...payload, acknowledged: [] } });
  }, { times: 1 });
  await page.locator(".choice").last().tap();
  await page.getByText(/同步未完成/).waitFor();
  assert.equal((await pending()).length, 1);
  await shot("unconfirmed");
  await button("重新同步").tap();
  await page.getByText(/答题记录已同步/).waitFor();
  assert.equal((await pending()).length, 0);
  assert.equal((await progress()).revision, initial.revision + 3);
  assert.deepEqual(batches[1], batches[2]);
  assert.equal((await progress()).progress.words[book.wordIds[2]].attempts, 1);
  await button("查看本轮结果").tap();
  await page.getByText(/本轮完成 · 共 3 题/).waitFor();
  await button("再练一轮").tap();
  assert.equal((await copy()).words.every((item) => item.pick === null), true);
  await context.setOffline(true);
  await page.locator(".choice").first().tap();
  assert.equal((await pending()).length, 1);
  const previous = await copy();
  const outbox = await pending();
  // Expire the disposable session without clearing the local queue or changing schemas.
  await context.route("**/api/account", (route) => route.abort());
  await context.setOffline(false);
  await page.getByText(/同步未完成/).waitFor();
  await context.unroute("**/api/account");
  assert.equal((await context.request.delete("/api/account", { headers: { Origin: base.origin }, data: {} })).status(), 200);
  await button("重新同步").tap();
  await page.getByText("学习空间已变化").waitFor();
  assert.equal(await page.locator(".choice").count(), 0);
  assert.deepEqual(await pending(), outbox);
  assert.deepEqual(await copy(), previous);
  const old = page;
  page = await context.newPage();
  await authenticate("login", username);
  await until(async () => !(await pending()).length, "Original account not restored");
  assert.equal((await progress()).progress.words[book.wordIds[0]].attempts, 2);
  await button("退出登录").tap();
  await page.getByText(/已退出账号/).waitFor();
  await old.getByText("学习空间已变化").waitFor();
  await authenticate("signup", "new_" + randomUUID().slice(0, 8));
  assert.deepEqual((await progress()).progress.words, {});
  await page.goto("/account");
  await panel().getByText("已准备 0 本 · 离线可练 0 词").waitFor();
  assert.equal(await panel().getByText(name).count(), 0);
  assert.equal(await old.locator(".choice").count(), 0);
  assert.deepEqual(await copy(), previous);
  await context.setOffline(true);
  await page.goto("/study");
  await page.getByText("还没有准备词书").waitFor();
  assert.equal(await page.getByText(name).count(), 0);
  // Reopen in a new tab while still offline. Check the same empty state
  // without relying on the previous document or its in-memory account.
  await page.close();
  page = await context.newPage();
  await page.goto("/study");
  await page.getByRole("heading", { name: "还没有准备词书" }).waitFor();
  assert.equal(await page.evaluate(() => navigator.onLine), false);
  assert.equal(await page.locator("#status").innerText(), "离线 · 0 条待同步");
  assert.equal(await page.getByText(name).count(), 0);
  const instructions = await page.locator("#practice").innerText();
  assert.match(instructions, /我的词书.*离线包管理.*账号页.*离线学习.*准备离线学习/);
  assert.match(instructions, /已打开的练习可以继续作答，请留意原页面的暂存提示/);
  console.log("PASS switched account cold reopen, browser offline, empty library, new preparation path and open practice reminder");
  await shot("switched");
  await context.setOffline(false);
  await page.goto("/account");
  await button("退出登录").tap();
  await page.getByText(/已退出账号/).waitFor();
  await authenticate("login", username);
  await page.goto("/account");
  await panel().getByText(new RegExp(`已准备 3 本 · 离线可练 ${preparedWordCount} 词`)).waitFor();
  await panel().getByRole("link", { name: "打开离线练习 · " + name }).tap();
  await page.getByRole("heading", { name: "trail", exact: true }).waitFor();
  assert.deepEqual(await copy(), previous);
  console.log("PASS unconfirmed reply / retry, round restart, expired login, logout, account switch and exact original snapshot restored", browser.version());
  const accountTab = await context.newPage();
  await accountTab.goto("/account");
  await accountTab.getByText(new RegExp(`已准备 3 本 · 离线可练 ${preparedWordCount} 词`)).waitFor();
  const library = await context.newPage();
  await library.goto("/wordbooks");
  await context.setOffline(true);
  await library.locator(".library-card").filter({ hasText: "雅思核心词汇" }).getByRole("button", { name: "设为当前词书" }).tap();
  await page.getByText(/其中有 0 条答案/).waitFor();
  await page.locator(".choice").first().tap();
  await page.getByText(/其中有 1 条答案/).waitFor();
  await accountTab.getByText(/本机 2 条待同步（答案 1 条）/).waitFor();
  await shot("mixed");
  assert.equal((await pending()).length, 2);
  await context.setOffline(false);
  await until(async () => !(await pending()).length, "Mixed queue did not drain");
  await page.getByText(/答题记录已同步/).waitFor();
  const mixed = await progress();
  assert.equal(mixed.progress.activeWordbook, "official-ielts");
  assert.equal(mixed.progress.words[book.wordIds[1]].attempts, 2);
  await context.setOffline(true);
  await library.locator(".library-card").filter({ hasText: "大学英语四级" }).getByRole("button", { name: "设为当前词书" }).tap();
  await page.getByText(/其中有 0 条答案/).waitFor();
  await context.setOffline(false);
  await until(async () => !(await pending()).length, "Preference still pending");
  await page.getByText(/本机暂无待同步记录/).waitFor();
  assert.doesNotMatch(await page.locator("#connection").innerText(), /答题记录已同步/);
  assert.equal((await progress()).progress.activeWordbook, "official-cet4");
  await accountTab.close();
  await library.close();
  assert.deepEqual(errors, []);
  console.log("PASS mixed preference and answer count in library and offline round");
} catch (error) {
  console.error("Page errors", errors, "path", new URL(page.url()).pathname);
  console.error((await page.locator('#status, #connection, #warning, #practice, section[aria-label="离线学习"], .auth-error').allInnerTexts()).join("\n").slice(0, 720));
  await shot("failure");
  throw error;
} finally {
  await context.close();
  await browser.close();
}
