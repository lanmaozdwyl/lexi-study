# public-auth-ops · 词舟 0.17.0（公网发布准备 M1）窗口 A

## 任务与环境

- 分支：`codex/public-auth-ops`
- 固定基线：`90caa8033f560ad8c6d46162a70c94728f4ea1e2`
- 工作树目录：`/Users/lanmao/.codex/worktrees/public-auth-ops/lexi-study`
- 专用回环端口：`127.0.0.1:42181`（`LEXI_ISOLATED_PREVIEW=1`、`LEXI_APP_ORIGIN=http://127.0.0.1:42181`、`LEXI_PWA_ORIGIN=http://127.0.0.1:42181`）
- 临时根路径：`/tmp/lexi-public-auth-ops.vIaStI`（`LEXI_DATA_DIR=/tmp/lexi-public-auth-ops.vIaStI/database`，日志位于 `/tmp/lexi-public-auth-ops.vIaStI/logs/`，截图位于 `/tmp/lexi-public-auth-ops.vIaStI/shots/`）
- 交付提交号：通过 `git rev-parse codex/public-auth-ops` 查看（最终仅本机提交，未推送、未合并 `main`）。

## 实现内容

1. **登录后在线修改密码**
   - `app/api/account/route.ts` 扩展 `POST /api/account` 支持 `action: "change-password"`（入参 `{ currentPassword, newPassword }`）：通过 `requireAccount()` 鉴权，校验 `currentPassword` 非空与 `newPassword`（string，长度 10–128），拒绝与当前密码相同（400），使用 `consumeAuthAttempt(db, "pw:" + account.username)` 做 15 分钟窗口限流（超过 10 次返回 429），通过 `verifyPassword` 校验旧密码（错误返回 401）。
   - `lib/server/database.ts` 新增 `replacePasswordAndRevokeSessions` 与 `changePasswordAndRotateSession`：在单个 SQLite 事务内更新 `users.password_hash`、执行 `DELETE FROM sessions WHERE user_id = ?` 吊销该用户全部既有会话、清除 `"pw:" + username` 限流记录并签发新会话，随后通过 `attachSession` 下发新的 `HttpOnly` Cookie，令其他设备/标签立即失效且当前操作端保持登录。
   - `lib/account-sync.ts` 导出 `changePassword(currentPassword, newPassword)`（遇到 401 时调用 `refreshAccount()` 区分会话过期与当前密码输入错误，避免密码输错误触发本地离线授权撤销）。
   - `components/account-page.tsx` 与 `components/account-password.module.css` 在已登录区域增加“修改密码”面板（当前密码、新密码、确认新密码输入、禁用与错误/成功反馈，含提示“修改密码后其他设备需重新登录；当前暂不提供自助找回密码，如忘记密码请联系管理员通过服务端工具重置”），满足 320/390/1280px 无横向溢出、44px+ 触控按钮与焦点可见。

2. **可选邀请码注册开关**
   - `lib/server/public-auth.ts` 新增 `parseInviteCodes`、`getPublicAuthConfig` 与 `verifyInviteCode`：按逗号或换行拆分 `LEXI_INVITE_CODES` 并 trim 去空（未设置或全空时 `inviteRequired = false`）；对提交邀请码与配置码逐一做 SHA-256 摘要后使用 `crypto.timingSafeEqual` 常量时间比对，绝不将邀请码写入日志或响应；校验不通过返回 `403` `"需要有效的邀请码才能注册。"`。
   - `GET /api/account` 统一返回 `publicConfig: { inviteRequired }`（同时兼容未登录 `{ account: null, publicConfig }` 与已登录响应）；`lib/sync-types.ts` 与 `lib/account-sync.ts` 将 `publicConfig` 视为可选字段以兼容旧测试 mock。
   - `components/account-page.tsx` 仅在 `action === "signup" && sync.inviteRequired === true` 时显示必填“邀请码”输入框。

3. **退出登录 Cookie 清理一致性**
   - `app/api/account/route.ts` 的 `DELETE /api/account` 在清理 `SESSION_COOKIE` 时同样设置 `secure: new URL(process.env.LEXI_APP_ORIGIN ?? request.url).protocol === "https:"`，与 `attachSession` 保持一致。

4. **服务端管理员重置密码 CLI 工具**
   - `lib/server/public-auth.ts` 实现 `parseResetPasswordArgs`、`generateStrongPassword`、`normalizeStdinPassword`、`resetUserPassword`，`scripts/reset-password.mts` 提供 CLI 入口：
     - 支持 `--username <name>`（严格校验 `/^[a-z0-9_]{3,24}$/`）、可选 `--data-dir <dir>`（默认 `process.env.LEXI_DATA_DIR ?? join(process.cwd(), "data")`），以及 `--generate`（生成 >=16 位随机口令并仅在 stdout 打印一次）或 `--password-stdin`（从 stdin 读取并去除末尾换行，校验 10–128 位）；显式拒绝 `--password` / `-p` 明文命令行参数。
     - 以 `{ fileMustExist: true }` 打开目标 `lexi.sqlite`，禁止对不存在路径隐式建库；查无此用户时报错并退出非零。
     - 在单个 SQLite 事务内更新 `users.password_hash`、清空目标用户的全部 `sessions` 与 `auth_attempts`（`username` 与 `"pw:" + username`），不触碰也不清空 `progress` 与 `operations`，操作摘要不输出密码哈希。

## 实跑验证结果

- `npm run build`：通过（Next.js 16.5.1 Turbopack，52/52 页面与路由构建成功）
- `node node_modules/typescript/bin/tsc --noEmit`：通过（0 错误）
- `npm run lint`：通过（0 错误，0 警告）
- `node --experimental-default-type=module --experimental-strip-types --test tests/public-auth-ops.test.ts`：4/4 通过
- `npm test`：315/315 通过
- `npm run test:api`：通过
- `npm run test:wordbooks`：通过
- `npm run test:content`：通过
- `npm run test:quality`：通过
- `npm run test:ai`：通过（本地模拟）
- 真实 Chrome 159.0.8154.60（`127.0.0.1:42181` 独立生产服务，串行执行，日志在 `/tmp/lexi-public-auth-ops.vIaStI/logs/`）：
  - `tests/public-auth-ops-browser.mjs`：通过（覆盖在线改密吊销对端会话 401/页面提示过期、主端继续同步、429 限流、320/390/1280px 零横向溢出与 44px+ 按钮及焦点环；独立临时端口启用 `LEXI_INVITE_CODES=beta-invite-01` 时注册显示邀请码框、错误邀请码返回 403、正确邀请码注册成功且不泄露邀请码；`scripts/reset-password.mts --password-stdin` 重置后旧会话失效且新密码登录后完整保留 `progress` 与 `revision`；`LEXI_APP_ORIGIN=https://...` 下 `DELETE /api/account` 响应包含 `Secure` Cookie 属性）
  - `tests/offline-export-browser.mjs`：通过
  - `tests/export-check-browser.mjs`：通过
  - `tests/integration-v016-browser.mjs`：通过
- `tests/pwa-browser.mjs`（在临时 `/tmp/lexi-pwa-site.*` 副本及 `LEXI_V4_PUBLIC` 来自 `e51d8eb583ccb77ba6390f00889b4b0f1a35e996` 的临时目录中独立执行，用后已清理临时副本）：通过（`{ legacyShell: true }`），原工作树四外壳文件 SHA-256 核对前后完全一致。
- 截图核查：已查看 `/tmp/lexi-public-auth-ops.vIaStI/shots/` 下 `account-password-320.png`、`account-password-390.png`、`account-password-1280.png`，320px/390px 卡片与表单无截断或横向溢出，聚焦环清晰。

## 遗留边界与状态

- 本轮测试均为本地隔离环境与模拟 AI（`test:ai`），未对公网真实域名 TLS 反向代理、真实移动端设备或真实邮件/自助找回流程做部署验收（自助找回密码按设计暂不提供，需管理员通过 `scripts/reset-password.mts` 处理）。
- `127.0.0.1:42181` 及脚本内临时端口均已停止释放；未触及主仓库或历史端口。
- 本工作树开发写入已停止，等待协调审阅。
