import { verifyBackupFile } from "../lib/server/backup-ops.ts";

function parseArgs(argv: string[]): { backupPath: string; requireChecksum: boolean } {
  let backupPath: string | undefined;
  let requireChecksum = false;

  for (const arg of argv) {
    if (arg === "--require-checksum") {
      requireChecksum = true;
    } else if (arg.startsWith("-")) {
      throw new Error(`未知参数：${arg}（用法：verify-backup.mts [--require-checksum] <backup-sqlite-path>）`);
    } else if (backupPath === undefined) {
      backupPath = arg;
    } else {
      throw new Error(`多余的位置参数：${arg}（每次仅核验单个备份文件）`);
    }
  }

  if (!backupPath) {
    throw new Error("缺少备份文件路径（用法：verify-backup.mts [--require-checksum] <backup-sqlite-path>）");
  }
  return { backupPath, requireChecksum };
}

try {
  const { backupPath, requireChecksum } = parseArgs(process.argv.slice(2));
  const result = verifyBackupFile(backupPath, { requireChecksum });
  if (!result.ok) {
    console.error(`备份核验失败：${result.backupPath}`);
    for (const issue of result.errors) {
      console.error(`- ${issue}`);
    }
    process.exitCode = 1;
  } else {
    const checksumStatus = result.checksum.present ? "verified" : "none";
    console.log(
      `备份核验通过：${result.backupPath}（大小 ${result.sizeBytes} 字节，user_version=${result.sqlite.userVersion}，integrity=ok，fk_errors=${result.sqlite.foreignKeyErrors}，checksum=${checksumStatus}，sha256=${result.sha256}）`,
    );
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
