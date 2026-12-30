import assert from "node:assert/strict";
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
  const ctx = await browser.newContext({baseURL:origin.origin, viewport:{width:1280,height:930}, serviceWorkers:"block"});
  ctx.setDefaultTimeout(live ? 70000 : 9000);
  const page = await ctx.newPage();
  const errors = [], loads = [];
  const trace = (req, status) => {
    const path = new URL(req.url()).pathname.replace(/^\/study-v1\//, "/");
    if (path.startsWith("/catalog/")) loads.push([path, status, Math.round(req.timing().responseEnd)]);
  };
  page.on("requestfinished", req => trace(req, "loaded"));
  page.on("requestfailed", req => trace(req, req.failure()?.errorText));
  page.on("response", res => { if (res.status() >= 400) trace(res.request(),res.status()); });
  const loaded = async locator => {
    try { await locator.waitFor(); }
    catch(error) {
      console.error("Book loading", loads.slice(-10), errors, await page.locator(".empty-state, #compare [role=status]").allTextContents());
      throw error;
    }
  };
  page.on("pageerror", e => errors.push(e.message.slice(0,160)));
  // Playwright routing turns off the browser's HTTP cache. Enable interception
  // only for the final deliberately failed request, after the normal journey.
  page.on("request", req => {
    const url = new URL(req.url());
    if (!["GET","HEAD"].includes(req.method()) || url.origin !== origin.origin) {
      errors.push(req.method() + " " + url.pathname);
    }
  });
  const shot = async name => {
    if (!shots) return;
    mkdirSync(shots,{recursive:true});
    await page.screenshot({path:join(shots,name+".png"), animations:"disabled"});
  };
  const go = path => page.goto(path,{waitUntil:"domcontentloaded"});
  const action = name => page.getByRole("button",{name,exact:typeof name==="string"});
  const link = name => page.getByRole("link",{name,exact:typeof name==="string"});
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem("lexi-study-progress-v2")));
  const card = word => page.getByRole("region",{name:"练习 "+word,exact:true});
  const fit = async (width,height) => {
    await page.setViewportSize({width,height});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  };
  const reset = n => page.evaluate(limit => {
    localStorage.setItem("lexi-study-progress-v2", JSON.stringify({version:2,dailyGoal:15,activeWordbook:"official-ielts",
      words:{},activity:{},studyPlan:{newLimit:limit,reviewLimit:null,order:"review-first",strategy:"due",updatedAt:new Date().toISOString()}}));
    window.dispatchEvent(new Event("lexi-progress-change"));
  },n);
  const answer = async(word,gloss,wrong=false) => {
    const current = card(word);
    await current.waitFor();
    const options = current.locator(".answer-option");
    await (wrong ? options.filter({hasNotText:gloss}) : options.filter({hasText:gloss})).first().click();
    await current.locator(wrong ? ".feedback-review" : ".feedback-good").waitFor();
    assert.equal(await current.locator(".answer-correct").count(),1);
  };
  const skip = action("跳过本词巩固");
  let followups = 0;
  async function skipFollowupsUntil(target) {
    for (;;) {
      await target.or(skip).first().waitFor();
      if (await target.isVisible()) return;
      const before = await read();
      await skip.click();
      assert.deepEqual(await read(), before, "in-session practice must not consume another answer");
      assert.ok(++followups <= 6);
    }
  }
  const route = "/study?mode=difference&from=official-cet4&to=official-cet6";
  await go("/wordbooks");
  await action(/^对比词书/).waitFor();
  await reset(6);
  await go("/wordbooks?from=official-cet4&to=official-cet6#compare");
  const start = link("只练独有新词 · 5 词");
  await loaded(start);
  assert.equal(await start.getAttribute("href"),route);
  const empty = await read();
  await shot("difference-launch");
  await start.click();
  await loaded(card("environmental"));
  assert.ok(!loads.some(([path]) => path.startsWith("/catalog/books/") && path !== "/catalog/books/official-cet6.json"),
    "only the target book is needed");
  assert.equal(await page.locator(".session-label").innerText().then(s=>s.includes("四级 → 六级")),true);
  assert.deepEqual(await read(),empty);
  await fit(320,670);
  await shot("difference-mobile");
  await answer("environmental",/环境/,true);
  await action("下一题").click();
  await card("sector").waitFor();
  assert.ok(await card("sector").evaluate(el => el.getBoundingClientRect().top >= 56 && el.getBoundingClientRect().top < 170));
  await answer("sector",/扇形|部门/);
  await action("下一题").click();
  await fit(390,844);
  await answer("studio",/单间公寓/);
  await action("下一题").click();
  await card("environmental").waitFor();
  await page.locator(".study-progress-row").getByText("本轮重测", { exact: true }).waitFor();
  await answer("environmental",/环境/);
  await page.getByText("重测已完成",{exact:true}).waitFor();
  await action("下一题").click();
  await answer("bid",/出价/);
  await action("下一题").click();
  await skipFollowupsUntil(card("ally"));
  await answer("ally",/盟友，盟国/);
  await action("下一题").click();
  await skipFollowupsUntil(page.getByRole("region", { name: "本轮结果" }));
  assert.equal(followups, 5);
  await page.getByText(/还剩 1951 个独有词未学/).waitFor();
  assert.ok(await page.locator(".finish-card h1").evaluate(el => el.getBoundingClientRect().top >= 56 && el.getBoundingClientRect().bottom < innerHeight));
  const first = await read();
  assert.equal(first.activeWordbook, "official-ielts");
  assert.equal(Object.keys(first.words).length,5);
  assert.equal(first.words["dict-environmental"].attempts,1);
  assert.ok(first.words["dict-environmental"].mistaken);
  assert.equal(Object.values(first.activity).flat().length,5);
  await page.getByText("更多练习与记录", { exact: true }).click();
  await page.getByText("最高连对 4 词",{exact:true}).waitFor();
  await page.getByText("重测独立答对 1 词",{exact:true}).waitFor();
  await shot("difference-result-phone");
  await action("只练首答错词").click();
  const recall = page.getByRole("region",{name:"语境填空自测"});
  await recall.getByText("1 / 1",{exact:true}).waitFor();
  await recall.getByRole("textbox",{name:"填写目标词"}).fill("environmental");
  await action("检查拼写").click();
  await action("查看自测结果").click();
  await action("返回本轮结果").click();
  assert.deepEqual(await read(),first);
  await fit(1280,940);
  await shot("difference-result");
  await action(/继续练 1 个独有词/).click();
  await answer("client",/委托人，当事人/);
  await action("下一题").click();
  await skipFollowupsUntil(page.getByRole("region", { name: "本轮结果" }));
  assert.equal(followups, 6);
  await page.getByText(/还剩 1950 个独有词未学，今日新词额度已用完/).waitFor();
  assert.equal(await action(/继续练.*独有词/).count(),0);
  const done = await read();
  assert.equal(Object.keys(done.words).length,6);
  assert.equal(done.activeWordbook,"official-ielts");
  await link("返回词书对比").click();
  await page.getByText(/今日新词上限已到/).waitFor();
  assert.equal(await page.getByRole("combobox",{name:"参照词书"}).inputValue(),"official-cet4");
  assert.equal(await page.getByRole("combobox",{name:"目标词书"}).inputValue(),"official-cet6");
  await go(route);
  await page.getByRole("heading",{name:"今天的新词额度已用完"}).waitFor();
  assert.deepEqual(await read(),done);
  await go("/study?mode=difference&from=official-cet6&to=official-cet6");
  await page.getByRole("heading",{name:/两本不同的阶段词书/}).waitFor();
  await reset(5);
  await page.route("**/catalog/books/official-cet6.json",r=>r.fulfill({status:503,body:""}),{times:1});
  await go(route);
  await action("重试加载独有词").click();
  await loaded(card("environmental"));
  await reset(0);
  await page.getByRole("heading",{name:"今天的新词额度已用完"}).waitFor();
  await page.keyboard.press("1");
  assert.deepEqual((await read()).words,{});
  assert.deepEqual(errors,[]);
  console.log("PASS difference, 5+1 limit, retry counted once, active book, return, invalid link, changed cap, 320/390/1280, no server writes");
} finally {
  await browser.close();
}
