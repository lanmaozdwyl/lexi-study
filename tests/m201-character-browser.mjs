// Exercise the actual single trigger across desktop, inline and touch layouts.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const output = process.env.LEXI_SHOTS_DIR;
if (output) await mkdir(output, { recursive: true });
const desktop = { width: 1340, height: 840 };
const page = await browser.newPage({ viewport: desktop, baseURL: origin.origin, serviceWorkers: "block" });
page.setDefaultTimeout(9000);
const errors = [];
page.on("pageerror", e => errors.push(e.message));
const key = "lexi-companion-v1";
const open = page.getByRole("button", { name: "打开伴学小人「小舟」提问" });
const panel = page.getByRole("dialog", { name: "词舟伴学小人问答" });
const button = name => page.getByRole("button", { name, exact: true });
const state = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
const card = page.locator(".question-card:visible");
const mood = name => open.locator('[data-mood="' + name + '"]').waitFor();
const close = async () => {
  await page.keyboard.press("Escape");
  await panel.waitFor({ state: "hidden" });
};
async function shot(name) {
  if (output) await page.screenshot({ path: join(output, "m201-boat-" + name + ".png"), animations: "disabled" });
}
async function dragTo(x, y) {
  const b = await open.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(x + b.width / 2, y + b.height / 2, { steps: 8 });
  await page.mouse.up();
  await page.mouse.move(80, 400);
}
async function confirmPosition(x, y) {
  await page.waitForFunction(([x, y]) => {
    const box = document.querySelector('button[aria-label*="打开伴学小人"]')?.getBoundingClientRect();
    return box && Math.abs(x - box.x) <= 1 && Math.abs(y - box.y) <= 1;
  }, [x, y]);
}

try {
  await page.goto("/app");
  await open.waitFor();
  await page.evaluate(k => localStorage.setItem(k, JSON.stringify({
    persona: "cat", position: { x: 275, y: 147 }, locked: true,
  })), key);
  // The first theme toggle must always start in daylight.
  await page.evaluate(() => localStorage.setItem("lexi-theme-v1", "light"));
  await page.goto("/study");
  await card.waitFor();
  await mood("idle");
  await confirmPosition(275, 147);
  await open.click();
  await panel.waitFor();
  await button("解锁拖动小人").click();
  await button("恢复默认位置").click();
  await close();
  assert.deepEqual(await state(), { locked: false, position: null });
  for (const width of [1200, 1440, desktop.width]) {
    await page.setViewportSize({ ...desktop, width });
    const box = await open.boundingBox();
    const target = await card.boundingBox();
    assert.ok(box.x >= target.x + target.width && box.x + box.width <= width);
    assert.equal(await page.getByRole("button", { name: /打开伴学小人/ }).count(), 1);
  }
  await shot("study");
  await dragTo(284, 340);
  await confirmPosition(284, 340);
  assert.equal(await panel.count(), 0, "dragging must never send a click");
  assert.deepEqual(await state(), { locked: false, position: { x: 284, y: 340 } });
  await open.click();
  await button("锁定小人位置").click();
  await close();
  await page.reload();
  await card.waitFor();
  await confirmPosition(284, 340);
  assert.equal((await state()).locked, true);
  await open.press("Enter");
  await panel.getByText("小舟", { exact: true }).waitFor();
  await button("恢复默认位置").click();
  await close();
  await button("切换深浅色主题").click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
  await shot("dark");
  await button("太简单").click();
  await mood("correct");
  await shot("correct");
  await button("切换深浅色主题").click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [1024, 320, 390, 1340]) {
    await page.setViewportSize({ width, height: width === 320 ? 660 : 844 });
    await open.locator(width >= 1200 ? '[data-size="lg"]' : '[data-size="md"]').waitFor();
    assert.equal(await page.getByRole("button", { name: /打开伴学小人/ }).count(), 1);
    assert.equal(await open.evaluate(el => el.getAnimations({ subtree: true }).some(a => a.playState === "running")), false);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  }
  await page.goto("/app");
  await open.waitFor();
  await dragTo(1250, 742);
  await confirmPosition(1240, 742);
  await page.setViewportSize({ width: 1024, height: 640 });
  await confirmPosition(924, 540);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('[data-companion-slot="mobile"] button').waitFor();
  assert.equal(await open.count(), 1);
  assert.deepEqual(errors, []);
  console.log("PASS single companion, old settings, drag, lock, restore, edge clamping, themes, responsive and reduced motion");
} catch (error) {
  await shot("failure");
  throw error;
} finally {
  await browser.close();
}
