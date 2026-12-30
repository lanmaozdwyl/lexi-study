import assert from "node:assert/strict";
import { formattedCount, ielts, skippedIelts } from "./fixtures/deck-counts.mjs";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const { chromium } = createRequire(import.meta.url)(
  process.env.LEXI_PWA_PLAYWRIGHT ||
    "/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright",
);

const rawOrigin = process.env.LEXI_APP_ORIGIN;
assert.ok(rawOrigin, "LEXI_APP_ORIGIN is required");
const origin = new URL(rawOrigin);
const readOnlyPublic = process.env.LEXI_PUBLIC_READONLY === "1";
if (!readOnlyPublic) {
  assert.equal(origin.hostname, "127.0.0.1");
}

const chromePath =
  process.env.LEXI_PWA_CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const shotsDir = process.env.LEXI_SHOTS_DIR || "";
if (shotsDir) {
  await mkdir(shotsDir, { recursive: true });
}

const errors = [];
const failedRequests = [];

async function shot(page, name) {
  if (!shotsDir) return;
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(220);
  await page.screenshot({ path: join(shotsDir, `${name}.png`), animations: "disabled", fullPage: true });
}

async function assertNoOverflow(page, label, widths = [320, 390, 1280]) {
  const prev = page.viewportSize() || { width: 1280, height: 860 };
  for (const width of widths) {
    await page.setViewportSize({ width, height: 860 });
    await page.waitForTimeout(160);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    assert.equal(overflow, false, `${label} horizontal overflow at width ${width}`);
  }
  await page.setViewportSize(prev);
}

async function switchTheme(page, target) {
  const current = await page.evaluate(
    () => document.documentElement.getAttribute("data-theme") || "light",
  );
  if (current === target) return;
  await page.getByRole("button", { name: "切换深浅色主题" }).click();
  await page.waitForFunction((mode) => document.documentElement.getAttribute("data-theme") === mode, target);
  await page.waitForTimeout(350);
  if (target === "dark") {
    const rgb = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const match = rgb.match(/\d+/g);
    assert.ok(match && match.length >= 3, `unexpected dark background: ${rgb}`);
    assert.ok(Number(match[0]) < 60 && Number(match[1]) < 60 && Number(match[2]) < 60, `expected dark bg RGB < 60, got ${rgb}`);
  }
}

const browser = await chromium.launch({ executablePath: chromePath, headless: true });

try {
  const context = await browser.newContext({
    baseURL: origin.origin,
    viewport: { width: 1280, height: 860 },
    serviceWorkers: "block",
  });
  context.setDefaultTimeout(readOnlyPublic ? 40000 : 20000);
  const waitMode = process.env.LEXI_WAIT_MODE || "load";

  const page = await context.newPage();
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("response", (res) => {
    const u = new URL(res.url());
    if (u.origin === origin.origin && res.status() >= 500) {
      failedRequests.push(`${res.status()} ${u.pathname}`);
    }
  });

  // Seed realistic study progress for visual & analytics verification
  if (!readOnlyPublic) {
    await page.goto("/app", { waitUntil: waitMode });
    await page.evaluate(() => {
      const now = Date.now();
      const day = 86_400_000;
      const iso = (offsetMs) => new Date(now + offsetMs).toISOString();
      const fmt = (offsetDays) => {
        const d = new Date(now + offsetDays * day);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      };
      const progress = {
        version: 2,
        dailyGoal: 15,
        activeWordbook: "official-cet4",
        words: {
          "dict-government": { attempts: 2, correct: 2, stage: 2, dueAt: iso(3 * day), lastAnsweredAt: iso(-1 * day), mistaken: false, stability: 4 },
          "dict-system": { attempts: 3, correct: 1, stage: 1, dueAt: iso(-2 * 3600_000), lastAnsweredAt: iso(-2 * day), mistaken: true, stability: 1 },
          "dict-however": { attempts: 4, correct: 4, stage: 4, dueAt: iso(14 * day), lastAnsweredAt: iso(-0.5 * day), mistaken: false, stability: 18 },
          "dict-provide": { attempts: 2, correct: 2, stage: 2, dueAt: iso(5 * day), lastAnsweredAt: iso(-1 * day), mistaken: false, stability: 6 },
        },
        activity: {
          [fmt(-5)]: ["dict-government", "dict-system"],
          [fmt(-3)]: ["dict-provide", "dict-however"],
          [fmt(-1)]: ["dict-government", "dict-provide", "dict-however"],
          [fmt(0)]: ["dict-however", "dict-provide"],
        },
      };
      localStorage.setItem("lexi-study-progress-v2", JSON.stringify(progress));
    });
  }

  // 1. /app: 3D book studio card + 4 analytics tabs + slide-over BookSwitcherDrawer
  await page.goto("/app", { waitUntil: waitMode });
  await page.getByRole("region", { name: "学习主看板" }).waitFor();
  await page.getByRole("button", { name: "切换词书" }).waitFor();
  await page.getByText(/Lv\.3 · B2/).first().waitFor();

  // Exercise all 4 analytics tabs
  const tabs = page.getByRole("tablist", { name: "学习分析维度" });
  await tabs.getByRole("tab", { name: /记忆曲线/ }).click();
  await page.getByRole("img", { name: "30 天记忆遗忘曲线预测" }).waitFor();
  await tabs.getByRole("tab", { name: /稳固分布/ }).click();
  await page.getByText("长期稳固").waitFor();
  await tabs.getByRole("tab", { name: /能力诊断/ }).click();
  await page.getByText("语境辨义").waitFor();
  await tabs.getByRole("tab", { name: /学习节奏/ }).click();
  await page.getByRole("img", { name: "近 14 天学习量与未来 7 天复习负荷" }).waitFor();

  await assertNoOverflow(page, "/app (light)");
  await shot(page, "m19-app-light");

  // Dark mode screenshot & check
  await switchTheme(page, "dark");
  await assertNoOverflow(page, "/app (dark)");
  await shot(page, "m19-app-dark");
  await switchTheme(page, "light");

  // Slide-over BookSwitcherDrawer: verify Lv.1-Lv.8 & switch to IELTS
  await page.getByRole("button", { name: "切换词书" }).click();
  const drawer = page.getByRole("dialog", { name: "切换词书" });
  await drawer.waitFor();
  await drawer.getByText("Lv.1 · A2", { exact: false }).waitFor();
  await drawer.getByText("Lv.6 · C1", { exact: false }).waitFor();
  await drawer.getByText("Lv.8 · C2", { exact: false }).waitFor();
  await shot(page, "m19-drawer-light");
  await drawer.getByRole("button", { name: /雅思核心词汇/ }).click();
  await drawer.waitFor({ state: "hidden" });
  await page.getByRole("heading", { name: "雅思核心词汇" }).waitFor();
  await page.getByText(`已精简 ${formattedCount(skippedIelts)} 基础词`).waitFor();

  // 2. /wordbooks: difficulty badges & pruned counts + live floor toggle
  await page.goto("/wordbooks", { waitUntil: waitMode });
  await page.getByRole("button", { name: "背诵设置" }).click();
  await page.getByRole("region", { name: "全局基础词精简与乱序设置" }).waitFor();
  await page.getByText(formattedCount(ielts)).first().waitFor();
  await assertNoOverflow(page, "/wordbooks");
  await shot(page, "m19-wordbooks-light");

  await page.getByRole("combobox", { name: "跳过简单词等级" }).selectOption("none");
  await page.getByText("5,040 词").first().waitFor();
  await page.getByRole("combobox", { name: "跳过简单词等级" }).selectOption("auto");
  await page.getByText(`已自动精简 ${formattedCount(skippedIelts)}`).first().waitFor();

  // 3. /study?mode=extra on official-ielts: verify fresh words are tiered-shuffled & auto-pruned
  await page.goto("/study?mode=extra", { waitUntil: waitMode });
  await page.locator(".question-card").waitFor();
  await page.getByRole("button", { name: "学习设置", exact: true }).click();
  await page.getByLabel("乱序与精简设置").waitFor();
  await page.getByRole("button", { name: "关闭学习设置" }).click();
  const freshWord = (await page.locator("main h1").first().innerText()).trim().toLowerCase();
  for (const basic of ["on", "say", "as", "go", "all", "get", "one", "time"]) {
    assert.notEqual(freshWord, basic, `IELTS tiered-shuffled extra study should skip basic word "${basic}"`);
  }

  // Test manual "移出计划" and undo
  await page.getByRole("button", { name: "移出计划", exact: true }).click();
  await page.getByRole("button", { name: "确认移出", exact: true }).click();
  await page.getByText(`已将「${freshWord}」移出学习计划`).waitFor();
  await page.getByRole("button", { name: "撤销移出" }).click();
  await page.waitForFunction((w) => {
    const h1 = document.querySelector("main h1");
    return h1 && h1.textContent.trim().toLowerCase() === w;
  }, freshWord);

  // A retired persona preference must never restore a second character.
  await page.evaluate(() => localStorage.setItem("lexi-companion-v1", JSON.stringify({ persona: "sprite", locked: true })));
  await page.getByRole("button", { name: /打开伴学小人「小舟」提问/ }).click();
  const companionDialog = page.getByRole("dialog", { name: "词舟伴学小人问答" });
  await companionDialog.waitFor();
  await companionDialog.getByText("小舟", { exact: true }).waitFor();
  assert.equal(await companionDialog.getByRole("button", { name: /切换伴学形象|换形象|词小灵/ }).count(), 0);

  await companionDialog.getByRole("textbox", { name: "向伴学小人提问" }).fill("tore");
  await companionDialog.getByRole("button", { name: "发送提问" }).click();
  await companionDialog.getByText(/tear/i).first().waitFor();

  await assertNoOverflow(page, "/study (companion open)");
  await shot(page, "m19-study-companion-light");
  // The native modal makes the theme control outside it inert.
  await page.keyboard.press("Escape");
  await companionDialog.waitFor({ state: "hidden" });
  await switchTheme(page, "dark");
  await page.getByRole("button", { name: /打开伴学小人「小舟」提问/ }).click();
  await companionDialog.waitFor();
  await shot(page, "m19-study-companion-dark");
  await companionDialog.getByRole("button", { name: "关闭问答弹窗" }).click();
  await companionDialog.waitFor({ state: "hidden" });
  await switchTheme(page, "light");

  // A reload also keeps a single 小舟.
  await page.reload({ waitUntil: waitMode });
  await page.getByRole("button", { name: /打开伴学小人「小舟」提问/ }).waitFor();

  assert.deepEqual(errors, [], `Unexpected page errors: ${errors.join("; ")}`);
  assert.deepEqual(failedRequests, [], `Unexpected 5xx responses: ${failedRequests.join("; ")}`);
  console.log("PASS m19-cling-upgrade-browser");
} finally {
  await browser.close();
}
