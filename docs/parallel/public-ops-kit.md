# 0.17.0 M1 · D · public-ops-kit · 公网运维套件与备份校验轮转

- 任务代号/目标及已授权范围：`public-ops-kit`（词舟 0.17.0 公网发布准备 M1 窗口 D）。交付 SQLite 备份校验与安全轮转模块、只读核验脚本、Mac mini + Cloudflare Tunnel 为主的通用生产部署模板（含 Linux VPS 备用模板）及运维手册 `docs/DEPLOY.md`。
- 状态：已完成开发与本机验收，停止写入，待集成协调窗口审阅
- 更新时间（America/Los_Angeles）：2026-12-16 01:08 PST
- worktree 绝对路径：`/Users/lanmao/.codex/worktrees/public-ops-kit/lexi-study`
- 分支 / 基线提交：`codex/public-ops-kit` / `90caa8033f560ad8c6d46162a70c94728f4ea1e2`
- 专用回环端口：`42184`（本次未占用，仅保留给本任务，经 `lsof` 确认空闲）；恢复演练使用 `41984`（执行后已确认释放）
- 临时目录：
  - 任务临时根：`/tmp/lexi-public-ops-kit.zHEqD0`
  - 恢复演练临时根：`/tmp/lexi-restore-drill.UKu8hT`

## 设计与关键实现决定

1. **严格保持 `scripts/backup.mts` 默认零 sidecar 兼容**：
   - 未传 `--checksum` / `--keep` 且未设置 `LEXI_BACKUP_CHECKSUM=1` / `LEXI_BACKUP_KEEP` 时，`scripts/backup.mts` 保持与原版 100% 一致：仅在 `$LEXI_DATA_DIR/backups/` 生成 `lexi-<iso>.sqlite`（`0o600`），只读核验 `integrity_check === "ok"` 并打印 `备份已创建并通过完整性检查：${destination}`，不写入 `.sha256` 或执行轮转，保证 `scripts/verify-restore-drill.mts` 对 `data/backups/` 文件集合的严格校验无任何回归。
   - 当且仅当显式传入 `--checksum` 或 `LEXI_BACKUP_CHECKSUM=1` 时生成 `${destination}.sha256`（`"<hex>  <basename>\n"`，`0o600`）；当且仅当传入 `--keep <N>` 或 `LEXI_BACKUP_KEEP=<N>`（正整数）时执行安全轮转。
2. **备份校验与安全轮转模块（`lib/server/backup-ops.ts`、`scripts/verify-backup.mts`）**：
   - 导出 `BACKUP_FILENAME_PATTERN`（`^lexi-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d\.\d{3}Z\.sqlite$`）、`isBackupFilename`、`parseBackupTimestamp`、`sha256File`、`writeBackupChecksum`、`verifyBackupChecksum`、`verifyBackupFile`、`listBackupFilenames`、`pruneOldBackups`。
   - `verifyBackupFile(backupPath, { requireChecksum })` 以 `O_RDONLY | O_NOFOLLOW` 和 `lstatSync` / `fstatSync` 校验普通非链接文件（拒绝符号链接、硬链接、空文件及旁路非空 `-wal`），将已读字节复制到私有临时隔离目录同时计算 SHA-256，只读检查 `integrity_check === "ok"`、`foreign_key_check` 为空、`PRAGMA user_version === 1` 以及存在（或强制要求）`.sha256` 时校验摘要与文件名一致，返回结构化结果；原目录全程零写入（不在备份目录遗留新 `-wal`/`-shm`）。
   - `pruneOldBackups(backupDir, keepCount)` 校验 `keepCount >= 1` 正整数，按解析后的 UTC 时间戳降序保留最新 `keepCount` 份，仅删除旧的匹配主正则的普通 `.sqlite` 文件及其同名普通 `.sha256` / `-wal` / `-shm`，绝不删除 `lexi.sqlite`、非备份前缀文件、目录或符号链接。
   - `scripts/verify-backup.mts` 接收 `<backup-sqlite-path>` 与可选 `--require-checksum`，调用 `verifyBackupFile` 只读核验并在失败时输出具体原因并以非零状态退出。
3. **部署模板与中文运维手册（`deploy/`、`docs/DEPLOY.md`）**：
   - 新增 `deploy/.env.production.example`（因根 `.gitignore` 第 34 行含 `.env*` 且不允许修改 `.gitignore`，提交时通过 `git add -f` 纳入版本控制；提示集成窗口视需要决定是否补充 `!.env*.example` 规则）。
   - 新增 Mac mini + Cloudflare Tunnel 路线全套模板：`deploy/macos/cloudflared-config.yml.example`（仅转发到 `http://127.0.0.1:3100`）、`deploy/macos/com.lexi-study.app.plist.example`（`127.0.0.1:3100` 独立发布目录与日志目录）、`deploy/macos/com.lexi-study.backup.plist.example`（每日 03:15 定时备份）与可执行脚本 `deploy/macos/backup-and-sync.sh`（通过 `bash -n` 静态检查，按 `LEXI_APP_DIR` / `LEXI_DATA_DIR` / `LEXI_BACKUP_KEEP` 默认 14 执行 `LEXI_BACKUP_CHECKSUM=1` 备份，调用 `verify-backup.mts --require-checksum` 核验，若设 `LEXI_OFFSITE_BACKUP_DIR` 则使用 `rsync --ignore-existing` 或不覆盖 `cp -np` 同步并对异地副本复验）。
   - 新增 Linux VPS 备用模板：`deploy/linux/Caddyfile.example`、`nginx.conf.example`、`lexi-study.service.example`、`lexi-study-backup.service.example`、`lexi-study-backup.timer.example`。
   - 新增 `docs/DEPLOY.md` 完整记录隔离原则、Mac mini 防休眠 `pmset` 建议、Cloudflare Tunnel 零端口映射优势、开服 `/api/health` 探针验证、每日备份/异地同步、`scripts/reset-password.mts` 管理重置规范、零丢失停服-备份-核验-恢复/回滚全流程以及迁移 Linux VPS 切换步骤。

## 文件变更清单

- 修改：`scripts/backup.mts`
- 新增：
  - `lib/server/backup-ops.ts`
  - `scripts/verify-backup.mts`
  - `deploy/.env.production.example`（`git add -f` 跟踪）
  - `deploy/macos/com.lexi-study.app.plist.example`
  - `deploy/macos/com.lexi-study.backup.plist.example`
  - `deploy/macos/cloudflared-config.yml.example`
  - `deploy/macos/backup-and-sync.sh`（`0755`）
  - `deploy/linux/Caddyfile.example`
  - `deploy/linux/nginx.conf.example`
  - `deploy/linux/lexi-study.service.example`
  - `deploy/linux/lexi-study-backup.service.example`
  - `deploy/linux/lexi-study-backup.timer.example`
  - `docs/DEPLOY.md`
  - `tests/backup-ops.test.ts`
  - `docs/parallel/public-ops-kit.md`
- 末尾追加：`HANDOFF.md`

未修改任何受限文件（`scripts/verify-restore-drill.mts`、`public/sw.js`、`public/offline*`、`package.json`、`package-lock.json`、`README.md`、`PLAN.md`），未接触主仓库或既有服务端口。

## 实际执行的检查与结果

- `npm ci --offline --no-audit --no-fund`：通过。
- `bash -n deploy/macos/backup-and-sync.sh`：通过。
- `plutil -lint deploy/macos/com.lexi-study.app.plist.example deploy/macos/com.lexi-study.backup.plist.example`：均返回 `OK`。
- `node --experimental-default-type=module --experimental-strip-types --test tests/backup-ops.test.ts`：**7/7 通过**（覆盖默认零 sidecar、`--checksum` / `LEXI_BACKUP_CHECKSUM=1`、字节/校验文件篡改拒绝、缺失校验、截断拒绝、外键异常与 `user_version` 校验、符号/硬链接与非空 WAL 拒绝、`--keep 2` / `LEXI_BACKUP_KEEP` 精准保留及保护无关文件/目录/链接、`backup-and-sync.sh` 本地与异地同步及非覆盖校验）。
- `node --experimental-default-type=module --experimental-strip-types --test tests/restore-drill.test.ts`：**7/7 通过**。
- `npm test`：**318/318 通过**（0 失败，0 跳过）。
- `npm run lint`：通过。
- `npm run build`：**52/52 页面构建通过**。
- `node node_modules/typescript/bin/tsc --noEmit`：通过。
- `npm run test:api`：通过（含临时数据库与临时 `scripts/backup.mts` 校验）。
- `npm run test:wordbooks`、`npm run test:content`、`npm run test:quality`：全部通过。
- `npm run test:ai`：通过（仅本地模拟响应）。
- `LEXI_ISOLATED_PREVIEW=1 LEXI_APP_ORIGIN=http://127.0.0.1:41984 LEXI_PWA_ORIGIN=http://127.0.0.1:41984 NODE_ENV=production LEXI_DATA_DIR=/tmp/lexi-restore-drill.UKu8hT/database node --experimental-default-type=module --experimental-strip-types scripts/verify-restore-drill.mts`：**PASS**（零回归；执行前后 `lsof -nP -iTCP:41984 -sTCP:LISTEN` 均确认无残留监听）。

## 真实边界与局限说明

- 本窗口仅负责 M1 运维套件与备份校验/轮转基础设施：`deploy/.env.production.example` 与 `docs/DEPLOY.md` 中提及的 `/api/health`、`scripts/reset-password.mts`、`LEXI_TRUST_PROXY`、`LEXI_INVITE_CODES`、`LEXI_AI_PUBLIC_MODE` 与 `LEXI_SUPPORT_CONTACT` 对应实现属于同轮 M1 并行窗口，尚未合入当前基线 `90caa80`；集成时需核对最终路由参数、环境变量语义与 `reset-password.mts` CLI 参数文档一致。
- 所有配置文件均为占位模板（不含真实域名、邮箱、API 密钥或密码）；未在真实公网域名、真实 Cloudflare Tunnel、真实 macOS `launchd` 宿主机注册或真实 Linux VPS（Caddy / Nginx / systemd）上执行联网上线演练。
- `deploy/.env.production.example` 因 `.gitignore` 包含 `.env*` 规则而使用 `git add -f` 提交。

## 查询与开发状态

- 提交查询：`git log -3 --oneline`
- **当前状态：已完成开发与全部验证，已停止本工作树一切写入，等待集成协调窗口审阅。**
