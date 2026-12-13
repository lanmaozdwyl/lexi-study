import Database from "better-sqlite3";
import { mkdir, chmod, stat } from "node:fs/promises";
import { join } from "node:path";

const dataDir = process.env.LEXI_DATA_DIR ?? join(process.cwd(), "data");
const source = join(dataDir, "lexi.sqlite");
await stat(source);
const targetDir = join(dataDir, "backups");
await mkdir(targetDir, { recursive: true, mode: 0o700 });
const destination = join(targetDir, `lexi-${new Date().toISOString().replaceAll(":", "-")}.sqlite`);
const db = new Database(source, { readonly: true });
try {
  await db.backup(destination);
  await chmod(destination, 0o600);
  const check = new Database(destination, { readonly: true });
  try {
    if (check.pragma("integrity_check", { simple: true }) !== "ok") throw new Error("备份完整性检查失败");
  } finally { check.close(); }
  console.log(`备份已创建并通过完整性检查：${destination}`);
} finally { db.close(); }
