// Isolated loopback production browser verification for /privacy and LEXI_AI_PUBLIC_MODE.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
import { createServer } from "node:http";
import { createServer as createNetServer } from "node:net";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const configuredOrigin = new URL(process.env.LEXI_APP_ORIGIN || "http://127.0.0.1:42183");
assert.equal(configuredOrigin.hostname, "127.0.0.1");
assert.equal(configuredOrigin.protocol, "http:");
assert.ok(
  configuredOrigin.port &&
    !["3000", "41961", "42035", "42105", "42115", "42155"].includes(configuredOrigin.port) &&
    Number(configuredOrigin.port) > 42105,
  "Use an isolated loopback port above 42105",
);
if (process.env.LEXI_PWA_ORIGIN) {
  assert.equal(configuredOrigin.origin, process.env.LEXI_PWA_ORIGIN);
}
assert.equal(process.env.LEXI_ISOLATED_PREVIEW, "1");
const dataDir = resolve(process.env.LEXI_DATA_DIR || "");
assert.match(dataDir, /^\/(private\/)?tmp\/lexi-/);

const shotsDir = process.env.LEXI_LAUNCH_SHOTS || process.env.LEXI_TEST_OUTPUT || "";
if (shotsDir) await mkdir(shotsDir, { recursive: true });

async function isPortFree(port) {
  const probe = createNetServer();
  return new Promise((resolveProbe) => {
    probe.once("error", () => resolveProbe(false));
    probe.listen(port, "127.0.0.1", () => {
      probe.close(() => resolveProbe(true));
    });
  });
}

async function freePort() {
  const probe = createNetServer();
  await new Promise((resolveProbe) => probe.listen(0, "127.0.0.1", resolveProbe));
  const port = probe.address().port;
  await new Promise((resolveProbe) => probe.close(resolveProbe));
  return port;
}

let modelCalls = 0;
const aiStub = createServer((_request, response) => {
  modelCalls += 1;
  response.writeHead(500, { "Content-Type": "application/json" });
  response.end(JSON.stringify({ error: "stub must never be called" }));
});

async function withServer(port, extraEnv, run) {
  const origin = `http://127.0.0.1:${port}`;
  const child = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)],
    {
      cwd: process.cwd(),
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
        LEXI_DATA_DIR: dataDir,
        LEXI_ISOLATED_PREVIEW: "1",
        LEXI_APP_ORIGIN: origin,
        LEXI_PWA_ORIGIN: origin,
        ...extraEnv,
      },
    },
  );
  let output = "";
  const exited = once(child, "exit");
  try {
    await new Promise((resolveStart, rejectStart) => {
      const timeout = setTimeout(() => rejectStart(new Error("Next startup timeout: " + output)), 20_000);
      child.stdout.on("data", (chunk) => {
        output += chunk.toString();
        if (output.includes("Ready")) {
          clearTimeout(timeout);
          resolveStart();
        }
      });
      child.stderr.on("data", (chunk) => {
        output += chunk.toString();
      });
      child.once("exit", (code) => {
        clearTimeout(timeout);
        rejectStart(new Error(`Next exited (${code}): ${output}`));
      });
    });
    await run(origin);
  } finally {
    if (child.exitCode === null) {
      child.kill("SIGTERM");
      await exited;
    }
  }
}

async function settleLayout(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
}

async function assertNoOverflowAndTouchTargets(page, width, height, label, requireAll44 = true) {
  await page.setViewportSize({ width, height });
  await settleLayout(page);
  const metrics = await page.evaluate(() => {
    const targets = [...document.querySelectorAll("a, button")].map((element) => {
      const rect = element.getBoundingClientRect();
      return {
        tag: element.tagName.toLowerCase(),
        text: (element.textContent || "").trim().slice(0, 40),
        href: element.getAttribute("href"),
        width: rect.width,
        height: rect.height,
        right: rect.right,
        visible: rect.width > 0 && rect.height > 0,
      };
    });
    return {
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      targets,
    };
  });
  assert.ok(
    metrics.scrollWidth <= metrics.innerWidth,
    `${label} overflow at ${width}px: ${metrics.scrollWidth} > ${metrics.innerWidth}`,
  );
  for (const target of metrics.targets.filter((item) => item.visible)) {
    assert.ok(
      target.right <= metrics.innerWidth + 0.5,
      `${label} target extends past viewport at ${width}px: ${target.text} (${target.right} > ${metrics.innerWidth})`,
    );
    if (requireAll44) {
      assert.ok(
        target.height >= 43.5,
        `${label} target shorter than 44px at ${width}px: ${target.text} (${target.height}px)`,
      );
    }
  }
}

async function capture(page, name) {
  if (!shotsDir) return;
  await settleLayout(page);
  await page.screenshot({ path: join(shotsDir, name + ".png"), animations: "disabled" });
}

async function verifyPrivacyPage(browser, origin) {
  const context = await browser.newContext({
    baseURL: origin,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  context.setDefaultTimeout(12_000);
  const pageErrors = [];
  const consoleErrors = [];
  const failedRequests = [];
  const apiRequests = [];
  const badResponses = [];

  context.on("page", (tab) => {
    tab.on("pageerror", (error) => pageErrors.push(error.message));
    tab.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
  });
  context.on("request", (req) => {
    const pathname = new URL(req.url()).pathname;
    if (pathname === "/api" || pathname.startsWith("/api/")) apiRequests.push(req.url());
  });
  context.on("requestfailed", (req) => {
    failedRequests.push(`${req.url()} (${req.failure()?.errorText ?? "failed"})`);
  });
  context.on("response", (res) => {
    if (res.status() >= 400) badResponses.push(`${res.status()} ${res.url()}`);
  });

  const page = await context.newPage();
  try {
    const response = await page.goto("/privacy", { waitUntil: "networkidle" });
    assert.ok(response, "Missing response for /privacy");
    assert.equal(response.status(), 200);

    const bodyText = await page.locator("main").innerText();
    for (const expected of [
      "账号与学习数据",
      "scrypt",
      "会话 Cookie 与本地浏览器缓存",
      "HttpOnly",
      "lexi-pending-v1:",
      "个人数据导出与备份核对",
      "/account/check-export",
      "修改密码与无法自助找回说明",
      "暂不提供自助找回",
      "LEXI_SUPPORT_CONTACT",
      "开源词库许可、内容生成与请求边界",
      "ECDICT",
      "Tatoeba",
      "不向第三方词典接口或外部 AI 模型发送查询",
    ]) {
      assert.ok(bodyText.includes(expected), `/privacy missing expected content: ${expected}`);
    }

    assert.deepEqual(apiRequests, [], `/privacy should not request /api/*, got: ${apiRequests.join(", ")}`);
    assert.deepEqual(failedRequests, []);
    assert.deepEqual(badResponses, []);

    for (const [width, height] of [
      [320, 680],
      [390, 844],
      [1280, 900],
    ]) {
      await assertNoOverflowAndTouchTargets(page, width, height, "/privacy", true);
      await capture(page, `privacy-${width}`);
    }

    // Keyboard Tab focus and ring check.
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/privacy", { waitUntil: "networkidle" });
    const focusedLinks = [];
    for (let step = 0; step < 8; step += 1) {
      await page.keyboard.press("Tab");
      const active = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el) return null;
        const style = getComputedStyle(el);
        return {
          tag: el.tagName.toLowerCase(),
          href: el.getAttribute("href"),
          text: (el.textContent || "").trim(),
          outlineStyle: style.outlineStyle,
          outlineWidth: parseFloat(style.outlineWidth),
        };
      });
      if (active?.tag === "a" && active.href) {
        assert.notEqual(active.outlineStyle, "none", `Missing focus ring on ${active.text}`);
        assert.ok(active.outlineWidth >= 2, `Focus ring too thin on ${active.text}: ${active.outlineWidth}`);
        focusedLinks.push(active.href);
      }
    }
    assert.ok(focusedLinks.includes("/"), "Tab order should reach home link /");
    assert.ok(focusedLinks.includes("/app"), "Tab order should reach workspace link /app");
    assert.ok(focusedLinks.includes("/account"), "Tab order should reach account link /account");

    // Verify return navigation links work cleanly.
    await page.locator('a[href="/app"]').first().click();
    await page.waitForURL((url) => url.pathname === "/app");
    await page.goto("/privacy", { waitUntil: "networkidle" });
    await page.locator('a[href="/"]').first().click();
    await page.waitForURL((url) => url.pathname === "/");
    await page.goto("/privacy", { waitUntil: "networkidle" });
    await page.locator('a[href="/account"]').first().click();
    await page.waitForURL((url) => url.pathname === "/account");

    assert.deepEqual(pageErrors, []);
    assert.deepEqual(consoleErrors, []);
    console.log("PASS /privacy: HTTP 200 anonymous, zero /api/* on load, zero overflow 320/390/1280, >=44px targets, Tab focus rings & return links OK");
  } finally {
    await context.close();
  }
}

async function verifyAiPublicMode(browser, origin, mode, credentials, isSignup) {
  const context = await browser.newContext({
    baseURL: origin,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  context.setDefaultTimeout(12_000);
  const pageErrors = [];
  const consoleErrors = [];
  context.on("page", (tab) => {
    tab.on("pageerror", (error) => pageErrors.push(error.message));
    tab.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
  });

  const page = await context.newPage();
  const readAlerts = () => page.evaluate(() =>
    [...document.querySelectorAll('main [role="alert"]')].map((el) => ({
      id: el.id,
      className: el.className,
      text: (el.textContent || "").trim(),
    })),
  );
  try {
    // 1. Anonymous visit to /ai-practice shows login prompt without red error box or form.
    await page.goto("/ai-practice");
    await page.getByRole("link", { name: "前往登录" }).waitFor();
    assert.equal(await page.locator("form").count(), 0);
    assert.equal(await page.locator('main [role="alert"]').count(), 0);
    assert.deepEqual(await readAlerts(), []);
    for (const msg of consoleErrors) {
      assert.match(msg, /401 \(Unauthorized\)/);
    }
    consoleErrors.length = 0;

    // 2. Authenticate via /account.
    await page.goto("/account");
    if (isSignup) {
      await page.locator('input[name="displayName"]').fill(credentials.displayName);
    } else {
      await page.getByRole("button", { name: "已有账号", exact: true }).click();
    }
    await page.locator('input[name="username"]').fill(credentials.username);
    await page.locator('input[name="password"]').fill(credentials.password);
    await page.locator('form.auth-form button[type="submit"]').click();
    await page.getByRole("heading", { name: credentials.displayName }).waitFor();

    // 3. Check GET /api/ai/feedback publicMode and navigate to /ai-practice.
    const catalogResponse = await context.request.get("/api/ai/feedback");
    assert.equal(catalogResponse.status(), 200);
    const catalog = await catalogResponse.json();
    assert.equal(catalog.configured, false);
    assert.equal(catalog.publicMode, mode);

    await page.goto("/ai-practice");
    await page.locator("#ai-public-status-title").waitFor();
    const expectedTitle =
      mode === "coming-soon" ? "AI 翻译点评公测筹备中 · 暂未开放" : "AI 翻译入口当前未开放";
    assert.equal(await page.locator("#ai-public-status-title").innerText(), expectedTitle);
    assert.equal(await page.locator("form").count(), 0);
    assert.equal(await page.locator("textarea").count(), 0);
    assert.equal(await page.locator('main [role="alert"]').count(), 0);
    assert.deepEqual(await readAlerts(), []);

    const studyLink = page.locator('main a[href="/study"]');
    const appLink = page.locator('main a[href="/app"]');
    await studyLink.waitFor();
    await appLink.waitFor();

    for (const [width, height] of [
      [320, 680],
      [390, 844],
      [1280, 900],
    ]) {
      await page.setViewportSize({ width, height });
      await settleLayout(page);
      const layout = await page.evaluate(() => ({
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        studyHeight: document.querySelector('main a[href="/study"]')?.getBoundingClientRect().height ?? 0,
        appHeight: document.querySelector('main a[href="/app"]')?.getBoundingClientRect().height ?? 0,
      }));
      assert.ok(layout.scrollWidth <= layout.innerWidth, `/ai-practice (${mode}) overflow at ${width}px`);
      assert.ok(layout.studyHeight >= 44, `study button <44px at ${width}px: ${layout.studyHeight}`);
      assert.ok(layout.appHeight >= 44, `app button <44px at ${width}px: ${layout.appHeight}`);
      await capture(page, `ai-${mode}-${width}`);
    }

    // 4. POST /api/ai/feedback must return 503 with expected code and zero model calls.
    const postResponse = await context.request.post("/api/ai/feedback", {
      headers: { Origin: origin, "Content-Type": "application/json" },
      data: {
        accountId: catalog.account.id,
        wordId: "allocate",
        translation: "委员会决定向当地图书馆拨付更多资金。",
      },
    });
    assert.equal(postResponse.status(), 503);
    const postData = await postResponse.json();
    assert.equal(postData.code, mode === "coming-soon" ? "AI_COMING_SOON" : "AI_DISABLED");
    assert.equal(modelCalls, 0);

    // 5. Return button actually navigates cleanly.
    await appLink.click();
    await page.waitForURL((url) => url.pathname === "/app");

    assert.deepEqual(pageErrors, []);
    assert.deepEqual(consoleErrors, []);
    console.log(`PASS /ai-practice (${mode}): friendly status card, no form/alert, return buttons >=44px, POST 503 ${postData.code}, 0 model calls`);
  } finally {
    await context.close();
  }
}

await new Promise((resolveStub) => aiStub.listen(0, "127.0.0.1", resolveStub));
const stubBaseUrl = `http://127.0.0.1:${aiStub.address().port}/v1`;
const browser = await chromium.launch({
  executablePath: process.env.LEXI_PWA_CHROME,
  headless: true,
});

try {
  const credentials = {
    username: `pub_${randomUUID().slice(0, 8)}`,
    password: `pass-${randomUUID()}`,
    displayName: "公开页测试",
  };
  const configuredPort = Number(configuredOrigin.port);
  const configuredPortFree = await isPortFree(configuredPort);

  const aiEnvBase = {
    LEXI_AI_API_KEY: "local-test-only",
    LEXI_AI_MODEL: "injected-test-model",
    LEXI_AI_BASE_URL: stubBaseUrl,
    LEXI_AI_TIMEOUT_MS: "1000",
  };

  if (configuredPortFree) {
    await withServer(configuredPort, { ...aiEnvBase, LEXI_AI_PUBLIC_MODE: "coming-soon" }, async (origin) => {
      await verifyPrivacyPage(browser, origin);
      await verifyAiPublicMode(browser, origin, "coming-soon", credentials, true);
    });
    await withServer(configuredPort, { ...aiEnvBase, LEXI_AI_PUBLIC_MODE: "hidden" }, async (origin) => {
      await verifyAiPublicMode(browser, origin, "hidden", credentials, false);
    });
  } else {
    await verifyPrivacyPage(browser, configuredOrigin.origin);
    const comingSoonPort = await freePort();
    await withServer(comingSoonPort, { ...aiEnvBase, LEXI_AI_PUBLIC_MODE: "coming-soon" }, async (origin) => {
      await verifyAiPublicMode(browser, origin, "coming-soon", credentials, true);
    });
    const hiddenPort = await freePort();
    await withServer(hiddenPort, { ...aiEnvBase, LEXI_AI_PUBLIC_MODE: "hidden" }, async (origin) => {
      await verifyAiPublicMode(browser, origin, "hidden", credentials, false);
    });
  }
  assert.equal(modelCalls, 0);
} finally {
  await browser.close();
  aiStub.closeAllConnections();
  await new Promise((resolveStub) => aiStub.close(resolveStub));
}
