// Exercise what is visible *before* the driver can scroll a button into view.
// Run against a loopback guest profile. Network requests off this origin are blocked.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
const engine = process.env.LEXI_READING_BROWSER || "chromium";
assert.ok(["chromium", "webkit", "firefox"].includes(engine));
const playwright = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const browser = await playwright[engine].launch({
  executablePath: engine === "chromium" ? process.env.LEXI_PWA_CHROME : undefined, headless: true,
});
const shots = process.env.LEXI_SHOTS_DIR;
if (shots) await mkdir(shots, { recursive: true });
const errors = [];

async function reading(theme) {
  const page = await browser.newPage({
    baseURL: origin.origin, serviceWorkers: "block", viewport: { width: 390, height: 844 },
    hasTouch: true, isMobile: engine !== "firefox", reducedMotion: "reduce",
    storageState: { cookies: [], origins: [{ origin: origin.origin, localStorage: [{ name: "lexi-theme-v1", value: theme }] }] },
  });
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(10_000);
  await page.route("**/*", route => new URL(route.request().url()).origin === origin.origin ? route.continue() : route.abort());
  const button = name => page.getByRole("button", { name, exact: true });
  const frame = () => page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  async function size(width, height) {
    await page.setViewportSize({ width, height });
    await frame();
  }
  async function shot(name) {
    if (shots) await page.screenshot({ path: join(shots, name + "-" + theme + ".png"), animations: "disabled" });
  }
  async function keyboard(height = null, offsetTop = 0) {
    await page.evaluate(({ height, offsetTop }) => {
      if (height === null) {
        delete visualViewport.height;
        delete visualViewport.offsetTop;
      } else {
        Object.defineProperties(visualViewport, {
          height: { configurable: true, value: height }, offsetTop: { configurable: true, value: offsetTop },
        });
      }
      visualViewport.dispatchEvent(new Event("resize"));
      visualViewport.dispatchEvent(new Event("scroll"));
    }, { height, offsetTop });
    await frame();
  }
  async function visible(locator, control = true) {
    await locator.waitFor();
    await frame();
    const info = await locator.evaluate(el => {
      const r = el.getBoundingClientRect();
      const nav = document.querySelector(".mobile-nav")?.getBoundingClientRect();
      const header = document.querySelector(".topbar");
      const inDialog = el.closest("dialog");
      const sticky = !inDialog && header && getComputedStyle(header).position === "sticky";
      const top = Math.max(visualViewport.offsetTop, sticky ? header.getBoundingClientRect().bottom : 0);
      const edge = Math.min(visualViewport.offsetTop + visualViewport.height, nav?.height && !inDialog ? nav.top : innerHeight);
      return {
        viewport: [innerWidth, innerHeight], top, edge, box: r.toJSON(),
        theme: document.documentElement.dataset.theme,
        overflow: document.documentElement.scrollWidth > innerWidth + 1,
        hit: el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)),
      };
    });
    const r = info.box;
    assert.equal(info.theme, theme);
    assert.ok(!info.overflow && r.top >= info.top - 1 && r.bottom <= info.edge + 1 &&
      r.left >= -1 && r.right <= info.viewport[0] + 1 && info.hit &&
      (!control || (r.width >= 44 && r.height >= 44)), locator + " " + JSON.stringify(info));
  }

  await page.goto("/app");
  const action = page.getByRole("link", { name: "开始学习", exact: true });
  await action.waitFor();
  for (const [w,h] of [
    [320,568],[360,640],[375,667],[390,844],[540,270],[568,320],[640,320],[641,320],[720,360],[740,270],
    [800,360],[812,375],[820,375],[821,375],[844,390],[896,414],[915,412],[932,430],[1024,768],[1366,830],
  ]) {
    await size(w,h);
    await visible(action);
    if (theme === "dark") await visible(button("海浪声"));
    if (w === 540 || w === 740) {
      const plan = page.locator(".goal-control > summary");
      await plan.click();
      const form = page.locator('form[aria-label="学习计划设置"]');
      await form.waitFor();
      const box = await form.boundingBox();
      assert.ok(box && box.x >= 0 && box.x + box.width <= w + 1, "plan popover escaped left/right at " + w + "x" + h + " " + JSON.stringify(box));
      await page.keyboard.press("Escape");
      await form.waitFor({ state: "hidden" });
    }
    if (w === 740) await shot("home-740");
  }

  await size(320,568);
  await page.goto("/study/dict-bovine?track=normal");
  await page.getByRole("heading", { name: "bovine", exact: true }).waitFor();
  await page.getByRole("button", { name: /打开伴学小人/ }).tap();
  const chat = page.getByRole("dialog", { name: "词舟伴学小人问答" });
  const draft = chat.getByRole("textbox");
  const log = chat.getByRole("log");
  await draft.fill("先记下这个问题");
  const quote = log.locator("blockquote");
  await visible(quote, false);
  assert.ok(await quote.evaluate(el => el.scrollHeight <= el.clientHeight + 1), "nested scrolling clips the original sentence");
  await shot("source-320");
  await button("看更多例句").tap();
  const answer = log.getByText(/bovine 例句精选/);
  await answer.waitFor();
  await visible(button("回看本题原句"));
  await button("回看本题原句").tap();
  await visible(quote, false);
  await size(390,844);
  await size(320,568);
  assert.equal(await log.evaluate(el => el.scrollTop), 0);
  await size(740,270);
  await visible(button("回到最新回答"));
  assert.equal(await log.evaluate(el => el.scrollTop), 0);
  await button("回到最新回答").tap();
  await visible(button("回看本题原句"));
  assert.ok(await answer.evaluate(el => {
    const text = document.createRange();
    text.selectNodeContents(el);
    const first = text.getClientRects()[0];
    return first && el.contains(document.elementFromPoint(first.left + 3, first.top + first.height / 2));
  }), "latest answer is hidden");
  for (const [w,h] of [[320,568],[740,270],[320,568],[320,265],[320,234],[320,235],[390,235],[390,300],[320,568]]) {
    await size(w,h);
    await visible(button("回看本题原句"));
    const offset = await log.evaluate(el =>
      el.lastElementChild.getBoundingClientRect().top - el.getBoundingClientRect().top);
    assert.ok(Math.abs(offset - 8) <= 2, "answer shifted at " + w + "x" + h + " to " + offset);
    // Checking the bubble alone misses clipping below the dictionary badge.
    const line = await answer.evaluate(el => {
      const text = document.createRange();
      text.selectNodeContents(el);
      const first = text.getClientRects()[0];
      const box = el.closest('[role="log"]').getBoundingClientRect();
      return { top: first.top - box.top, bottom: first.bottom - box.top, height: box.height };
    });
    assert.ok(line.top >= 0 && line.bottom <= line.height,
      "first answer line clipped at " + w + "x" + h + " " + JSON.stringify(line));
  }
  assert.equal(await draft.inputValue(), "先记下这个问题");
  assert.equal(await log.getByText("词典速答", { exact: true }).count(), 1);
  await shot("reply-320");
  // ZTE 8012N with Sogou in Chrome: 773 × 271 layout, 53.5 CSS pixels
  // visible. Check the actual first line and hit targets before tapping.
  await size(773,271);
  await draft.focus();
  for (const [usable, inset] of [[53.5,0],[53.5,96],[167,0],[168,0]]) {
    await keyboard(usable, inset);
    for (const el of [draft, button("发送提问"), button("关闭问答弹窗"), button("回看本题原句")]) {
      await visible(el);
    }
    assert.ok(await answer.evaluate(el => {
      const text = document.createRange();
      text.selectNodeContents(el);
      const line = text.getClientRects()[0];
      const box = el.closest('[role="log"]').getBoundingClientRect();
      return line && line.top >= box.top && line.bottom <= box.bottom &&
        el.contains(document.elementFromPoint(line.left + 2, line.top + line.height / 2));
    }), "first line hidden above keyboard at " + usable);
    assert.equal(await draft.inputValue(), "先记下这个问题");
  }
  await keyboard(53.5);
  await shot("reply-keyboard-53");
  await button("回看本题原句").tap();
  await visible(button("回到最新回答"));
  assert.equal(await log.evaluate(el => el.scrollTop), 0);
  await button("回到最新回答").tap();
  await visible(button("回看本题原句"));
  assert.equal(await draft.inputValue(), "先记下这个问题");
  await size(320,568);
  await visible(draft);
  await visible(button("关闭问答弹窗"));
  assert.ok(await log.evaluate(el => el.clientHeight >= 36), "narrow keyboard squeezed the transcript");
  assert.ok(await log.evaluate(el => el.scrollWidth <= el.clientWidth + 1), "horizontal scroll in transcript");
  await button("关闭问答弹窗").tap();
  await chat.waitFor({ state: "hidden" });
  await keyboard();

  const room = page.locator("[data-ai-course-room]");
  const journal = button("打开深潜研习航行手札");
  const dialog = page.getByRole("dialog", { name: "深潜研习航行手札" });
  for (const [w,h] of [[320,568],[390,844],[740,270],[1366,830]]) {
    await size(w,h);
    await page.goto("/study/dict-patch?track=ai");
    const input = page.getByRole("textbox", { name: "输入中文译文" });
    if (w === 320 || w === 740) {
      if (w === 320) {
        await visible(button("提交中文译文"));
        await visible(button("跳过此步"));
      }
      const lookup = room.getByRole("textbox", { name: "查词或翻译" });
      const results = room.getByRole("region", { name: "快捷查词结果" });
      const hits = results.getByRole("button");
      const partial = "午夜时，我想用临时拼凑";
      await input.fill(partial);
      await lookup.fill("pa");
      await hits.nth(5).waitFor();
      assert.ok(await hits.evaluateAll(rows => rows.every(el =>
        el.clientHeight >= 44 && el.clientHeight + 1 >= el.scrollHeight && el.clientWidth + 1 >= el.scrollWidth
      )), "long definitions overlap or clip");
      await shot("lookup-" + w);
      await lookup.press("ArrowDown");
      assert.ok(await hits.first().evaluate(el => el === document.activeElement));
      await page.keyboard.press("ArrowUp");
      assert.ok(await lookup.evaluate(el => el === document.activeElement));
      await lookup.press("ArrowUp");
      assert.ok(await hits.last().evaluate(el => el === document.activeElement));
      await visible(hits.last());
      await input.focus();
      await results.waitFor({ state: "hidden" });
      assert.equal(await input.inputValue(), partial);
      assert.equal(await lookup.inputValue(), "pa");
      await lookup.focus();
      await hits.first().waitFor();
      // The heading sits behind the open panel on small screens. Tap the exposed gutter.
      const panel = await results.boundingBox();
      assert.ok(panel && panel.x >= 6);
      await page.touchscreen.tap(panel.x - 5, panel.y + 18);
      await results.waitFor({ state: "hidden" });
      await lookup.tap();
      await hits.first().waitFor();
      await lookup.dispatchEvent("keydown", { key: "Escape", isComposing: true });
      assert.equal(await lookup.inputValue(), "pa");
      await lookup.press("Escape");
      await results.waitFor({ state: "hidden" });
      assert.equal(await lookup.inputValue(), "");
      assert.equal(await input.inputValue(), partial);
    }
    if (w === 320) {
      await input.fill("只写了一半");
      await button("提交中文译文").tap();
      await visible(button("重新推敲"));
      await button("重新推敲").tap();
      await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "输入中文译文");
      assert.equal(await input.inputValue(), "只写了一半");
      await visible(input);
      await visible(button("提交中文译文"));
    }
    await input.fill("午夜时分，团队为延误的航班临时拼凑了一份时间表。");
    if (w === 390) {
      // The keyboard pans the visual viewport without resizing the layout.
      // Losing the inset on mousedown used to move the button before mouseup.
      await keyboard(360, 64);
      const lookup = room.getByRole("textbox", { name: "查词或翻译" });
      await lookup.fill("pa");
      await room.getByRole("region", { name: "快捷查词结果" }).getByRole("button").first().waitFor();
      await button("清空查词").tap();
      assert.equal(await lookup.inputValue(), "");
      await input.focus();
      await frame();
    }
    await button("提交中文译文").tap();
    if (w === 390) {
      await keyboard();
    }
    await visible(button("继续对答"));
    await shot("pass-" + w);
    if (w === 1366) {
      await journal.press("Enter");
      await dialog.waitFor();
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      await button("继续对答").press("Enter");
    } else await button("继续对答").tap();
    const speaker = room.getByText("露营同伴 对你说");
    await visible(speaker, false);
    await shot("dialogue-" + w);
    if (w === 1366) {
      await page.keyboard.press("Control+a");
      await page.keyboard.press("Meta+a");
      assert.equal(await button("进入横线成句").count(), 0);
      await page.keyboard.press("b");
      await room.getByText(/再想想/).waitFor();
      await page.keyboard.press("1");
    } else await page.getByRole("button", { name: /Let's patch it with spare fabric/ }).tap();
    await visible(button("进入横线成句"));
    await visible(room.getByText(/回应贴切/), false);
    await shot("feedback-" + w);
    await button("进入横线成句").tap();
    const slots = room.getByRole("group", { name: "逐词填空输入框" }).getByRole("textbox");
    await slots.first().waitFor();
    await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label")?.startsWith("第 1 个单词"));
    await visible(room.getByRole("heading", { name: "她正在给裤子缝补丁。" }), false);
    await visible(slots.first());
    await shot("compose-" + w);
    // Real key presses exercise word-to-word movement. Firefox treats a single
    // fill of an entire sentence as an IME composition, not a paste.
    const sentence = "She is patching a hole in her pants";
    await page.keyboard.type(sentence);
    assert.deepEqual(await slots.evaluateAll(fields => fields.map(el => el.value)), sentence.split(" "));
    if (w === 320) {
      await visible(button("核对成句"));
      await slots.nth(2).fill("paching");
      await slots.nth(3).fill("");
      await button("核对成句").tap();
      await visible(slots.nth(2));
      assert.ok(await slots.nth(2).evaluate(el => el === document.activeElement));
      const group = room.getByRole("group", { name: "逐词填空输入框" });
      assert.equal(await group.locator('[aria-invalid="true"]').count(), 2);
      for (const label of ["有误", "漏填"]) {
        const tag = group.getByText(label, { exact: true });
        await visible(tag, false);
        assert.ok(await tag.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      }
      await shot("correction-" + w);
      // The error message grows a line. Keep the first incorrect slot
      // and the entire check button above the keyboard, without a driver scroll.
      await keyboard(366);
      await visible(slots.nth(2));
      await visible(button("核对成句"));
      await keyboard();
      await slots.nth(2).fill("patching");
      await slots.nth(3).fill("a");
      assert.equal(await group.locator('[aria-invalid="true"]').count(), 0);
    }
    await button("核对成句").tap();
    await visible(room.getByText("本词研习完成"), false);
    await shot("complete-" + w);
    const ledger = () => page.evaluate(() => localStorage.getItem("lexi-ai-course-v1:guest"));
    const completed = await ledger();
    assert.ok(completed && JSON.parse(completed).learned["dict-patch"]);
    const note = room.getByRole("region", { name: "本词领航批注" });
    assert.equal(await room.getByRole("list", { name: "本词三步批注" }).locator("li").count(), 3);
    assert.equal(await button("查看原句").getAttribute("aria-expanded"), "false");
    await button("查看原句").press("Enter");
    await visible(note.getByText(sentence + ".", { exact: true }), false);
    await visible(button("朗读原句"));
    await visible(button("上一句陪练"));
    await shot("recall-" + w);
    await button("上一句陪练").tap();
    assert.equal(await button("查看回应").getAttribute("aria-expanded"), "false");
    await button("查看回应").tap();
    await visible(note.getByText("Let's patch it with spare fabric.", { exact: true }), false);
    await button("上一句陪练").tap();
    await button("查看原句").tap();
    await visible(note.getByText(/At midnight, the team patched together/), false);
    await button("收起原句").tap();
    assert.equal(await button("查看原句").getAttribute("aria-expanded"), "false");
    await button("下一句陪练").tap();
    assert.equal(await button("查看回应").getAttribute("aria-expanded"), "false");
    assert.equal(await ledger(), completed, "replaying examples changed the course ledger");
    await button("打开航行手札").press("Enter");
    await dialog.waitFor();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await button("重练本词").press("Enter");
    await visible(journal);
    await input.waitFor();
    assert.equal(await input.inputValue(), "");
  }
  await page.close();
  console.log("PASS", engine, theme, "home, chat reading position, lookup, stage transitions, recall and keyboard controls");
}

try {
  await reading("light");
  await reading("dark");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
