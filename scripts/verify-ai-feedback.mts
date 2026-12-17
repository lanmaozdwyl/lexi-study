/** Local injected provider only: this script never calls a real model. Run after npm run build. */
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { createServer as portProbe } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";

async function freePort() {
  const probe = portProbe();
  await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const port = (probe.address() as { port: number }).port;
  await new Promise<void>((resolve) => probe.close(() => resolve()));
  return port;
}
const dir = await mkdtemp(join(tmpdir(), "lexi-ai-api-test-"));
let mode: "success" | "invalid" | "timeout" | "transient" = "success";
let modelCalls = 0;
let lastPayload: Record<string, unknown> = {};
const feedback = { passed: true, errorTypes: [], explanation: "这是注入的测试反馈，不是真实 AI 点评。", referenceTranslation: "我们适应变化。", suggestions: ["模拟建议"] };
const stub = createServer(async (request, response) => {
  modelCalls++;
  assert.equal(request.url, "/v1/chat/completions");
  assert.equal(request.headers.authorization, "Bearer local-test-only");
  let text = "";
  for await (const chunk of request) text += chunk;
  lastPayload = JSON.parse(text);
  if (mode === "timeout") return; // Client must abort, including retry.
  if (mode === "transient") { mode = "success"; response.writeHead(503); response.end("test busy"); return; }
  response.setHeader("Content-Type", "application/json");
  response.end(mode === "invalid" ? '{"choices":' : JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(feedback) } }] }));
});
let server: ChildProcess | undefined;
async function stop() {
  if (!server || server.exitCode !== null) return;
  const stopped = new Promise<void>((resolve) => server!.once("exit", () => resolve()));
  server.kill("SIGTERM");
  await stopped;
}
async function start(configured: boolean) {
  const port = await freePort();
  const origin = `http://127.0.0.1:${port}`;
  // Explicit empty values override any machine-level key; no inherited model can be called.
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: process.cwd(), stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, LEXI_DATA_DIR: dir, LEXI_APP_ORIGIN: origin, LEXI_AI_API_KEY: configured ? "local-test-only" : "", LEXI_AI_MODEL: "injected-test-model", LEXI_AI_BASE_URL: `http://127.0.0.1:${(stub.address() as { port: number }).port}/v1`, LEXI_AI_TIMEOUT_MS: "1000" },
  });
  let output = "";
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("AI verification server did not start: " + output)), 20000);
    server!.stdout!.on("data", (chunk) => { output += chunk; if (output.includes("Ready")) { clearTimeout(timeout); resolve(); } });
    server!.stderr!.on("data", (chunk) => { output += chunk; });
    server!.once("exit", () => { clearTimeout(timeout); reject(new Error("Server exited: " + output)); });
  });
  return origin;
}
function client(origin: string) {
  let cookie = "";
  return async (path: string, method = "GET", body?: unknown, extra: Record<string, string> = {}) => {
    const response = await fetch(origin + path, { method, headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body === undefined ? {} : { Origin: origin, "Content-Type": "application/json" }), ...extra }, body: body === undefined ? undefined : JSON.stringify(body) });
    const session = response.headers.get("set-cookie");
    if (session) cookie = session.split(";")[0];
    return { status: response.status, data: await response.json(), headers: response.headers };
  };
}
try {
  await new Promise<void>((resolve) => stub.listen(0, "127.0.0.1", resolve));
  let origin = await start(false);
  let one = client(origin);
  assert.equal((await one("/api/ai/feedback")).status, 401);
  const credentials = { username: "ai_test_one", password: "isolated-test-password", displayName: "AI 临时测试" };
  const signup = await one("/api/account", "POST", { action: "signup", ...credentials });
  assert.equal(signup.status, 200);
  const accountId = signup.data.account.id;
  const status = await one("/api/ai/feedback");
  assert.equal(status.data.configured, false);
  assert.equal(status.data.serviceMessage, "尚未配置 AI 服务");
  assert.ok(status.data.words.length >= 8);
  assert.deepEqual(Object.keys(status.data.words[0]).sort(), ["context", "id", "word"]);
  assert.ok(status.headers.get("cache-control")?.includes("no-store"));
  const body = { accountId, wordId: status.data.words[0].id, translation: "委员会决定给当地图书馆拨更多资金。" };
  const unconfigured = await one("/api/ai/feedback", "POST", body);
  assert.equal(unconfigured.status, 503);
  assert.equal(unconfigured.data.code, "AI_NOT_CONFIGURED");
  assert.equal(modelCalls, 0);
  assert.equal((await one("/api/ai/feedback", "POST", body, { Origin: "https://outside.invalid" })).status, 403);
  await stop();
  origin = await start(true);
  one = client(origin);
  const two = client(origin);
  await one("/api/account", "POST", { action: "login", ...credentials });
  const otherSignup = await two("/api/account", "POST", { action: "signup", username: "ai_test_two", password: credentials.password, displayName: "另一测试" });
  assert.equal(otherSignup.status, 200);
  assert.equal((await one("/api/ai/feedback")).data.configured, true);
  for (const invalid of [{ ...body, translation: " " }, { ...body, translation: "x".repeat(1201) }, { ...body, referenceTranslation: "forged" }]) assert.equal((await one("/api/ai/feedback", "POST", invalid)).status, 400);
  assert.equal((await one("/api/ai/feedback", "POST", { ...body, accountId: "wrong" })).status, 409);
  assert.equal((await one("/api/ai/feedback", "POST", body, { "Sec-Fetch-Site": "cross-site" })).status, 403);
  assert.equal((await one("/api/ai/feedback", "POST", body, { "Content-Type": "text/plain" })).status, 415);
  assert.equal((await one("/api/ai/feedback", "POST", { ...body, translation: "x".repeat(260_000) })).status, 413);
  assert.equal(modelCalls, 0);
  const book = makeImportedBook("AI 测试专用", "原创", previewWordbook('word,meaning,context,distractor1,distractor2,distractor3\nadapt,适应,We adapt to change.,出现,保留,分配').words, new Date().toISOString());
  const op = { id: randomUUID(), at: new Date().toISOString(), timezone: "America/Los_Angeles", type: "wordbook-import", book };
  assert.equal((await one("/api/progress", "POST", { accountId, operations: [op] })).status, 200);
  const customBody = { accountId, wordId: book.wordIds[0], translation: "我们适应变化。" };
  assert.equal((await two("/api/ai/feedback", "POST", { ...customBody, accountId: otherSignup.data.account.id })).status, 403);
  assert.ok(!(await two("/api/ai/feedback")).data.words.some((word: { id: string }) => word.id === customBody.wordId));
  const before = (await one("/api/progress")).data;
  const success = await one("/api/ai/feedback", "POST", customBody);
  assert.equal(success.status, 200, JSON.stringify(success.data));
  assert.equal(success.data.source, "model");
  assert.deepEqual(success.data.feedback, feedback);
  const messages = lastPayload.messages as { content: string }[];
  assert.equal(JSON.parse(messages[1].content).english, "We adapt to change.");
  assert.equal(JSON.parse(messages[1].content).meaning, "适应");
  mode = "invalid";
  assert.equal((await one("/api/ai/feedback", "POST", customBody)).status, 502);
  mode = "timeout";
  const pending = one("/api/ai/feedback", "POST", customBody);
  await new Promise((resolve) => setTimeout(resolve, 100));
  const busy = await one("/api/ai/feedback", "POST", customBody);
  assert.equal(busy.status, 429);
  assert.equal(busy.data.code, "AI_BUSY");
  assert.ok(busy.headers.get("retry-after"));
  assert.equal((await pending).status, 504);
  mode = "transient";
  const callsBefore = modelCalls;
  assert.equal((await one("/api/ai/feedback", "POST", customBody)).status, 200);
  assert.equal(modelCalls, callsBefore + 2);
  for (let i = 0; i < 8; i++) assert.equal((await one("/api/ai/feedback", "POST", customBody)).status, 200);
  const limited = await one("/api/ai/feedback", "POST", customBody);
  assert.equal(limited.status, 429);
  assert.equal(limited.data.code, "AI_RATE_LIMITED");
  assert.deepEqual((await one("/api/progress")).data, before);
  const archive = { id: randomUUID(), at: new Date().toISOString(), timezone: "America/Los_Angeles", type: "wordbook-update", bookId: book.id, archived: true };
  assert.equal((await one("/api/progress", "POST", { accountId, operations: [archive] })).status, 200);
  assert.equal((await one("/api/ai/feedback", "POST", customBody)).status, 403);
  assert.ok(!(await one("/api/ai/feedback")).data.words.some((word: { id: string }) => word.id === customBody.wordId));
  const page = await fetch(origin + "/ai-practice");
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.ok(html.includes("把理解"));
  assert.ok(!html.includes("local-test-only"));
  assert.equal((await one("/api/account", "DELETE", {})).status, 200);
  assert.equal((await one("/api/ai/feedback", "POST", customBody)).status, 401);
  console.log("AI HTTP verification passed (LOCAL INJECTED RESPONSES ONLY): auth, same-origin, private content, input limits, absent config, schema failure, timeout/retry, concurrency/rate limits, no progress writes, page route. No real model called.");
} finally {
  await stop();
  stub.closeAllConnections();
  await new Promise<void>((resolve) => stub.close(() => resolve()));
  await rm(dir, { recursive: true, force: true });
}
