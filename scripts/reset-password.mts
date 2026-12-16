import {
  generateStrongPassword,
  normalizeStdinPassword,
  parseResetPasswordArgs,
  resetUserPassword,
} from "../lib/server/public-auth.ts";

async function readStdinText(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk, "utf8") : chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function printUsage() {
  console.log([
    "用法：",
    "  node --experimental-default-type=module --experimental-strip-types scripts/reset-password.mts --username <name> [--data-dir <dir>] (--generate | --password-stdin)",
    "",
    "说明：",
    "  --username <name>   目标用户名（3–24 位小写字母、数字或下划线）",
    "  --data-dir <dir>    数据目录（默认使用 LEXI_DATA_DIR 或 ./data）",
    "  --generate          生成 >=16 位强随机密码并在 stdout 仅显示一次",
    "  --password-stdin    从 stdin 读取新密码并去除末尾换行（10–128 位）",
    "  出于进程列表安全，禁止通过明文 --password 参数传入密码。",
  ].join("\n"));
}

async function main() {
  const command = parseResetPasswordArgs(process.argv.slice(2));
  if (command.kind === "help") {
    printUsage();
    return;
  }

  const newPassword = command.mode === "generate"
    ? generateStrongPassword()
    : normalizeStdinPassword(await readStdinText());

  const result = await resetUserPassword({
    username: command.username,
    newPassword,
    dataDir: command.dataDir,
  });

  if (command.mode === "generate") {
    console.log(`新随机密码（仅显示一次）：${newPassword}`);
  }
  console.log(`已重置账号 @${result.username}（${result.displayName}）的密码。`);
  console.log(`数据库：${result.dbPath}`);
  console.log(`已吊销会话：${result.revokedSessions}；已清除限流计数：${result.clearedAttempts}；学习进度与同步记录已完整保留。`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
