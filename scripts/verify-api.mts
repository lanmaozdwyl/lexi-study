import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { makeImportedBook, previewWordbook } from "../lib/wordbook-import.ts";
import { prepareWordbookVersion, wordbookDrafts } from "../lib/wordbook-editor.ts";
import { randomUUID } from "node:crypto";
import { DEFAULT_OFFICIAL_BOOK, OFFICIAL_BOOKS, officialAnswerIndex } from "../lib/official-catalog.ts";

const probe = createServer();
await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
const port = (probe.address() as { port: number }).port;
await new Promise<void>((resolve) => probe.close(() => resolve()));
const dir = await mkdtemp(join(tmpdir(), "lexi-api-test-"));
const origin = `http://127.0.0.1:${port}`;
console.log("Temporary API server", origin, dir);
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], { cwd: process.cwd(), env: { ...process.env, LEXI_DATA_DIR: dir, LEXI_APP_ORIGIN: origin }, stdio: ["ignore", "pipe", "pipe"] });
let output = "";
try {
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Server did not start: " + output)), 20_000);
    server.stdout.on("data", (chunk) => { output += chunk; if (output.includes("Ready")) { clearTimeout(timeout); resolve(); } });
    server.stderr.on("data", (chunk) => { output += chunk; });
    server.on("exit", () => { clearTimeout(timeout); reject(new Error("Server exited: " + output)); });
  });
  function client() {
    let cookie = "";
    return async (path: string, method = "GET", body?: unknown, extraHeaders: Record<string, string> = {}) => {
      const response = await fetch(origin + path, { method, headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body === undefined ? {} : { Origin: origin, "Content-Type": "application/json" }), ...extraHeaders }, body: body === undefined ? undefined : JSON.stringify(body) });
      const session = response.headers.get("set-cookie");
      if (session) cookie = session.split(";")[0];
      const data = await response.json();
      return { status: response.status, data, headers: response.headers };
    };
  }
  const deviceOne = client();
  const deviceTwo = client();
  const stranger = client();
  const anonymousExport = await stranger("/api/account/export");
  assert.equal(anonymousExport.status, 401);
  assert.equal(anonymousExport.headers.get("content-disposition"), null);
  assert.ok(anonymousExport.headers.get("cache-control")?.includes("no-store"));
  assert.equal((await stranger("/api/progress")).status, 401);
  assert.equal((await deviceOne("/api/account")).data.account, null);
  const credentials = { username: "api_test_user", password: "test-only-unique-password", displayName: "接口测试" };
  const signup = await deviceOne("/api/account", "POST", { action: "signup", ...credentials });
  assert.equal(signup.status, 200, JSON.stringify(signup.data));
  const cookieName = process.env.LEXI_ISOLATED_PREVIEW === "1" ? "lexi_preview_" + port : "lexi_session";
  assert.ok(signup.headers.get("set-cookie")?.startsWith(cookieName + "="));
  assert.ok(signup.headers.get("set-cookie")?.includes("HttpOnly"));
  assert.ok(signup.headers.get("cache-control")?.includes("no-store"));
  assert.equal((await stranger("/api/account", "POST", { action: "login", ...credentials, password: "wrong-password" })).status, 401);
  assert.equal((await deviceTwo("/api/account", "POST", { action: "login", ...credentials })).status, 200);
  const targetWordId = "dict-allocate";
  const rightIdx = officialAnswerIndex(targetWordId);
  const wrongIdx = (rightIdx + 1) % 4;
  const op = { id: randomUUID(), type: "answer", at: new Date().toISOString(), timezone: "America/Los_Angeles", wordId: targetWordId, choiceIndex: wrongIdx };
  const payload = { accountId: signup.data.account.id, operations: [op] };
  const answer = await deviceOne("/api/progress", "POST", payload);
  assert.equal(answer.status, 200, JSON.stringify(answer.data));
  assert.equal(answer.data.progress.words[targetWordId].mistaken, true);
  assert.equal((await deviceOne("/api/progress", "POST", payload)).data.progress.words[targetWordId].attempts, 1);
  assert.equal((await deviceTwo("/api/progress")).data.progress.words[targetWordId].attempts, 1);
  const secondOp = { ...op, id: randomUUID(), choiceIndex: rightIdx, at: new Date().toISOString() };
  assert.equal((await deviceTwo("/api/progress", "POST", { ...payload, operations: [secondOp] })).data.progress.words[targetWordId].mistaken, false);
  assert.equal((await deviceOne("/api/progress")).data.progress.words[targetWordId].attempts, 2);
  assert.equal((await deviceOne("/api/progress", "POST", { ...payload, operations: [{ ...op, id: randomUUID(), choiceIndex: 8 }] })).status, 400);
  assert.equal((await deviceOne("/api/progress", "POST", payload, { Origin: "https://untrusted.example" })).status, 403);
  assert.equal((await deviceOne("/api/progress", "POST", { ...payload, accountId: "wrong-account" })).status, 409);
  assert.equal((await stranger("/api/account", "POST", { action: "signup", username: "other_test_user", password: credentials.password, displayName: "另一位" })).status, 200);
  assert.deepEqual((await stranger("/api/progress")).data.progress.words, {});
  const template = await readFile(new URL("../public/templates/wordbook-template.csv", import.meta.url), "utf8");
  const preview = previewWordbook(template);
  assert.equal(preview.issues.length, 0);
  const customBook = makeImportedBook("API 自定义词书", "原创模板", preview.words, new Date().toISOString());
  const importOperation = { ...op, id: randomUUID(), at: new Date().toISOString(), type: "wordbook-import", book: customBook };
  const imported = await deviceTwo("/api/progress", "POST", { ...payload, operations: [importOperation] });
  assert.equal(imported.status, 200, JSON.stringify(imported.data));
  assert.equal(imported.data.progress.customBooks[0].words.length, 12);
  const wordAnswer = { ...op, id: randomUUID(), at: new Date().toISOString(), wordId: customBook.wordIds[0], choiceIndex: customBook.words[0].answerIndex };
  assert.equal((await deviceOne("/api/progress", "POST", { ...payload, operations: [wordAnswer] })).status, 200);
  assert.equal((await deviceTwo("/api/progress")).data.progress.words[customBook.wordIds[0]].correct, 1);
  const beforeEdit = (await deviceOne("/api/progress")).data.progress;
  const drafts = wordbookDrafts(customBook);
  assert.equal(prepareWordbookVersion(beforeEdit, customBook.id, drafts, "未变化", new Date().toISOString()).kind, "unchanged");
  drafts[0].explanation = "通过编辑器保存的新版本解析。";
  const editedBook = prepareWordbookVersion(beforeEdit, customBook.id, drafts, "题目编辑新版本", new Date().toISOString()).book;
  const editOperation = { ...importOperation, id: randomUUID(), at: new Date().toISOString(), book: editedBook };
  const edited = await deviceOne("/api/progress", "POST", { ...payload, operations: [editOperation] });
  assert.equal(edited.status, 200, JSON.stringify(edited.data));
  assert.equal(edited.data.progress.customBooks.length, 2);
  assert.deepEqual(edited.data.progress.customBooks[0], customBook);
  assert.deepEqual(edited.data.progress.words, beforeEdit.words);
  assert.deepEqual(edited.data.progress.activity, beforeEdit.activity);
  assert.equal(edited.data.progress.words[editedBook.wordIds[0]], undefined);
  assert.equal((await deviceTwo("/api/progress")).data.progress.customBooks[1].id, editedBook.id);
  assert.equal((await deviceOne("/api/progress", "POST", { ...payload, operations: [editOperation] })).data.revision, edited.data.revision);
  const repeatedVersion = await deviceTwo("/api/progress", "POST", { ...payload, operations: [{ ...editOperation, id: randomUUID(), at: new Date().toISOString() }] });
  assert.equal(repeatedVersion.status, 200);
  assert.equal(repeatedVersion.data.progress.customBooks.length, 2);
  assert.deepEqual(repeatedVersion.data.progress.words, beforeEdit.words);
  assert.equal((await fetch(origin + "/wordbooks/" + customBook.id + "/edit")).status, 200);
  assert.equal((await stranger("/api/progress")).data.progress.customBooks, undefined);
  assert.equal((await stranger("/api/progress", "POST", { accountId: (await stranger("/api/account")).data.account.id, operations: [wordAnswer] })).status, 400);
  const tampered = structuredClone(customBook);
  tampered.words[0].context = "We adapt the lesson.";
  assert.equal((await deviceTwo("/api/progress", "POST", { ...payload, operations: [{ ...importOperation, id: randomUUID(), book: tampered }] })).status, 400);
  const renameOperation = { ...op, id: randomUUID(), at: new Date().toISOString(), type: "wordbook-update", bookId: customBook.id, name: "跨设备词书管理" };
  assert.equal((await deviceOne("/api/progress", "POST", { ...payload, operations: [renameOperation] })).status, 200);
  assert.equal((await deviceTwo("/api/progress")).data.progress.bookMetadata[customBook.id].name, "跨设备词书管理");
  assert.equal((await deviceTwo("/api/progress", "POST", { ...payload, operations: [{ ...op, id: randomUUID(), at: new Date().toISOString(), type: "preferences", activeWordbook: customBook.id }] })).status, 200);
  const archiveOperation = { ...renameOperation, id: randomUUID(), at: new Date().toISOString(), name: undefined, archived: true };
  const archiveResult = await deviceTwo("/api/progress", "POST", { ...payload, operations: [archiveOperation] });
  assert.equal(archiveResult.status, 200);
  assert.equal(archiveResult.data.progress.activeWordbook, DEFAULT_OFFICIAL_BOOK);
  assert.equal((await deviceOne("/api/progress")).data.progress.bookMetadata[customBook.id].archived, true);
  // A saved copy includes the original archived version, its history and the edited book.
  const strangerId = (await stranger("/api/account")).data.account.id;
  const saved = (await deviceOne("/api/progress")).data;
  const startedAt = Date.now();
  const exported = await deviceOne(`/api/account/export?accountId=${strangerId}`);
  assert.equal(exported.status, 200);
  const { exportedAt } = exported.data;
  const timestamp = Date.parse(exportedAt);
  assert.ok(timestamp >= startedAt && timestamp <= Date.now());
  assert.equal(new Date(timestamp).toISOString(), exportedAt);
  // Exact allowlist catches extra auth/configuration fields without banning vocabulary like “password”.
  const { id, username, displayName } = signup.data.account;
  assert.deepEqual(exported.data, {
    schemaVersion: 1, exportedAt, account: { id, username, displayName },
    revision: saved.revision, progress: saved.progress,
  });
  assert.deepEqual(exported.data.progress.customBooks, [customBook, editedBook]);
  assert.equal(exported.data.progress.words[targetWordId].attempts, 2);
  assert.equal(exported.data.progress.words[customBook.wordIds[0]].correct, 1);
  assert.ok(Object.keys(exported.data.progress.activity).length > 0);
  assert.equal(exported.data.progress.bookMetadata[customBook.id].archived, true);
  const filename = `lexi-study-export-${exportedAt.replace(/[:.]/g, "-")}.json`;
  assert.equal(exported.headers.get("content-disposition"), `attachment; filename="${filename}"`);
  assert.match(exported.headers.get("content-type") ?? "", /^application\/json; charset=utf-8$/i);
  assert.ok(exported.headers.get("cache-control")?.includes("no-store"));
  assert.equal(exported.headers.get("x-content-type-options"), "nosniff");
  assert.equal(exported.headers.get("set-cookie"), null);
  const copy = JSON.stringify(exported.data);
  assert.ok(!copy.includes(credentials.password));
  assert.doesNotMatch(copy, /scrypt:|lexi_session|"(?:password(?:_?hash)?|cookie|session(?:_?token)?|token(?:_?hash)?|api_?key|LEXI_AI_API_KEY|authorization)":/i);
  assert.equal((await deviceOne("/api/progress", "POST", { ...payload, operations: [{ ...archiveOperation, id: randomUUID(), archived: false, at: new Date().toISOString() }] })).status, 200);
  assert.equal((await deviceTwo("/api/progress")).data.progress.words[customBook.wordIds[0]].correct, 1);
  const secondExport = await stranger("/api/account/export");
  assert.equal(secondExport.status, 200);
  assert.equal(secondExport.data.account.id, strangerId);
  assert.deepEqual(secondExport.data.progress.words, {});
  assert.equal(secondExport.data.progress.customBooks, undefined);
  assert.notEqual(secondExport.data.account.id, exported.data.account.id);
  assert.equal((await stranger("/api/progress", "POST", { accountId: strangerId, operations: [renameOperation] })).status, 400);
  assert.equal((await deviceOne("/api/progress", "POST", { ...payload, operations: [{ ...renameOperation, id: randomUUID(), name: " " }] })).status, 400);
  const bookRoute = await fetch(origin + "/wordbooks/" + customBook.id);
  assert.equal(bookRoute.status, 200);
  const customRoute = await fetch(origin + "/study/" + customBook.wordIds[0]);
  assert.equal(customRoute.status, 200);
  const templateResponse = await fetch(origin + "/templates/wordbook-template.csv");
  assert.equal(templateResponse.status, 200);
  assert.ok((await templateResponse.text()).includes("adapt"));
  assert.equal((await deviceOne("/api/account", "DELETE", {})).status, 200);
  assert.equal((await deviceOne("/api/progress")).status, 401);
  assert.equal((await deviceOne("/api/account/export")).status, 401);
  assert.equal((await deviceTwo("/api/progress")).status, 200);
  const { version } = JSON.parse(await readFile("package.json", "utf8"));
  for (const path of ["/account", "/app", "/tools", "/stats", "/collection", "/vocab-test", "/words/dict-allocate", "/study?mode=extra", "/study?mode=review-all", "/study?mode=review", "/wordbooks", "/wordbooks/import", "/wordbooks/official-cet4", "/mistakes", "/ai-practice"]) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200, path);
    const html = await response.text();
    assert.ok(html.includes(`版本 ${version}`), path);
    assert.ok(html.includes('href="/tools"'), path);
    if (path === "/tools") {
      for (const item of ["/read", "/listen", "/vocab-test", "/ai-practice", "/wordbooks/import"]) {
        assert.ok(html.includes(`href="${item}"`), "missing tool link " + item);
      }
    }
    assert.ok(html.includes('href="/stats"'), path);
  }
  for (const book of OFFICIAL_BOOKS) {
    const cat = await fetch(`${origin}/catalog/books/${book.id}.json`);
    assert.equal(cat.status, 200, book.id);
    const data = await cat.json();
    assert.equal(data.words.length, book.wordCount, book.id);
  }
  assert.equal((await fetch(origin + "/dict/vocab-test-pool.json")).status, 200);
  assert.equal((await fetch(origin + "/wordbooks/starter/cet4")).status, 200);
  assert.equal((await fetch(origin + "/wordbooks/" + customBook.id + "/edit")).status, 200);
  const backup = spawn(process.execPath, ["--experimental-strip-types", "scripts/backup.mts"], { cwd: process.cwd(), env: { ...process.env, LEXI_DATA_DIR: dir }, stdio: "pipe" });
  let backupOutput = "";
  backup.stdout.on("data", (chunk) => { backupOutput += chunk; });
  assert.equal(await new Promise((resolve) => backup.on("exit", resolve)), 0);
  assert.ok(backupOutput.includes("完整性检查"));
  console.log("API verification passed: registration, login, cookies, two-device sync, account isolation, retry deduplication, validation, CSRF, logout, export, custom edit/archive/restore, all " + OFFICIAL_BOOKS.length + " official stage books, global dictionary assets, page routes and backup check.");
} finally {
  server.kill("SIGTERM");
  if (server.exitCode === null) await new Promise<void>((resolve) => server.once("exit", () => resolve()));
  await rm(dir, { recursive: true, force: true });
}
