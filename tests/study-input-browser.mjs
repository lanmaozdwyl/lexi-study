// Isolated mobile browser checks. The visual viewport is simulated, not a native keyboard.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const errors = [];
const button = (page, name) => page.getByRole("button", { name, exact: true });
const progress = page => page.evaluate(() => localStorage.getItem("lexi-study-progress-v2"));
const frame = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));

async function open(width, height, word) {
  const page = await browser.newPage({
    baseURL: origin.origin, viewport: { width, height }, isMobile: true, hasTouch: true,
    reducedMotion: width === 390 ? "reduce" : "no-preference", serviceWorkers: "block",
  });
  page.setDefaultTimeout(12000);
  page.on("pageerror", error => errors.push(error.message));
  if (word) await page.addInitScript(() => localStorage.setItem("lexi-study-exercise-mode-v1", "spell"));
  await page.goto(word ? "/study/dict-" + word : "/study");
  await page.locator(word ? ".question-card form input" : ".answer-option").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function keyboard(page, height, top = 0) {
  await page.evaluate(([height, top]) => {
    const viewport = window.visualViewport;
    Object.defineProperties(viewport, {
      height: { configurable: true, value: height },
      offsetTop: { configurable: true, value: top },
    });
    viewport.dispatchEvent(new Event("resize"));
    viewport.dispatchEvent(new Event("scroll"));
  }, [height, top]);
  await frame(page);
}

// Locator.tap() would scroll a hidden target into view before the tap.
async function visible(locator, touch = false) {
  await locator.evaluate(el => Promise.allSettled(el.getAnimations().map(animation => animation.finished)));
  const box = await locator.evaluate(el => {
    const { left, top, width, height, bottom, right } = el.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const v = window.visualViewport;
    const fits = left >= 0 && right <= innerWidth && top >= v.offsetTop - 1 && bottom <= v.offsetTop + v.height + 1;
    return { x, y, width, height, fits, clear: el.contains(document.elementFromPoint(x, y)),
      overflow: document.documentElement.scrollWidth > innerWidth };
  });
  assert.ok(box.fits && box.clear && !box.overflow, locator + " " + JSON.stringify(box));
  if (touch) assert.ok(box.width >= 44 && box.height >= 44, "touch size " + locator + " " + JSON.stringify(box));
  return box;
}

async function tap(page, locator) {
  const { x, y } = await visible(locator, true);
  await page.touchscreen.tap(x, y);
  await frame(page);
}

async function spelling(width, height, available, word) {
  const page = await open(width, height, word);
  const input = page.getByRole("textbox", { name: "输入目标英文单词" });
  const mask = page.locator(".question-card [lang=en][aria-live=polite]");
  const check = button(page, "检查拼写");
  const hint = button(page, "提示一个字母");
  await tap(page, input);
  await input.fill("oops");
  await keyboard(page, available);
  await tap(page, check);
  await page.getByText(/拼写还有偏差/).waitFor();
  await frame(page);
  await visible(input, true);
  await visible(mask);
  await visible(check, true);
  assert.equal(await input.inputValue(), "");
  const attempts = async () => Object.values(JSON.parse(await progress(page)).words).map(item => item.attempts);
  assert.deepEqual(await attempts(), [1]);
  await visible(hint, true);
  await visible(button(page, "不会，看答案"), true);
  if (available >= 210) {
    await input.fill(word.slice(0, 3));
    await frame(page);
    await tap(page, hint);
    await page.getByText(/已增加字母提示/).waitFor();
    assert.equal(await input.inputValue(), word.slice(0, 3));
    assert.ok(await input.evaluate(el => el === document.activeElement));
    await visible(button(page, "不会，看答案"), true);
    await page.setViewportSize({ width: 812, height: 375 });
    await keyboard(page, 218);
    assert.equal(await input.inputValue(), word.slice(0, 3));
    await visible(mask);
    await visible(hint, true);
  }
  const lines = await mask.evaluate(el => {
    const group = el.querySelector("[data-revealed]").parentElement;
    return new Set(Array.from(group.children, slot => slot.offsetTop)).size;
  });
  assert.equal(lines, 1, "long word should stay together at " + width);
  const before = await visible(check, true);
  await input.fill(word);
  await frame(page);
  assert.ok(await input.evaluate(el => el.scrollWidth <= el.clientWidth + 1), "typed word fits beside the counter");
  assert.ok(Math.abs((await visible(check, true)).y - before.y) <= 1, "check button moved while correcting");
  await input.press("Enter");
  await page.getByText("已改对拼写", { exact: true }).waitFor();
  await keyboard(page, page.viewportSize().height);
  assert.deepEqual(await attempts(), [1], "correction must not grade twice");
  assert.equal(await page.locator(".study-page[data-writing]").count(), 0);
  await visible(button(page, "查看本轮结果"), true);
  await page.close();
  console.log("spelling", width, available, word);
}

async function enlargedText() {
  const page = await open(320, 660, "three-dimensional");
  await page.addStyleTag({ content: "html { font-size: 24px !important; }" });
  const input = page.getByRole("textbox", { name: "输入目标英文单词" });
  await tap(page, input);
  assert.equal(await input.evaluate(el => getComputedStyle(el).fontSize), "24px");
  await input.fill("thr");
  await keyboard(page, 328);
  await tap(page, button(page, "检查拼写"));
  await page.getByText(/拼写还有偏差/).waitFor();
  await frame(page);
  await visible(input, true);
  await visible(page.locator(".question-card [lang=en][aria-live=polite]"));
  await visible(button(page, "提示一个字母"), true);
  await visible(button(page, "不会，看答案"), true);
  await keyboard(page, 660);
  await page.setViewportSize({ width: 320, height: 328 });
  await keyboard(page, 328);
  await visible(input, true);
  await visible(button(page, "检查拼写"), true);
  await page.close();
  console.log("enlarged text and resized window", 320, 328);
}

async function note(width, height, available) {
  const page = await open(width, height);
  await button(page, "太简单").tap();
  await page.getByText("词义与用法", { exact: true }).tap();
  const editor = page.getByLabel("我的助记笔记");
  await editor.tap();
  await editor.fill("测试 · a movement for change");
  await keyboard(page, available);
  await visible(editor, true);
  await tap(page, button(page, "保存笔记"));
  await page.getByText("已保存", { exact: true }).waitFor();
  await keyboard(page, height);
  assert.equal(await editor.inputValue(), "测试 · a movement for change");
  assert.equal(await page.locator(".study-page[data-writing]").count(), 0);
  await page.close();
  console.log("note", width, available);
}

async function lookup(width, height, available) {
  const page = await open(width, height);
  const before = await progress(page);
  await page.getByRole("button", { name: /更多工具/ }).tap();
  const dialog = page.getByRole("dialog", { name: "更多工具", exact: true });
  const input = dialog.getByRole("searchbox");
  await input.tap();
  await keyboard(page, available);
  await input.fill("ca");
  const rows = dialog.getByRole("option");
  await rows.nth(6).waitFor();
  await dialog.evaluate(el => Promise.allSettled(el.getAnimations().map(a => a.finished)));
  const selected = dialog.getByRole("option", { selected: true });
  await input.dispatchEvent("keydown", { key: "ArrowDown", isComposing: true });
  assert.equal(await selected.getAttribute("id"), await rows.first().getAttribute("id"));
  for (let i = 0; i < 6; i++) await input.press("ArrowDown");
  await frame(page);
  assert.equal(await input.getAttribute("aria-activedescendant"), await rows.nth(6).getAttribute("id"));
  await visible(selected);
  await keyboard(page, available, 30);
  await visible(input);
  await visible(selected);
  await keyboard(page, available);
  for (let i = 0; i < 6; i++) await input.press("ArrowUp");
  await frame(page);
  await visible(rows.first());
  await tap(page, button(dialog, "关闭更多工具"));
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await progress(page), before);
  assert.equal(await page.locator(".feedback-box").count(), 0);
  if (width === 320) {
    await keyboard(page, height);
    await page.getByRole("button", { name: /更多工具/ }).tap();
    await input.tap();
    await keyboard(page, available);
    await input.fill("ca");
    await rows.nth(6).waitFor();
    await dialog.evaluate(el => Promise.allSettled(el.getAnimations({ subtree: true }).map(a => a.finished)));
    for (let i = 0; i < 6; i++) await input.press("ArrowDown");
    const link = selected.locator('a[href^="/words/"]');
    const href = await link.getAttribute("href");
    await tap(page, link);
    await page.waitForURL(new URL(href, origin).href);
    assert.equal(await progress(page), before);
  }
  await page.close();
  console.log("lookup", width, available);
}

try {
  await spelling(320, 660, 328, "international");
  await spelling(390, 844, 416, "counterproductive");
  await spelling(540, 320, 160, "counterproductive");
  await spelling(568, 320, 160, "three-dimensional");
  await enlargedText();
  for (const [width, height, available] of [[320, 660, 328], [568, 320, 160], [812, 375, 218]]) {
    await note(width, height, available);
    await lookup(width, height, available);
  }
  assert.deepEqual(errors, []);
  console.log("PASS mobile spelling, rotation, note saving and search under a simulated keyboard");
} finally {
  await browser.close();
}
