import Database from "better-sqlite3";
import { createHash } from "node:crypto";
import {
  chmodSync, closeSync, constants, fchmodSync, fstatSync, lstatSync,
  mkdtempSync, openSync, readdirSync, readSync, rmSync, unlinkSync, writeSync,
  type Stats,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

/** 词舟离线备份严格文件名格式：lexi-YYYY-MM-DDTHH-MM-SS.sssZ.sqlite */
export const BACKUP_FILENAME_PATTERN = /^lexi-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d\.\d{3}Z\.sqlite$/;
export const EXPECTED_USER_VERSION = 1;
const BACKUP_SIDECAR_SUFFIXES = [".sha256", "-wal", "-shm"] as const;
const MAX_CHECKSUM_BYTES = 4096;
const IO_CHUNK_SIZE = 65_536;

export type ChecksumCheckResult = {
  present: boolean;
  valid: boolean | null;
  checksumPath: string;
  expectedSha256: string | null;
  actualSha256: string | null;
  error: string | null;
};

export type BackupVerificationResult = {
  ok: boolean;
  backupPath: string;
  filename: string;
  matchesBackupFilename: boolean;
  sizeBytes: number | null;
  sha256: string | null;
  checksum: {
    present: boolean;
    required: boolean;
    valid: boolean | null;
    checksumPath: string;
    expectedSha256: string | null;
  };
  sqlite: {
    opened: boolean;
    integrityCheck: string | null;
    foreignKeyErrors: number | null;
    userVersion: number | null;
  };
  errors: string[];
};

export type PruneBackupsResult = {
  keepCount: number;
  kept: string[];
  deleted: string[];
  deletedSidecars: string[];
};

export function isBackupFilename(filename: string): boolean {
  return BACKUP_FILENAME_PATTERN.test(filename) && parseBackupTimestamp(filename) !== null;
}

export function parseBackupTimestamp(filename: string): number | null {
  if (!BACKUP_FILENAME_PATTERN.test(filename)) return null;
  const iso = filename
    .slice("lexi-".length, -".sqlite".length)
    .replace(/T(\d\d)-(\d\d)-(\d\d)\.(\d{3})Z$/, "T$1:$2:$3.$4Z");
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  // Reject non-canonical calendar dates such as 2026-02-31.
  if (new Date(ms).toISOString().replaceAll(":", "-") !== filename.slice("lexi-".length, -".sqlite".length)) {
    return null;
  }
  return ms;
}

export function checksumSidecarPath(backupPath: string): string {
  return `${backupPath}.sha256`;
}

function assertRegularNonLink(filePath: string, label: string): Stats {
  const info = lstatSync(filePath, { throwIfNoEntry: false });
  if (!info) throw new Error(`${label}不存在：${filePath}`);
  if (info.isSymbolicLink() || !info.isFile()) throw new Error(`拒绝符号链接或非普通${label}：${filePath}`);
  if (info.nlink !== 1) throw new Error(`拒绝存在硬链接的${label}：${filePath}`);
  return info;
}

function openRegularReadOnly(filePath: string, label: string): { fd: number; info: Stats } {
  const info = assertRegularNonLink(filePath, label);
  const fd = openSync(filePath, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const opened = fstatSync(fd);
    if (opened.dev !== info.dev || opened.ino !== info.ino || opened.size !== info.size) {
      throw new Error(`${label}在打开过程中发生变化：${filePath}`);
    }
    return { fd, info };
  } catch (error) {
    closeSync(fd);
    throw error;
  }
}

function readBoundedRegularText(filePath: string, label: string, maxBytes: number): string {
  const { fd, info } = openRegularReadOnly(filePath, label);
  try {
    if (info.size > maxBytes) throw new Error(`${label}大小异常（超过 ${maxBytes} 字节）`);
    const buffer = Buffer.allocUnsafe(info.size);
    let offset = 0;
    while (offset < info.size) {
      const read = readSync(fd, buffer, offset, info.size - offset, offset);
      if (read === 0) break;
      offset += read;
    }
    return buffer.subarray(0, offset).toString("utf8");
  } finally {
    closeSync(fd);
  }
}

export function sha256File(filePath: string): string {
  const { fd, info } = openRegularReadOnly(filePath, "文件");
  try {
    const hash = createHash("sha256");
    const buffer = Buffer.allocUnsafe(IO_CHUNK_SIZE);
    let offset = 0;
    while (true) {
      const read = readSync(fd, buffer, 0, buffer.length, offset);
      if (read === 0) break;
      hash.update(buffer.subarray(0, read));
      offset += read;
    }
    if (offset !== info.size) throw new Error(`读取文件字节数与元信息不一致：${filePath}`);
    return hash.digest("hex");
  } finally {
    closeSync(fd);
  }
}

export function writeBackupChecksum(backupPath: string): {
  checksumPath: string;
  sha256: string;
  content: string;
} {
  const sha256 = sha256File(backupPath);
  const checksumPath = checksumSidecarPath(backupPath);
  const existing = lstatSync(checksumPath, { throwIfNoEntry: false });
  if (existing) {
    if (existing.isSymbolicLink() || !existing.isFile() || existing.nlink !== 1) {
      throw new Error(`拒绝覆盖符号链接或异常校验文件：${checksumPath}`);
    }
  }
  const content = `${sha256}  ${basename(backupPath)}\n`;
  const fd = openSync(
    checksumPath,
    constants.O_WRONLY | constants.O_CREAT | constants.O_TRUNC | constants.O_NOFOLLOW,
    0o600,
  );
  try {
    const payload = Buffer.from(content, "utf8");
    let written = 0;
    while (written < payload.length) {
      written += writeSync(fd, payload, written, payload.length - written);
    }
    fchmodSync(fd, 0o600);
  } finally {
    closeSync(fd);
  }
  chmodSync(checksumPath, 0o600);
  return { checksumPath, sha256, content };
}

function evaluateChecksumWithDigest(backupPath: string, actualSha256: string): ChecksumCheckResult {
  const checksumPath = checksumSidecarPath(backupPath);
  const sidecarInfo = lstatSync(checksumPath, { throwIfNoEntry: false });
  if (!sidecarInfo) {
    return {
      present: false,
      valid: null,
      checksumPath,
      expectedSha256: null,
      actualSha256,
      error: null,
    };
  }
  try {
    const raw = readBoundedRegularText(checksumPath, "校验文件", MAX_CHECKSUM_BYTES);
    const match = raw.match(/^([0-9a-fA-F]{64})  ([^\r\n]+)\r?\n?$/);
    if (!match) {
      return {
        present: true,
        valid: false,
        checksumPath,
        expectedSha256: null,
        actualSha256,
        error: "SHA-256 校验文件格式无效",
      };
    }
    const expectedSha256 = match[1].toLowerCase();
    const declaredName = match[2];
    if (declaredName !== basename(backupPath)) {
      return {
        present: true,
        valid: false,
        checksumPath,
        expectedSha256,
        actualSha256,
        error: `SHA-256 校验文件名不匹配：期望 ${basename(backupPath)}，实际 ${declaredName}`,
      };
    }
    const valid = actualSha256 === expectedSha256;
    return {
      present: true,
      valid,
      checksumPath,
      expectedSha256,
      actualSha256,
      error: valid ? null : "SHA-256 校验和不匹配（备份或校验文件可能已损坏或被篡改）",
    };
  } catch (error) {
    return {
      present: true,
      valid: false,
      checksumPath,
      expectedSha256: null,
      actualSha256,
      error: error instanceof Error ? error.message : "无法读取校验文件",
    };
  }
}

export function verifyBackupChecksum(backupPath: string): ChecksumCheckResult {
  const actualSha256 = sha256File(backupPath);
  return evaluateChecksumWithDigest(backupPath, actualSha256);
}

export function verifyBackupFile(
  backupPath: string,
  options: { requireChecksum?: boolean } = {},
): BackupVerificationResult {
  const requireChecksum = options.requireChecksum === true;
  const filename = basename(backupPath);
  const checksumPath = checksumSidecarPath(backupPath);
  const errors: string[] = [];
  const matchesBackupFilename = isBackupFilename(filename);

  const result: BackupVerificationResult = {
    ok: false,
    backupPath,
    filename,
    matchesBackupFilename,
    sizeBytes: null,
    sha256: null,
    checksum: {
      present: false,
      required: requireChecksum,
      valid: null,
      checksumPath,
      expectedSha256: null,
    },
    sqlite: {
      opened: false,
      integrityCheck: null,
      foreignKeyErrors: null,
      userVersion: null,
    },
    errors,
  };

  if (!backupPath || typeof backupPath !== "string") {
    errors.push("未提供备份文件路径");
    return result;
  }

  let opened: { fd: number; info: Stats };
  try {
    opened = openRegularReadOnly(backupPath, "备份文件");
  } catch (error) {
    errors.push(error instanceof Error ? error.message : "备份文件无法打开");
    return result;
  }

  result.sizeBytes = opened.info.size;
  if (opened.info.size === 0) {
    closeSync(opened.fd);
    errors.push("备份文件为空");
    return result;
  }

  const walInfo = lstatSync(`${backupPath}-wal`, { throwIfNoEntry: false });
  if (walInfo) {
    if (walInfo.isSymbolicLink() || !walInfo.isFile()) {
      errors.push("备份旁存在异常 WAL 符号链接或非普通文件");
    } else if (walInfo.size > 0) {
      errors.push(`备份旁存在非空 WAL 文件（${walInfo.size} 字节），不是独立单文件快照`);
    }
  }
  const shmInfo = lstatSync(`${backupPath}-shm`, { throwIfNoEntry: false });
  if (shmInfo && (shmInfo.isSymbolicLink() || !shmInfo.isFile())) {
    errors.push("备份旁存在异常 SHM 符号链接或非普通文件");
  }

  const tempDir = mkdtempSync(join(tmpdir(), "lexi-verify-backup-"));
  chmodSync(tempDir, 0o700);
  const isolatedCopy = join(tempDir, "snapshot.sqlite");

  try {
    const hash = createHash("sha256");
    const copyFd = openSync(isolatedCopy, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL, 0o600);
    try {
      const buffer = Buffer.allocUnsafe(IO_CHUNK_SIZE);
      let offset = 0;
      while (true) {
        const read = readSync(opened.fd, buffer, 0, buffer.length, offset);
        if (read === 0) break;
        const slice = buffer.subarray(0, read);
        hash.update(slice);
        let written = 0;
        while (written < read) {
          written += writeSync(copyFd, slice, written, read - written);
        }
        offset += read;
      }
      if (offset !== opened.info.size) {
        errors.push(`备份文件读取字节数不完整（期望 ${opened.info.size}，实际 ${offset}）`);
      }
    } finally {
      closeSync(copyFd);
      closeSync(opened.fd);
    }

    const actualSha256 = hash.digest("hex");
    result.sha256 = actualSha256;

    const checksumCheck = evaluateChecksumWithDigest(backupPath, actualSha256);
    result.checksum.present = checksumCheck.present;
    result.checksum.valid = checksumCheck.valid;
    result.checksum.expectedSha256 = checksumCheck.expectedSha256;
    if (!checksumCheck.present) {
      if (requireChecksum) {
        errors.push("缺少必需的 .sha256 校验文件");
      }
    } else if (!checksumCheck.valid) {
      errors.push(checksumCheck.error ?? "SHA-256 校验失败");
    }

    try {
      const db = new Database(isolatedCopy, { readonly: true, fileMustExist: true });
      result.sqlite.opened = true;
      try {
        const integrityRows = db.pragma("integrity_check") as Array<{ integrity_check?: unknown }>;
        const integrityText = integrityRows.map((row) => String(row.integrity_check ?? "")).join("; ");
        result.sqlite.integrityCheck = integrityText || null;
        if (integrityRows.length !== 1 || integrityRows[0]?.integrity_check !== "ok") {
          errors.push(`SQLite integrity_check 未通过：${integrityText || "未知结果"}`);
        }

        const fkRows = db.pragma("foreign_key_check") as unknown[];
        result.sqlite.foreignKeyErrors = fkRows.length;
        if (fkRows.length > 0) {
          errors.push(`SQLite foreign_key_check 发现 ${fkRows.length} 条外键约束异常`);
        }

        const userVersion = db.pragma("user_version", { simple: true });
        result.sqlite.userVersion = typeof userVersion === "number" ? userVersion : null;
        if (userVersion !== EXPECTED_USER_VERSION) {
          errors.push(`数据库 schema user_version 异常：期望 ${EXPECTED_USER_VERSION}，实际 ${String(userVersion)}`);
        }
      } finally {
        db.close();
      }
    } catch (error) {
      errors.push(`SQLite 只读核验失败：${error instanceof Error ? error.message : String(error)}`);
    }
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }

  result.ok = errors.length === 0;
  return result;
}

export function listBackupFilenames(backupDir: string): string[] {
  const dirInfo = lstatSync(backupDir, { throwIfNoEntry: false });
  if (!dirInfo) return [];
  if (dirInfo.isSymbolicLink() || !dirInfo.isDirectory()) {
    throw new Error(`备份目录无效或为符号链接：${backupDir}`);
  }
  const entries = readdirSync(backupDir, { withFileTypes: true });
  const candidates: { name: string; ts: number }[] = [];
  for (const entry of entries) {
    if (!entry.isFile() || entry.isSymbolicLink()) continue;
    const ts = parseBackupTimestamp(entry.name);
    if (ts === null) continue;
    const info = lstatSync(join(backupDir, entry.name), { throwIfNoEntry: false });
    if (!info || info.isSymbolicLink() || !info.isFile()) continue;
    candidates.push({ name: entry.name, ts });
  }
  candidates.sort((a, b) => (b.ts !== a.ts ? b.ts - a.ts : b.name.localeCompare(a.name)));
  return candidates.map((item) => item.name);
}

export function pruneOldBackups(backupDir: string, keepCount: number): PruneBackupsResult {
  if (!Number.isInteger(keepCount) || keepCount < 1) {
    throw new Error(`保留份数 keepCount 必须为 >= 1 的正整数，收到：${String(keepCount)}`);
  }
  const dirInfo = lstatSync(backupDir, { throwIfNoEntry: false });
  if (!dirInfo) {
    return { keepCount, kept: [], deleted: [], deletedSidecars: [] };
  }
  if (dirInfo.isSymbolicLink() || !dirInfo.isDirectory()) {
    throw new Error(`备份目录无效或为符号链接：${backupDir}`);
  }

  const ordered = listBackupFilenames(backupDir);
  const kept = ordered.slice(0, keepCount);
  const stale = ordered.slice(keepCount);
  const deleted: string[] = [];
  const deletedSidecars: string[] = [];

  for (const name of stale) {
    const mainPath = join(backupDir, name);
    const mainInfo = lstatSync(mainPath, { throwIfNoEntry: false });
    if (mainInfo && !mainInfo.isSymbolicLink() && mainInfo.isFile()) {
      unlinkSync(mainPath);
      deleted.push(name);
    }
    for (const suffix of BACKUP_SIDECAR_SUFFIXES) {
      const sidecarName = `${name}${suffix}`;
      const sidecarPath = join(backupDir, sidecarName);
      const sidecarInfo = lstatSync(sidecarPath, { throwIfNoEntry: false });
      if (sidecarInfo && !sidecarInfo.isSymbolicLink() && sidecarInfo.isFile()) {
        unlinkSync(sidecarPath);
        deletedSidecars.push(sidecarName);
      }
    }
  }

  return { keepCount, kept, deleted, deletedSidecars };
}
