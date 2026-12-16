import Database from "better-sqlite3";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { join } from "node:path";
import { replacePasswordAndRevokeSessions } from "./database.ts";
import { hashPassword } from "./password.ts";
import type { PublicAuthConfig } from "../sync-types.ts";

export const USERNAME_PATTERN = /^[a-z0-9_]{3,24}$/;
export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 128;
const GENERATED_PASSWORD_BYTES = 18;

export function parseInviteCodes(raw: string | undefined = process.env.LEXI_INVITE_CODES): string[] {
  if (!raw) return [];
  const unique = new Set<string>();
  for (const part of raw.split(/[\r\n,]+/)) {
    const code = part.trim();
    if (code) unique.add(code);
  }
  return [...unique];
}

export function getPublicAuthConfig(raw: string | undefined = process.env.LEXI_INVITE_CODES): PublicAuthConfig {
  return { inviteRequired: parseInviteCodes(raw).length > 0 };
}

function sha256(value: string) {
  return createHash("sha256").update(value, "utf8").digest();
}

export function verifyInviteCode(submitted: unknown, raw: string | undefined = process.env.LEXI_INVITE_CODES): boolean {
  const codes = parseInviteCodes(raw);
  if (codes.length === 0) return true;
  const candidate = typeof submitted === "string" ? submitted.trim() : "";
  const candidateDigest = sha256(candidate);
  let matched = 0;
  for (const code of codes) {
    if (timingSafeEqual(candidateDigest, sha256(code))) matched = 1;
  }
  return candidate.length > 0 && matched === 1;
}

export function validateUsername(username: string): string {
  if (typeof username !== "string" || !USERNAME_PATTERN.test(username)) {
    throw new Error("用户名需为 3–24 位小写字母、数字或下划线（/^[a-z0-9_]{3,24}$/）。");
  }
  return username;
}

export function validatePasswordLength(password: string, label = "密码"): string {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    throw new Error(`${label}长度需为 10–128 位。`);
  }
  return password;
}

export function generateStrongPassword(bytes = GENERATED_PASSWORD_BYTES): string {
  if (!Number.isInteger(bytes) || bytes < 12 || bytes > 96) {
    throw new Error("随机密码字节长度超出范围。");
  }
  const password = randomBytes(bytes).toString("base64url");
  if (password.length < 16 || password.length > MAX_PASSWORD_LENGTH) {
    throw new Error("生成的随机密码长度不符合要求。");
  }
  return password;
}

export function normalizeStdinPassword(raw: string): string {
  const password = raw.replace(/(?:\r?\n)+$/, "");
  return validatePasswordLength(password, "新密码");
}

export type ResetPasswordCliCommand =
  | { kind: "help" }
  | { kind: "run"; username: string; dataDir: string; mode: "generate" | "stdin" };

export function parseResetPasswordArgs(
  argv: string[],
  defaultDataDir = process.env.LEXI_DATA_DIR ?? join(process.cwd(), "data"),
): ResetPasswordCliCommand {
  let help = false;
  let username: string | undefined;
  let dataDir: string | undefined;
  let generate = false;
  let passwordStdin = false;

  const takeValue = (flag: string, inline: string | undefined, index: number): [string, number] => {
    if (inline !== undefined) {
      if (!inline) throw new Error(`参数 ${flag} 不能为空。`);
      return [inline, index];
    }
    const next = argv[index + 1];
    if (next === undefined || next.startsWith("-")) throw new Error(`参数 ${flag} 缺少取值。`);
    return [next, index + 1];
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--password" || arg.startsWith("--password=") || arg === "-p") {
      throw new Error("出于安全考虑，禁止通过命令行参数传入明文密码，请改用 --password-stdin 或 --generate。");
    }
    if (arg === "--help" || arg === "-h") {
      help = true;
      continue;
    }
    if (arg === "--generate") {
      generate = true;
      continue;
    }
    if (arg === "--password-stdin") {
      passwordStdin = true;
      continue;
    }
    if (arg === "--username" || arg.startsWith("--username=")) {
      if (username !== undefined) throw new Error("参数 --username 不能重复指定。");
      const inline = arg.startsWith("--username=") ? arg.slice("--username=".length) : undefined;
      const [value, nextIndex] = takeValue("--username", inline, i);
      username = value;
      i = nextIndex;
      continue;
    }
    if (arg === "--data-dir" || arg.startsWith("--data-dir=")) {
      if (dataDir !== undefined) throw new Error("参数 --data-dir 不能重复指定。");
      const inline = arg.startsWith("--data-dir=") ? arg.slice("--data-dir=".length) : undefined;
      const [value, nextIndex] = takeValue("--data-dir", inline, i);
      dataDir = value;
      i = nextIndex;
      continue;
    }
    throw new Error(`不支持的参数：${arg}`);
  }

  if (help) return { kind: "help" };
  if (username === undefined) throw new Error("必须指定 --username <name>。");
  validateUsername(username);
  if (generate && passwordStdin) throw new Error("--generate 与 --password-stdin 不能同时使用。");
  if (!generate && !passwordStdin) throw new Error("必须指定 --generate 或 --password-stdin。");
  const resolvedDataDir = (dataDir ?? defaultDataDir).trim();
  if (!resolvedDataDir) throw new Error("数据目录路径不能为空。");

  return {
    kind: "run",
    username,
    dataDir: resolvedDataDir,
    mode: generate ? "generate" : "stdin",
  };
}

export type ResetPasswordResult = {
  dbPath: string;
  userId: string;
  username: string;
  displayName: string;
  revokedSessions: number;
  clearedAttempts: number;
};

export async function resetUserPassword(options: {
  username: string;
  newPassword: string;
  dataDir?: string;
}): Promise<ResetPasswordResult> {
  const username = validateUsername(options.username);
  const newPassword = validatePasswordLength(options.newPassword, "新密码");
  const dataDir = options.dataDir ?? process.env.LEXI_DATA_DIR ?? join(process.cwd(), "data");
  const dbPath = join(dataDir, "lexi.sqlite");

  let db: Database.Database;
  try {
    db = new Database(dbPath, { fileMustExist: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`无法打开数据库文件 ${dbPath}：${message}`);
  }

  try {
    db.pragma("foreign_keys = ON");
    db.pragma("busy_timeout = 5000");

    const found = db
      .prepare("SELECT id, username, display_name AS displayName FROM users WHERE username = ?")
      .get(username) as { id: string; username: string; displayName: string } | undefined;
    if (!found) throw new Error(`未找到用户：${username}`);

    const passwordHash = await hashPassword(newPassword);

    return db.transaction(() => {
      const user = db
        .prepare("SELECT id, username, display_name AS displayName FROM users WHERE username = ?")
        .get(username) as { id: string; username: string; displayName: string } | undefined;
      if (!user) throw new Error(`未找到用户：${username}`);
      const updated = replacePasswordAndRevokeSessions(
        db,
        user.id,
        passwordHash,
        [user.username, "pw:" + user.username],
        ["acct:" + user.id, "acct:" + user.username],
      );
      if (!updated) throw new Error(`未找到用户：${username}`);
      return {
        dbPath,
        userId: user.id,
        username: user.username,
        displayName: user.displayName,
        revokedSessions: updated.revokedSessions,
        clearedAttempts: updated.clearedAttempts,
      };
    })();
  } finally {
    db.close();
  }
}
