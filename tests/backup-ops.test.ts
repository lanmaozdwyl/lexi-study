import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  chmodSync, existsSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readdirSync,
  readFileSync, rmSync, statSync, symlinkSync, writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import {
  BACKUP_FILENAME_PATTERN, isBackupFilename, listBackupFilenames,
  parseBackupTimestamp, pruneOldBackups, sha256File, verifyBackupChecksum,
  verifyBackupFile, writeBackupChecksum,
} from "../lib/server/backup-ops.ts";
import { createAccount, openDatabase } from "../lib/server/database.ts";

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const backupScript = join(projectRoot, "scripts/backup.mts");
const verifyScript = join(projectRoot, "scripts/verify-backup.mts");
const syncShellScript = join(projectRoot, "deploy/macos/backup-and-sync.sh");

function createTempDir(t: TestContext, prefix = "lexi-backup-ops-"): string {
  const dir = mkdtempSync(`/tmp/${prefix}`);
  chmodSync(dir, 0o700);
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function createSeededDatabase(dataDir: string): string {
  const dbPath = join(dataDir, "lexi.sqlite");
  const db = openDatabase(dbPath);
  try {
    createAccount(db, { id: randomUUID(), username: "ops_tester", displayName: "运维测试" }, "unused-hash");
  } finally {
    db.close();
  }
  return dbPath;
}

function runBackupCli(dataDir: string, args: string[] = [], extraEnv: Record<string, string | undefined> = {}) {
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: process.env.NODE_ENV,
    PATH: process.env.PATH,
    HOME: dataDir,
    TMPDIR: dataDir,
    LEXI_DATA_DIR: dataDir,
    ...extraEnv,
  };
  return spawnSync(process.execPath, ["--experimental-strip-types", backupScript, ...args], {
    cwd: projectRoot,
    env,
    encoding: "utf8",
    timeout: 30_000,
  });
}

function runVerifyCli(args: string[]) {
  return spawnSync(
    process.execPath,
    ["--experimental-default-type=module", "--experimental-strip-types", verifyScript, ...args],
    { cwd: projectRoot, encoding: "utf8", timeout: 30_000 },
  );
}

test("backup filename regex and timestamp parser validate canonical UTC names only", () => {
  const valid = "lexi-2026-12-16T08-45-12.345Z.sqlite";
  assert.equal(BACKUP_FILENAME_PATTERN.test(valid), true);
  assert.equal(isBackupFilename(valid), true);
  assert.equal(parseBackupTimestamp(valid), Date.parse("2026-12-16T08:45:12.345Z"));

  for (const invalid of [
    "lexi.sqlite",
    "lexi-2026-12-16.sqlite",
    "lexi-2026-02-31T00-00-00.000Z.sqlite",
    "lexi-2026-12-16T08:45:12.345Z.sqlite",
    "lexi-2026-12-16T08-45-12.345Z.sqlite.sha256",
    "other-2026-12-16T08-45-12.345Z.sqlite",
  ]) {
    assert.equal(isBackupFilename(invalid), false, invalid);
  }
});

test("default scripts/backup.mts matches stock behavior with zero .sha256 sidecar", (t) => {
  const dataDir = createTempDir(t, "lexi-backup-default-");
  createSeededDatabase(dataDir);
  const res = runBackupCli(dataDir);
  assert.equal(res.status, 0, res.stderr);

  const backupDir = join(dataDir, "backups");
  const entries = readdirSync(backupDir);
  const sqliteFiles = entries.filter((name) => BACKUP_FILENAME_PATTERN.test(name));
  assert.equal(sqliteFiles.length, 1);

  const backupName = sqliteFiles[0];
  const backupPath = join(backupDir, backupName);
  assert.ok(res.stdout.includes(`备份已创建并通过完整性检查：${backupPath}`));
  assert.equal(statSync(backupPath).mode & 0o777, 0o600);

  for (const entry of entries) {
    assert.ok(
      entry === backupName || entry === `${backupName}-wal` || entry === `${backupName}-shm`,
      `default backup must not emit sidecar: ${entry}`,
    );
  }

  const withoutRequired = verifyBackupFile(backupPath);
  assert.equal(withoutRequired.ok, true);
  assert.equal(withoutRequired.checksum.present, false);
  assert.equal(withoutRequired.checksum.valid, null);
  assert.equal(withoutRequired.sqlite.userVersion, 1);
  assert.equal(withoutRequired.sqlite.foreignKeyErrors, 0);

  const withRequired = verifyBackupFile(backupPath, { requireChecksum: true });
  assert.equal(withRequired.ok, false);
  assert.ok(withRequired.errors.some((e) => e.includes(".sha256")));
});

test("--checksum and LEXI_BACKUP_CHECKSUM=1 generate valid 0600 sha256 sidecars and pass verify-backup.mts", (t) => {
  for (const mode of ["flag", "env"] as const) {
    const dataDir = createTempDir(t, `lexi-backup-sha-${mode}-`);
    createSeededDatabase(dataDir);
    const res = mode === "flag"
      ? runBackupCli(dataDir, ["--checksum"])
      : runBackupCli(dataDir, [], { LEXI_BACKUP_CHECKSUM: "1" });
    assert.equal(res.status, 0, res.stderr);

    const backupDir = join(dataDir, "backups");
    const backupName = readdirSync(backupDir).find((name) => BACKUP_FILENAME_PATTERN.test(name));
    assert.ok(backupName);
    const backupPath = join(backupDir, backupName);
    const shaPath = `${backupPath}.sha256`;

    assert.equal(existsSync(shaPath), true);
    assert.equal(statSync(shaPath).mode & 0o777, 0o600);
    const digest = sha256File(backupPath);
    assert.equal(readFileSync(shaPath, "utf8"), `${digest}  ${backupName}\n`);

    const check = verifyBackupChecksum(backupPath);
    assert.equal(check.present, true);
    assert.equal(check.valid, true);

    const verified = verifyBackupFile(backupPath, { requireChecksum: true });
    assert.equal(verified.ok, true);
    assert.equal(verified.sqlite.integrityCheck, "ok");
    assert.equal(verified.sqlite.foreignKeyErrors, 0);
    assert.equal(verified.sqlite.userVersion, 1);

    const cliOk = runVerifyCli(["--require-checksum", backupPath]);
    assert.equal(cliOk.status, 0, cliOk.stderr);
    assert.ok(cliOk.stdout.includes("备份核验通过"));
  }
});

test("verify-backup.mts rejects tampered sqlite bytes, tampered .sha256, missing checksum, and truncation", (t) => {
  const dataDir = createTempDir(t, "lexi-backup-tamper-");
  createSeededDatabase(dataDir);
  assert.equal(runBackupCli(dataDir, ["--checksum"]).status, 0);
  const backupDir = join(dataDir, "backups");
  const backupName = readdirSync(backupDir).find((name) => BACKUP_FILENAME_PATTERN.test(name))!;
  const backupPath = join(backupDir, backupName);
  const shaPath = `${backupPath}.sha256`;
  const originalBytes = readFileSync(backupPath);
  const originalSha = readFileSync(shaPath, "utf8");

  // 1. Tamper .sha256 digest
  const flippedChar = originalSha[0] === "0" ? "1" : "0";
  writeFileSync(shaPath, flippedChar + originalSha.slice(1));
  const badShaCli = runVerifyCli([backupPath]);
  assert.notEqual(badShaCli.status, 0);
  assert.match(badShaCli.stderr, /校验和不匹配|校验失败/);

  // 2. Wrong filename in .sha256
  writeFileSync(shaPath, `${sha256File(backupPath)}  other-file.sqlite\n`);
  assert.equal(verifyBackupFile(backupPath).ok, false);

  // Restore valid sha, then tamper sqlite bytes
  writeFileSync(shaPath, originalSha);
  const mutated = Buffer.from(originalBytes);
  mutated[mutated.length - 1] ^= 0xff;
  writeFileSync(backupPath, mutated);
  const badBytesCli = runVerifyCli(["--require-checksum", backupPath]);
  assert.notEqual(badBytesCli.status, 0);
  assert.match(badBytesCli.stderr, /校验和不匹配|SQLite/);

  // 3. Truncated sqlite without sha256
  const truncatedPath = join(backupDir, "lexi-2026-12-16T00-00-00.000Z.sqlite");
  writeFileSync(truncatedPath, originalBytes.subarray(0, 100), { mode: 0o600 });
  assert.equal(verifyBackupFile(truncatedPath).ok, false);
  assert.notEqual(runVerifyCli([truncatedPath]).status, 0);
});

test("verifyBackupFile rejects foreign key violations, wrong user_version, symlinks, hardlinks, and non-empty WAL", (t) => {
  const dir = createTempDir(t, "lexi-backup-schema-");

  // 1. Wrong user_version (e.g. 0)
  const wrongVer = join(dir, "lexi-2026-12-16T01-00-00.000Z.sqlite");
  const db1 = new Database(wrongVer);
  db1.exec("CREATE TABLE t (id INTEGER PRIMARY KEY); PRAGMA user_version = 2;");
  db1.close();
  writeBackupChecksum(wrongVer);
  const verRes = verifyBackupFile(wrongVer, { requireChecksum: true });
  assert.equal(verRes.ok, false);
  assert.ok(verRes.errors.some((e) => e.includes("user_version")));

  // 2. Foreign key violation
  const brokenFk = join(dir, "lexi-2026-12-16T02-00-00.000Z.sqlite");
  const db2 = new Database(brokenFk);
  db2.pragma("foreign_keys = OFF");
  db2.exec(
    "CREATE TABLE parent (id INTEGER PRIMARY KEY);"
    + "CREATE TABLE child (id INTEGER PRIMARY KEY, pid INTEGER REFERENCES parent(id));"
    + "INSERT INTO child VALUES (1, 999);"
    + "PRAGMA user_version = 1;",
  );
  db2.close();
  writeBackupChecksum(brokenFk);
  const fkRes = verifyBackupFile(brokenFk, { requireChecksum: true });
  assert.equal(fkRes.ok, false);
  assert.equal(fkRes.sqlite.foreignKeyErrors, 1);
  assert.notEqual(runVerifyCli(["--require-checksum", brokenFk]).status, 0);

  // 3. Valid baseline file for link and WAL tests
  const validPath = join(dir, "lexi-2026-12-16T03-00-00.000Z.sqlite");
  const db3 = openDatabase(validPath);
  db3.close();
  assert.equal(verifyBackupFile(validPath).ok, true);

  // 4. Symlink rejection
  const symPath = join(dir, "lexi-2026-12-16T04-00-00.000Z.sqlite");
  symlinkSync(validPath, symPath);
  const symRes = verifyBackupFile(symPath);
  assert.equal(symRes.ok, false);
  assert.ok(symRes.errors.some((e) => e.includes("符号链接")));

  // 5. Hardlink rejection
  const hardPath = join(dir, "lexi-2026-12-16T05-00-00.000Z.sqlite");
  linkSync(validPath, hardPath);
  assert.equal(verifyBackupFile(hardPath).ok, false);
  rmSync(hardPath);

  // 6. Non-empty WAL rejection
  const walBackup = join(dir, "lexi-2026-12-16T06-00-00.000Z.sqlite");
  const db4 = openDatabase(walBackup);
  db4.close();
  writeFileSync(`${walBackup}-wal`, Buffer.from("stale-wal"));
  const walRes = verifyBackupFile(walBackup);
  assert.equal(walRes.ok, false);
  assert.ok(walRes.errors.some((e) => e.includes("WAL")));
});

test("--keep and pruneOldBackups retain newest N backups + sidecars while never deleting unrelated files or links", (t) => {
  const dataDir = createTempDir(t, "lexi-backup-prune-");
  createSeededDatabase(dataDir);
  const backupDir = join(dataDir, "backups");
  mkdirSync(backupDir, { recursive: true, mode: 0o700 });

  const timestamps = [
    "lexi-2026-12-10T01-00-00.000Z.sqlite",
    "lexi-2026-12-11T01-00-00.000Z.sqlite",
    "lexi-2026-12-12T01-00-00.000Z.sqlite",
  ];
  for (const name of timestamps) {
    const filePath = join(backupDir, name);
    const db = openDatabase(filePath);
    db.close();
    writeBackupChecksum(filePath);
    writeFileSync(`${filePath}-wal`, "");
    writeFileSync(`${filePath}-shm`, "");
  }

  // Unrelated files, directories, invalid-format sqlite, and symlinks must be preserved.
  const mainCopy = join(backupDir, "lexi.sqlite");
  const notes = join(backupDir, "notes.txt");
  const manualSqlite = join(backupDir, "lexi-manual.sqlite");
  const subDir = join(backupDir, "lexi-2026-12-01T00-00-00.000Z.sqlite");
  const symMatch = join(backupDir, "lexi-2026-12-02T00-00-00.000Z.sqlite");
  writeFileSync(mainCopy, "keep-main");
  writeFileSync(notes, "keep-notes");
  writeFileSync(manualSqlite, "keep-manual");
  mkdirSync(subDir);
  writeFileSync(join(subDir, "inside.txt"), "keep-dir");
  symlinkSync(notes, symMatch);

  // Run scripts/backup.mts --checksum --keep 2 -> adds a 4th newest backup, retains 2 newest (new + Dec-12), prunes Dec-10 & Dec-11.
  const res = runBackupCli(dataDir, ["--checksum", "--keep", "2"]);
  assert.equal(res.status, 0, res.stderr);

  const keptBackups = listBackupFilenames(backupDir).sort();
  assert.equal(keptBackups.length, 2);
  assert.equal(keptBackups[0], "lexi-2026-12-12T01-00-00.000Z.sqlite");

  for (const kept of keptBackups) {
    assert.equal(existsSync(join(backupDir, `${kept}.sha256`)), true);
  }
  for (const removed of ["lexi-2026-12-10T01-00-00.000Z.sqlite", "lexi-2026-12-11T01-00-00.000Z.sqlite"]) {
    assert.equal(existsSync(join(backupDir, removed)), false);
    assert.equal(existsSync(join(backupDir, `${removed}.sha256`)), false);
    assert.equal(existsSync(join(backupDir, `${removed}-wal`)), false);
    assert.equal(existsSync(join(backupDir, `${removed}-shm`)), false);
  }

  assert.equal(readFileSync(mainCopy, "utf8"), "keep-main");
  assert.equal(readFileSync(notes, "utf8"), "keep-notes");
  assert.equal(readFileSync(manualSqlite, "utf8"), "keep-manual");
  assert.equal(lstatSync(subDir).isDirectory(), true);
  assert.equal(readFileSync(join(subDir, "inside.txt"), "utf8"), "keep-dir");
  assert.equal(lstatSync(symMatch).isSymbolicLink(), true);

  // Invalid keep counts fail loudly without deleting anything.
  assert.throws(() => pruneOldBackups(backupDir, 0), /正整数/);
  assert.throws(() => pruneOldBackups(backupDir, -2), /正整数/);
  assert.notEqual(runBackupCli(dataDir, ["--keep", "0"]).status, 0);
  assert.notEqual(runBackupCli(dataDir, [], { LEXI_BACKUP_KEEP: "abc" }).status, 0);
  assert.equal(listBackupFilenames(backupDir).length, 2);

  // Env LEXI_BACKUP_KEEP=1 keeps only the newest 1 backup.
  const envKeepRes = runBackupCli(dataDir, [], { LEXI_BACKUP_CHECKSUM: "1", LEXI_BACKUP_KEEP: "1" });
  assert.equal(envKeepRes.status, 0, envKeepRes.stderr);
  assert.equal(listBackupFilenames(backupDir).length, 1);
  assert.equal(existsSync(mainCopy), true);
  assert.equal(existsSync(notes), true);
  assert.equal(lstatSync(subDir).isDirectory(), true);
  assert.equal(lstatSync(symMatch).isSymbolicLink(), true);
});

test("deploy/macos/backup-and-sync.sh passes bash -n, is executable, and verifies local + offsite backups", (t) => {
  assert.notEqual(statSync(syncShellScript).mode & 0o111, 0);
  const syntaxCheck = spawnSync("bash", ["-n", syncShellScript], { encoding: "utf8" });
  assert.equal(syntaxCheck.status, 0, syntaxCheck.stderr);

  const root = createTempDir(t, "lexi-sync-shell-");
  const dataDir = join(root, "data");
  const offsiteDir = join(root, "offsite");
  mkdirSync(dataDir, { mode: 0o700 });
  createSeededDatabase(dataDir);

  const env: NodeJS.ProcessEnv = {
    NODE_ENV: process.env.NODE_ENV,
    PATH: process.env.PATH,
    HOME: root,
    TMPDIR: root,
    LEXI_APP_DIR: projectRoot,
    LEXI_DATA_DIR: dataDir,
    LEXI_BACKUP_KEEP: "2",
    LEXI_OFFSITE_BACKUP_DIR: offsiteDir,
    NODE_BIN: process.execPath,
  };

  const firstRun = spawnSync("bash", [syncShellScript], { encoding: "utf8", env, timeout: 30_000 });
  assert.equal(firstRun.status, 0, firstRun.stderr + firstRun.stdout);

  const localBackups = readdirSync(join(dataDir, "backups")).filter((n) => isBackupFilename(n));
  const offsiteBackups = readdirSync(offsiteDir).filter((n) => isBackupFilename(n));
  assert.equal(localBackups.length, 1);
  assert.deepEqual(offsiteBackups, localBackups);
  assert.equal(existsSync(join(offsiteDir, `${offsiteBackups[0]}.sha256`)), true);

  // Pre-existing offsite archive is never deleted or overwritten.
  const olderOffsite = join(offsiteDir, "lexi-2026-12-01T00-00-00.000Z.sqlite");
  writeFileSync(olderOffsite, "older-archive", { mode: 0o600 });

  // Re-running keeps existing offsite archives untouched and adds the newer one.
  const secondRun = spawnSync("bash", [syncShellScript], { encoding: "utf8", env, timeout: 30_000 });
  assert.equal(secondRun.status, 0, secondRun.stderr + secondRun.stdout);
  assert.equal(readdirSync(offsiteDir).filter((n) => isBackupFilename(n)).length, 3);
  assert.equal(readFileSync(olderOffsite, "utf8"), "older-archive");

  // Missing DB returns non-zero.
  const missingRun = spawnSync("bash", [syncShellScript], {
    encoding: "utf8",
    env: { ...env, LEXI_DATA_DIR: join(root, "missing") },
    timeout: 30_000,
  });
  assert.notEqual(missingRun.status, 0);
});
