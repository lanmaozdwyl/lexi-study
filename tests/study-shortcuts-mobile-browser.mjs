// Isolated loopback production browser verification for mobile study shortcuts,
// welcome primary CTA visibility, touch targets, enlarged 24px font, and #study-tools dialog.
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
  await page.locator(".welcome-actions a.button-primary").waitFor();
  await page.locator(".study-shortcuts a").first().waitFor();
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

    const primaryBtn = document.querySelector(".welcome-actions a.button-primary");
    const planBtn = document.querySelector(".goal-control > summary");
    const topbar = document.querySelector(".topbar");
    const mobileBrand = document.querySelector(".mobile-brand");
    const searchBox = document.querySelector(".search-box");
    const syncBadge = document.querySelector(".topbar .sync-badge");
    const mobileNav = document.querySelector(".mobile-nav");
    const mobileLinks = [...document.querySelectorAll(".mobile-nav-link")];
    const shortcutsGrid = document.querySelector(".study-shortcuts");
    const shortcutLinks = [...document.querySelectorAll(".study-shortcuts a")];
    const importShortcut = document.querySelector(".study-shortcuts .import-shortcut");
    const toggleBtn = document.querySelector('[aria-controls="study-shortcuts-grid"]');
    const sidebar = document.querySelector(".sidebar");
    const breadcrumb = document.querySelector(".breadcrumb");

    const visibleShortcutRects = shortcutLinks.filter(isVisible).map((el) => ({
      href: el.getAttribute("href"),
      rect: rectOf(el),
      padTop: parseFloat(getComputedStyle(el).paddingTop),
      padBottom: parseFloat(getComputedStyle(el).paddingBottom),
      overflowX: el.scrollWidth > el.clientWidth + 1,
    }));

    let shortcutOverlap = false;
    for (let i = 0; i < visibleShortcutRects.length; i++) {
      for (let j = i + 1; j < visibleShortcutRects.length; j++) {
        if (overlaps(visibleShortcutRects[i].rect, visibleShortcutRects[j].rect)) {
          shortcutOverlap = true;
        }
      }
    }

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
      shortcutsGridWidth: shortcutsGrid ? rectOf(shortcutsGrid).width : 0,
      visibleShortcuts: visibleShortcutRects,
      shortcutOverlap,
      importShortcutWidth: importShortcut && isVisible(importShortcut) ? rectOf(importShortcut).width : 0,
      toggleBtn: toggleBtn ? {
        visible: isVisible(toggleBtn),
        rect: rectOf(toggleBtn),
        expanded: toggleBtn.getAttribute("aria-expanded"),
        text: toggleBtn.textContent?.trim(),
      } : null,
      sidebarVisible: Boolean(sidebar && isVisible(sidebar)),
      breadcrumbVisible: Boolean(breadcrumb && isVisible(breadcrumb)),
    };
  }, { expectedWidth: width, expectedHeight: height });

  assert.equal(data.innerWidth, width);
  assert.equal(data.scrollWidth, width, `Horizontal overflow at ${width}px / ${fontPx}px font: ${data.scrollWidth} !== ${width}`);
  assert.equal(data.shortcutOverlap, false, `Shortcuts overlap at ${width}px / ${fontPx}px font`);
  assert.equal(data.visibleShortcuts.length, 9, `All 9 shortcuts must be visible by default at ${width}px`);
  for (const card of data.visibleShortcuts) {
    assert.ok(card.rect.height >= 44, `Shortcut ${card.href} height ${card.rect.height} < 44 at ${width}px`);
    assert.equal(card.overflowX, false, `Shortcut ${card.href} inner overflow at ${width}px / ${fontPx}px`);
    assert.ok(card.rect.left >= -0.5 && card.rect.right <= width + 0.5, `Shortcut ${card.href} clipped horizontally at ${width}px`);
  }
  assert.ok(
    Math.abs(data.importShortcutWidth - data.shortcutsGridWidth) <= 2,
    `.import-shortcut must span full grid width (${data.importShortcutWidth} vs ${data.shortcutsGridWidth}) at ${width}px`,
  );

  if (width <= 820) {
    assert.equal(data.mobileNavVisible, true, `Mobile nav must be visible at ${width}px`);
    assert.equal(data.visibleMobileLinks.length, 6, `Must keep 6 visible .mobile-nav-link at ${width}px`);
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

    if (width <= 480) {
      assert.ok(data.toggleBtn && data.toggleBtn.visible, `Collapse toggle must be visible at ${width}px`);
      assert.equal(data.toggleBtn.expanded, "true");
      assert.equal(data.toggleBtn.text, "收起次要入口");
      assert.ok(data.toggleBtn.rect.height >= 44, `Toggle button height ${data.toggleBtn.rect.height} < 44`);
      for (const card of data.visibleShortcuts) {
        assert.ok(card.padTop >= 6 && card.padBottom >= 6, `Shortcut ${card.href} padding too tight at ${width}px`);
      }
    }
  } else {
    assert.equal(data.sidebarVisible, true, `Desktop sidebar must be visible at ${width}px`);
    assert.equal(data.breadcrumbVisible, true, `Desktop breadcrumb must be visible at ${width}px`);
    assert.equal(data.mobileNavVisible, false, `Mobile nav must stay hidden at ${width}px`);
    assert.equal(data.toggleBtn?.visible, false, `Collapse toggle must stay hidden on desktop ${width}px`);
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

  // Dismiss install banner for subsequent collapse & dialog screenshots
  await banner.getByRole("button", { name: "暂不安装", exact: true }).tap();
  await banner.waitFor({ state: "detached" });

  // 3. Verify compatibility selectors & interactive collapse/expand on narrow screen (390px & 320px)
  await page.locator(".study-shortcuts a[href='/reports']").waitFor({ state: "visible" });
  await page.locator(".study-shortcuts a[href='/stats#review']").waitFor({ state: "visible" });
  await page.locator(".study-shortcuts a[href='/wordbooks/import']").waitFor({ state: "visible" });
  await page.locator(".study-shortcuts").getByRole("link", { name: "专项练习", exact: true }).waitFor({ state: "visible" });

  const toggleBtn = page.getByRole("button", { name: "收起次要入口", exact: true });
  await toggleBtn.scrollIntoViewIfNeeded();
  await capture(page, "app-390-shortcuts-expanded");
  await page.setViewportSize({ width: 320, height: 740 });
  await toggleBtn.scrollIntoViewIfNeeded();
  await capture(page, "app-320-shortcuts-expanded");
  await page.setViewportSize({ width: 390, height: 844 });
  await toggleBtn.scrollIntoViewIfNeeded();
  await toggleBtn.tap();
  await page.getByRole("button", { name: "展开次要入口", exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: "展开次要入口", exact: true }).getAttribute("aria-expanded"), "false");
  assert.equal(await page.locator(".study-shortcuts a:visible").count(), 4);
  assert.equal(await page.locator(".study-shortcuts a[href='/reports']:visible").count(), 0);
  await capture(page, "app-390-collapsed");

  // Desktop width must always show all 9 shortcuts even if mobile collapse state was toggled
  await inspectViewport(page, 1280, 900, 16);

  // Return to 390px and expand back to all 9 shortcuts
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "展开次要入口", exact: true }).tap();
  await page.getByRole("button", { name: "收起次要入口", exact: true }).waitFor();
  assert.equal(await page.locator(".study-shortcuts a:visible").count(), 9);
  await page.evaluate(() => window.scrollTo(0, 0));

  // 4. Verify keyboard Tab/Enter/Escape on #study-tools at 320px & 24px enlarged font
  await page.setViewportSize({ width: 320, height: 740 });
  await page.evaluate(() => { document.documentElement.style.fontSize = "24px"; });
  const moreBtn = page.locator(".mobile-nav").getByRole("button", { name: "更多", exact: true });
  await tabToFocusCheck(page, moreBtn, "mobile-nav 更多");
  await page.keyboard.press("Enter");

  const dialog = page.locator("#study-tools");
  await dialog.waitFor({ state: "visible" });
  const closeBtn = dialog.getByRole("button", { name: "关闭工具", exact: true });
  await closeBtn.waitFor({ state: "visible" });

  const dialogMetrics = await page.evaluate(() => {
    const dlg = document.querySelector("#study-tools");
    const title = document.querySelector("#tools-title");
    const close = dlg.querySelector("header button");
    const links = [...dlg.querySelectorAll("a")];
    const dlgRect = dlg.getBoundingClientRect();
    const titleRect = title.getBoundingClientRect();
    const closeRect = close.getBoundingClientRect();
    const closeHit = document.elementFromPoint(
      closeRect.left + closeRect.width / 2,
      closeRect.top + closeRect.height / 2,
    );
    const overlapsTitle = !(titleRect.right <= closeRect.left + 0.5 || closeRect.right <= titleRect.left + 0.5 ||
      titleRect.bottom <= closeRect.top + 0.5 || closeRect.bottom <= titleRect.top + 0.5);

    return {
      innerWidth: window.innerWidth,
      docScrollWidth: document.documentElement.scrollWidth,
      dlgScrollWidth: dlg.scrollWidth,
      dlgClientWidth: dlg.clientWidth,
      dlgLeft: dlgRect.left,
      dlgRight: dlgRect.right,
      overlapsTitle,
      closeWidth: closeRect.width,
      closeHeight: closeRect.height,
      closeHit: Boolean(closeHit && (close === closeHit || close.contains(closeHit))),
      links: links.map((a) => ({
        href: a.getAttribute("href"),
        height: a.getBoundingClientRect().height,
        overflowX: a.scrollWidth > a.clientWidth + 1,
      })),
    };
  });

  assert.equal(dialogMetrics.docScrollWidth, 320, "Page overflow with #study-tools at 320px/24px");
  assert.ok(dialogMetrics.dlgScrollWidth <= dialogMetrics.dlgClientWidth + 1, "#study-tools inner horizontal overflow");
  assert.ok(dialogMetrics.dlgLeft >= 0 && dialogMetrics.dlgRight <= 320.5, "#study-tools clipped horizontally");
  assert.equal(dialogMetrics.overlapsTitle, false, "#tools-title overlaps close button");
  assert.ok(dialogMetrics.closeWidth >= 44 && dialogMetrics.closeHeight >= 44, "Close button touch target < 44px");
  assert.equal(dialogMetrics.closeHit, true, "Close button is obscured");
  for (const item of dialogMetrics.links) {
    assert.ok(item.height >= 44, `#study-tools link ${item.href} height ${item.height} < 44px`);
    assert.equal(item.overflowX, false, `#study-tools link ${item.href} inner overflow`);
  }
  await capture(page, "study-tools-320-24px");

  // Verify Tab focus ring inside #study-tools and Escape close
  await tabToFocusCheck(page, dialog.locator("a").first(), "#study-tools first link");
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });

  // Re-open with Enter and close via Enter on close button
  await moreBtn.focus();
  await page.keyboard.press("Enter");
  await dialog.waitFor({ state: "visible" });
  await closeBtn.focus();
  await page.keyboard.press("Enter");
  await dialog.waitFor({ state: "hidden" });

  // 5. Verify keyboard navigation on a shortcut card at 390px
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => { document.documentElement.style.fontSize = "16px"; });
  const reportsShortcut = page.locator(".study-shortcuts a[href='/reports']");
  await reportsShortcut.scrollIntoViewIfNeeded();
  await reportsShortcut.focus();
  const focusRing = await reportsShortcut.evaluate((el) => {
    const style = getComputedStyle(el);
    return { focusVisible: el.matches(":focus-visible"), outlineWidth: parseFloat(style.outlineWidth), outlineStyle: style.outlineStyle };
  });
  assert.equal(focusRing.focusVisible, true, "Focused shortcut must match :focus-visible");
  assert.notEqual(focusRing.outlineStyle, "none");
  assert.ok(focusRing.outlineWidth >= 2);
  await page.keyboard.press("Enter");
  await page.waitForURL("**/reports");
  await page.getByRole("heading", { name: "学习报告" }).waitFor();

  assert.deepEqual(errors, []);
  await context.close();
  console.log("PASS study-shortcuts-mobile 320/390/1280px, 24px font, install banner fold, collapse/expand, and #study-tools keyboard flow");
} finally {
  await browser.close();
}
