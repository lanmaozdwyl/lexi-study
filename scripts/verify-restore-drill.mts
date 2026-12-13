import Database from "better-sqlite3";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  closeSync, constants, fstatSync, lstatSync, mkdirSync, mkdtempSync, openSync,
  readdirSync, readFileSync, realpathSync, writeFileSync, type Stats,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";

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

function childEnv(dir: string, origin: string): NodeJS.ProcessEnv {
  check(/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin), "仅限回环源");
  return {
    NODE_ENV: "production", PATH: process.env.PATH, HOME: dirname(dir), TMPDIR: dirname(dir),
    NEXT_TELEMETRY_DISABLED: "1", npm_config_offline: "true", npm_config_update_notifier: "false",
    LEXI_ISOLATED_PREVIEW: "1", LEXI_DATA_DIR: dir, LEXI_APP_ORIGIN: origin, LEXI_PWA_ORIGIN: origin,
  };
}

type Side = "source" | "restored";

// There is intentionally no path parameter for an existing source, backup or destination.
export function createRun(dataDir: string) {
  const base = taskBase(dataDir, true);
  const run = mkdtempSync(join(base, "run-"));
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
