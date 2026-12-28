// Isolated loopback production browser verification for the mobile compact install banner.
// Uses an external Playwright installation and synthetic beforeinstallprompt events.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_PWA_ORIGIN || "");
assert.equal(origin.origin, process.env.LEXI_APP_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.protocol, "http:");
assert.ok(Number(origin.port) > 42105 && origin.port !== "3000", "Use dedicated isolated loopback port");
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR || ""), /^\/tmp\/lexi-/);

const shotsDir = process.env.LEXI_INSTALL_SHOTS || process.env.LEXI_TEST_OUTPUT || "";
if (shotsDir) await mkdir(shotsDir, { recursive: true });

const workerFile = new URL("../public/sw.js", import.meta.url);
const originalWorker = await readFile(workerFile, "utf8");
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const workerHashBefore = hash(originalWorker);

const browser = await chromium.launch({
  executablePath: process.env.LEXI_PWA_CHROME,
  headless: true,
});

const errors = [];
const attachErrorWatch = (context) => {
  context.setDefaultTimeout(12000);
  context.on("page", (tab) => tab.on("pageerror", (error) => errors.push(error.message)));
};

async function until(target, predicate, description = "browser condition") {
  for (let attempt = 0; attempt < 200; attempt++) {
    if (await target.evaluate(predicate)) return;
    await pause(50);
  }
  throw new Error("Timed out waiting for " + description);
}

async function waitForPageReady(page, routePath) {
  if (routePath === "/app") {
    await page.locator(".dashboard-page a.button-primary").waitFor();
  } else {
    await page.locator(".question-card .answer-option").first().waitFor();
  }
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
}

async function dispatchInstallPrompt(page, outcome = "accepted") {
  return page.evaluate((choiceOutcome) => {
    window.__lexiInstallCalls = window.__lexiInstallCalls || 0;
    const event = new Event("beforeinstallprompt", { cancelable: true });
    Object.defineProperty(event, "prompt", {
      value: async () => {
        window.__lexiInstallCalls += 1;
      },
    });
    Object.defineProperty(event, "userChoice", {
      value: Promise.resolve({ outcome: choiceOutcome, platform: "web" }),
    });
    const notCancelled = window.dispatchEvent(event);
    return { prevented: !notCancelled };
  }, outcome);
}

function parseRgb(color) {
  const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  assert.ok(match, `Unexpected RGB color: ${color}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function contrastRatio(fg, bg) {
  const lum = (rgb) => {
    const [r, g, b] = rgb.map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const l1 = lum(parseRgb(fg));
  const l2 = lum(parseRgb(bg));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

async function capture(page, name) {
  if (!shotsDir) return;
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  await page.screenshot({ path: join(shotsDir, name + ".png"), animations: "disabled" });
}

async function inspectBannerLayout(page, routePath, width, height) {
  await page.setViewportSize({ width, height });
  await waitForPageReady(page, routePath);
  const banner = page.locator('aside[aria-label="安装、网络与版本提示"]');
  await banner.getByText("将词舟添加到设备", { exact: true }).waitFor();

  const metrics = await page.evaluate(({ route, expectedWidth, expectedHeight }) => {
    const aside = document.querySelector('aside[aria-label="安装、网络与版本提示"]');
    const installBtn = [...aside.querySelectorAll("button")].find((b) => b.textContent?.trim() === "安装词舟");
    const dismissBtn = [...aside.querySelectorAll("button")].find((b) => b.textContent?.trim() === "暂不安装");
    const desc = aside.querySelector("p");
    const topbar = document.querySelector(".topbar");
    const mobileNav = document.querySelector(".mobile-nav");
    const primaryTarget = route === "/app"
      ? document.querySelector(".dashboard-page a.button-primary")
      : document.querySelector(".question-card .answer-option");
    const answerOptions = [...document.querySelectorAll(".question-card .answer-option")].map((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom };
    });

    const box = aside.getBoundingClientRect();
    const installBox = installBtn.getBoundingClientRect();
    const dismissBox = dismissBtn.getBoundingClientRect();
    const topbarBox = topbar ? topbar.getBoundingClientRect() : null;
    const navBox = mobileNav && getComputedStyle(mobileNav).display !== "none" ? mobileNav.getBoundingClientRect() : null;
    const primaryBox = primaryTarget.getBoundingClientRect();

    const centerHit = (el, r) => {
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return Boolean(hit && (el === hit || el.contains(hit)));
    };
    const descStyle = desc ? getComputedStyle(desc) : null;
    const asideStyle = getComputedStyle(aside);
    const installStyle = getComputedStyle(installBtn);
    const dismissStyle = getComputedStyle(dismissBtn);

    return {
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      expectedWidth,
      expectedHeight,
      aside: { top: box.top, bottom: box.bottom, left: box.left, right: box.right, height: box.height },
      descVisible: Boolean(desc && descStyle.display !== "none" && desc.getBoundingClientRect().height > 0),
      installBtn: {
        width: installBox.width,
        height: installBox.height,
        left: installBox.left,
        right: installBox.right,
        top: installBox.top,
        bottom: installBox.bottom,
        hit: centerHit(installBtn, installBox),
        bg: installStyle.backgroundColor,
        color: installStyle.color,
      },
      dismissBtn: {
        width: dismissBox.width,
        height: dismissBox.height,
        left: dismissBox.left,
        right: dismissBox.right,
        top: dismissBox.top,
        bottom: dismissBox.bottom,
        hit: centerHit(dismissBtn, dismissBox),
        bg: dismissStyle.backgroundColor,
        color: dismissStyle.color,
      },
      asideBg: asideStyle.backgroundColor,
      asideColor: asideStyle.color,
      topbarTop: topbarBox ? topbarBox.top : null,
      mobileNavTop: navBox ? navBox.top : null,
      primaryControl: {
        top: primaryBox.top,
        bottom: primaryBox.bottom,
        hit: centerHit(primaryTarget, primaryBox),
      },
      answerOptionsVisibleAboveNav: answerOptions.filter(
        (opt) => opt.bottom <= (navBox ? navBox.top : expectedHeight),
      ).length,
      totalAnswerOptions: answerOptions.length,
    };
  }, { route: routePath, expectedWidth: width, expectedHeight: height });

  assert.equal(metrics.innerWidth, width);
  assert.equal(metrics.scrollWidth, width, `${routePath} at ${width}px must have zero horizontal overflow`);
  assert.ok(metrics.aside.left >= -0.5 && metrics.aside.right <= width + 0.5, `${routePath} banner clipped horizontally`);
  assert.ok(metrics.installBtn.width >= 44 && metrics.installBtn.height >= 44, "安装词舟 touch target >= 44px");
  assert.ok(metrics.dismissBtn.width >= 44 && metrics.dismissBtn.height >= 44, "暂不安装 touch target >= 44px");
  assert.equal(metrics.installBtn.hit, true, "安装词舟 must not be obscured");
  assert.equal(metrics.dismissBtn.hit, true, "暂不安装 must not be obscured");
  assert.equal(metrics.primaryControl.hit, true, `${routePath} primary control must not be obscured`);
  assert.ok(metrics.topbarTop === null || metrics.aside.bottom <= metrics.topbarTop + 0.5, "Banner must not overlap topbar");
  assert.ok(metrics.mobileNavTop === null || metrics.aside.bottom <= metrics.mobileNavTop + 0.5, "Banner must not overlap mobile nav");
  assert.ok(contrastRatio(metrics.asideColor, metrics.asideBg) >= 4.5, "Banner text contrast >= 4.5:1");
  assert.ok(contrastRatio(metrics.installBtn.color, metrics.installBtn.bg) >= 4.5, "Install button contrast >= 4.5:1");
  assert.ok(contrastRatio(metrics.dismissBtn.color, metrics.dismissBtn.bg) >= 4.5, "Dismiss button contrast >= 4.5:1");

  if (width <= 600) {
    assert.equal(metrics.descVisible, false, `${routePath} at ${width}px hides secondary install description`);
    assert.ok(metrics.aside.height <= 76, `${routePath} at ${width}px banner height ${metrics.aside.height}px must be <= 76px`);
    const foldBottom = metrics.mobileNavTop ?? height;
    assert.ok(metrics.primaryControl.bottom <= foldBottom, `${routePath} at ${width}px primary control must stay above fold`);
    if (routePath === "/study" && width === 390) {
      assert.ok(metrics.answerOptionsVisibleAboveNav >= 1, "/study at 390x844 must keep answer option visible above mobile nav");
    }
  } else {
    assert.equal(metrics.descVisible, true, `${routePath} at ${width}px preserves desktop install description`);
    await banner.getByText("从桌面打开词舟。登录后可在账号页的“离线学习”中准备词书。", { exact: true }).waitFor();
  }

  return metrics;
}

async function tabToButtonAndCheckFocus(page, label) {
  for (let step = 0; step < 12; step++) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate((targetText) => {
      const el = document.activeElement;
      if (!el || el.textContent?.trim() !== targetText) return null;
      const style = getComputedStyle(el);
      return {
        matchesFocusVisible: el.matches(":focus-visible"),
        outlineStyle: style.outlineStyle,
        outlineWidth: parseFloat(style.outlineWidth),
      };
    }, label);
    if (info) {
      assert.equal(info.matchesFocusVisible, true, `${label} must match :focus-visible on Tab`);
      assert.notEqual(info.outlineStyle, "none");
      assert.ok(info.outlineWidth >= 2, `${label} focus ring width must be >= 2px`);
      return;
    }
  }
  assert.fail(`Could not reach "${label}" with Tab`);
}

let swProfile = "";
try {
  // 1. Mobile touch context: inspect /app and /study at 320, 390, and 1280px,
  // verify touch dismissal persists across SPA navigation and reload in same session.
  const mobileContext = await browser.newContext({
    baseURL: origin.origin,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  attachErrorWatch(mobileContext);
  const page = await mobileContext.newPage();

  const summary = { layouts: {} };
  await page.goto("/app");
  for (const theme of ["light", "dark"]) {
    await page.evaluate(t => localStorage.setItem("lexi-theme-v1", t), theme);
    await page.goto("/app");
    await waitForPageReady(page, "/app");
    assert.equal(await page.locator("html").getAttribute("data-theme"), theme);
    const prompted = await dispatchInstallPrompt(page, "accepted");
    assert.equal(prompted.prevented, true);
    for (const [w, h] of [[390, 844], [320, 740], [320, 568], [1280, 900]]) {
      const m = await inspectBannerLayout(page, "/app", w, h);
      summary.layouts[`/app@${w}x${h}-${theme}`] = {
        bannerHeight: Math.round(m.aside.height * 10) / 10,
        descVisible: m.descVisible,
        installBtn: [Math.round(m.installBtn.width), Math.round(m.installBtn.height)],
        dismissBtn: [Math.round(m.dismissBtn.width), Math.round(m.dismissBtn.height)],
        answerOptionsVisibleAboveNav: m.answerOptionsVisibleAboveNav,
      };
      await capture(page, `install-app-${w}-${h}-${theme}`);
    }

    // Active study defers the install banner so questions and mistake feedback never shift,
    // while keeping the prompt ready once the learner leaves /study.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/study");
    await waitForPageReady(page, "/study");
    assert.equal(await page.locator("html").getAttribute("data-theme"), theme);
    const studyPrompt = await dispatchInstallPrompt(page, "accepted");
    assert.equal(studyPrompt.prevented, true);
    const studyBanner = page.locator('aside[aria-label="安装、网络与版本提示"]');
    await pause(150);
    assert.equal(await studyBanner.count(), 0, `/study (${theme}) must defer install banner while studying`);
    await mobileContext.setOffline(true);
    await studyBanner.getByText("当前处于离线状态", { exact: true }).waitFor();
    await mobileContext.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await studyBanner.getByText("浏览器已联网", { exact: true }).waitFor();
    await studyBanner.getByRole("button", { name: "知道了", exact: true }).tap();
    assert.equal(await studyBanner.count(), 0, `/study (${theme}) keeps install banner deferred after closing online notice`);
    await page.locator('.mobile-nav a[href="/app"]').tap();
    await waitForPageReady(page, "/app");
    await studyBanner.getByText("将词舟添加到设备", { exact: true }).waitFor();
  }

  // Test touch tap "暂不安装" on /app at 390x844
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/app");
  await waitForPageReady(page, "/app");
  await dispatchInstallPrompt(page);
  const banner = page.locator('aside[aria-label="安装、网络与版本提示"]');
  await banner.getByRole("button", { name: "暂不安装", exact: true }).tap();
  await banner.waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => sessionStorage.getItem("lexi-install-dismissed-v1")), "1");

  // Same-session SPA navigation to /study keeps banner hidden even if beforeinstallprompt fires again
  await page.locator('.mobile-nav a[href="/study"]').tap();
  await waitForPageReady(page, "/study");
  await dispatchInstallPrompt(page);
  assert.equal(await banner.count(), 0, "Dismissed banner must stay hidden after client navigation");

  // Reload in same tab session keeps banner hidden
  await page.reload();
  await waitForPageReady(page, "/study");
  await dispatchInstallPrompt(page);
  assert.equal(await banner.count(), 0, "Dismissed banner must stay hidden after reload in same session");

  await mobileContext.close();
  console.log("PASS mobile layout heights, touch dismissal persistence, and zero overflow");

  // 2. New browser context restores install banner; test keyboard Tab + Enter & Space,
  // and test clicking "安装词舟" triggers prompt() and hides banner.
  const desktopContext = await browser.newContext({
    baseURL: origin.origin,
    viewport: { width: 390, height: 844 },
  });
  attachErrorWatch(desktopContext);
  const kbPage = await desktopContext.newPage();
  await kbPage.goto("/app");
  await waitForPageReady(kbPage, "/app");
  await dispatchInstallPrompt(kbPage);
  const kbBanner = kbPage.locator('aside[aria-label="安装、网络与版本提示"]');
  await kbBanner.getByText("将词舟添加到设备", { exact: true }).waitFor();

  // Keyboard Tab + Enter on "暂不安装"
  await tabToButtonAndCheckFocus(kbPage, "暂不安装");
  await kbPage.keyboard.press("Enter");
  await kbBanner.waitFor({ state: "detached" });
  assert.equal(await kbPage.evaluate(() => sessionStorage.getItem("lexi-install-dismissed-v1")), "1");
  await kbPage.reload();
  await waitForPageReady(kbPage, "/app");
  await dispatchInstallPrompt(kbPage);
  assert.equal(await kbBanner.count(), 0, "Enter-dismissed banner must stay hidden after reload");

  // Clearing sessionStorage + reload restores banner; test Tab + Space
  await kbPage.evaluate(() => sessionStorage.removeItem("lexi-install-dismissed-v1"));
  await kbPage.reload();
  await waitForPageReady(kbPage, "/app");
  await dispatchInstallPrompt(kbPage);
  await kbBanner.getByText("将词舟添加到设备", { exact: true }).waitFor();
  await tabToButtonAndCheckFocus(kbPage, "暂不安装");
  await kbPage.keyboard.press("Space");
  await kbBanner.waitFor({ state: "detached" });
  assert.equal(await kbPage.evaluate(() => sessionStorage.getItem("lexi-install-dismissed-v1")), "1");

  // Fresh context for "安装词舟" prompt() invocation & offline/reconnect priority
  await desktopContext.close();

  const installContext = await browser.newContext({
    baseURL: origin.origin,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  attachErrorWatch(installContext);
  const installPage = await installContext.newPage();
  await installPage.goto("/app");
  await waitForPageReady(installPage, "/app");
  await dispatchInstallPrompt(installPage, "accepted");
  const installBanner = installPage.locator('aside[aria-label="安装、网络与版本提示"]');
  await installBanner.getByRole("button", { name: "安装词舟", exact: true }).tap();
  await installBanner.waitFor({ state: "detached" });
  assert.equal(await installPage.evaluate(() => window.__lexiInstallCalls), 1);

  // Also test offline and reconnected suppression when install prompt is active
  await dispatchInstallPrompt(installPage, "dismissed");
  await installBanner.getByText("将词舟添加到设备", { exact: true }).waitFor();
  await installContext.setOffline(true);
  await installBanner.getByText("当前处于离线状态", { exact: true }).waitFor();
  assert.equal(await installBanner.getByText("将词舟添加到设备").count(), 0, "Offline must suppress install banner");
  await installContext.setOffline(false);
  await installPage.evaluate(() => window.dispatchEvent(new Event("online")));
  await installBanner.getByText("浏览器已联网", { exact: true }).waitFor();
  assert.equal(await installBanner.getByText("将词舟添加到设备").count(), 0, "Reconnected must suppress install banner");
  await installBanner.getByRole("button", { name: "知道了", exact: true }).tap();
  await installBanner.getByText("将词舟添加到设备", { exact: true }).waitFor();
  await installBanner.getByRole("button", { name: "安装词舟", exact: true }).tap();
  await installBanner.waitFor({ state: "detached" });
  assert.equal(await installPage.evaluate(() => window.__lexiInstallCalls), 2);
  await installContext.close();
  console.log("PASS keyboard Tab+Enter/Space, new-context restore, prompt() count, offline & reconnected priority");

  // 3. Real SW waiting-update priority check in persistent context (restoring sw.js if touched).
  swProfile = await mkdtemp(join(tmpdir(), "lexi-install-sw-"));
  const swContext = await chromium.launchPersistentContext(swProfile, {
    executablePath: process.env.LEXI_PWA_CHROME,
    headless: true,
    viewport: { width: 390, height: 844 },
  });
  attachErrorWatch(swContext);
  const swPage = await swContext.newPage();
  try {
    await swPage.goto(origin.origin + "/app");
    await waitForPageReady(swPage, "/app");
    await swPage.evaluate(() => navigator.serviceWorker.ready);
    await until(swPage, () => Boolean(navigator.serviceWorker.controller), "SW controller");

    // Trigger a genuine waiting worker via disposable temp worker change on /tmp/lexi-* copy.
    // Always restore in finally.
    assert.match(fileURLToPath(workerFile), /^\/(?:private\/)?tmp\/lexi-[^/]+\//, "SW update check requires /tmp/lexi-* test copy");
    await writeFile(workerFile, originalWorker + "\n// install-banner-update-check\n");
    await swPage.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    const swBanner = swPage.locator('aside[aria-label="安装、网络与版本提示"]');
    await swBanner.getByRole("button", { name: "启用新版", exact: true }).waitFor();

    // Dispatch install prompt while waiting update is displayed: install banner must NOT stack
    await dispatchInstallPrompt(swPage);
    assert.equal(await swBanner.getByText("将词舟添加到设备").count(), 0, "Waiting update must suppress install banner");
    await swBanner.getByRole("button", { name: "稍后处理", exact: true }).click();
    await swBanner.getByText("新版已下载，稍后可启用", { exact: true }).waitFor();
    assert.equal(await swBanner.getByText("将词舟添加到设备").count(), 0, "Deferred update must still suppress install banner");
    await capture(swPage, "install-suppressed-by-update");
  } finally {
    await writeFile(workerFile, originalWorker);
    assert.equal(hash(await readFile(workerFile)), workerHashBefore);
    await swContext.close();
  }

  assert.deepEqual(errors, []);
  console.log("PASS waiting & deferred SW update priority without stacking");
  console.log(JSON.stringify(summary, null, 2));
} finally {
  if (swProfile) await rm(swProfile, { recursive: true, force: true });
  await browser.close();
}
