// Production build on a local loopback only, with an empty guest profile.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });

try {
  const page = await browser.newPage({
    baseURL: origin.origin, timezoneId: "Asia/Shanghai", hasTouch: true, isMobile: true,
    viewport: { width: 390, height: 844 }, serviceWorkers: "block",
  });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => new URL(route.request().url()).origin === origin.origin
    ? route.continue() : route.abort());
  const button = name => page.getByRole("button", { name, exact: true });
  const theme = () => page.locator("html").getAttribute("data-theme");
  const progress = () => page.evaluate(() => localStorage.getItem("lexi-study-progress-v2"));
  const clock = time => page.clock.setFixedTime(new Date("2026-12-20T" + time + ":00+08:00"));
  const picture = page.locator('[data-companion-slot="home"] [data-mood] svg:visible');
  const art = locator => locator.evaluate(el => el.querySelectorAll("path").length);
  await clock("17:59");
  await page.goto("/app");
  await picture.waitFor();
  const initial = await progress();
  assert.equal(await theme(), "light");
  const captain = await art(picture);
  await button("日夜模式").click();
  const panel = page.getByRole("dialog", { name: "小舟的日夜" });
  const start = panel.getByLabel("白天开始");
  await start.fill("18:00");
  await button("完成").click();
  await panel.getByText("请选择两个不同的开始时间。").waitFor();
  await start.fill("06:00");
  await panel.getByRole("switch").check();
  await button("完成").click();
  await panel.waitFor({ state: "hidden" });
  await page.reload();
  await picture.waitFor();
  assert.ok(await page.locator("html[data-quiet]").count());
  assert.equal(await picture.evaluate(el => el.getAnimations({ subtree: true }).length), 0);
  await button("切换深浅色主题").click();
  assert.equal(await theme(), "dark");
  const waves = button("海浪声");
  assert.equal(await waves.getAttribute("aria-pressed"), "false");
  await waves.click();
  await page.locator('button[aria-label="海浪声"][aria-pressed=true]').waitFor();
  await button("切换深浅色主题").click();
  await waves.waitFor({ state: "hidden" });
  await button("切换深浅色主题").click();
  assert.equal(await waves.getAttribute("aria-pressed"), "false");
  const lantern = await art(picture);
  assert.notEqual(captain, lantern);
  await page.reload();
  await picture.waitFor();
  assert.equal(await theme(), "dark");
  await button("日夜模式").click();
  await button("自动").click();
  await button("完成").click();
  await panel.waitFor({ state: "hidden" });
  assert.equal(await theme(), "light");
  assert.equal(await progress(), initial);
  await page.getByRole("link", { name: "开始学习", exact: true }).click();
  const title = page.locator(".question-card h1");
  await page.getByRole("heading", { name: "movement", exact: true }).waitFor();
  const turn = await progress();
  const choices = await page.locator(".answer-option").allTextContents();
  const ask = button("打开伴学小人「小舟」提问");
  await ask.click();
  const field = page.getByRole("textbox", { name: "向伴学小人提问" });
  await field.fill("草稿保留到这一题");
  await clock("18:00");
  await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
  assert.equal(await theme(), "light");
  assert.equal(await field.inputValue(), "草稿保留到这一题");
  await button("关闭问答弹窗").click();
  await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
  assert.equal(await theme(), "light");
  assert.equal(await progress(), turn);
  assert.deepEqual(await page.locator(".answer-option").allTextContents(), choices);
  await ask.click();
  assert.equal(await field.inputValue(), "草稿保留到这一题");
  await button("给我一点提示").click();
  await page.locator("dialog [aria-live=polite] p").filter({ hasText: "student" }).waitFor();
  assert.doesNotMatch(await page.locator("dialog[open]").innerText(), /社会运动/);
  await button("关闭问答弹窗").click();
  await page.locator(".answer-option").filter({ hasText: "社会运动" }).click();
  await page.locator(".feedback-good").waitFor();
  assert.equal(await theme(), "light");
  await button("下一题").click();
  await page.getByRole("heading", { name: "wave", exact: true }).waitFor();
  assert.equal(await theme(), "dark");
  assert.equal(await title.innerText(), "wave");
  assert.equal(await art(ask.locator("svg:visible")), lantern);
  await ask.click();
  assert.equal(await field.inputValue(), "");
  await button("关闭问答弹窗").click();
  assert.equal(JSON.parse(await progress()).words["dict-movement"].attempts, 1);
  assert.deepEqual(errors, []);
  console.log("PASS local clock boundaries, optional wave sound, persistence, quiet portraits, hints, drafts and one recorded answer");
} finally {
  await browser.close();
}
