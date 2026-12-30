// Isolated loopback production browser verification for mobile study shortcuts,
// the learning CTA, touch targets, enlarged 24px font, and the dedicated tools page.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_APP_ORIGIN || "");
const PROTECTED_PORTS = new Set([
  "3000", "41961", "42035", "42105", "42115", "42155", "42185",
]);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.protocol, "http:");
assert.ok(origin.port && !PROTECTED_PORTS.has(origin.port), `Refusing protected port ${origin.port}`);
if (process.env.LEXI_PWA_ORIGIN) {
  assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
}
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
assert.match(resolve(process.env.LEXI_DATA_DIR || ""), /^\/(?:private\/)?tmp\/lexi-/);

const shotsDir = process.env.LEXI_STUDY_SHORTCUTS_SHOTS || process.env.LEXI_INTEGRATION_SHOTS || process.env.LEXI_TEST_OUTPUT || "";
if (shotsDir) await mkdir(shotsDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.LEXI_PWA_CHROME,
  headless: true,
});

const errors = [];

async function waitForDashboard(page) {
  await page.locator(".dashboard-page a.button-primary").waitFor();
  await page.locator('[data-companion-slot="mobile"] button').waitFor();
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
}

async function capture(page, name) {
  if (!shotsDir) return;
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  await page.screenshot({ path: join(shotsDir, `${name}.png`), animations: "disabled" });
}

async function dispatchInstallPrompt(page) {
  return page.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    Object.defineProperty(event, "prompt", { value: async () => {} });
    Object.defineProperty(event, "userChoice", { value: Promise.resolve({ outcome: "dismissed", platform: "web" }) });
    return !window.dispatchEvent(event);
  });
}

async function inspectViewport(page, width, height, fontPx) {
  await page.setViewportSize({ width, height });
  await page.evaluate((px) => {
    document.documentElement.style.fontSize = `${px}px`;
  }, fontPx);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });

  // The card enters with a slight scale. Measure its final hit area.
  await page.locator(".dashboard-page a.button-primary").evaluate(async el => {
    const card = el.closest("article");
    await Promise.allSettled(card.getAnimations().map(animation => animation.finished));
  });
  const data = await page.evaluate(({ expectedWidth, expectedHeight }) => {
    const rectOf = (el) => {
      const r = el.getBoundingClientRect();
      return {
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      };
    };
    const isVisible = (el) => {
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0;
    };
    const centerHit = (el) => {
      const r = el.getBoundingClientRect();
      const x = Math.min(Math.max(r.left + r.width / 2, 1), window.innerWidth - 1);
      const y = Math.min(Math.max(r.top + r.height / 2, 1), window.innerHeight - 1);
      const hit = document.elementFromPoint(x, y);
      return Boolean(hit && (el === hit || el.contains(hit)));
    };
    const overlaps = (a, b) => !(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5);

    const primaryBtn = document.querySelector(".dashboard-page a.button-primary");
    const planBtn = document.querySelector(".goal-control > summary");
    const topbar = document.querySelector(".topbar");
    const mobileBrand = document.querySelector(".mobile-brand");
    const searchBox = document.querySelector(".search-box");
    const syncBadge = document.querySelector(".topbar .sync-badge");
    const mobileNav = document.querySelector(".mobile-nav");
    const mobileLinks = [...document.querySelectorAll(".mobile-nav-link, .mobile-nav button")];
    const sidebar = document.querySelector(".sidebar");
    const breadcrumb = document.querySelector(".breadcrumb");

    const visibleMobileLinks = mobileLinks.filter(isVisible).map((el) => ({
      text: el.textContent?.trim(),
      rect: rectOf(el),
    }));
    let navOverlap = false;
    for (let i = 0; i < visibleMobileLinks.length; i++) {
      for (let j = i + 1; j < visibleMobileLinks.length; j++) {
        if (overlaps(visibleMobileLinks[i].rect, visibleMobileLinks[j].rect)) {
          navOverlap = true;
        }
      }
    }

    const topbarControls = [mobileBrand, searchBox, syncBadge].filter((el) => el && isVisible(el));
    const topbarRects = topbarControls.map((el) => ({
      cls: el.className,
      rect: rectOf(el),
    }));
    let topbarOverlap = false;
    for (let i = 0; i < topbarRects.length; i++) {
      for (let j = i + 1; j < topbarRects.length; j++) {
        if (overlaps(topbarRects[i].rect, topbarRects[j].rect)) {
          topbarOverlap = true;
        }
      }
    }

    return {
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      expectedWidth,
      expectedHeight,
      primaryBtn: {
        rect: rectOf(primaryBtn),
        hit: centerHit(primaryBtn),
      },
      planBtn: {
        rect: rectOf(planBtn),
        hit: centerHit(planBtn),
      },
      topbarRect: topbar ? rectOf(topbar) : null,
      topbarControls: topbarRects,
      topbarOverlap,
      mobileNavVisible: Boolean(mobileNav && isVisible(mobileNav)),
      mobileNavTop: mobileNav && isVisible(mobileNav) ? rectOf(mobileNav).top : null,
      visibleMobileLinks,
      navOverlap,
      sidebarVisible: Boolean(sidebar && isVisible(sidebar)),
      breadcrumbVisible: Boolean(breadcrumb && isVisible(breadcrumb)),
    };
  }, { expectedWidth: width, expectedHeight: height });

  assert.equal(data.innerWidth, width);
  assert.equal(data.scrollWidth, width, `Horizontal overflow at ${width}px / ${fontPx}px font: ${data.scrollWidth} !== ${width}`);
  if (width <= 820) {
    assert.equal(data.mobileNavVisible, true, `Mobile nav must be visible at ${width}px`);
    assert.equal(data.visibleMobileLinks.length, 6, `Must keep five primary links and the companion button at ${width}px`);
    assert.equal(data.navOverlap, false, `Mobile nav links overlap at ${width}px / ${fontPx}px`);
    for (const item of data.visibleMobileLinks) {
      assert.ok(item.rect.height >= 44, `Mobile nav "${item.text}" height ${item.rect.height} < 44 at ${width}px`);
      assert.ok(item.rect.width >= 44, `Mobile nav "${item.text}" width ${item.rect.width} < 44 at ${width}px`);
      assert.ok(item.rect.left >= -0.5 && item.rect.right <= width + 0.5, `Mobile nav "${item.text}" clipped at ${width}px`);
    }

    assert.equal(data.topbarOverlap, false, `Topbar controls overlap at ${width}px / ${fontPx}px`);
    for (const ctrl of data.topbarControls) {
      assert.ok(ctrl.rect.height >= 44, `Topbar ${ctrl.cls} height ${ctrl.rect.height} < 44 at ${width}px`);
      assert.ok(ctrl.rect.left >= -0.5 && ctrl.rect.right <= width + 0.5, `Topbar ${ctrl.cls} clipped at ${width}px`);
    }

    assert.ok(data.primaryBtn.rect.height >= 44, `Primary button height ${data.primaryBtn.rect.height} < 44 at ${width}px`);
    assert.ok(data.planBtn.rect.height >= 44, `Plan summary button height ${data.planBtn.rect.height} < 44 at ${width}px`);
    assert.equal(data.primaryBtn.hit, true, `Primary button obscured at ${width}px`);
    assert.equal(data.planBtn.hit, true, `Plan button obscured at ${width}px`);

    assert.deepEqual(data.visibleMobileLinks.map(item => item.text), ["首页", "学习", "词书", "统计", "工具", "问小舟"]);
  } else {
    assert.equal(data.sidebarVisible, true, `Desktop sidebar must be visible at ${width}px`);
    assert.equal(data.breadcrumbVisible, true, `Desktop breadcrumb must be visible at ${width}px`);
    assert.equal(data.mobileNavVisible, false, `Mobile nav must stay hidden at ${width}px`);
    assert.equal(await page.getByRole("navigation", { name: "主导航" }).getByRole("link").count(), 5);
  }

  return data;
}

async function tabToFocusCheck(page, locator, label) {
  for (let step = 0; step < 30; step++) {
    await page.keyboard.press("Tab");
    const match = await locator.evaluate((el) => {
      if (document.activeElement !== el) return null;
      const style = getComputedStyle(el);
      return {
        focusVisible: el.matches(":focus-visible"),
        outlineStyle: style.outlineStyle,
        outlineWidth: parseFloat(style.outlineWidth),
      };
    });
    if (match) {
      assert.equal(match.focusVisible, true, `${label} must match :focus-visible`);
      assert.notEqual(match.outlineStyle, "none", `${label} must have visible focus outline`);
      assert.ok(match.outlineWidth >= 2, `${label} focus ring width ${match.outlineWidth} < 2`);
      return;
    }
  }
  assert.fail(`Could not Tab to ${label}`);
}

try {
  const context = await browser.newContext({
    baseURL: origin.origin,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  context.setDefaultTimeout(12000);
  context.on("page", (tab) => tab.on("pageerror", (error) => errors.push(error.message)));

  const page = await context.newPage();
  await page.goto("/app");
  await waitForDashboard(page);

  // 1. Inspect 320px (16px & 24px), 390px (16px & 24px), and 1280px (16px)
  await inspectViewport(page, 320, 740, 16);
  await capture(page, "app-320-16px");

  await inspectViewport(page, 320, 740, 24);
  await capture(page, "app-320-24px");

  await inspectViewport(page, 390, 844, 24);
  const m390 = await inspectViewport(page, 390, 844, 16);
  assert.ok(m390.primaryBtn.rect.bottom <= (m390.mobileNavTop ?? 844), "Primary CTA must be above mobile nav at 390x844");

  await inspectViewport(page, 1280, 900, 16);
  await capture(page, "app-1280-desktop");

  // 2. Verify 390x844 with compact install banner keeps primary CTA completely above fold & unobstructed
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => { document.documentElement.style.fontSize = "16px"; });
  const prevented = await dispatchInstallPrompt(page);
  assert.equal(prevented, true);
  const banner = page.locator('aside[aria-label="安装、网络与版本提示"]');
  await banner.getByText("将词舟添加到设备", { exact: true }).waitFor();
  const withBanner = await inspectViewport(page, 390, 844, 16);
  const bannerRect = await banner.evaluate((el) => el.getBoundingClientRect());
  assert.ok(bannerRect.height <= 76, `Compact banner height ${bannerRect.height} > 76`);
  assert.ok(
    withBanner.primaryBtn.rect.top >= bannerRect.bottom - 0.5 &&
      withBanner.primaryBtn.rect.bottom <= (withBanner.mobileNavTop ?? 844),
    "Primary CTA must sit completely inside visible fold below compact banner and above mobile nav",
  );
  await capture(page, "app-390-install");

  await banner.getByRole("button", { name: "暂不安装", exact: true }).tap();
  await banner.waitFor({ state: "detached" });

  // Advanced commands moved to a separate page. Test keyboard access,
  // touch sizes, overlap and the highlighted destination after navigation.
  const nav = page.getByRole("navigation", { name: "移动端导航" });
  const tools = nav.getByRole("link", { name: "工具" });
  await nav.getByRole("link", { name: "统计" }).focus();
  await tabToFocusCheck(page, tools, "工具");
  await page.keyboard.press("Enter");
  await page.waitForURL("**/tools");
  const main = page.getByRole("main");
  await main.getByRole("heading", { name: "工具箱" }).waitFor();
  assert.equal(await tools.getAttribute("aria-current"), "page");

  const destinations = ["/read", "/listen", "/confusables", "/practice?scope=all", "/vocab-test",
    "/collection", "/mistakes", "/reports", "/ai-coach", "/wordbooks/import", "/account"];
  for (const [width, font] of [[320, 24], [390, 16], [1280, 16]]) {
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate(px => { document.documentElement.style.fontSize = px + "px"; }, font);
    const metrics = await main.evaluate(async el => {
      await document.fonts.ready;
      await Promise.allSettled(el.getAnimations({ subtree: true })
        .filter(a => Number.isFinite(a.effect?.getTiming().iterations)).map(a => a.finished));
      const links = [...el.querySelectorAll("a[href]")].filter(a => a.getClientRects().length);
      const rects = links.map(a => a.getBoundingClientRect());
      return {
        width: document.documentElement.scrollWidth,
        links: links.map((a, i) => ({
          href: a.getAttribute("href"), height: rects[i].height,
          fits: a.scrollWidth <= a.clientWidth + 1 && rects[i].left >= 0 && rects[i].right <= innerWidth + 1,
          overlaps: rects.some((b, j) => i !== j && rects[i].right > b.left && rects[i].left < b.right &&
            rects[i].top < b.bottom && rects[i].bottom > b.top),
        })),
      };
    });
    assert.equal(metrics.width, width);
    for (const href of destinations) assert.ok(metrics.links.some(a => a.href === href), href);
    for (const a of metrics.links) {
      assert.ok(a.height >= 44 && a.fits && !a.overlaps, width + " " + JSON.stringify(a));
    }
    await capture(page, "tools-" + width);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  const reports = main.getByRole("link", { name: "每周学习报告" });
  await main.getByRole("link", { name: "错题复习" }).focus();
  await tabToFocusCheck(page, reports, "每周学习报告");
  await page.keyboard.press("Enter");
  await page.waitForURL("**/reports");
  await page.getByRole("heading", { name: "学习报告" }).waitFor();
  assert.equal(await tools.getAttribute("aria-current"), "page");

  assert.deepEqual(errors, []);
  await context.close();
  console.log("PASS study-shortcuts-mobile 320/390/1280px, 24px font, install banner fold, navigation, tools and report keyboard flow");
} finally {
  await browser.close();
}
