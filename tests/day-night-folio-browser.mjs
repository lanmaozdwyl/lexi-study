// Local guest only. No model calls, saved credentials or real keyboard events.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const shots = process.env.LEXI_SHOTS_DIR;
if (shots) await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, headless: true });
const page = await browser.newPage({
  baseURL: origin.origin, serviceWorkers: "block", hasTouch: true, isMobile: true,
  viewport: { width: 390, height: 844 }, reducedMotion: "reduce",
});
const sizes = [[320, 568], [390, 844], [740, 270], [820, 1180], [821, 900], [1366, 830]];
const errors = [];
page.setDefaultTimeout(10_000);
page.on("pageerror", e => errors.push(e.message));
page.on("response", r => { if (r.status() >= 500) errors.push(r.status() + " " + new URL(r.url()).pathname); });
await page.route("**/*", route => new URL(route.request().url()).origin === origin.origin ? route.continue() : route.abort());
const frame = () => page.evaluate(async () => {
  await document.fonts.ready;
  await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
});
const button = name => page.getByRole("button", { name, exact: true });
const shot = async name => {
  if (shots) await page.screenshot({ path: join(shots, name + ".png"), animations: "disabled" });
};
async function resize(width, height) {
  await page.setViewportSize({ width, height });
  await frame();
}
async function theme(value) {
  // Use the saved preference so a focus change cannot reapply the system clock mid-test.
  await page.evaluate(t => {
    localStorage.setItem("lexi-theme-v1", t);
    window.dispatchEvent(new StorageEvent("storage", { key: "lexi-theme-v1", newValue: t }));
  }, value);
  await frame();
  assert.equal(await page.locator("html").getAttribute("data-theme"), value);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "page overflow");
}
async function keyboard(height, top = 0) {
  await page.evaluate(([height, top]) => {
    if (height === innerHeight && top === 0) {
      delete visualViewport.height;
      delete visualViewport.offsetTop;
    } else {
      Object.defineProperties(visualViewport, {
        height: { configurable: true, value: height },
        offsetTop: { configurable: true, value: top },
      });
    }
    visualViewport.dispatchEvent(new Event("resize"));
    visualViewport.dispatchEvent(new Event("scroll"));
  }, [height, top]);
  await frame();
}
async function reachable(locator) {
  const rect = await locator.evaluate(el => {
    const { top, bottom, left, right, width, height } = el.getBoundingClientRect();
    const hit = document.elementFromPoint(left + width / 2, top + height / 2);
    return { top, bottom, left, right, width, height, hit: el.contains(hit), start: visualViewport.offsetTop,
      end: visualViewport.offsetTop + visualViewport.height, limit: innerWidth };
  });
  assert.ok(rect.width >= 44 && rect.height >= 44 && rect.top >= rect.start - 1 && rect.bottom <= rect.end + 1
    && rect.left >= -1 && rect.right <= rect.limit + 1 && rect.hit, locator + " " + JSON.stringify(rect));
}

async function home() {
  await page.goto("/app");
  const book = page.locator(".dashboard-page h1 [data-book-id]");
  const action = page.locator(".dashboard-page article a.button-primary");
  await book.waitFor();
  await action.waitFor();
  const title = await book.innerText();
  // Trigger the real stylesheet on an already mounted title. Sample the first frame
  // explicitly so fast and slow machines exercise the same part of the animation.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const fits = await book.evaluate(el => {
    const fade = el.getAnimations().find(animation => animation.animationName === "lexi-fade-up");
    if (!fade) return document.documentElement.hasAttribute("data-quiet");
    fade.pause();
    const inside = [0, 0.25, 0.5, 0.75, 1].every(fraction => {
      fade.currentTime = fade.effect.getTiming().duration * fraction;
      const text = el.getBoundingClientRect();
      const link = el.closest("a").getBoundingClientRect();
      return text.left >= link.left && text.right <= link.right && text.top >= link.top && text.bottom <= link.bottom;
    });
    fade.finish();
    return inside;
  });
  assert.ok(fits, "book title must fit its link throughout the fade");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await frame();
  let drift = 0;
  // Substitute a synthetic long title in the rendered DOM only, without writing a new wordbook.
  for (const name of [title, "跟着小舟读原著 · A Voyage of Discovery · 第十二辑长篇阅读精选与常用短语"]) {
    await book.evaluate((el, value) => {
      el.parentElement.dataset.label = value;
      el.textContent = value;
    }, name);
    for (const [width, height] of sizes) {
      await resize(width, height);
      let initial;
      for (const mode of ["light", "dark"]) {
        await theme(mode);
        assert.equal(await book.textContent(), name);
        const rectangle = await action.evaluate(el => {
          const r = el.getBoundingClientRect();
          return [r.left + scrollX, r.top + scrollY, r.width, r.height];
        });
        initial ??= rectangle;
        drift = Math.max(drift, ...rectangle.map((v, i) => Math.abs(v - initial[i])));
        assert.ok(drift <= 0.5, JSON.stringify({ width, name, initial, rectangle, drift }));
        if (name === title && width === 390) await shot("home-" + mode);
      }
    }
  }
  console.log("PASS home action across two book titles, six sizes and both themes, max drift", drift, "px");
}

async function chat() {
  await resize(390, 844);
  await page.goto("/study/dict-bovine?track=normal");
  await page.getByRole("heading", { name: "bovine", exact: true }).waitFor();
  const chat = page.getByRole("dialog", { name: "词舟伴学小人问答" });
  await page.getByRole("button", { name: /打开伴学小人/ }).tap();
  const input = chat.getByRole("textbox", { name: "向伴学小人提问" });
  await input.fill("先保留这个草稿");
  const submitted = await input.evaluate(field => {
    field.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    const allowed = field.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Enter", bubbles: true, cancelable: true, isComposing: true,
    }));
    field.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
    return allowed;
  });
  assert.equal(submitted, false);
  for (const [width, height] of [...sizes, sizes[3], sizes[2]]) {
    await resize(width, height);
    const state = await chat.evaluate(el => [
      el.hasAttribute("data-anchored"), el.hasAttribute("data-short"),
      Boolean(el.style.getPropertyValue("--chat-left")), el.hasAttribute("data-enter"),
    ]);
    assert.deepEqual(state, [width > 820, height < 300, width > 820, false], String(width));
    assert.equal(await input.inputValue(), "先保留这个草稿");
    await reachable(input);
    await reachable(button("发送提问"));
    await reachable(button("句中词义"));
    assert.equal(await chat.getByRole("group", { name: "快捷提问" }).getByRole("button").count(), 5);
    if (width === 320 || width === 740) await shot("chat-" + width);
  }
  await button("关闭问答弹窗").click();
  await chat.waitFor({ state: "hidden" });
  console.log("PASS draft, composing Enter, quick questions, short landscape and 820/821 transitions");
}

async function folio() {
  await resize(390, 844);
  await page.goto("/study/dict-patch?track=ai");
  const room = page.locator("[data-ai-course-room]");
  const note = room.getByRole("region", { name: "本词领航批注" });
  const actor = note.locator("[data-mood]");
  await actor.waitFor();
  assert.equal(await actor.getAttribute("data-mood"), "idle");
  const opener = button("打开深潜研习航行手札");
  const journal = room.getByRole("dialog", { name: "深潜研习航行手札" });
  const input = room.getByRole("textbox", { name: "输入中文译文" });
  const lookup = room.getByRole("textbox", { name: "查词或翻译" });
  for (const [width, height] of sizes) {
    await resize(width, height);
    const art = new Set();
    for (const mode of ["light", "dark"]) {
      await theme(mode);
      await page.evaluate(() => window.scrollTo(0, 0));
      await reachable(opener);
      await reachable(lookup);
      if (width === 320 || width === 390) await reachable(button("提交中文译文"));
      assert.equal(await actor.count(), 1);
      art.add(await actor.locator("svg:visible").evaluate(el => el.querySelectorAll("path").length));
      assert.equal(await room.locator('[aria-current="step"]').count(), 1);
      if (width === 740) {
        const passage = await room.locator('p[lang="en"]').first().boundingBox();
        const nav = await page.locator(".mobile-nav").boundingBox();
        assert.ok(passage && nav && passage.y + passage.height <= nav.y, JSON.stringify({ mode, passage, nav }));
      }
      if (width === 320 || width === 390 || width === 740 || width === 1366) {
        await opener.blur();
        await frame();
        assert.equal(await page.locator("html").getAttribute("data-theme"), mode);
        await shot("folio-" + width + "-" + mode);
      }
      await opener.click();
      await journal.waitFor();
      assert.equal(await page.locator("html").getAttribute("data-theme"), mode);
      assert.ok(await journal.evaluate(el => el.matches(":modal") && el.scrollWidth <= el.clientWidth + 1));
      const tabs = journal.getByRole("tab");
      await tabs.first().focus();
      await page.keyboard.press("End");
      assert.equal(await tabs.last().getAttribute("aria-selected"), "true");
      await journal.getByRole("tabpanel", { name: /错题锚点/ }).waitFor();
      await page.keyboard.press("ArrowRight");
      assert.equal(await tabs.first().getAttribute("aria-selected"), "true");
      await page.keyboard.press("Escape");
      await journal.waitFor({ state: "hidden" });
      assert.ok(await opener.evaluate(el => document.activeElement === el));
    }
    assert.equal(art.size, 2, "two distinct inline portraits");
  }
  for (const [width, height, visible, top] of [[320, 568, 248, 32], [390, 844, 360, 64], [740, 270, 168, 16]]) {
    await resize(width, height);
    await input.focus();
    await keyboard(visible, top);
    await reachable(input);
    await reachable(button("提交中文译文"));
    await lookup.fill("patch");
    const results = room.getByRole("region", { name: "快捷查词结果" });
    await results.waitFor();
    await frame();
    await reachable(lookup);
    await reachable(button("清空查词"));
    const bounds = await results.boundingBox();
    assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width && bounds.y + bounds.height <= visible + top + 1,
      JSON.stringify({ width, visible, top, bounds }));
    await button("清空查词").tap();
    assert.equal(await lookup.inputValue(), "");
    await results.waitFor({ state: "hidden" });
    await lookup.blur();
    await keyboard(height);
    assert.equal(await room.getAttribute("data-writing"), null);
  }
  await resize(390, 844);
  await input.fill("推迟行程");
  await frame();
  await button("提交中文译文").click();
  await note.locator('[data-mood="wrong"]').waitFor();
  await page.getByRole("button", { name: /重新推敲/ }).click();
  await input.fill("午夜时分，团队为延误的航班临时拼凑了一份时间表。");
  await button("提交中文译文").click();
  await note.locator('[data-mood="correct"]').waitFor();
  await button("继续对答").click();
  await page.getByRole("button", { name: /Let's patch it with spare fabric\./ }).click();
  await button("进入横线成句").click();
  const slots = room.getByRole("group", { name: "逐词填空输入框" }).getByRole("textbox");
  await slots.last().focus();
  await keyboard(248, 32);
  await reachable(slots.last());
  await keyboard(844);
  for (const [i, word] of ["She", "is", "paching", "a", "hole", "in", "her", "pants"].entries()) {
    await slots.nth(i).fill(word);
  }
  await button("核对成句").click();
  await note.locator('[data-mood="wrong"]').waitFor();
  assert.equal(await room.locator('input[aria-invalid="true"]').count(), 1);
  await slots.nth(2).fill("patching");
  await button("核对成句").click();
  await room.getByText("本词研习完成").waitFor();
  await note.locator('[data-mood="correct"]').waitFor();
  console.log("PASS inline portraits on first load, journal focus, visual viewport, lookup and slot correction");
}
async function thinking() {
  // Hold a local fixture until the portrait actually reflects the pending request.
  await page.route("http://127.0.0.1:11434/v1/chat/completions", async route => {
    try {
      await page.locator('[data-ai-course-room] [data-mood="thinking"]').waitFor();
      await route.fulfill({ json: { choices: [{ message: { content: JSON.stringify({
        passed: true, errorTypes: [], explanation: "测试反馈", suggestions: [],
        referenceTranslation: "你能凭触感分辨出天然丝绸和人造纤维吗？",
      }) } }] } });
    } catch (error) {
      errors.push(error.message);
      await route.abort();
    }
  });
  await page.goto("/study/dict-tell?track=ai");
  await page.getByRole("heading", { name: "tell", exact: true }).waitFor();
  await button("接入 AI").click();
  const config = page.getByRole("dialog", { name: "配置 AI 批改模型" });
  await config.getByRole("button", { name: "自定义 / 本地模型" }).click();
  await config.getByPlaceholder("sk-...").fill("local-fixture-only");
  await config.getByRole("button", { name: "保存并启用" }).click();
  await config.waitFor({ state: "hidden" });
  await page.getByRole("textbox", { name: "输入中文译文" }).fill("你能靠摸来分辨真丝和人造纤维吗？");
  await frame();
  await button("提交中文译文").click();
  await page.getByText("测试反馈", { exact: true }).waitFor();
  await page.locator('[data-ai-course-room] [data-mood="correct"]').waitFor();
  console.log("PASS thinking and correct portraits with an intercepted grading response");
}

try {
  await home();
  await chat();
  await folio();
  await thinking();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
