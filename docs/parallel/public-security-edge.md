# 0.17.0（公网发布准备 M1）窗口 B · public-security-edge · 安全边缘、双层限流与健康探针

- 任务代号与范围：`public-security-edge`（词舟 0.17.0 公网发布准备 M1 窗口 B）。交付代理可信 IP + 账号双层 SQLite 限流模块、全站生产安全响应头、只读 `/api/health` 探针，以及对应的单测与隔离 Chrome 159 生产验收测试。
- 状态：已完成代码开发、本机验收与文档收尾，已停止本工作树写入，待协调窗口独立审阅与集成。
- worktree 绝对路径：`/Users/lanmao/.codex/worktrees/public-security-edge/lexi-study`
- 分支 / 固定基线：`codex/public-security-edge` / `90caa8033f560ad8c6d46162a70c94728f4ea1e2`
- 功能交付提交：`1775a7b1e72db576423709f71f0f188c36b81ed4`（含前序 `1eb562d`；最终文档提交号通过 `git rev-parse codex/public-security-edge` 查询）
- 专用回环端口：`127.0.0.1:42182`（`LEXI_ISOLATED_PREVIEW=1`、`LEXI_APP_ORIGIN=http://127.0.0.1:42182`、`LEXI_PWA_ORIGIN=http://127.0.0.1:42182`，已释放）
- 临时目录：`/tmp/lexi-public-security-edge.wzfvxe`（`database/`、`site/`、`logs/`、`shots/`）

## 设计与关键实现

1. **代理可信客户端 IP 提取与 SQLite 双层限流（`lib/server/rate-limit.ts`）**：
   - `extractClientIp(request, env)` 仅在显式配置 `LEXI_TRUST_PROXY=cloudflare`、`1` 或 `true` 时读取代理请求头；未开启、置 `0`/`false` 或非法配置时固定返回 `"local"`，防止直连或未托管代理场景被伪造 `X-Forwarded-For` / `CF-Connecting-IP` 绕过限流。
   - `cloudflare` 模式优先读取 `cf-connecting-ip`，缺失时回落 `x-forwarded-for` 首跳，并通过 `normalizeIp` 严格校验 IPv4/IPv6（去除端口/方括号、拒绝注入或超长字符串，非法值规范化为 `"unknown"`）。
   - `rateLimitRules(env)` 默认阈值：`progress`（120/60s）、`signup`（20/15m）、`login`（40/15m）、`password`（20/15m），支持 `LEXI_RATE_LIMIT_PROGRESS_MAX`、`LEXI_RATE_LIMIT_SIGNUP_MAX`、`LEXI_RATE_LIMIT_LOGIN_MAX`、`LEXI_RATE_LIMIT_PASSWORD_MAX` 正整数覆盖。
   - `consumeRateLimit` 在 `rate_limits(bucket, key, attempts, reset_at)` 表上使用 `immediate` 事务原子清理过期行并递增固定窗口计数，未变更 `PRAGMA user_version`（保持为 `1`）。
   - `enforceRateLimit` 支持 `LEXI_RATE_LIMIT_DISABLED=1` 跳过开关；依次按 `ip:<ip>` 与可选 `acct:<accountKey>` 扣减计数，超限时抛出带 `retryAfter` 秒数的 `ApiError(429, "请求过于频繁，请稍后再试。", retryAfterSeconds)`。

2. **统一 HTTP 错误响应头与进度接口接入（`lib/server/http.ts`、`app/api/progress/route.ts`）**：
   - `lib/server/http.ts` 为 `ApiError` 增加可选 `retryAfter` 字段；`json()` 响应默认携带 `"Cache-Control": "no-store"` 与 `"X-Content-Type-Options": "nosniff"`；`failure()` 在 `ApiError.retryAfter` 为有限数值时自动写入 `Retry-After` 响应头。
   - `app/api/progress/route.ts` 的 `POST` 入口在 `requireAccount()` 鉴权之后立即执行 `enforceRateLimit(db, request, "progress-post", { ...rateLimitRules().progress, accountKey: account.id })`。

3. **只读健康探针（`app/api/health/route.ts`）**：
   - 调用 `await connection()` 确保在 `cacheComponents: true` 下每次请求实时执行。
   - 只读执行 `getDatabase().prepare("SELECT 1").pluck().get()`：正常返回 `200` `{ status: "ok", database: "ok", timestamp }`，异常返回 `503` `{ status: "error", database: "unavailable", timestamp }`，附带 `Cache-Control: no-store` 与 `X-Content-Type-Options: nosniff`，不泄露路径、版本号、环境变量或错误详情。

4. **全站安全响应头（`next.config.ts`）**：
   - 新增并导出 `securityHeaders(origin = process.env.LEXI_APP_ORIGIN)`，通过 `headers()` 规则应用至 `"/:path*"`：`X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY`、`Referrer-Policy: strict-origin-when-cross-origin`、`Permissions-Policy: camera=(), microphone=(), geolocation=()`、`X-DNS-Prefetch-Control: off`。
   - 仅当 `origin?.startsWith("https://")` 时附加 `Strict-Transport-Security: max-age=31536000; includeSubDomains`，HTTP/本机回环环境不发出 HSTS。

## 文件变更清单

- 修改：`lib/server/http.ts`、`app/api/progress/route.ts`、`next.config.ts`
- 新增：`lib/server/rate-limit.ts`、`app/api/health/route.ts`、`tests/public-security-edge.test.ts`、`tests/public-security-edge-browser.mjs`、`docs/parallel/public-security-edge.md`
- 末尾追加：`HANDOFF.md`

## 实际验证证据（`/tmp/lexi-public-security-edge.wzfvxe/logs/`）

- 专项单测 `tests/public-security-edge.test.ts`：**6/6 通过**（`checks-worktree.log`）。
- 全量单测 `npm test`：**317/317 通过**（0 失败、0 跳过，`checks-worktree.log`）。
- 代码与构建检查：`npm run lint`、`npm run build`（Turbopack **53/53** 页面与路由，`BUILD_ID` `1mZ84FXVDjGJuHkW3nTQF`）、`tsc --noEmit`、`npm run test:api`（临时端口 `64148`）、`npm run test:wordbooks`、`npm run test:content`、`npm run test:quality`、本地模拟 `npm run test:ai` 全部通过（`checks-worktree.log`）。
- Chrome `159.0.8154.60`（`127.0.0.1:42182` 独立生产副本 `site/`，日志见 `logs/`）：
  - `tests/public-security-edge-browser.mjs`：通过（核对 `/api/health` 200 `no-store` 与无内部信息泄露、`/sw.js` 逐字节与响应头一致、`/, /app, /account` 全安全响应头且无 HSTS、320/390/1280px 零横向溢出及零 compat DOM；独立临时端口 `42192` 验证 `LEXI_TRUST_PROXY=cloudflare` + `LEXI_RATE_LIMIT_PROGRESS_MAX=3` 第 4 次返回 `429 Retry-After=60` 且按 `CF-Connecting-IP` 与 `accountKey` 双向隔离；独立故障数据库库返回 `/api/health` `503` 且无内部泄漏）。
  - `tests/pwa-browser.mjs`：通过（`{ legacyShell: true }`，仅缓存 7 个公开资源）。
  - `tests/offline-study-browser.mjs`：通过。
  - `tests/browser-compat-browser.mjs`：通过。
  - `tests/integration-v016-browser.mjs`：通过。
  - 外壳四文件 `public/{sw.js,offline.html,offline-store.js,offline-study.js}` 在 5 套脚本前后的全部 20 份 `hash-*.log`（`site` 与 `worktree` 各 10 份）核对均为 4/4 `OK`。

## 真实边界与集成待接事项

- `app/api/account/route.ts` 的注册、登录与改密入口将在协调窗口按 `C → A → B → D` 合并窗口 A 与窗口 B 后统一接入 `enforceRateLimit`，本分支未提前修改 `app/api/account/route.ts` 以保持与窗口 A 的文件隔离。
- 本轮验证均在本地回环 HTTP 环境完成，尚未经过真实 Cloudflare Tunnel / HTTPS 边缘代理下发 HSTS 的公网实测。
