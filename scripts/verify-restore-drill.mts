import Database from "better-sqlite3";
import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  closeSync, constants, fstatSync, lstatSync, mkdirSync, mkdtempSync, openSync,
  readdirSync, readFileSync, realpathSync, writeFileSync, type Stats,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { makeImportedBook, previewWordbook, type ImportedBook } from "../lib/wordbook-import.ts";
import type { SyncOperation } from "../lib/sync-types.ts";

const project = dirname(dirname(fileURLToPath(import.meta.url)));
const databaseName = "lexi.sqlite";
const temp = realpathSync("/tmp");

class DrillError extends Error {}

// Only fixed labels reach the terminal, never child output, HTTP bodies or assertion diffs.
function check(condition: unknown, label: string): asserts condition {
  if (!condition) throw new DrillError(label);
}

function same(actual: unknown, expected: unknown, label: string) {
  check(isDeepStrictEqual(actual, expected), label);
}

function privateDirectory(dir: string) {
  const info = lstatSync(dir);
  check(info.isDirectory() && realpathSync(dir) === dir && info.uid === process.getuid?.()
    && (info.mode & 0o077) === 0, "目录非私有或路径异常");
  return info;
}

// Accept only the single system /tmp alias on macOS. Check the shape before any I/O
// on the supplied path, then check each child separately, including dangling links.
function taskBase(dataDir: string, initialize = false) {
  const root = dirname(dataDir);
  check(/^lexi-restore-drill\.[a-zA-Z0-9]{6}$/.test(basename(root))
    && ["/tmp", temp].includes(dirname(root))
    && dataDir === join(dirname(root), basename(root), "database"), "需要专属临时根下的 database");
  const canonical = join(temp, basename(root));
  privateDirectory(canonical);
  const base = join(canonical, "database");
  if (initialize && !lstatSync(base, { throwIfNoEntry: false })) mkdirSync(base, { mode: 0o700 });
  privateDirectory(base);
  return base;
}

function identity(stat: Stats) {
  return [stat.dev, stat.ino, stat.birthtimeMs];
}

function regular(file: string) {
  const info = lstatSync(file);
  check(info.isFile() && info.nlink === 1 && info.uid === process.getuid?.()
    && realpathSync(file) === file, "拒绝链接或未知文件");
  return info;
}

function readOwned(file: string, expected: number[]) {
  const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    same(identity(regular(file)), expected, "文件已替换");
    same(identity(fstatSync(fd)), expected, "打开的文件已替换");
    return readFileSync(fd);
  } finally { closeSync(fd); }
}

const digest = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

function checkFiles(dir: string, name: string, standalone: boolean) {
  for (const entry of readdirSync(dir)) {
    check([name, name + "-wal", name + "-shm"].includes(entry), "目录中有未知文件");
    const info = regular(join(dir, entry));
    // The stock backup check may leave an empty WAL and an SHM next to the main file.
    if (standalone && entry.endsWith("-wal")) check(info.size === 0, "备份含未合并的 WAL");
  }
}

function readSnapshot(file: string) {
  const db = new Database(file, { readonly: true, fileMustExist: true });
  try {
    same(db.pragma("integrity_check"), [{ integrity_check: "ok" }], "SQLite 完整性检查失败");
    same(db.pragma("foreign_key_check"), [], "外键检查失败");
    check(db.pragma("user_version", { simple: true }) === 1, "库版本异常");
    const users = db.prepare("SELECT id FROM users ORDER BY id").pluck().all();
    const progress = db.prepare("SELECT user_id, data, revision, goal_at, book_at FROM progress ORDER BY user_id").all() as
      { user_id: string; data: string; revision: number; goal_at: string; book_at: string }[];
    check(users.length === 2 && progress.length === 2, "空库或账号数异常");
    same(progress.map(row => row.user_id), users, "账号和进度归属不符");
    const operations = db.prepare("SELECT id, payload, received_at FROM operations WHERE user_id = ? ORDER BY id");
    return progress.map(row => ({
      ...row, data: JSON.parse(row.data) as unknown,
      operations: operations.all(row.user_id) as { id: string; payload: string; received_at: string }[],
    }));
  } finally { db.close(); }
}

type Side = "source" | "restored";

// There is intentionally no path parameter for an existing source, backup or destination.
export function createRun(dataDir: string, name = "run") {
  check(/^[a-zA-Z0-9-]{1,48}$/.test(name), "演练名称无效");
  const base = taskBase(dataDir, true);
  const run = mkdtempSync(join(base, name + "-"));
  const runId = identity(privateDirectory(run));
  function verifyRun() {
    same(taskBase(dataDir), base, "临时根发生变化");
    same(identity(privateDirectory(run)), runId, "演练目录已替换");
  }
  function fresh(name: string) {
    verifyRun();
    const dir = join(run, name);
    check(!lstatSync(dir, { throwIfNoEntry: false }), "目标已存在");
    mkdirSync(dir, { mode: 0o700 });
    privateDirectory(dir);
    same(readdirSync(dir), [], "目标非空");
    return dir;
  }
  function reserve(side: Side, bytes: Buffer) {
    const dir = fresh(side);
    const file = join(dir, databaseName);
    writeFileSync(file, bytes, { flag: "wx", mode: 0o600 });
    const fileId = identity(regular(file));
    const dirId = identity(privateDirectory(dir));
    same(digest(readOwned(file, fileId)), digest(bytes), "新文件校验失败");
    same(readdirSync(dir), [databaseName], "目标混入其他文件");
    return { dir, dirId, file, fileId };
  }
  const source = reserve("source", Buffer.alloc(0)); // Next will initialize only this new inode.
  let restored: typeof source | undefined;
  let verifiedCopy: (() => Buffer) | undefined;

  function currentDatabase(side: Side) {
    verifyRun();
    const current = side === "source" ? source : restored;
    check(current, "尚未恢复");
    same(identity(privateDirectory(current.dir)), current.dirId, "数据库目录已替换");
    return current;
  }

  function database(side: Side, allowEmpty = false) {
    const current = currentDatabase(side);
    checkFiles(current.dir, databaseName, false);
    const info = regular(current.file);
    same(identity(info), current.fileId, "数据库已替换");
    check(allowEmpty || info.size > 0, "拒绝空源");
    return current.dir;
  }

  function backup(side: Side, origin: string) {
    const started = performance.now();
    const dir = database(side);
    const outputDir = join(dir, "backups");
    const result = spawnSync("npm", ["run", "backup"], {
      cwd: project, env: childEnv(dir, origin), encoding: "utf8", timeout: 30_000,
    });
    check(result.status === 0, "npm run backup 失败");
    currentDatabase(side);
    const outputDirId = identity(privateDirectory(outputDir));
    const names = readdirSync(outputDir).filter(name => /^lexi-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d\.\d{3}Z\.sqlite$/.test(name));
    check(names.length === 1, "备份文件数异常");
    const name = names[0];
    const output = join(outputDir, name);
    check(result.stdout.includes("备份已创建并通过完整性检查：" + output), "未收到本次完整性检查结果");
    checkFiles(outputDir, name, true);
    const outputId = identity(regular(output));
    const bytes = readOwned(output, outputId);
    const hash = digest(bytes);
    // Open a single-file copy in isolation so validation cannot depend on any old WAL/SHM.
    const copyDir = fresh(side + "-check");
    const copy = join(copyDir, name);
    writeFileSync(copy, bytes, { flag: "wx", mode: 0o600 });
    const copyId = identity(regular(copy));
    same(digest(readOwned(copy, copyId)), hash, "独立副本写入失败");
    const snapshot = readSnapshot(copy);
    function recheck() {
      currentDatabase(side);
      same(identity(privateDirectory(outputDir)), outputDirId, "备份目录已替换");
      privateDirectory(copyDir);
      checkFiles(outputDir, name, true);
      checkFiles(copyDir, name, true);
      same(digest(readOwned(output, outputId)), hash, "在线备份已变化");
      const content = readOwned(copy, copyId);
      same(digest(content), hash, "独立副本已变化");
      return content;
    }
    recheck();
    if (side === "source") verifiedCopy = recheck;
    return { snapshot, name, ms: Math.round(performance.now() - started) };
  }

  function restore() {
    check(verifiedCopy, "没有本轮已核验的备份");
    restored = reserve("restored", verifiedCopy());
    return restored.dir;
  }

  function rejectCorruption() {
    check(verifiedCopy, "没有本轮已核验的备份");
    const bytes = verifiedCopy();
    const file = join(fresh("corrupt"), databaseName);
    writeFileSync(file, bytes.subarray(0, 100), { flag: "wx", mode: 0o600 });
    try { readSnapshot(file); }
    catch (error) {
      if (error instanceof DrillError || (error instanceof Database.SqliteError &&
        ["SQLITE_CORRUPT", "SQLITE_NOTADB"].includes(error.code))) return;
      throw error;
    }
    throw new DrillError("截断副本未被拒绝");
  }
  return { run, database, backup, restore, rejectCorruption };
}

type Json = Record<string, unknown>;
type Credentials = { username: string; password: string };
type SyntheticAccount = { id: string; credentials: Credentials; replay: SyncOperation; before: Json };

function object(value: unknown): Json {
  check(value !== null && typeof value === "object" && !Array.isArray(value), "接口对象格式异常");
  return value as Json;
}

function syntheticBook(label: string): ImportedBook {
  const first = "drill" + label + "alpha";
  const second = "drill" + label + "beta";
  const csv = "word,meaning,context,distractor1,distractor2,distractor3\n"
    + first + ",A synthetic first item,The " + first + " remains only in this recovery exercise.,a route,balance,a signal\n"
    + second + ",A synthetic second item,The " + second + " remains only in this recovery exercise.,a route,balance,a signal\n";
  const parsed = previewWordbook(csv);
  check(parsed.issues.length === 0 && parsed.words.length === 2, "合成词书无法生成");
  return makeImportedBook("演练词书 " + label, "synthetic fixture", parsed.words, new Date().toISOString());
}

function makeClient(origin: string) {
  let cookie = "";
  async function request(path: string, method = "GET", body?: unknown): Promise<Json> {
    const response = await fetch(origin + path, {
      method,
      headers: {
        ...(cookie ? { Cookie: cookie } : {}),
        ...(body === undefined ? {} : { Origin: origin, "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
    const session = response.headers.get("set-cookie");
    if (session) cookie = session.split(";")[0];
    let value: unknown;
    try { value = await response.json(); } catch { throw new DrillError("接口响应无效"); }
    check(response.ok, "临时账号接口失败");
    return object(value);
  }
  return {
    request,
    signup: (credentials: Credentials, label: string) => request("/api/account", "POST", {
      action: "signup", ...credentials, displayName: "临时演练 " + label,
    }),
    login: (credentials: Credentials) => request("/api/account", "POST", { action: "login", ...credentials }),
    progress: () => request("/api/progress"),
    operation: (accountId: string, operation: SyncOperation) =>
      request("/api/progress", "POST", { accountId, operations: [operation] }),
    export: () => request("/api/account/export"),
  };
}

function credentials(label: string): Credentials {
  return { username: "drill_" + label.slice(0, 8) + "_" + randomUUID().slice(0, 8), password: randomUUID() + randomUUID() };
}

function operation(at: Date, type: SyncOperation["type"], extra: Record<string, unknown> = {}) {
  return { id: randomUUID(), type, at: at.toISOString(), timezone: "America/Los_Angeles", ...extra } as SyncOperation;
}

function childEnv(dir: string, origin: string): NodeJS.ProcessEnv {
  check(/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin), "仅限回环源");
  return {
    NODE_ENV: "production", PATH: process.env.PATH, HOME: dirname(dir), TMPDIR: dirname(dir),
    NEXT_TELEMETRY_DISABLED: "1", npm_config_offline: "true", npm_config_update_notifier: "false",
    LEXI_ISOLATED_PREVIEW: "1", LEXI_DATA_DIR: dir, LEXI_APP_ORIGIN: origin, LEXI_PWA_ORIGIN: origin,
  };
}

async function canBind(port: number) {
  const { createServer } = await import("node:net");
  const server = createServer();
  try {
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(port, "127.0.0.1", () => resolve());
    });
    return true;
  } catch { return false; }
  finally { await new Promise<void>(resolve => server.close(() => resolve())); }
}

async function waitForExit(child: import("node:child_process").ChildProcess, timeoutMs: number) {
  if (child.exitCode !== null || child.signalCode !== null) return true;
  return new Promise<boolean>(resolve => {
    const finish = (exited: boolean) => {
      clearTimeout(timer);
      child.off("exit", onExit);
      child.off("error", onError);
      resolve(exited);
    };
    const onExit = () => finish(true);
    const onError = () => finish(true);
    const timer = setTimeout(() => finish(false), timeoutMs);
    child.once("exit", onExit);
    child.once("error", onError);
  });
}

async function stopOwnedChild(child: import("node:child_process").ChildProcess) {
  if (child.exitCode === null && child.signalCode === null) child.kill("SIGTERM");
  if (!(await waitForExit(child, 10_000))) {
    child.kill("SIGKILL");
    check(await waitForExit(child, 5_000), "临时服务无法关闭");
  }
}

async function freePort() {
  const { createServer } = await import("node:net");
  for (let attempt = 0; attempt < 20; attempt++) {
    const server = createServer();
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", () => resolve());
    });
    const address = server.address() as { port: number };
    await new Promise<void>(resolve => server.close(() => resolve()));
    if (![3000, 41945, 41965, 41981, 41982, 41983, 41984, 41985].includes(address.port)) return address.port;
  }
  throw new DrillError("没有可用回环端口");
}

async function startServer(dataDir: string, port: number) {
  const { spawn } = await import("node:child_process");
  const origin = "http://127.0.0.1:" + port;
  const child = spawn(
    process.execPath,
    [join(project, "node_modules/next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", String(port)],
    { cwd: project, env: childEnv(dataDir, origin), stdio: ["ignore", "pipe", "pipe"] },
  );
  const collect = () => {};
  child.stdout.on("data", collect);
  child.stderr.on("data", collect);
  let ready = false;
  for (let attempt = 0; attempt < 240; attempt++) {
    if (child.exitCode !== null || child.signalCode !== null) break;
    try {
      const response = await fetch(origin + "/api/account", { cache: "no-store" });
      if (response.ok) { ready = true; break; }
    } catch { /* Wait until this newly created listener responds. */ }
    await delay(125);
  }
  if (!ready) {
    await stopOwnedChild(child);
    throw new DrillError("临时服务未能启动");
  }
  return {
    origin,
    async stop() {
      await stopOwnedChild(child);
      check(child.exitCode === 0 || child.exitCode === 143 || child.signalCode === "SIGTERM", "临时服务未正常停止");
    },
  };
}

function assertFixture(progressValue: unknown, expectedBooks: ImportedBook[], now: number) {
  const progress = object(progressValue);
  const books = progress.customBooks as ImportedBook[];
  const words = object(progress.words);
  const bookIds = expectedBooks.map(book => book.id).sort();
  same(books.map(book => book.id).sort(), bookIds, "词书未保留");
  const archived = expectedBooks[1];
  const metadata = object(progress.bookMetadata);
  check(object(metadata[archived.id]).archived === true, "归档未保留");
  const first = object(words[expectedBooks[0].wordIds[0]]);
  const second = object(words[expectedBooks[0].wordIds[1]]);
  check(first.mistaken === true && Date.parse(String(first.dueAt)) <= now, "错题或到期安排未保留");
  check(Date.parse(String(second.dueAt)) <= now, "到期安排未保留");
  const collection = object(progress.wordCollection);
  const entry = object(collection[expectedBooks[0].wordIds[0]]);
  check(object(entry.favorite).value === true && object(entry.familiarity).value === "unknown", "收藏或自评未保留");
  check(object(progress.studyPlan).strategy === "priority", "学习计划未保留");
  const spelling = object(progress.spelling);
  const spellingWord = object(object(spelling.words)[expectedBooks[0].wordIds[0]]);
  const firstCounts = object(spellingWord.first);
  check(firstCounts.wrong === 1 && firstCounts.corrected === 1, "拼写统计未保留");
  check(Object.keys(object(progress.activity)).length > 0, "学习历史未保留");
}

async function seedAccount(origin: string, label: string): Promise<SyntheticAccount> {
  const client = makeClient(origin);
  const login = credentials(label);
  const signed = await client.signup(login, label);
  const accountId = object(signed.account).id;
  check(typeof accountId === "string", "临时账号初始化失败");
  const now = Date.now();
  const firstOld = new Date(now - 2 * 86_400_000);
  const secondOld = new Date(now - 3 * 86_400_000);
  const bookA = syntheticBook(label + "alpha");
  const bookB = syntheticBook(label + "beta");
  const operations: SyncOperation[] = [
    operation(new Date(now - 20_000), "wordbook-import", { book: bookA }),
    operation(new Date(now - 19_000), "wordbook-import", { book: bookB }),
    operation(new Date(now - 18_000), "wordbook-update", { bookId: bookB.id, archived: true }),
    operation(firstOld, "answer", { wordId: bookA.wordIds[0], choiceIndex: 1 }),
    operation(secondOld, "answer", { wordId: bookA.wordIds[1], choiceIndex: bookA.words[1].answerIndex }),
    operation(new Date(now - 17_000), "word-collection", { wordId: bookA.wordIds[0], field: "favorite", value: true }),
    operation(new Date(now - 16_000), "word-collection", { wordId: bookA.wordIds[0], field: "familiarity", value: "unknown" }),
    operation(new Date(now - 15_000), "study-plan", { plan: { newLimit: 8, reviewLimit: 12, order: "new-first", strategy: "priority" } }),
    operation(new Date(now - 14_000), "spelling-attempt", { enabled: true }),
    operation(new Date(now - 13_000), "spelling-attempt", { wordId: bookA.wordIds[0], retry: false, outcome: "wrong" }),
    operation(new Date(now - 12_000), "spelling-attempt", { wordId: bookA.wordIds[0], retry: false, outcome: "corrected" }),
    operation(new Date(now - 11_000), "preferences", { dailyGoal: 7 }),
  ];
  for (const item of operations) await client.operation(accountId, item);
  const live = await client.progress();
  const exported = await client.export();
  check(live.revision === operations.length, "学习 revision 异常");
  same(exported.progress, live.progress, "学习导出与 API 状态不一致");
  assertFixture(exported.progress, [bookA, bookB], Date.now());
  return { id: accountId, credentials: login, replay: operations[0], before: exported };
}

async function runDrill(dataDir: string, label: string, preferredPort: number) {
  const { access } = await import("node:fs/promises");
  check(process.env.NODE_ENV === "production" && await access(join(project, ".next/BUILD_ID")).then(() => true, () => false), "需要先完成生产构建");
  const totalStarted = performance.now();
  const drill = createRun(dataDir, label);
  const port = await canBind(preferredPort) ? preferredPort : await freePort();
  const source = await startServer(drill.database("source", true), port);
  let sourceStopped = false;
  let restoredStopped = true;
  try {
    const accounts = [await seedAccount(source.origin, label + "a"), await seedAccount(source.origin, label + "b")];
    const snapshots = accounts.map(account => account.before);
    const sourceBackup = drill.backup("source", source.origin);
    same(sourceBackup.snapshot.map(row => row.revision).sort((a, b) => a - b), [12, 12], "源备份 revision 异常");
    const later = operation(new Date(), "preferences", { dailyGoal: 9 });
    const sourceClients = accounts.map(() => makeClient(source.origin));
    for (const [index, account] of accounts.entries()) await sourceClients[index].login(account.credentials);
    const followup = await sourceClients[0].operation(accounts[0].id, later);
    check(followup.revision === Number(snapshots[0].revision) + 1, "备份后操作未写入");
    const sourceAfter = await Promise.all(sourceClients.map(client => client.export()));
    check(Number(sourceAfter[0].revision) !== Number(snapshots[0].revision)
      && Number(sourceAfter[1].revision) === Number(snapshots[1].revision), "备份时间点不可区分");

    const recoveryStarted = performance.now();
    await source.stop();
    sourceStopped = true;
    const sourceStopMs = Math.round(performance.now() - recoveryStarted);
    const copyStarted = performance.now();
    const restoredDir = drill.restore();
    const copyMs = Math.round(performance.now() - copyStarted);
    const restartAndCompareStarted = performance.now();
    const restored = await startServer(restoredDir, port);
    restoredStopped = false;
    try {
      const restoredClients = [makeClient(restored.origin), makeClient(restored.origin)];
      for (let i = 0; i < restoredClients.length; i++) {
        const account = accounts[i];
        const logged = await restoredClients[i].login(account.credentials);
        check(object(logged.account).id === account.id, "恢复后账号身份不一致");
        const exported = await restoredClients[i].export();
        same(exported.progress, account.before.progress, "恢复数据与原导出不一致");
        check(exported.revision === account.before.revision, "恢复 revision 不一致");
        const dbRow = sourceBackup.snapshot.find(row => row.user_id === account.id);
        check(dbRow && dbRow.revision === exported.revision, "数据库快照与恢复导出不符");
        same(exported.progress, dbRow.data, "数据库进度与恢复导出不一致");
        assertFixture(exported.progress, (account.before.progress as { customBooks: ImportedBook[] }).customBooks, Date.now());
        const repeated = await restoredClients[i].operation(account.id, account.replay);
        check(repeated.revision === exported.revision, "重复操作未去重");
        same((await restoredClients[i].export()).progress, exported.progress, "重复操作改变了进度");
      }
      const restartAndCompareMs = Math.round(performance.now() - restartAndCompareStarted);
      const recoveryElapsedMs = Math.round(performance.now() - recoveryStarted);
      const recoveredBackup = drill.backup("restored", restored.origin);
      same(recoveredBackup.snapshot, sourceBackup.snapshot, "恢复后备份与恢复点不一致");
      await restored.stop();
      restoredStopped = true;
      drill.rejectCorruption();
      console.log("PASS " + label + ": two synthetic accounts, independent snapshot, re-login, revision/export, due/mistake, archive, collection, plan, spelling, dedup; source backup "
        + sourceBackup.ms + " ms, recovered backup " + recoveredBackup.ms + " ms");
      console.log("TIME " + label + ": source shutdown " + sourceStopMs + " ms, copy " + copyMs
        + " ms, restart/login/data comparison " + restartAndCompareMs + " ms, full restore verification "
        + recoveryElapsedMs + " ms, full drill " + Math.round(performance.now() - totalStarted) + " ms");
    } finally {
      if (!restoredStopped) await restored.stop();
    }
  } finally {
    if (!sourceStopped) await source.stop();
  }
}

async function main() {
  const dataDir = process.env.LEXI_DATA_DIR;
  check(dataDir, "需要显式 LEXI_DATA_DIR");
  check(process.env.LEXI_ISOLATED_PREVIEW === "1", "需要隔离预览会话");
  const match = process.env.LEXI_APP_ORIGIN?.match(/^http:\/\/127\.0\.0\.1:(\d{4,5})$/);
  check(match && process.env.LEXI_PWA_ORIGIN === process.env.LEXI_APP_ORIGIN, "源仅可为同端口回环地址");
  const port = Number(match[1]);
  check(port >= 41981 && port <= 41985, "CLI 端口必须在本任务预留范围");
  const base = taskBase(dataDir, true);
  const label = randomUUID().replaceAll("-", "").replace(/[0-9]/g, "a").slice(0, 8);
  await runDrill(base, label, port);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(error instanceof DrillError ? error.message : "演练失败，详细信息未输出以避免暴露临时账号数据");
    process.exitCode = 1;
  });
}
