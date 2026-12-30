// Production, disposable loopback browser test for pre-hydration ES5 compat probe.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const origin = new URL(process.env.LEXI_APP_ORIGIN || process.env.LEXI_PWA_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
assert.equal(origin.protocol, "http:");
assert.ok(
  origin.port && !["3000", "3404", "3462", "3847", "41932", "41945", "41961", "41965", "41985"].includes(origin.port),
  "Use an isolated loopback test port",
);
if (process.env.LEXI_PWA_ORIGIN) {
  assert.equal(origin.origin, process.env.LEXI_PWA_ORIGIN);
}
assert.match(resolve(process.env.LEXI_DATA_DIR), /^\/tmp\/lexi-[^/]+\//);

const shotsDir = process.env.LEXI_COMPAT_SHOTS || process.env.LEXI_TEST_OUTPUT || "";
if (shotsDir) await mkdir(shotsDir, { recursive: true });

const HOST_SELECTOR = "#lexi-browser-compat-host";
const ALERT_SELECTOR = '#lexi-browser-compat-host aside[role="alert"][aria-label="浏览器兼容提示"]';

const browser = await chromium.launch({
  executablePath: process.env.LEXI_PWA_CHROME,
  headless: true,
});

async function assertNoOverflow(page, width, height, label) {
  await page.setViewportSize({ width, height });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolveFrame) => requestAnimationFrame(() => requestAnimationFrame(resolveFrame)));
  });
  const metrics = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  assert.ok(metrics.scrollWidth <= metrics.innerWidth, `${label} overflow at ${width}px: ${metrics.scrollWidth} > ${metrics.innerWidth}`);
}

async function runModernCheck() {
  const context = await browser.newContext({
    baseURL: origin.origin,
    viewport: { width: 390, height: 844 },
  });
  context.setDefaultTimeout(10000);
  const pageErrors = [];
  const consoleErrors = [];
  const compatRequests = [];

  context.on("page", (tab) => {
    tab.on("pageerror", (error) => pageErrors.push(error.message));
    tab.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
  });
  context.on("request", (req) => {
    if (req.url().includes("browser-compat")) compatRequests.push(req.url());
  });

  const page = await context.newPage();
  const routes = ["/", "/app", "/study", "/account", "/wordbooks"];
  try {
    for (const route of routes) {
      await page.goto(route);
      await page.locator(HOST_SELECTOR).waitFor({ state: "attached" });
      await page.waitForLoadState("networkidle").catch(() => {});
      for (const [width, height] of [[320, 680], [390, 844], [1280, 900]]) {
        await assertNoOverflow(page, width, height, `modern ${route}`);
        const hostState = await page.evaluate((selector) => {
          const host = document.querySelector(selector);
          const rect = host ? host.getBoundingClientRect() : null;
          return {
            exists: Boolean(host),
            childCount: host ? host.children.length : -1,
            height: rect ? rect.height : -1,
            innerHTML: host ? host.innerHTML : "",
          };
        }, HOST_SELECTOR);
        assert.equal(hostState.exists, true, `missing host on ${route}`);
        assert.equal(hostState.childCount, 0, `unexpected child in modern browser on ${route}`);
        assert.equal(hostState.height, 0, `expected 0px host height on ${route}, got ${hostState.height}`);
        assert.equal(hostState.innerHTML, "", `expected empty host on ${route}`);
      }
      assert.equal(await page.locator(ALERT_SELECTOR).count(), 0);
    }
    assert.deepEqual(compatRequests, []);
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(consoleErrors, []);
    console.log("PASS modern Chrome 159: zero DOM, 0px height, zero overflow, zero extra requests across 5 routes");
  } finally {
    await context.close();
  }
}

async function runLegacySimulation() {
  const context = await browser.newContext({
    baseURL: origin.origin,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  context.setDefaultTimeout(10000);
  const pageErrors = [];
  const consoleErrors = [];
  context.on("page", (tab) => {
    tab.on("pageerror", (error) => pageErrors.push(error.message));
    tab.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
  });

  await context.addInitScript(() => {
    try {
      if (typeof AbortSignal !== "undefined" && AbortSignal) {
        Object.defineProperty(AbortSignal, "timeout", {
          value: undefined,
          configurable: true,
          writable: true,
        });
      }
    } catch {}
    try {
      Object.defineProperty(globalThis, "structuredClone", {
        value: undefined,
        configurable: true,
        writable: true,
      });
    } catch {}
  });

  const page = await context.newPage();
  const routes = [
    { path: "/app", width: 320, height: 680, dismissMode: "keyboard-enter", shot: "compat-app-320.png" },
    { path: "/study", width: 390, height: 844, dismissMode: "touch-tap", shot: "compat-study-390.png" },
    { path: "/account", width: 1280, height: 900, dismissMode: "keyboard-space", shot: "compat-account-1280.png" },
  ];

  try {
    for (const entry of routes) {
      await page.setViewportSize({ width: entry.width, height: entry.height });
      await page.goto(entry.path, { waitUntil: "domcontentloaded" });
      const alert = page.locator(ALERT_SELECTOR);
      await alert.waitFor({ state: "visible" });
      await page.waitForLoadState("networkidle").catch(() => {});
      await alert.waitFor({ state: "visible" });

      for (const [w, h] of [[320, 680], [390, 844], [1280, 900]]) {
        await assertNoOverflow(page, w, h, `legacy ${entry.path}`);
        const btnBox = await alert.getByRole("button", { name: "暂时关闭", exact: true }).evaluate((el) => {
          el.scrollIntoView({ block: "center", behavior: "instant" });
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return {
            width: r.width,
            height: r.height,
            left: r.left,
            right: r.right,
            innerWidth: window.innerWidth,
            unobscured: Boolean(hit && (el === hit || el.contains(hit))),
          };
        });
        assert.ok(btnBox.width >= 44 && btnBox.height >= 44, `${entry.path} ${w}px button too small: ${btnBox.width}x${btnBox.height}`);
        assert.ok(btnBox.left >= 0 && btnBox.right <= btnBox.innerWidth + 1, `${entry.path} ${w}px button clipped`);
        assert.equal(btnBox.unobscured, true, `${entry.path} ${w}px button obscured`);
      }

      await page.setViewportSize({ width: entry.width, height: entry.height });
      await assertNoOverflow(page, entry.width, entry.height, `legacy shot ${entry.path}`);
      const text = await alert.innerText();
      assert.match(text, /当前浏览器内核较旧/);
      assert.match(text, /AbortSignal\.timeout/);
      assert.match(text, /structuredClone/);

      const dismissButton = alert.getByRole("button", { name: "暂时关闭", exact: true });
      await dismissButton.focus();
      const focusStyle = await dismissButton.evaluate((el) => {
        const cs = getComputedStyle(el);
        return {
          focused: document.activeElement === el,
          outlineStyle: cs.outlineStyle,
          outlineWidth: parseFloat(cs.outlineWidth || "0"),
        };
      });
      assert.equal(focusStyle.focused, true);
      assert.notEqual(focusStyle.outlineStyle, "none");
      assert.ok(focusStyle.outlineWidth >= 2, `Expected >=2px focus outline, got ${focusStyle.outlineWidth}`);

      if (shotsDir) {
        await page.screenshot({ path: join(shotsDir, entry.shot), animations: "disabled" });
      }

      if (entry.dismissMode === "keyboard-enter") {
        await page.keyboard.press("Enter");
      } else if (entry.dismissMode === "keyboard-space") {
        await page.keyboard.press("Space");
      } else {
        await dismissButton.evaluate((el) => el.blur());
        await dismissButton.tap();
      }

      await alert.waitFor({ state: "detached" });
      const afterDismiss = await page.evaluate((selector) => {
        const host = document.querySelector(selector);
        const active = document.activeElement;
        return {
          childCount: host ? host.children.length : -1,
          height: host ? host.getBoundingClientRect().height : -1,
          activeTag: active ? active.tagName : null,
          activeInsideHost: Boolean(host && active && host.contains(active)),
        };
      }, HOST_SELECTOR);
      assert.equal(afterDismiss.childCount, 0);
      assert.equal(afterDismiss.height, 0);
      assert.ok(afterDismiss.activeTag && !afterDismiss.activeInsideHost, "Focus must move safely out of dismissed banner");
      if (entry.dismissMode !== "touch-tap") {
        assert.equal(afterDismiss.activeTag, "MAIN", "Keyboard dismissal should move focus safely to main landmark");
      }
    }

    // Current-page-only dismissal: reloading re-runs the probe and shows the notice again.
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.locator(ALERT_SELECTOR).waitFor({ state: "visible" });

    assert.deepEqual(pageErrors, []);
    assert.deepEqual(consoleErrors, []);
    console.log("PASS simulated legacy browser across /app, /study, /account at 320/390/1280px, keyboard & touch dismiss, zero hydration/page errors");
  } finally {
    await context.close();
  }
}

try {
  await runModernCheck();
  await runLegacySimulation();
} finally {
  await browser.close();
}
