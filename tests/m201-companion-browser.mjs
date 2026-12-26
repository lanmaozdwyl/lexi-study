// Isolated guest only. The test exercises local dictionary replies, never a real model.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const shots = process.env.LEXI_SHOTS_DIR;
if (shots) await mkdir(shots, { recursive: true });

async function test(reducedMotion) {
  const context = await browser.newContext({
    baseURL: origin.origin, serviceWorkers: "block", isMobile: true, hasTouch: true,
    viewport: { width: 390, height: 844 }, reducedMotion,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const open = page.getByRole("button", { name: /打开伴学小人/ });
  const panel = page.getByRole("dialog", { name: "词舟伴学小人问答" });
  const button = name => panel.getByRole("button", { name, exact: true });
  const field = panel.getByRole("textbox", { name: "向伴学小人提问" });
  const close = button("关闭问答弹窗");
  const group = panel.getByRole("group", { name: "选择伴学小人形象" });

  async function size(width, height) {
    await page.setViewportSize({ width, height });
    await panel.evaluate(async el => {
      await Promise.allSettled(el.getAnimations().map(a => a.finished));
      await document.fonts.ready;
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    });
  }

  async function visibleReply(pattern, label) {
    const paragraph = panel.getByText(pattern).last();
    await paragraph.waitFor();
    // The DOM contains the answer even when an outer scroller or the input
    // row hides it. Check the first line without scrolling the locator.
    const measure = () => paragraph.evaluate(el => {
      const panel = el.closest("dialog");
      const range = document.createRange();
      range.selectNodeContents(el);
      const first = range.getClientRects()[0];
      if (!first || !panel) return false;
      const hit = document.elementFromPoint(first.left + 3, first.top + first.height / 2);
      return el.contains(hit) && first.bottom <= panel.querySelector("form").getBoundingClientRect().top &&
        panel.scrollHeight <= panel.clientHeight + 1 && document.documentElement.scrollWidth <= innerWidth;
    });
    await page.waitForFunction(() => !!document.querySelector("dialog [aria-live=polite] p"));
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    assert.ok(await measure(), "first line obscured at " + label);
    for (const control of [close, field, button("发送提问")]) {
      assert.ok(await control.evaluate(el => {
        const r = el.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= innerHeight && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      }), "input or close unreachable at " + label);
    }
    if (shots && reducedMotion === "no-preference") {
      await page.screenshot({ path: join(shots, "m201-companion-" + label + ".png"), animations: "disabled" });
    }
    return paragraph.innerText();
  }

  try {
    await page.goto("/study/dict-bovine");
    await page.getByRole("heading", { name: "bovine", exact: true }).waitFor();
    await open.tap();
    await panel.getByText("小舟", { exact: true }).waitFor();
    assert.equal(await group.count(), 0);
    assert.equal(await button("切换伴学形象").count(), 0);
    const chips = panel.getByRole("group", { name: "快捷提问" });
    for (const [w, h] of [[320, 568], [360, 710], [390, 844]]) {
      await size(w, h);
      const fits = await chips.evaluate(el => el.scrollWidth <= el.clientWidth &&
        [...el.querySelectorAll("button")].every(b => {
          const r = b.getBoundingClientRect();
          return r.width >= 44 && r.height >= 44 && b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        }));
      assert.equal(await chips.getByRole("button").count(), 5);
      assert.ok(fits, "all five quick prompts must be tappable without sideways scrolling at " + w);
    }
    await size(740, 270);
    assert.equal(await group.isVisible(), false);
    await button("看更多例句").tap();
    await visibleReply(/bovine 例句精选/, "740x270");
    await size(740, 320);
    await visibleReply(/bovine 例句精选/, "740");
    await size(320, 340);
    await visibleReply(/bovine 例句精选/, "320");
    assert.equal(await group.count(), 0);
    await field.fill("tore");
    await field.press("Enter");
    const result = await visibleReply(/tore → tear/, "tore");
    assert.match(result, /撕裂/);
    assert.doesNotMatch(result, /眼泪|lacrimal|tear gas/);
    await size(390, 844);
    await visibleReply(/tore → tear/, "portrait");
    await close.tap();
    await panel.waitFor({ state: "hidden" });
    assert.match(await open.getAttribute("aria-label"), /小舟/);
    assert.equal(await page.locator(".feedback-box").count(), 0);

    await page.goto("/study/dict-raid");
    await page.getByRole("heading", { name: "raid", exact: true }).waitFor();
    await open.tap();
    await size(390, 410);
    await button("看更多例句").tap();
    const examples = await visibleReply(/raid 例句精选/, "raid");
    assert.match(examples, /ram raid/);
    assert.doesNotMatch(examples, /RAID/);
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "hidden" });
    assert.deepEqual(errors, []);
    console.log("PASS M20.1 companion", reducedMotion, "reply visibility, rotation, single character, input, local dictionary");
  } finally {
    await context.close();
  }
}

try {
  await test("no-preference");
  await test("reduce");
} finally {
  await browser.close();
}
