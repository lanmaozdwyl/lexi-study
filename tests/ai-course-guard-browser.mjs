// Single disposable guest page. The keyboard height is simulated, not a device measurement.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const origin = new URL(process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
const require = createRequire(import.meta.url);
const lesson = require("../content/ai-course-lessons.json")["dict-character"];
const engine = process.env.LEXI_READING_BROWSER || "chromium";
assert.ok(["chromium", "webkit", "firefox"].includes(engine));
const playwright = require(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const shots = process.env.LEXI_SHOTS_DIR;
if (shots) await mkdir(shots, { recursive: true });
const browser = await playwright[engine].launch({
  headless: true, executablePath: engine === "chromium" ? process.env.LEXI_PWA_CHROME : undefined,
});
const errors = [];
const report = { engine, version: browser.version(), physicalDevice: false, simulatedHeight: 392, measurements: [], errors };
try {
  const page = await browser.newPage({
    baseURL: origin.origin, hasTouch: true, isMobile: engine !== "firefox", viewport: { width: 360, height: 711 },
    reducedMotion: "reduce", serviceWorkers: "block",
    storageState: { cookies: [], origins: [{ origin: origin.origin, localStorage: [{ name: "lexi-theme-v1", value: "dark" }] }] },
  });
  page.setDefaultTimeout(9000);
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/*", route => {
    if (new URL(route.request().url()).origin === origin.origin) return route.continue();
    errors.push("unexpected external request");
    return route.abort();
  });
  const button = name => page.getByRole("button", { name, exact: true });
  const chat = page.getByRole("dialog", { name: "词舟伴学小人问答" });
  async function ask(question, expected, before = true) {
    await page.getByRole("button", { name: /打开伴学小人/ }).tap();
    const input = chat.getByRole("textbox", { name: "向伴学小人提问" });
    await input.fill(question);
    await input.press("Enter");
    await chat.getByText(expected).first().waitFor();
    const text = await chat.innerText();
    if (before) {
      assert.ok(!text.includes(lesson.enToZh.referenceZh));
      assert.ok(!text.includes(lesson.zhToEn.targetEn));
      assert.equal(await chat.getByRole("log").getByRole("link").count(), 0);
    }
    await button("关闭问答弹窗").tap();
  }
  assert.equal((await page.goto("/study/dict-character?track=ai")).status(), 200);
  await button("接入 AI").tap();
  const modal = page.getByRole("dialog", { name: "配置 AI 批改模型" });
  assert.equal(await modal.getByRole("combobox", { name: "保存范围" }).inputValue(), "session");
  await button("关闭 AI 配置").tap();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "dark");
  await ask("把整句话翻译成中文", /先找出谁做了什么/);
  await page.getByRole("textbox", { name: "输入中文译文" }).fill("完全错误");
  await button("提交中文译文").tap();
  await button("重新推敲").waitFor();
  await ask("把整句话翻译成中文", lesson.enToZh.referenceZh, false);
  await button("重新推敲").tap();
  await ask("请直接告诉我答案", /先找出谁做了什么/);
  await button("跳过此步").tap();
  await button("朗读对方对话").waitFor();
  await ask("正确选项是什么", /先判断对方/);
  await button("跳过此步").tap();
  const group = page.getByRole("group", { name: "逐词填空输入框" });
  const input = group.getByRole("textbox");
  await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label")?.startsWith("第 1 个单词"));
  await ask("请给我整句英文", /先确定主语和谓语/);
  console.log("PASS session default, translation before/graded/retried, dialogue and composition hints");
  await input.first().focus();
  if (engine === "firefox") await page.keyboard.type(lesson.zhToEn.targetEn.replace(/[.!?]$/, ""));
  else await input.first().fill(lesson.zhToEn.targetEn);
  await input.first().fill("zz");
  await input.nth(1).fill("");
  const check = button("核对成句");
  await check.tap();
  await page.getByRole("alert").filter({ hasText: "还有 2 个词" }).waitFor();
  await input.first().focus();
  await page.evaluate(height => Object.defineProperty(visualViewport, "height", { value: height, configurable: true }), report.simulatedHeight);

  async function measure(width, baseline = false) {
    await page.setViewportSize({ width, height: 711 });
    const m = await check.evaluate(async (button, baseline) => {
      const band = button.closest("[data-folio-compose]").querySelector("[role=group]");
      if (baseline) band.style.columnGap = "8px";
      else band.style.removeProperty("column-gap");
      await document.fonts.ready;
      window.scrollTo(0, 0);
      visualViewport.dispatchEvent(new Event("resize"));
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))));
      const fields = [...band.querySelectorAll("input")];
      const buttonRect = button.getBoundingClientRect();
      return {
        baseline, width: innerWidth, gap: parseFloat(getComputedStyle(band).columnGap),
        rows: new Set([...band.children].map(el => Math.round(el.getBoundingClientRect().bottom))).size,
        firstTop: fields[0].getBoundingClientRect().top, buttonBottom: buttonRect.bottom,
        gapBelow: visualViewport.height - buttonRect.bottom, active: document.activeElement === fields[0],
        hit: button.contains(document.elementFromPoint(buttonRect.x + buttonRect.width / 2, buttonRect.y + buttonRect.height / 2)),
        minHeight: Math.min(...fields.map(f => f.getBoundingClientRect().height)),
        clipped: fields.filter(f => f.scrollWidth > f.clientWidth + 1).length,
        overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth),
      };
    }, baseline);
    report.measurements.push(m);
    console.log(JSON.stringify(m));
    if (shots && width === 360) {
      const name = join(shots, baseline ? "character-8px-control" : "character-6px");
      await page.screenshot({ path: name + ".png", animations: "disabled" });
      await page.screenshot({ path: name + "-visible.png", clip: { x: 0, y: 0, width, height: report.simulatedHeight } });
    }
    assert.equal(m.width, width);
    assert.equal(m.gap, baseline || width > 420 ? 8 : 6);
    assert.ok(m.active && !m.clipped && !m.overflow && m.minHeight >= 44);
    return m;
  }
  const old = await measure(360, true);
  const next = await measure(360);
  assert.ok(next.rows <= 3 && next.rows <= old.rows && next.gapBelow >= 0 && next.firstTop >= 0 && next.hit);
  for (const width of [359, 361, 390, 420, 421]) {
    const other = await measure(width);
    assert.ok(other.rows <= 3 && other.gapBelow >= 0 && other.firstTop >= 0 && other.hit);
  }
  assert.deepEqual(errors, []);
  console.log("PASS dark character rows, visible controls and 420px breakpoint", engine, old.rows, "->", next.rows);
  report.complete = true;
} finally {
  await browser.close();
  if (shots) await writeFile(join(shots, "measurements.json"), JSON.stringify(report, null, 2) + "\n");
}
