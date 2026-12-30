// Exercise the actual study column, not a fixed mock rectangle.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const desktop = { width: 1340, height: 840 };
const output = process.env.LEXI_SHOTS_DIR;
if (output) await mkdir(output, { recursive: true });
const errors = [];
async function start(viewport, touch = false) {
  const page = await browser.newPage({
    baseURL: origin.origin, viewport, hasTouch: touch, isMobile: touch, serviceWorkers: "block",
  });
  page.setDefaultTimeout(8000);
  page.on("pageerror", e => errors.push(e.message));
  const button = name => page.getByRole("button", { name, exact: true });
  const open = button("打开伴学小人「小舟」提问");
  const panel = page.getByRole("dialog", { name: "词舟伴学小人问答" });
  const input = panel.getByRole("textbox");
  const close = async () => {
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "hidden" });
  };
  const shot = async name => {
    if (output) await page.screenshot({ path: join(output, "dock-" + name + ".png"), animations: "disabled" });
  };
  return { page, button, open, panel, input, close, shot };
}

async function desktopStudy() {
  const { page, button, open, panel, input, close, shot } = await start(desktop);
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem("lexi-companion-v1")).position);
  const waitClear = () => page.waitForFunction(() => {
    const dock = document.querySelector('button[aria-label*="打开伴学小人"]').getBoundingClientRect();
    const lane = document.querySelector(".study-page").getBoundingClientRect();
    return (dock.right <= lane.left - 11 || dock.left >= lane.right + 11) &&
      dock.left >= document.querySelector(".sidebar").getBoundingClientRect().right + 11 &&
      dock.top >= document.querySelector(".topbar").getBoundingClientRect().bottom + 11 &&
      dock.right <= innerWidth - 11 && dock.bottom <= innerHeight - 11;
  });
  async function drop(x, y) {
    const box = await open.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(x + box.width / 2, y + box.height / 2, { steps: 8 });
    await page.mouse.up();
    await open.evaluate(el => Promise.all(el.parentElement.getAnimations().map(a => a.finished)));
    await waitClear();
    assert.equal(await panel.count(), 0, "a drag must not open chat");
  }
  await page.goto("/study");
  await page.getByRole("heading", { name: "movement", exact: true }).waitFor();
  await open.locator('[data-size="lg"]').waitFor();
  for (const side of [0, 1]) {
    const option = page.locator(".answer-option").nth(side);
    const box = await option.boundingBox();
    await drop(box.x + box.width / 2 - 44, box.y + box.height / 2 - 44);
    assert.ok(await option.evaluate(el => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }), "the drop target must remain clickable");
  }
  await page.mouse.move(25, 400);
  await shot("clear");
  await drop(250, 160);
  assert.deepEqual(await state(), { x: 250, y: 160 });
  await page.setViewportSize({ width: 1200, height: 695 });
  await waitClear();
  await page.setViewportSize(desktop);
  await button("切换专注模式").click();
  await waitClear();
  await button("切换专注模式").click();
  await waitClear();
  assert.deepEqual(await state(), { x: 250, y: 160 });
  await open.press("Enter");
  await panel.waitFor();
  await panel.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
  const dialog = await panel.boundingBox();
  assert.ok(dialog.x <= 294 && dialog.x + dialog.width >= 294 && Math.abs(dialog.y - 160) < 40,
    "dialog follows its opener");
  assert.ok(dialog.x + dialog.width <= (await page.locator(".question-card:visible").boundingBox()).x,
    "the panel leaves the example readable when the margin is wide enough");
  assert.ok(await input.evaluate(el => document.activeElement === el));
  await input.fill("草稿一");
  await button("句中词义").click();
  const reply = panel.getByText(/student movement.*社会运动/);
  await reply.waitFor();
  assert.equal(await input.inputValue(), "草稿一", "quick questions must not consume unsent text");
  await input.clear();
  await shot("meaning");
  await input.fill("草稿一");
  await close();
  assert.ok(await open.evaluate(el => document.activeElement === el));
  await open.click();
  await reply.waitFor();
  assert.equal(await input.inputValue(), "草稿一");
  await close();
  await button("太简单").click();
  await button("下一题").click();
  await page.getByRole("heading", { name: "wave", exact: true }).waitFor();
  await open.click();
  await panel.getByText("wave", { exact: true }).waitFor();
  assert.equal(await input.inputValue(), "");
  assert.equal(await reply.count(), 0);
  await close();
  await page.close();
}

async function touchStudy() {
  const { page, open, panel, input, button, close, shot } = await start({ width: 320, height: 660 }, true);
  await page.goto("/study/dict-polish");
  const card = page.locator(".question-card:visible");
  await card.locator(".answer-option").filter({ hasText: "波兰语" }).tap();
  await card.locator(".feedback-good").waitFor();
  await open.tap();
  const chips = panel.getByRole("group", { name: "快捷提问" }).getByRole("button");
  assert.equal(await chips.count(), 4);
  await panel.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
  const bounds = await chips.evaluateAll(els => els.map(el => el.getBoundingClientRect().toJSON()));
  assert.ok(bounds.every(b => b.y === bounds[0].y && b.height >= 44 && b.width >= 44), JSON.stringify(bounds));
  await button("句中词义").tap();
  await panel.getByText(/speak a little Polish.*波兰语/).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await shot("touch");
  await input.fill("保留在这一句");
  await close();
  await card.getByText("词义与用法", { exact: true }).tap();
  await card.getByRole("button", { name: /换一条例句/ }).tap();
  await card.locator(".word-meta").getByText("形容词 · 波兰的").waitFor();
  await open.tap();
  await panel.getByText(/当前词汇.*Polish.*波兰的/).waitFor();
  assert.doesNotMatch(await panel.innerText(), /波兰语/);
  assert.equal(await input.inputValue(), "");
  await button("句中词义").tap();
  await panel.getByText(/Polish ambassador.*波兰的/).waitFor();
  await close();

  await page.evaluate(() => localStorage.setItem("lexi-study-exercise-mode-v1", "spell"));
  await page.goto("/study/dict-raid");
  await page.getByRole("textbox", { name: "输入目标英文单词" }).waitFor();
  await open.tap();
  await panel.getByText("本题单词").waitFor();
  assert.doesNotMatch(await panel.innerText(), /\braid\b/i, "opening help must not give away a spelling answer");
  await shot("masked");
  await input.fill("本题草稿");
  await close();
  await page.getByRole("textbox", { name: "输入目标英文单词" }).fill("raid");
  await button("检查拼写").tap();
  await card.locator(".feedback-good").waitFor();
  await open.tap();
  await panel.getByText("raid", { exact: true }).waitFor();
  assert.equal(await input.inputValue(), "本题草稿");
  await close();
  await page.close();
}

try {
  await desktopStudy();
  await touchStudy();
  assert.deepEqual(errors, []);
  console.log("PASS companion clearance, anchored dialog, keyboard, per-sentence replies, draft reset, touch and hidden spelling");
} finally {
  await browser.close();
}
