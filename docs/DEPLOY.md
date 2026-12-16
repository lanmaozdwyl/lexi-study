# 词舟（Lexi Study）生产部署与运维手册

本手册面向 **Mac mini + Cloudflare Tunnel** 的首发公网部署路线，同时在文末提供后续平滑迁移到 **Linux VPS（Caddy / Nginx + systemd）** 的切换步骤与备份模板说明。

> [!IMPORTANT]
> 所有配置示例文件均使用 `lexi.example.com`、`/path/to/...`、示例邀请码等占位符。**严禁**将真实域名、邮箱、API 密钥、真实口令或线上数据库提交到 Git 仓库。

---

## 1. 核心隔离原则（部署前必读）

在开始部署前，必须确认以下四条隔离边界：

1. **独立发布目录**：将正式发版代码与生产构建（`.next/`）部署在完全独立的目录（例如 `/path/to/lexi-prod-app` 或 `/opt/lexi-study/current`），**严禁把公网流量直接指向开发源码目录或任何并行开发 worktree**。
2. **独立数据目录**：通过 `LEXI_DATA_DIR=/path/to/lexi-prod-data` 指定独立数据目录（权限 `0700`），数据库文件位于 `$LEXI_DATA_DIR/lexi.sqlite`，备份位于 `$LEXI_DATA_DIR/backups/`。**严禁指向开发目录的 `data/`**。
3. **独立回环端口**：生产 Node 服务仅监听 `127.0.0.1:3100`（`--hostname 127.0.0.1 --port 3100`）。**严禁复用本地开发 `3000` 主站端口及既有测试/预览端口**，也不要直接监听 `0.0.0.0` 对外暴露无 TLS 的 HTTP 端口。
4. **独立会话环境变量**：在正式环境**不要**设置 `LEXI_ISOLATED_PREVIEW=1`（该开关仅用于本机多端口隔离调试 Cookie）。正式站点通过 `LEXI_APP_ORIGIN=https://lexi.example.com` 校验请求来源并下发 `HttpOnly`、`SameSite=Lax`、`Secure` 会话 Cookie。

---

## 2. Mac mini + Cloudflare Tunnel 公网部署流程

### 2.1 为何选择 Cloudflare Tunnel（路由器零端口映射）

采用 `cloudflared` 隧道方案时，Mac mini 仅作为出站客户端主动与 Cloudflare 边缘建立加密长连接，并将入站公网请求转发至本机回环 `http://127.0.0.1:3100`：

- **路由器零端口映射**：无需在家庭或办公室路由器开启 `80` / `443` 端口转发，不依赖运营商公网 IPv4，减少家庭宽带公网暴露面。
- **自动 HTTPS 与边缘防护**：公网访客通过 HTTPS 访问 `https://lexi.example.com`，Cloudflare 负责边缘 TLS 终止与基础流量防护；本机 Node 进程只接收来自本机回环的 `cloudflared` 转发流量。
- **单机可迁**：SQLite 与备份脚本完全标准，后续如需迁移至独立 Linux VPS，只需按第 6 节停服同步单文件数据库即可切换。

### 2.2 准备 Mac mini 宿主机与电源策略

1. **环境核对**：确认已安装 Node.js **22.6+**（`node -v`），并建议安装 `cloudflared`（如 `brew install cloudflared`）。
2. **关闭自动休眠检查（`pmset` 注意事项）**：
   Mac mini 若进入系统睡眠，Web 服务与定时备份任务都会中断。请先检查当前电源策略：
   ```bash
   pmset -g
   ```
   若在长期开服的专用 Mac mini 上运行，建议按需调整交流电源策略（执行前确认无其他休眠依赖）：
   ```bash
   sudo pmset -a sleep 0 disksleep 0 powernap 0 autorestart 1
   ```
   - `sleep 0`：防止系统空闲自动休眠导致公网断连。
   - `disksleep 0`：避免外接/内置磁盘休眠唤醒卡顿 SQLite 写入或定时备份。
   - `autorestart 1`：断电恢复后自动开机；配合 `launchd` 的 `RunAtLoad` 可自动拉起服务与隧道。
   - 如在系统“设置 → 节能 / 锁定屏幕”中启用了相关节能选项，请复核“显示器关闭时防止自动进入睡眠”已开启。
3. **建立独立生产目录（权限私有）**：
   ```bash
   mkdir -p -m 755 /path/to/lexi-prod-app
   mkdir -p -m 700 /path/to/lexi-prod-data
   mkdir -p -m 700 /path/to/lexi-prod-logs
   mkdir -p -m 700 /path/to/offsite-backups/lexi-study
   ```

### 2.3 构建独立生产发布包与配置环境变量

从已验收的发版提交导出独立源码到 `/path/to/lexi-prod-app`（例如使用 `git archive` 解压到干净目录），安装依赖并执行生产构建：

```bash
cd /path/to/lexi-prod-app
npm ci --no-audit --no-fund
npm run build
```

> 说明：生产构建阶段需要 TypeScript 与 Tailwind 等构建工具，请在独立发布目录执行完整 `npm ci --no-audit --no-fund && npm run build`。

复制环境变量模板并填写实际配置（权限必须设为 `0600`）：

```bash
cp deploy/.env.production.example /path/to/lexi-prod-app/.env.production
chmod 600 /path/to/lexi-prod-app/.env.production
```

重点配置项说明（完整列表见 [deploy/.env.production.example](../deploy/.env.production.example)）：

| 变量名 | 示例/建议值 | 运维说明 |
| --- | --- | --- |
| `NODE_ENV` | `production` | 必须为生产模式 |
| `PORT` / `HOSTNAME` | `3100` / `127.0.0.1` | 仅监听本机回环 3100，禁止使用 3000 |
| `LEXI_DATA_DIR` | `/path/to/lexi-prod-data` | 独立数据目录绝对路径 |
| `LEXI_APP_ORIGIN` | `https://lexi.example.com` | 公网 HTTPS 完整来源，用于同源校验与 `Secure` Cookie |
| `LEXI_TRUST_PROXY` | `cloudflare` | 经由 Cloudflare Tunnel 转发时配置；按集成版代理规则解析真实客户端标识 |
| `LEXI_INVITE_CODES` | `EXAMPLE-CODE-01,EXAMPLE-CODE-02` | 可选首发邀请码（逗号分隔），用于小范围受控开放注册 |
| `LEXI_AI_PUBLIC_MODE` | `coming-soon` | 公网 AI 点评尚未开放时保持 `coming-soon`；设为 `hidden` 时桌面侧栏与移动端“更多”菜单隐藏 AI 入口，且接口返回 `503 AI_DISABLED` |
| `LEXI_SUPPORT_CONTACT` | `ops-placeholder@lexi.example.com` | 公开页 `/privacy` 展示的运维联系占位（静态页在 `next build` 构建期读取，变更后需重新构建） |
| `LEXI_RATE_LIMIT_*_MAX` | 默认 `120`/`20`/`40`/`20` | 可选限流阈值覆盖：`LEXI_RATE_LIMIT_PROGRESS_MAX`（每分钟）、`LEXI_RATE_LIMIT_SIGNUP_MAX`、`LEXI_RATE_LIMIT_LOGIN_MAX`、`LEXI_RATE_LIMIT_PASSWORD_MAX`（每 15 分钟） |
| `LEXI_BACKUP_CHECKSUM` | `1` | 生产每日备份生成 `.sha256` 校验文件 |
| `LEXI_BACKUP_KEEP` | `14` | 仅保留最近 14 份时间戳备份及同名旁文件 |
| `LEXI_OFFSITE_BACKUP_DIR` | `/path/to/offsite-backups/lexi-study` | 可选外接磁盘、NAS 或云盘本地同步目录 |

### 2.4 配置 `launchd` 应用服务与 Cloudflare Tunnel

1. **配置应用守护进程**：
   复制 [deploy/macos/com.lexi-study.app.plist.example](../deploy/macos/com.lexi-study.app.plist.example) 至 `~/Library/LaunchAgents/com.lexi-study.app.plist`（如需开机未登录即启动可放 `/Library/LaunchDaemons/` 并指定独立运行账户），替换所有 `/path/to/...` 与 `lexi.example.com` 占位符，保持权限 `0600`：
   ```bash
   chmod 600 ~/Library/LaunchAgents/com.lexi-study.app.plist
   launchctl bootstrap "gui/$(id -u)" ~/Library/LaunchAgents/com.lexi-study.app.plist
   ```
   确认仅 `127.0.0.1:3100` 处于监听状态：
   ```bash
   lsof -nP -iTCP:3100 -sTCP:LISTEN
   ```

2. **配置 Cloudflare Tunnel**：
   登录并创建隧道（仅一次性初始化）：
   ```bash
   cloudflared tunnel login
   cloudflared tunnel create lexi-study
   cloudflared tunnel route dns lexi-study lexi.example.com
   ```
   参考 [deploy/macos/cloudflared-config.yml.example](../deploy/macos/cloudflared-config.yml.example) 生成 `~/.cloudflared/config.yml`（权限 `0600`），核对：
   - `ingress` 仅把 `hostname: lexi.example.com` 指向 `service: http://127.0.0.1:3100`；
   - 末尾保留 `- service: http_status:404` 兜底规则。
   先在前台验证连通性：
   ```bash
   cloudflared tunnel --config ~/.cloudflared/config.yml run lexi-study
   ```
   确认无报错后，将其注册为系统服务自启（参考 Cloudflare 官方 `cloudflared service install`）。

---

## 3. 开服前后验证与日常检查

### 3.1 `/api/health` 健康探针验证

在服务启动后（以及 Cloudflare DNS 生效后），分别在**本机回环**和**公网 HTTPS 入口**执行探针检查：

```bash
# 1. 本机回环探针（不经过公网代理）
curl -fsS http://127.0.0.1:3100/api/health

# 2. 公网 HTTPS 探针（经过 Cloudflare Tunnel）
curl -fsS https://lexi.example.com/api/health
```

> 说明：`/api/health` 已随 `0.17.0` 集成提供，用于只读检查应用与 SQLite 连通性（返回 `200`/`503` 且带 `Cache-Control: no-store`，不暴露路径、版本或用户数据）。同时请访问 `/privacy` 确认隐私与数据说明页正常呈现。

同时用浏览器无痕窗口完成开服冒烟：
1. 访问 `https://lexi.example.com`，确认 HTTPS 证书正常、控制台无报错；
2. 注册测试账号（若启用 `LEXI_INVITE_CODES`，确认无有效邀请码无法注册、有效邀请码可注册）；
3. 核对响应 `Set-Cookie` 包含 `HttpOnly`、`SameSite=Lax` 与 `Secure`；
4. 完成 1 题作答并刷新页面确认进度持久化；随后如有必要清理临时测试账号数据。

---

## 4. 每日自动备份、只读核验与异地同步

### 4.1 手动命令速查

```bash
# 1. 生产备份：生成 .sqlite + .sha256，并只保留最新 14 份时间戳备份
LEXI_DATA_DIR=/path/to/lexi-prod-data \
LEXI_BACKUP_CHECKSUM=1 \
LEXI_BACKUP_KEEP=14 \
  npm run backup

# 或等价命令行参数：
LEXI_DATA_DIR=/path/to/lexi-prod-data \
  node --experimental-strip-types scripts/backup.mts --checksum --keep 14

# 2. 只读核验指定备份（校验普通非链接文件、SHA-256、integrity_check、foreign_key_check 与 user_version=1）
node --experimental-default-type=module --experimental-strip-types \
  scripts/verify-backup.mts --require-checksum \
  /path/to/lexi-prod-data/backups/lexi-2026-12-16T03-15-00.000Z.sqlite
```

> 安全说明：备份轮转（`--keep` / `LEXI_BACKUP_KEEP`）仅清理匹配 `^lexi-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d\.\d{3}Z\.sqlite$` 的旧时间戳备份及其同名 `.sha256` / `-wal` / `-shm`，**绝不删除** `lexi.sqlite`、其他前缀文件、目录或符号链接。

### 4.2 自动定时备份脚本与 `launchd` 调度

[deploy/macos/backup-and-sync.sh](../deploy/macos/backup-and-sync.sh) 会按顺序自动完成：
1. 调用 `scripts/backup.mts`（强制开启 `LEXI_BACKUP_CHECKSUM=1`，按 `LEXI_BACKUP_KEEP` 默认 `14` 轮转）；
2. 定位最新时间戳备份文件，调用 `scripts/verify-backup.mts --require-checksum` 执行独立只读核验；
3. 若设置了 `LEXI_OFFSITE_BACKUP_DIR`（如外接移动硬盘挂载路径、NAS 路径或网盘本地同步目录），使用 `rsync --ignore-existing`（或 `cp -np`）将最新 `.sqlite` 与 `.sha256` **不覆盖**同步到异地目录，并对异地副本再次执行 `verify-backup.mts --require-checksum`；任一步骤失败均返回非零退出码。

部署定时任务：
1. 复制 [deploy/macos/com.lexi-study.backup.plist.example](../deploy/macos/com.lexi-study.backup.plist.example) 至 `~/Library/LaunchAgents/com.lexi-study.backup.plist`，替换全部路径；
2. 载入并手动试跑一次验证日志正常：
   ```bash
   chmod 600 ~/Library/LaunchAgents/com.lexi-study.backup.plist
   launchctl bootstrap "gui/$(id -u)" ~/Library/LaunchAgents/com.lexi-study.backup.plist
   launchctl kickstart -k "gui/$(id -u)/com.lexi-study.backup"
   cat /path/to/lexi-prod-logs/backup.stdout.log
   ```

### 4.3 管理员重置用户口令（`scripts/reset-password.mts`）

当内测用户忘记密码时，管理员在宿主机本地使用运维脚本重置（随 `0.17.0` 集成提供；禁止明文 `--password` 参数）。常用命令：

```bash
# 生成 >=16 位随机口令（仅 stdout 打印一次）
LEXI_DATA_DIR=/path/to/lexi-prod-data \
  node --experimental-default-type=module --experimental-strip-types \
  scripts/reset-password.mts --username <用户名> --generate

# 或从 stdin 传入（例如私有文件或交互管道，不留在命令历史中）
LEXI_DATA_DIR=/path/to/lexi-prod-data \
  node --experimental-default-type=module --experimental-strip-types \
  scripts/reset-password.mts --username <用户名> --password-stdin < /path/to/temp-password.txt
```

该脚本会在单事务内更新加盐密码哈希、吊销目标账号全部 `sessions` 并清理对应 `auth_attempts` 与 `rate_limits` 限流记录，同时完整保留学习进度与操作历史。执行原则：

1. **先备份再变更**：执行口令重置前，务必先针对目标 `LEXI_DATA_DIR` 执行一次 `backup.mts --checksum`；
2. **核对目标库路径**：显式传入 `LEXI_DATA_DIR=/path/to/lexi-prod-data`，确认不会误写开发库；
3. **妥善传递临时口令**：通过安全渠道单次通知用户并在首次登录后引导改密，**不要**把重置口令留在脚本历史、公共日志或工单/聊天记录中。

---

## 5. 零丢失停服 - 备份 - 核验 - 恢复 / 回滚完整流程

当需要升级、数据库维护或回滚到历史备份时，**严格按以下顺序执行**，严禁在服务运行期间直接覆盖 `lexi.sqlite`，严禁混用新旧 `-wal` / `-shm` 文件：

### 步骤 1：停服并确认无进程读写数据库

```bash
# 1. 停止应用服务（Mac mini launchd 示例）
launchctl bootout "gui/$(id -u)/com.lexi-study.app"

# 2. 确认 3100 端口已完全释放、无残留 Node 进程持有该数据目录
lsof -nP -iTCP:3100 -sTCP:LISTEN
```

### 步骤 2：停服状态下做一次最终保护备份并核验

即使打算回滚到更早的备份，停服后也必须对当前线上库做一次最终备份，防止恢复异常时失去最新状态：

```bash
LEXI_DATA_DIR=/path/to/lexi-prod-data \
LEXI_BACKUP_CHECKSUM=1 \
  node --experimental-strip-types /path/to/lexi-prod-app/scripts/backup.mts

# 核验刚生成的最终保护备份（替换下方实际文件名）
node --experimental-default-type=module --experimental-strip-types \
  /path/to/lexi-prod-app/scripts/verify-backup.mts --require-checksum \
  /path/to/lexi-prod-data/backups/lexi-<最终时间戳>.sqlite
```

### 步骤 3：核验待恢复的目标备份

选中准备恢复的本地备份或异地备份（`$TARGET_BACKUP`），先执行只读核验：

```bash
TARGET_BACKUP="/path/to/offsite-backups/lexi-study/lexi-<目标时间戳>.sqlite"
node --experimental-default-type=module --experimental-strip-types \
  /path/to/lexi-prod-app/scripts/verify-backup.mts --require-checksum "$TARGET_BACKUP"
```

确认输出包含 `integrity=ok`、`fk_errors=0`、`user_version=1` 与 `checksum=verified` 后再继续。

### 步骤 4：保留原现场目录并写入全新数据目录

**不要删除**旧的 `lexi-prod-data` 目录，而是整目录重命名保留为回滚现场（如果只替换主文件而留下旧 `-wal` / `-shm`，会导致 SQLite 数据损坏）：

```bash
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
mv /path/to/lexi-prod-data "/path/to/lexi-prod-data.rollback.$STAMP"

mkdir -m 700 /path/to/lexi-prod-data
mkdir -m 700 /path/to/lexi-prod-data/backups

# 仅复制单文件快照为新的 lexi.sqlite（不要复制旧 -wal / -shm）
cp -p "$TARGET_BACKUP" /path/to/lexi-prod-data/lexi.sqlite
chmod 600 /path/to/lexi-prod-data/lexi.sqlite

# 可选：把经核验的历史备份目录也拷贝或保留在原回滚目录中，便于追溯
# 对恢复目标 lexi.sqlite 再做一次只读核验（不带 --require-checksum）
node --experimental-default-type=module --experimental-strip-types \
  /path/to/lexi-prod-app/scripts/verify-backup.mts \
  /path/to/lexi-prod-data/lexi.sqlite
```

### 步骤 5：重新拉起服务并验证

```bash
launchctl bootstrap "gui/$(id -u)" ~/Library/LaunchAgents/com.lexi-study.app.plist
curl -fsS http://127.0.0.1:3100/api/health
curl -fsS https://lexi.example.com/api/health
```

### 步骤 6：回滚方法（如新版本或恢复结果不符合预期）

1. 再次停止应用服务：`launchctl bootout "gui/$(id -u)/com.lexi-study.app"`，确认 `3100` 端口已释放；
2. 将当前异常数据目录移走保留作事后排查：`mv /path/to/lexi-prod-data "/path/to/lexi-prod-data.failed.$STAMP"`；
3. 将步骤 4 保留的完整旧目录还原：`mv "/path/to/lexi-prod-data.rollback.$STAMP" /path/to/lexi-prod-data`；
4. 重新拉起服务并核对 `/api/health` 与用户账号数据。整个切换无需重新导入数据，可实现零丢失回滚。

---

## 6. 迁移到 Linux VPS（Caddy / Nginx + systemd）切换步骤

当用户量增长或需要独立公网机房节点时，可按以下步骤从 Mac mini 零丢失迁移到 Linux VPS（`deploy/linux/` 已提供完整模板）：

1. **准备 Linux 主机与系统用户**：
   - 安装 Node.js 22.6+ 与 Caddy（或 Nginx + Certbot）。
   - 创建无登录权限的专用用户与目录：
     ```bash
     sudo useradd --system --create-home --shell /usr/sbin/nologin lexi
     sudo mkdir -p -m 755 /opt/lexi-study/current
     sudo mkdir -p -m 700 /var/lib/lexi-study /etc/lexi-study
     sudo chown -R lexi:lexi /var/lib/lexi-study
     ```
2. **在 VPS 部署应用与生产配置**：
   - 将发布版源码部署到 `/opt/lexi-study/current`，安装依赖并执行 `npm run build`。
   - 复制 `deploy/.env.production.example` 为 `/etc/lexi-study/env.production`（属主 `root:lexi`，权限 `0640`），设 `LEXI_DATA_DIR=/var/lib/lexi-study`、`LEXI_APP_ORIGIN=https://lexi.example.com`；若撤掉 Cloudflare 直连 Caddy/Nginx，相应调整或移除 `LEXI_TRUST_PROXY=cloudflare`。
3. **停服 Mac mini 并迁移单文件快照**：
   - 在 Mac mini 按第 5 节“步骤 1–2”停服并生成最终 `.sqlite` 与 `.sha256`；
   - 将最终备份文件与 `.sha256` 通过 `scp`/`rsync` 传到 VPS 临时目录，用 `verify-backup.mts --require-checksum` 核验无误后复制到 `/var/lib/lexi-study/lexi.sqlite`（属主 `lexi:lexi`，权限 `0600`）。
4. **配置反向代理与 systemd 服务**：
   - **Caddy 方案**（推荐，自动 HTTPS）：参考 [deploy/linux/Caddyfile.example](../deploy/linux/Caddyfile.example) 写入 `/etc/caddy/Caddyfile` 并重载 `caddy`。
   - **Nginx 方案**：参考 [deploy/linux/nginx.conf.example](../deploy/linux/nginx.conf.example) 写入 `/etc/nginx/sites-available/lexi-study` 并配置 TLS 证书。
   - **应用与定时备份单元**：复制 [lexi-study.service.example](../deploy/linux/lexi-study.service.example)、[lexi-study-backup.service.example](../deploy/linux/lexi-study-backup.service.example) 和 [lexi-study-backup.timer.example](../deploy/linux/lexi-study-backup.timer.example) 到 `/etc/systemd/system/` 并启用：
     ```bash
     sudo systemctl daemon-reload
     sudo systemctl enable --now lexi-study.service lexi-study-backup.timer
     ```
5. **切换 DNS 与收尾**：
   - 先在本机验证 `curl -fsS http://127.0.0.1:3100/api/health` 成功；
   - 将域名 DNS 解析从 Cloudflare Tunnel CNAME 切换至 VPS 公网 IP（如仍经 Cloudflare 代理，确认 SSL/TLS 模式为 Full Strict 并保持 `LEXI_TRUST_PROXY=cloudflare`）；
   - 验证 `https://lexi.example.com/api/health` 与登录/同步正常后，再停用 Mac mini 上的 `cloudflared`（建议至少保留 Mac mini 旧数据目录冷备 7 天）。
