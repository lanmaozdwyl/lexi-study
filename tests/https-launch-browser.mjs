// Run only in a fresh disposable release archive. See docs/DEPLOY.md.
// One HTTPS origin, a private database and two independent Chrome sessions.
// No public tunnel, OS trust-store changes, production credentials or live AI.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes, randomUUID, X509Certificate } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, readFile, readdir, realpath, rm, unlink, writeFile } from "node:fs/promises";
import { request } from "node:http";
import { createServer } from "node:https";
import { createRequire } from "node:module";
import { createServer as probePort } from "node:net";
import { join } from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.LEXI_PWA_PLAYWRIGHT || "playwright");
const root = await realpath(".");
assert.match(root, /^\/(?:private\/)?tmp\/lexi-https-[A-Za-z0-9]+\/site$/, "Use a new /tmp/lexi-https-XXXXXX/site archive");
const files = await readdir(root);
assert.ok(!files.some((f) => f === ".next" || f === ".git" || f === "data" || f.startsWith(".env")), "Archive must be fresh");
const dir = await mkdtemp("/tmp/lexi-m2-test-");
const invite = randomBytes(24).toString("hex");
const contact = "m2-contact@lexi.test";
const loopback = "127.0.0.1";
const cleanEnv = { PATH: process.env.PATH, HOME: dir, NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1" };
const next = "node_modules/next/dist/bin/next";
const button = (page, name) => page.getByRole("button", { name, exact: true });
const label = (page, name) => page.getByLabel(name, { exact: true });
const errors = [];

async function listen(server) {
  server.listen(0, loopback);
  await once(server, "listening");
  return server.address().port;
}

// Pin a one-use local certificate in this browser process only. Keep TLS
// validation on for every other key; do not install a CA or change hosts.
async function certificate() {
  const keyFile = join(dir, "key.pem");
  const certFile = join(dir, "cert.pem");
  const config = join(dir, "openssl.cnf");
  await writeFile(config, "[req]\ndistinguished_name=dn\nprompt=no\nx509_extensions=ext\n[dn]\nCN=lexi.test\n[ext]\nsubjectAltName=DNS:lexi.test\n");
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-config", config, "-keyout", keyFile, "-out", certFile], { stdio: "pipe" });
  const cert = await readFile(certFile);
  const publicKey = new X509Certificate(cert).publicKey.export({ type: "spki", format: "der" });
  return { key: await readFile(keyFile), cert, pin: createHash("sha256").update(publicKey).digest("base64") };
}

async function exercise(browser, origin) {
  const mobile = await browser.newContext({ baseURL: origin, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, acceptDownloads: true });
  const peer = await browser.newContext({ baseURL: origin });
  for (const context of [mobile, peer]) {
    context.setDefaultTimeout(15_000);
    context.on("page", (page) => page.on("pageerror", (err) => errors.push(err.message)));
  }
  const username = "m2_" + randomUUID().slice(0, 8);
  const password = randomUUID();
  const page = await mobile.newPage();
  const health = await page.goto("/api/health");
  assert.equal(health.status(), 200);
  assert.equal((await health.json()).database, "ok");
  assert.match(health.headers()["cache-control"], /no-store/);
  assert.match(health.headers()["strict-transport-security"] || "", /max-age=31536000/);
  await page.goto("/privacy");
  await page.getByText(contact, { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => isSecureContext), true);
  assert.ok(!(await page.content()).includes(invite));
  await page.goto("/account");
  const instructions = await page.locator(".account-aside").innerText();
  assert.match(instructions, /已同步/);
  assert.doesNotMatch(instructions, /同一 Wi-Fi|局域网地址|Mac mini/);
  await label(page, "邀请码").waitFor();
  assert.ok(!(await page.content()).includes(invite));
  assert.equal(await page.evaluate(async (name) => {
    const response = await fetch("/api/account", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "signup", displayName: "未邀请", username: name, password: "m2-no-invite" }) });
    return response.status;
  }, username), 403);
  await label(page, "学习昵称").fill("测试学员");
  async function credentials(tab) {
    await tab.getByRole("textbox", { name: "用户名", exact: true }).fill(username);
    await label(tab, "密码").fill(password);
  }
  await credentials(page);
  await label(page, "邀请码").fill(invite);
  await button(page, "创建账号并开始同步").tap();
  await button(page, "退出登录").waitFor();
  const cookie = (await mobile.cookies(origin)).find((c) => c.name === "lexi_session");
  assert.ok(cookie?.secure && cookie.httpOnly && cookie.sameSite === "Lax");
  assert.equal(await page.evaluate(async () => {
    const r = await fetch("/api/ai/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    return r.status + " " + (await r.json()).code;
  }), "503 AI_COMING_SOON");

  const other = await peer.newPage();
  await other.goto("/account");
  await button(other, "已有账号").click();
  await credentials(other);
  await button(other, "登录并同步").click();
  await button(other, "退出登录").waitFor();
  const remote = () => other.evaluate(async () => (await fetch("/api/progress", { cache: "no-store" })).json());
  const before = await remote();
  assert.equal(before.account.username, username);
  console.log("PASS HTTPS, HSTS, privacy, invitation, secure session, AI off and independent login");

  await page.goto("/wordbooks#offline");
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await label(page, "离线词书").selectOption("daily");
  await button(page, "准备离线学习").tap();
  await button(page, "移除离线副本").waitFor();
  await mobile.setOffline(true);
  await page.waitForFunction(() => !navigator.onLine);
  assert.equal(await page.evaluate(() => fetch("/api/account", { cache: "no-store" }).then(() => true, () => false)), false);
  await page.close();
  const practice = await mobile.newPage();
  const shell = await practice.goto("/app");
  assert.ok(shell.fromServiceWorker());
  await button(practice, "开始练习").tap();
  await practice.getByRole("heading", { name: "allocate" }).waitFor();
  await practice.locator(".choice").filter({ hasText: "分配；拨给" }).tap();
  await practice.getByText("回答正确", { exact: true }).waitFor();
  await practice.reload();
  await practice.getByRole("heading", { name: "resilient" }).waitFor();
  const pending = () => Object.keys(localStorage).filter((key) => key.startsWith("lexi-pending-v1:")).length;
  assert.equal(await practice.evaluate(pending), 1);
  assert.deepEqual(await remote(), before);
  const receipt = practice.waitForResponse((r) => r.url() === origin + "/api/progress" && r.request().method() === "POST");
  await mobile.setOffline(false);
  assert.equal((await receipt).status(), 200);
  await practice.waitForFunction(() => !Object.keys(localStorage).some((key) => key.startsWith("lexi-pending-v1:")));
  const after = await remote();
  assert.equal(after.revision, before.revision + 1);
  assert.equal(after.progress.words.allocate.attempts, 1);
  assert.equal(after.progress.words.allocate.mistaken, false);
  console.log("PASS offline reopen and reload, one pending answer, peer revision %d -> %d", before.revision, after.revision);

  await other.reload();
  const download = other.waitForEvent("download");
  await button(other, "导出学习数据").click();
  const exported = JSON.parse(await readFile(await (await download).path(), "utf8"));
  assert.equal(exported.revision, after.revision);
  assert.deepEqual(exported.progress, after.progress);
  await practice.goto("/account");
  const newPassword = randomUUID();
  await label(practice, "当前密码").fill(password);
  await label(practice, "新密码").fill(newPassword);
  await label(practice, "确认新密码").fill(newPassword);
  await button(practice, "保存新密码").tap();
  await practice.getByText(/密码已更新，当前设备保持登录/).waitFor();
  assert.equal(await other.evaluate(async () => (await fetch("/api/progress")).status), 401);
  await button(practice, "退出登录").tap();
  await label(practice, "邀请码").waitFor();
  assert.ok(!(await mobile.cookies(origin)).some((c) => c.name === "lexi_session"));
  assert.deepEqual(errors, []);
  console.log("PASS peer JSON download, password rotation, revoked peer and sign-out", browser.version());
}

let child, exited, browser, proxy, createdEnv;
try {
  const { key, cert, pin } = await certificate();
  const probe = probePort();
  const port = await listen(probe);
  proxy = createServer({ key, cert }, (req, res) => {
    const upstream = request({ hostname: loopback, port, method: req.method, path: req.url, headers: { ...req.headers, "x-forwarded-proto": "https", "cf-connecting-ip": "192.0.2.1" } }, (reply) => {
      res.writeHead(reply.statusCode, reply.headers);
      reply.pipe(res);
    });
    upstream.on("error", () => { res.destroy(); });
    req.pipe(upstream);
  });
  const origin = "https://lexi.test:" + await listen(proxy);
  await new Promise((done) => probe.close(done));
  const config = (await readFile("deploy/.env.production.example", "utf8"))
    .replace(/^PORT=3100$/m, "PORT=" + port)
    .replace("/path/to/lexi-prod-data", dir)
    .replace("https://lexi.example.com", origin)
    .replace("EXAMPLE-CODE-01,EXAMPLE-CODE-02", invite)
    .replace("ops-placeholder@lexi.example.com", contact);
  assert.ok(config.includes("LEXI_DATA_DIR=" + dir + "\n") && config.includes("LEXI_INVITE_CODES=" + invite + "\n"));
  assert.ok(config.includes("LEXI_APP_ORIGIN=" + origin + "\n") && config.includes("LEXI_AI_PUBLIC_MODE=coming-soon\n"));
  await writeFile(".env.production", config, { flag: "wx", mode: 0o600 });
  createdEnv = true;
  execFileSync(process.execPath, [next, "build"], { env: cleanEnv, stdio: "inherit" });
  child = spawn(process.execPath, ["--env-file=.env.production", next, "start", "--hostname", loopback, "--port", String(port)], { env: cleanEnv, stdio: ["ignore", "pipe", "inherit"] });
  exited = once(child, "exit");
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Next startup timed out")), 20_000);
    child.stdout.on("data", (chunk) => {
      if (chunk.toString().includes("Ready")) { clearTimeout(timer); resolve(); }
    });
    child.once("exit", () => { clearTimeout(timer); reject(new Error("Next exited")); });
  });
  browser = await chromium.launch({ executablePath: process.env.LEXI_PWA_CHROME, args: [
    "--host-resolver-rules=MAP lexi.test 127.0.0.1", "--ignore-certificate-errors-spki-list=" + pin,
  ] });
  await exercise(browser, origin);
} finally {
  await browser?.close();
  proxy?.closeAllConnections();
  proxy?.close();
  if (child && child.exitCode === null && child.signalCode === null) child.kill("SIGTERM");
  await exited;
  if (createdEnv) await unlink(".env.production");
  await rm(dir, { recursive: true, force: true });
}
