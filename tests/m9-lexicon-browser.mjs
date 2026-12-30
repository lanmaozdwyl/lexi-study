// Disposable browser profiles only. Faults are injected on public static files.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const {chromium} = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_APP_ORIGIN);
const live = origin.origin === "https://cizhou-ag3.pages.dev" && process.env.LEXI_PUBLIC_READONLY === "1";
assert.ok(origin.hostname === "127.0.0.1" || live);
const browser = await chromium.launch({ headless: true, executablePath: process.env.LEXI_PWA_CHROME });
try {
  const ctx = await browser.newContext({baseURL: origin.origin, viewport: { width: 1280, height: 820 }, serviceWorkers: "block"});
  ctx.setDefaultTimeout(live ? 42000 : 12000);
  const page = await ctx.newPage();
  const exceptions = [];
  const changes = [];
  page.on("pageerror", err => exceptions.push(err.message.slice(0, 140)));
  page.on("request", request => {
    if (request.method() !== "GET" && request.method() !== "HEAD") changes.push(new URL(request.url()).pathname);
  });
  const button = name => page.getByRole("button", { name, exact:true });
  const noOverflow = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

  let unblock;
  const hold = new Promise(resolve => { unblock = resolve; });
  await page.route("**/catalog/books/official-cet4.json", async route => {
    await hold;
    await route.continue();
  });
  await page.goto("/app", {waitUntil:"domcontentloaded"});
  await page.locator(".dashboard-page a.button-primary").waitFor();
  assert.equal(await page.locator(".dashboard-page a.button-primary").getAttribute("href"), "/study");

  // Keep the book pending until the manual retry succeeds. A late catalog
  // update can otherwise refresh search just as the retry button is tapped.
  let lookupAttempts = 0, disconnected = true;
  await page.route("**/dict/en/r.json", route => {
    lookupAttempts++;
    return disconnected ? route.abort() : route.continue();
  });
  const search = page.getByRole("searchbox", {name:"搜索词汇"});
  await search.fill("resilient");
  await button("重试查词").waitFor();
  const failedAttempts = lookupAttempts;
  assert.ok(failedAttempts > 0);
  disconnected = false;
  await button("重试查词").click();
  const match = page.getByRole("option").filter({hasText:"resilient"}).first();
  await match.waitFor();
  assert.ok(lookupAttempts > failedAttempts);
  const delayedBook = page.waitForResponse("**/catalog/books/official-cet4.json");
  unblock();
  assert.ok((await delayedBook).ok());
  await match.waitFor();
  await search.press("Escape");

  await page.goto("/wordbooks/import?mode=text", {waitUntil:"domcontentloaded"});
  await page.setViewportSize({width:320,height:690});
  const paste = page.getByLabel("粘贴英文文章或单词列表");
  await paste.waitFor();
  let release;
  const pending = new Promise(resolve => {release=resolve;});
  await page.route("**/dict/en/a.json",async route=>{await pending;await route.continue();});
  await button("填入外刊段落示例").click();
  await button("智能识别词条").click();
  await page.getByRole("progressbar", {name:"词条识别进度"}).waitFor();
  await noOverflow();
  await button("取消识别").click();
  assert.match(await paste.inputValue(), /Modern cities/);
  await button("填入纯词单示例").click();
  release();
  let failedDetail = false;
  await page.route("**/dict/entries/*.json", route=>{
    if (!failedDetail) { failedDetail=true; return route.abort(); }
    return route.continue();
  });
  const source = await paste.inputValue();
  await button("智能识别词条").click();
  await page.getByText(/词典未能加载完整/).waitFor();
  assert.equal(await paste.inputValue(),source);
  await button("智能识别词条").click();
  await page.getByText(/识别到 8 个词条/).waitFor();
  await noOverflow();
  await paste.fill("science\nreport\nresearch\nsystem");
  assert.equal(await page.getByText(/识别到 8 个词条/).count(),0);
  await button("智能识别词条").click();
  await page.getByText(/识别到 4 个词条/).waitFor();
  await page.getByLabel("跳过已学单词").uncheck();
  assert.equal(await page.getByText(/识别到 4 个词条/).count(),0);
  await button("填入外刊段落示例").click();
  await button("智能识别词条").click();
  await button("填入纯词单示例").click();
  assert.ok(await button("智能识别词条").isEnabled());
  assert.equal(await page.getByRole("progressbar").count(),0);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("lexi-study-progress-v2") || "{}").customBooks?.length ?? 0), 0);
  assert.deepEqual(exceptions,[]);
  assert.deepEqual(changes,[]);
  console.log("PASS cold start, network retry, cancel, invalidation, 320px, no saved book and no writes");
} finally {
  await browser.close();
}
