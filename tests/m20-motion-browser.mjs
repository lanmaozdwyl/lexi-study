import assert from "node:assert/strict";
import { formattedCount, ielts as ieltsCount } from "./fixtures/deck-counts.mjs";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)(
  process.env.LEXI_PWA_PLAYWRIGHT ||
    "/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright",
);
const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1", "M20 interactions run only against a local preview");
const browser = await chromium.launch({
  executablePath: process.env.LEXI_PWA_CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});

async function run(reducedMotion) {
  const reduced = reducedMotion === "reduce";
  const context = await browser.newContext({
    baseURL: origin.origin,
    serviceWorkers: "block",
    viewport: { width: 1280, height: 820 },
    reducedMotion,
    hasTouch: true,
  });
  context.setDefaultTimeout(15_000);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (res) => {
    const url = new URL(res.url());
    if (url.origin === origin.origin && res.status() >= 500) errors.push(res.status() + " " + url.pathname);
  });
  // A computed animation-name alone does not prove that a corresponding
  // @keyframes rule survived CSS Modules and the production build.
  await page.addInitScript(() => {
    window.motionStarts = [];
    window.addEventListener("animationstart", (event) => {
      window.motionStarts.push(event.animationName);
    }, true);
  });

  async function checkAnimation(name, count = 1) {
    if (reduced) {
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const starts = await page.evaluate(() => window.motionStarts);
      assert.deepEqual(starts, [], "reduced motion should suppress all CSS animations");
      return;
    }
    await page.waitForFunction(
      ([expected, min]) => window.motionStarts.filter((n) => n === expected).length >= min,
      [name, count],
      { timeout: 4000 },
    ).catch(async () => {
      const seen = await page.evaluate(() => [...new Set(window.motionStarts)]);
      assert.fail("Missing animation " + name + " × " + count + ", observed " + seen.join(", "));
    });
  }

  async function checkFocus(locator) {
    assert.ok(await locator.evaluate((el) => el === document.activeElement), "focus missed " + locator);
  }

  async function checkPanel(panel) {
    const bounds = await panel.evaluate(async (el) => {
      await Promise.all(el.getAnimations().map((a) => a.finished));
      const box = el.getBoundingClientRect();
      return {
        modal: el.matches(":modal"),
        inside: box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight,
        fits: el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth,
        focus: el.contains(document.activeElement),
      };
    });
    assert.deepEqual(bounds, { modal: true, inside: true, fits: true, focus: true });
  }

  try {
    await page.goto("/app");
    const switcher = page.getByRole("button", { name: "切换词书", exact: true });
    const drawer = page.getByRole("dialog", { name: "切换词书" });
    const companion = page.getByRole("button", { name: /打开伴学小人/ });
    const popover = page.getByRole("dialog", { name: "词舟伴学小人问答" });
    const tabs = page.getByRole("tablist", { name: "学习分析维度" });
    const stage = page.locator("main h1 [data-book-id]").first();
    await switcher.waitFor();
    await companion.waitFor();
    // The day/night design keeps the book title still while the visible
    // portrait breathes. Verify both themes, including reduced motion.
    await checkAnimation("lexi-card-spring");
    for (let i = 0; i < 2; i++) {
      const current = await page.locator("html").getAttribute("data-theme");
      const portrait = companion.locator("svg:visible");
      await portrait.waitFor();
      assert.equal(await portrait.count(), 1);
      const names = await portrait.evaluate(el => el.getAnimations({ subtree: true }).map(a => a.animationName));
      if (reduced) assert.deepEqual(names, []);
      else {
        assert.ok(names.some(name => name.endsWith(current === "light" ? "zhou-bob" : "zhou-swim")));
        // Check each visible portrait, not a start event left by the previous theme.
        const gaze = names.find(name => name.endsWith("zhou-look"));
        assert.ok(gaze);
        await checkAnimation(gaze);
      }
      const box = await companion.boundingBox();
      const faceX = () => portrait.evaluate(svg => {
        const face = svg.querySelector("ellipse[class]").parentElement.parentElement;
        return new DOMMatrix(getComputedStyle(face).transform).m41;
      });
      await page.mouse.move(box.x + box.width * .8, box.y + box.height / 2);
      if (reduced) assert.equal(await faceX(), 0);
      else assert.ok(await faceX() > 0, "idle gaze must not override pointer tracking");
      await page.mouse.move(3, 3);
      assert.equal(await faceX(), 0, "gaze returns to centre after the pointer leaves");
      await page.getByRole("button", { name: "切换深浅色主题" }).click();
      assert.notEqual(await page.locator("html").getAttribute("data-theme"), current);
    }
    await checkAnimation("lexi-bar-rise", 21);
    await checkAnimation("lexi-line-reveal");

    const book = await stage.boundingBox();
    await stage.hover();
    assert.deepEqual(await stage.boundingBox(), book, "hover should not displace the book title");
    await page.mouse.move(3, 3);
    await tabs.getByRole("tab", { name: /记忆曲线/ }).click();
    await page.getByRole("img", { name: /记忆遗忘曲线/ }).waitFor();
    await checkAnimation("lexi-curve-draw");
    await tabs.getByRole("tab", { name: /学习节奏/ }).click();
    await checkAnimation("lexi-line-reveal", 2);
    await checkAnimation("lexi-fade-up", 3);
    await page.getByRole("tabpanel").locator("svg g > rect + rect").nth(7).hover();
    const tip = page.getByRole("tabpanel").getByRole("status");
    await tip.waitFor();
    await checkAnimation("lexi-popover-in");
    assert.ok(await tip.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41 < 0), "tooltip lost horizontal centering");

    await switcher.click();
    await drawer.waitFor();
    const close = drawer.getByRole("button", { name: "关闭切换词书" });
    await checkAnimation("lexi-drawer-in");
    await checkFocus(close);
    await page.keyboard.press("Shift+Tab");
    await checkFocus(drawer.getByRole("link", { name: /开始学习/ }));
    await page.keyboard.press("Tab");
    await checkFocus(close);
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowRight");
    await checkFocus(drawer.getByRole("tab", { name: /自定义/, selected: true }));
    await page.keyboard.press("Home");
    await checkFocus(drawer.getByRole("tab", { name: /官方词书/, selected: true }));
    await drawer.getByRole("textbox").fill("雅思");
    await page.keyboard.press("Escape");
    await drawer.waitFor({ state: "hidden" });
    await checkFocus(switcher);
    await checkAnimation("lexi-drawer-out");

    await switcher.click();
    await checkPanel(drawer);
    await page.mouse.click(900, 380);
    await drawer.waitFor({ state: "hidden" });
    await checkFocus(switcher);
    assert.notEqual(await page.evaluate(() => document.documentElement.style.overflow), "hidden");

    await switcher.click();
    assert.equal(await drawer.getByRole("textbox").inputValue(), "");
    const ielts = drawer.getByRole("button", { name: /雅思核心词汇/ });
    await ielts.getByText(`精简后 ${formattedCount(ieltsCount)} 词`).waitFor();
    await page.evaluate(() => { window.motionStarts = []; });
    await ielts.click();
    await drawer.waitFor({ state: "hidden" });
    await page.getByRole("heading", { name: "雅思核心词汇" }).waitFor();
    await checkAnimation("lexi-fade-up");
    assert.equal(await stage.getAttribute("data-book-id"), "official-ielts");
    await checkFocus(switcher);

    // Exercise actual touch input. Neither navigation nor the current card
    // should have an extra draggable button floating over their controls.
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
      await page.locator('[data-companion-slot="mobile"] button').waitFor();
      assert.equal(await companion.count(), 1);
      await switcher.tap();
      await drawer.getByRole("button", { name: /雅思核心词汇/ }).waitFor();
      await checkPanel(drawer);
      await close.tap();
      await drawer.waitFor({ state: "hidden" });
      await companion.tap();
      await popover.waitFor();
      await checkPanel(popover);
      await popover.getByText("小舟", { exact: true }).waitFor();
      assert.equal(await popover.getByRole("group", { name: /选择伴学小人形象/ }).count(), 0);
      await popover.getByRole("button", { name: "关闭问答弹窗" }).tap();
      await popover.waitFor({ state: "hidden" });
      await checkAnimation("lexi-popover-out");
      await checkFocus(companion);
    }

    await page.goto("/study?mode=extra");
    const studySlot = page.locator('[data-companion-slot="study"]');
    await studySlot.getByRole("button", { name: /小舟/ }).waitFor();
    assert.equal(await companion.count(), 1);
    assert.equal(await page.locator('[data-companion-slot="mobile"] button').count(), 0);
    await checkAnimation("lexi-card-in");
    const hasGaze = () => companion.locator("svg:visible").evaluate(svg =>
      svg.getAnimations({ subtree: true }).some(a => a.animationName?.endsWith("zhou-look")));
    assert.equal(await hasGaze(), false, "the study toolbar should stay still");
    const focusMode = page.getByRole("button", { name: "切换专注模式" });
    await focusMode.tap();
    await studySlot.locator('[data-mood="focus"]').waitFor();
    await companion.tap();
    await popover.waitFor();
    await checkAnimation("lexi-popover-in");
    await popover.getByRole("textbox").pressSequentially("1234");
    await page.keyboard.press("Escape");
    await popover.waitFor({ state: "hidden" });
    await checkFocus(companion);
    await checkAnimation("lexi-popover-out");
    assert.equal(await page.locator(".feedback-box").count(), 0, "study shortcut escaped the dialog");
    assert.equal(await focusMode.getAttribute("aria-pressed"), "true", "Escape also exited focus mode");
    await focusMode.tap();
    await studySlot.locator('[data-mood="idle"]').waitFor();
    const settings = page.getByRole("button", { name: "学习设置" });
    const panel = page.getByRole("dialog", { name: "学习设置" });
    for (let i = 0; i < 2; i++) {
      await settings.tap();
      await checkPanel(panel);
      await page.keyboard.press("Escape");
      await panel.waitFor({ state: "hidden" });
      await checkFocus(settings);
    }
    await page.getByRole("button", { name: "太简单", exact: true }).tap();
    await studySlot.locator('[data-mood="correct"]').waitFor();
    await checkAnimation("lexi-ring-bloom");
    await checkAnimation("lexi-pop-in");
    await page.getByRole("button", { name: "下一题", exact: true }).tap();
    await checkAnimation("lexi-card-in", 2);
    await page.locator(".question-card .answer-option:enabled").first().waitFor();

    await page.evaluate(() => { window.motionStarts = []; });
    await page.getByRole("navigation", { name: "移动端导航" }).getByRole("link", { name: "工具" }).tap();
    await page.waitForURL("**/tools");
    await page.locator('[data-companion-slot="mobile"] button').waitFor();
    assert.equal(await hasGaze(), false, "the navigation icon should stay still");
    assert.equal(await companion.count(), 1);
    await page.getByRole("main").getByRole("link").first().waitFor();
    await checkAnimation("lexi-fade-up");

    // In the Next production build, Activity can retain the previous page's
    // hidden DOM. Reuse its study header and move the single trigger back out.
    const mobileNav = page.getByRole("navigation", { name: "移动端导航" });
    await mobileNav.getByRole("link", { name: "学习" }).tap();
    await studySlot.getByRole("button", { name: /小舟/ }).waitFor();
    assert.equal(await companion.count(), 1);
    await mobileNav.getByRole("link", { name: "首页" }).tap();
    await mobileNav.getByRole("button", { name: /小舟/ }).waitFor();
    assert.equal(await companion.count(), 1);
    assert.deepEqual(errors, []);
    console.log("PASS m20-motion-browser", reducedMotion);
  } finally {
    await context.close();
  }
}

try {
  await run("no-preference");
  await run("reduce");
} finally {
  await browser.close();
}
