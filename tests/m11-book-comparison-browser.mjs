import assert from "node:assert/strict";
import { cet4, cet6, formattedCount } from "./fixtures/deck-counts.mjs";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_APP_ORIGIN);
const live = origin.origin === "https://cizhou-ag3.pages.dev" && process.env.LEXI_PUBLIC_READONLY === "1";
assert.ok(live || origin.hostname === "127.0.0.1");
const shots = process.env.LEXI_SHOTS_DIR;
const browser = await chromium.launch({ executablePath:process.env.LEXI_PWA_CHROME, headless:true });
try {
  const ctx = await browser.newContext({ baseURL:origin.origin, viewport:{width:1280,height:940}, serviceWorkers:"block" });
  ctx.setDefaultTimeout(live ? 43000 : 12000);
  const page = await ctx.newPage();
  const errors = [], books = new Set();
  let membershipCalls = 0, offline = true;
  page.on("pageerror", e => errors.push(e.message.slice(0,160)));
  await page.route("**/*", route => {
    const request = route.request();
    const u = new URL(request.url());
    if (!["GET","HEAD"].includes(request.method()) || u.origin !== origin.origin) {
      errors.push(request.method() + " " + u.pathname);
      return route.abort();
    }
    if (/^\/(?:study-v1\/)?catalog\/books\//.test(u.pathname)) books.add(u.pathname);
    if (u.pathname === "/catalog/membership.json") {
      membershipCalls++;
      if (offline) return route.fulfill({ status:503,body:"" });
    }
    return route.continue();
  });
  const shot = async name => {
    if (!shots) return;
    mkdirSync(shots, { recursive:true });
    await page.screenshot({path:join(shots,name+".png"),animations:"disabled"});
  };
  const fit = async (width,height) => {
    await page.setViewportSize({width,height});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  };
  const go = path => page.goto(path, {waitUntil:"domcontentloaded"});
  const action = name => page.getByRole("button", {name, exact:typeof name === "string"});
  const read = () => page.evaluate(() => localStorage.getItem("lexi-study-progress-v2"));
  const panel = page.getByRole("region", {name:"对比词书"});
  const target = page.getByRole("combobox", {name:"目标词书"});
  const source = page.getByRole("combobox", {name:"参照词书"});
  const card = page.locator(".library-card").filter({hasText:"大学英语六级"});
  const list = panel.getByRole("group",{name:"未学独有词"}).getByRole("link");
  await go("/wordbooks");
  await card.getByText(/已学 0/).waitFor();
  await action("重新加载跨书进度").waitFor();
  assert.equal(membershipCalls, 1, "automatic filtering reads the shared membership index once");
  await page.evaluate(() => {
    const answer = {attempts:1,correct:1,stage:1,dueAt:"2026-10-02T12:00:00Z",lastAnsweredAt:"2026-10-01T12:00:00Z",mistaken:false};
    localStorage.setItem("lexi-study-progress-v2", JSON.stringify({version:2,dailyGoal:15,activeWordbook:"official-cet4",
      words:{"dict-available":answer,"dict-environmental":answer},activity:{}}));
  });
  const original = await read();
  await page.reload({waitUntil:"domcontentloaded"});
  await action("重新加载跨书进度").waitFor().catch(async error => {
    console.log("Cold visit:", {membershipCalls, books:[...books], errors, card:await card.textContent()});
    throw error;
  });
  await card.getByText(/进度待加载/).waitFor();
  const beforeRetry = membershipCalls;
  offline = false;
  await action("重新加载跨书进度").click();
  // environmental remains in CET-6, available is automatically skipped.
  await card.getByText(/已学 1 ·/).waitFor();
  await card.getByText(`${formattedCount(cet6)} 词`, {exact:true}).waitFor();
  await page.locator(".library-card").filter({hasText:"中考核心词"}).getByText(/已学 1 ·/).waitFor();
  assert.equal(membershipCalls,beforeRetry+1);
  await action(/^对比词书/).click();
  await panel.getByText("3,450",{exact:true}).waitFor();
  assert.equal(await source.inputValue(),"official-cet4");
  assert.equal(await target.inputValue(),"official-cet6");
  await panel.getByText("1,956",{exact:true}).waitFor();
  await panel.getByText("5,404",{exact:true}).waitFor();
  assert.match(await panel.innerText(),/3,449 个两书共有，1,955 个只在目标书里/);
  const pace = panel.getByRole("spinbutton");
  await pace.fill("0");
  await panel.getByText(/请输入 1 至 100/).waitFor();
  await pace.fill("20");
  await panel.getByText(/约 271 天/).waitFor();
  assert.equal(await list.count(),6);
  assert.equal(await list.first().getAttribute("href"),"/words/dict-sector?from=official-cet6");
  const first = await list.allTextContents();
  await action("换一组").click();
  assert.ok((await list.allTextContents()).every(t=>!first.includes(t)));
  await panel.evaluate(el => el.scrollIntoView({block:"center"}));
  await shot("book-comparison");
  await action("交换两本词书").click();
  await panel.getByText("396",{exact:true}).waitFor();
  await target.selectOption("official-ielts");
  await source.selectOption("official-ielts");
  assert.equal(await target.inputValue(),"official-cet6");
  assert.equal(await source.inputValue(),"official-ielts");
  await action("切换深浅色主题").click();
  await fit(390,844);
  await panel.evaluate(el => el.scrollIntoView({block:"start"}));
  await shot("book-comparison-phone");
  await fit(320,620);
  assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await action("交换两本词书").click();
  await panel.getByText(/雅思共 5,040 词/).waitFor();
  assert.equal(await read(), original);
  assert.deepEqual([...books],[], "the comparison and shelf must not load any full books");
  await go("/app");
  await page.getByText(`0 / ${formattedCount(cet4)} 词`,{exact:true}).waitFor();
  await go("/stats");
  const six = page.getByRole("region", {name:"大学英语六级",exact:true});
  await six.getByText(`已学 1 / ${cet6}`).waitFor();
  await six.getByRole("button",{name:/掌握度明细/}).click();
  await six.getByRole("tab",{name:new RegExp(`未学.*${cet6 - 1}`)}).click();
  await six.getByRole("tabpanel").getByRole("link").first().waitFor();
  await fit(1280,880);
  await go("/wordbooks/official-cet6");
  await page.getByText("5,406 词配例句",{exact:true}).waitFor();
  await page.route("**/catalog/books/official-ky.json", r=>r.fulfill({status:503,body:""}),{times:1});
  await go("/wordbooks/official-ky");
  await action("重试加载词书").click();
  await page.locator(".detail-word").first().waitFor();
  assert.equal(await read(), original);
  assert.deepEqual(errors,[]);
  console.log("PASS book comparison, progress across cold visits, recovery, shared IDs, estimates, samples, 320/390/1280 and unchanged guest record");
} finally {
  await browser.close();
}
