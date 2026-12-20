// Local guest only. Hold a real dictionary request so the thinking pose is observable.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });

async function check(reducedMotion) {
  const motion = reducedMotion === "no-preference";
  const page = await browser.newPage({
    baseURL: origin.origin, serviceWorkers: "block", isMobile: true, hasTouch: true,
    viewport: { width: 390, height: 844 }, reducedMotion,
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => {
    window.boatStarts = [];
    document.addEventListener("animationstart", event => {
      const boat = event.target.closest("[data-mood]");
      if (boat) window.boatStarts.push([boat.dataset.mood, event.animationName]);
    });
  });
  const button = name => page.getByRole("button", { name, exact: true });
  const open = button("打开伴学小人「小舟」提问");
  const panel = page.getByRole("dialog", { name: "词舟伴学小人问答" });
  const poses = new Map();

  async function expectPose(mood, moving = false) {
    const avatar = page.locator(`[data-mood="${mood}"][data-size="md"]:visible`);
    await avatar.waitFor();
    assert.equal(await page.locator("[data-mood]:visible").count(), 1);
    assert.equal(await avatar.evaluate(el => el.offsetWidth), 44);
    if (moving) await page.waitForFunction(name => window.boatStarts.some(([m]) => m === name), mood);
    const result = await avatar.evaluate(async el => {
      const trigger = el.closest("button") ?? el;
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
      const animations = trigger.getAnimations({ subtree: true });
      const long = animations.some(a => a.effect.getComputedTiming().endTime > 700);
      if (!long) await Promise.allSettled(animations.map(a => a.finished));
      return {
        starts: window.boatStarts.splice(0),
        active: trigger.getAnimations({ subtree: true }).length,
        svg: el.querySelector("svg").innerHTML,
      };
    });
    assert.equal(result.active, 0, "no continuous movement in study");
    if (moving) {
      const names = result.starts.map(([state, name]) => {
        assert.equal(state, mood);
        return name;
      });
      assert.equal(new Set(names).size, names.length, "each gesture should play just once");
    } else {
      assert.deepEqual(result.starts, [], "unexpected gesture for " + mood);
    }
    poses.set(mood, result.svg);
  }

  try {
    await page.goto("/study?mode=extra");
    await expectPose("idle");
    await button("不认识").tap();
    await expectPose("wrong", motion);

    await open.tap();
    const field = panel.getByRole("textbox", { name: "向伴学小人提问" });
    const { promise, resolve } = Promise.withResolvers();
    await page.route("**/dict/en/t.json*", async route => {
      await promise;
      await route.continue();
    }, { times: 1 });
    try {
      await field.fill("tore");
      await field.press("Enter");
      await expectPose("thinking", motion);
    } finally {
      resolve();
    }
    await panel.getByText(/tore → tear/).waitFor();
    await panel.locator('[data-mood="idle"]').waitFor();
    await button("关闭问答弹窗").tap();
    await panel.waitFor({ state: "hidden" });
    await expectPose("wrong"); // Closing the dialog must not replay the answer.

    // The first miss returns after two new cards. It must not advance the streak.
    for (const [i, answer] of ["correct", "correct", "correct", "streak", "correct"].entries()) {
      await button("下一题").tap();
      await expectPose("idle");
      assert.equal(await page.locator(".retry-badge").isVisible(), i === 2);
      await button("太简单").tap();
      await expectPose(answer, motion);
    }
    await page.goto("/study/dict-raid");
    await expectPose("idle");
    await button("切换专注模式").tap();
    await expectPose("focus");
    await button("不认识").tap();
    await expectPose("wrong");
    assert.equal(new Set(poses.values()).size, 6, "all six faces should differ without animation");

    await page.evaluate(() => localStorage.setItem("lexi-study-exercise-mode-v1", "spell"));
    await page.goto("/study/dict-raid");
    const spelling = page.getByRole("textbox", { name: "输入目标英文单词" });
    await spelling.fill("raia");
    await spelling.press("Enter");
    await page.getByText(/拼写还有偏差/).waitFor();
    await expectPose("wrong", motion);
    assert.equal(await page.locator(".feedback-box").count(), 0);
    await spelling.fill("raid");
    await spelling.press("Enter");
    await page.getByText("已改对拼写", { exact: true }).waitFor();
    await expectPose("correct", motion);
    assert.deepEqual(errors, []);
    console.log("PASS study companion", reducedMotion, "six poses, single reactions, local reply, focus and spelling correction");
  } finally {
    await page.close();
  }
}

try {
  await check("no-preference");
  await check("reduce");
} finally {
  await browser.close();
}
