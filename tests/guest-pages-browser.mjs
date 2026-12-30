// One disposable mobile profile. Only the local guest build or the named
// preview is accepted. No account, progress upload or external model request.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const { origin, hostname } = new URL(process.env.LEXI_APP_ORIGIN);
const live = origin === "https://m21-study.cizhou-ag3.pages.dev" && process.env.LEXI_PUBLIC_READONLY === "1";
assert.ok(hostname === "127.0.0.1" || live);
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
try {
  const ctx = await browser.newContext({
    baseURL: origin, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    serviceWorkers: live ? "block" : "allow",
  });
  const health = await ctx.request.get("/api/health", { maxRedirects: 0 });
  assert.equal(health.status(), 200);
  assert.deepEqual(await health.json(), { status: "ok", mode: "guest", database: "disabled" });
  const errors = [];
  await ctx.route("**/*", route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/study-v1/pack/")) {
      errors.push("Unexpected guest background request " + url.pathname);
      return route.abort();
    }
    if (url.origin === origin && ["GET", "HEAD"].includes(request.method())) return route.continue();
    errors.push("Unexpected request " + request.method() + " " + new URL(request.url()).pathname);
    return route.abort();
  });
  const page = await ctx.newPage();
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(live ? 60000 : 12000);
  const go = async path => {
    const response = await page.goto(path, { waitUntil: "domcontentloaded" });
    assert.equal(response.status(), 200, path);
    assert.equal(new URL(page.url()).origin, origin);
  };
  const shot = async name => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + " overflows");
    if (process.env.LEXI_SHOTS_DIR) {
      mkdirSync(process.env.LEXI_SHOTS_DIR, { recursive: true });
      await page.screenshot({ path: join(process.env.LEXI_SHOTS_DIR, name + ".png"), animations: "disabled" });
    }
  };
  const studyLink = page.getByRole("region", { name: "学习主看板" }).getByRole("link", { name: /^(?:开始今天的学习|开始学习|继续学习)$/ });
  const scene = page.waitForResponse(r => /\/day-night\/(bay\.webp|lantern\.svg)$/.test(r.url()) && r.ok());
  await go("/app");
  await studyLink.waitFor();
  assert.equal(await (await scene).finished(), null);
  await shot("dashboard");
  await studyLink.click();
  await page.locator(".question-card:visible .answer-option").first().waitFor();
  await shot("first-question");
  console.log("PASS mobile dashboard artwork and first exercise via the start link");
  await go("/account");
  await page.getByRole("heading", { name: "进度只保存在当前浏览器" }).waitFor();
  assert.equal(await page.locator("form, input[type=password]").count(), 0);
  await shot("guest");
  console.log("PASS guest dashboard and account notice, no registration or login form");

  await go("/study/dict-patch?track=ai");
  const lookup = page.getByRole("textbox", { name: "查词或翻译" });
  await lookup.fill("rewound");
  const row = page.getByRole("region", { name: "快捷查词结果" }).getByRole("button").first();
  const result = await row.innerText();
  assert.ok(result.includes("rewound → rewind（过去式 / 过去分词）") && result.includes("/ˌriːˈwaɪnd/"), result);
  await shot("lookup");
  console.log("PASS classroom lookup rewound → rewind with inflection and IPA");

  await go("/study/dict-allocate?track=normal");
  const card = page.locator(".question-card:visible");
  await card.getByRole("heading", { name: "allocate", exact: true }).waitFor();
  await card.locator(".answer-option").first().click();
  const savedOnce = () => JSON.parse(localStorage.getItem("lexi-study-progress-v2"))?.words?.["dict-allocate"]?.attempts === 1;
  await page.waitForFunction(savedOnce);
  await shot("answer");
  if (!live) {
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await ctx.setOffline(true);
    await go("/reports");
    await page.getByRole("heading", { name: "请联网后继续学习" }).waitFor();
    assert.doesNotMatch(await page.locator("body").innerText(), /请.*登录/);
    await shot("offline");
    await ctx.setOffline(false);
    console.log("PASS guest offline fallback in a simulated disconnection");
  }
  await go("/app");
  await studyLink.waitFor();
  assert.equal(await page.evaluate(savedOnce), true);
  assert.deepEqual(errors, []);
  console.log("PASS one local answer retained after reopening, 390px, no write requests or uncaught errors", origin);
} finally {
  await browser.close();
}
