import Database from "better-sqlite3";
import { existsSync } from "node:fs";
import { chmod, mkdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pruneOldBackups, writeBackupChecksum } from "../lib/server/backup-ops.ts";

function parsePositiveInt(raw: string, label: string): number {
  const trimmed = raw.trim();
  if (!/^[1-9]\d*$/.test(trimmed)) {
    throw new Error(`${label} 必须为正整数，收到：${raw}`);
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new Error(`${label} 超出安全整数范围：${raw}`);
  }
  return value;
}

function parseArgs(argv: string[], env: NodeJS.ProcessEnv): { checksum: boolean; keepCount?: number } {
  let checksum = env.LEXI_BACKUP_CHECKSUM === "1";
  let keepCount: number | undefined;
  const rawEnvKeep = env.LEXI_BACKUP_KEEP;
  if (rawEnvKeep !== undefined && rawEnvKeep.trim() !== "") {
    keepCount = parsePositiveInt(rawEnvKeep, "LEXI_BACKUP_KEEP");
  }

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--checksum") {
      checksum = true;
    } else if (arg === "--keep") {
      const next = argv[i + 1];
      if (next === undefined) {
        throw new Error("--keep 需要正整数参数");
      }
      keepCount = parsePositiveInt(next, "--keep");
      i++;
    } else if (arg.startsWith("--keep=")) {
      keepCount = parsePositiveInt(arg.slice("--keep=".length), "--keep");
    } else {
      throw new Error(`未知参数：${arg}（可用参数：--checksum、--keep <N>）`);
    }
  }

  return { checksum, keepCount };
}

async function allocateDestination(targetDir: string): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const candidate = join(targetDir, `lexi-${new Date().toISOString().replaceAll(":", "-")}.sqlite`);
    if (!existsSync(candidate)) return candidate;
    await delay(2);
  }
  throw new Error("无法生成唯一备份文件名");
}

async function main() {
  const options = parseArgs(process.argv.slice(2), process.env);
  const dataDir = process.env.LEXI_DATA_DIR ?? join(process.cwd(), "data");
  const source = join(dataDir, "lexi.sqlite");
  await stat(source);
  const targetDir = join(dataDir, "backups");
  await mkdir(targetDir, { recursive: true, mode: 0o700 });
  const destination = await allocateDestination(targetDir);

  const db = new Database(source, { readonly: true });
  try {
    await db.backup(destination);
    await chmod(destination, 0o600);
    const check = new Database(destination, { readonly: true });
    try {
      if (check.pragma("integrity_check", { simple: true }) !== "ok") {
        throw new Error("备份完整性检查失败");
      }
    } finally {
      check.close();
    }
    console.log(`备份已创建并通过完整性检查：${destination}`);
  } finally {
    db.close();
  }

  if (options.checksum) {
    const { checksumPath } = writeBackupChecksum(destination);
    console.log(`校验文件已写入：${checksumPath}`);
  }

  if (options.keepCount !== undefined) {
    const pruned = pruneOldBackups(targetDir, options.keepCount);
    if (pruned.deleted.length > 0) {
      console.log(`已轮转清理 ${pruned.deleted.length} 份旧备份（保留最新 ${pruned.keepCount} 份）。`);
    }
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
