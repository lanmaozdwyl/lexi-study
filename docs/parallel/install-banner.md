# 0.16.0 A · 收窄移动端首屏安装提示（install-banner）

- 任务代号/目标及已授权范围：`install-banner`（词舟 0.16.0 窗口 A），在窄屏（`@media (max-width: 600px)`，覆盖 320–480px）将首屏安装提示收窄为紧凑单行低高度条并支持当前会话内“暂不安装”忽略记忆，同时完整保留离线、恢复联网、版本更新、`canRefresh()` 未保存草稿与待同步拦截、桌面端安装交互及 `public/sw.js` 原有语义。
- 状态：已完成本机验收并停止开发写入（待协调窗口独立复验与合并）
- 更新时间（America/Los_Angeles）：2026-12-15 19:28:17 PST
- 会话 ID：`2a511541-50b2-4def-bec9-311ea41bf901`（父会话 `e8984530-6808-4cb2-9a10-f9e146b9d3b3`）
- worktree 绝对路径：`/Users/lanmao/.codex/worktrees/install-banner/lexi-study`
- 分支 / 基线提交：`codex/install-banner` / `851b5aed6ff184561f7f253d6b2956f8304b1f48`
- 最终功能与测试提交：`0e2a8f6c2ddb0da341fac8a1eef962fb37ad84ae`（初始化记录提交 `7a4cdbff77496bd93aa4daf4571ce6561acb3e45`，最终文档提交通过 `git rev-parse codex/install-banner` 查询）
- 独占回环端口：`127.0.0.1:42151`（验收后已立即终止服务，`lsof` 确认已释放）
- 临时根与数据目录：`/tmp/lexi-install-banner.bbwU8j`（独立导出构建 `/tmp/lexi-install-banner.bbwU8j/site`，`BUILD_ID` `j9RZvgxYJk24ZDaUomzYn`，`LEXI_DATA_DIR=/tmp/lexi-install-banner.bbwU8j/database`，`LEXI_V4_PUBLIC=/tmp/lexi-install-banner.bbwU8j/history9/public`）
- 允许改动文件范围：修改 `components/pwa-register.tsx`、`components/pwa-register.module.css`；新增 `lib/install-banner.ts`、`tests/install-banner.test.ts`、`tests/install-banner-browser.mjs`、`docs/parallel/install-banner.md`；末尾追加 `HANDOFF.md`。未改动 `README.md`、`PLAN.md`、`package.json`、锁文件、`public/sw.js` 或任何原有测试。

## 关键实现与设计决策

1. **会话级安装提示状态工具（`lib/install-banner.ts`）**：
   - 导出 `INSTALL_DISMISS_KEY = "lexi-install-dismissed-v1"`、`isInstallDismissed(storage?)`、`dismissInstallBanner(storage?)`（基于 `sessionStorage` 读写，访问或读写抛出 `SecurityError` / `QuotaExceededError` 时安全捕获降级）以及 `shouldShowInstallBanner({ hasPrompt, dismissed, update, offline, reconnected })`。
2. **组件与窄屏样式收窄（`components/pwa-register.tsx`、`components/pwa-register.module.css`）**：
   - 将 `shouldShowInstallBanner` 同时接入 `PwaRegister` 根返回保护与安装 `<section className={styles.install}>`，保证会话关闭后直接返回 `null` 不留空面板，且任何高优提示（`offline`、`reconnected`、`update`）出现时不与安装条叠加。
   - 点击 `"暂不安装"` 调用 `dismissInstallBanner()` 并更新会话状态，同一标签会话内 SPA 导航与刷新后即使再收到 `beforeinstallprompt` 也维持隐藏；`sessionStorage` 异常时当前页内存状态仍维持隐藏；新上下文或清除该会话键并刷新后可重新显示。点击 `"安装词舟"` 触发 `install.prompt()` 与 `install.userChoice` 后清空 `install` 隐藏（带防连点守卫 `prompting`）。
   - 安装 `<section>` 使用 `styles.install`、`styles.installText`、`styles.installDesc`，`<aside>` 在展示安装提示时附加 `styles.installPanel`。在 `@media (max-width: 600px)` 下隐藏副标题 `.installDesc`，保留短标题 `"将词舟添加到设备"` 与紧凑单行按钮组，覆盖 `.panel .install > .installText` `flex-basis` 使 320px 与 390px 均可单行排布、零横向溢出，按钮保持 `min-height: 44px; min-width: 44px`、高对比度与 3px `#976021` `:focus-visible` 焦点环；桌面端（`> 600px`）完整保留说明副标题与原有交互。
   - 离线、恢复联网、更新提示、`canRefresh()` 草稿/待同步拦截及 `public/sw.js` 保持原样。

## 改动文件清单

- 修改：[pwa-register.tsx](../../components/pwa-register.tsx)、[pwa-register.module.css](../../components/pwa-register.module.css)
- 新增：[install-banner.ts](../../lib/install-banner.ts)、[install-banner.test.ts](../../tests/install-banner.test.ts)、[install-banner-browser.mjs](../../tests/install-banner-browser.mjs)、[install-banner.md](install-banner.md)
- 末尾追加：[HANDOFF.md](../../HANDOFF.md)

## 完整验收数据与结果

### 1. 工作树通用检查（提交 `0e2a8f6c2ddb0da341fac8a1eef962fb37ad84ae` 对应代码与测试）

日志保存于 `/tmp/lexi-install-banner.bbwU8j/checks-worktree.log`：

- `npm test`：**292/292** 通过（0 失败、0 跳过）
- `node --experimental-default-type=module --experimental-strip-types --test tests/install-banner.test.ts`：**3/3** 通过（覆盖 `INSTALL_DISMISS_KEY`、会话读写与 `sessionStorage` 异常降级、`shouldShowInstallBanner` 抑制逻辑）
- `npm run lint`：通过（0 错误）
- `npm run build`：通过（Next.js 16.5.1 Turbopack，52/52 页面生成）
- `node node_modules/typescript/bin/tsc --noEmit`：通过
- `npm run test:api`：通过（临时隔离服务 `http://127.0.0.1:49943`）
- `npm run test:wordbooks`、`npm run test:content`、`npm run test:quality`、`npm run test:ai`（仅本地注入响应模拟 AI）：全部通过

### 2. 独立归档构建与 6 套串行 Chrome 159.0.8154.60 验收

从 `0e2a8f6c2ddb0da341fac8a1eef962fb37ad84ae` 执行 `git archive HEAD` 到 `/tmp/lexi-install-banner.bbwU8j/site`，完成 `npm ci --offline --no-audit --no-fund && npm run build`（`BUILD_ID` `j9RZvgxYJk24ZDaUomzYn`），提取 `e51d8eb583ccb77ba6390f00889b4b0f1a35e996` `public/` 至 `/tmp/lexi-install-banner.bbwU8j/history9/public`。在 `http://127.0.0.1:42151`（`LEXI_ISOLATED_PREVIEW=1`）串行执行全部 6 套脚本并通过，每套前后核对 `public/{sw.js,offline.html,offline-store.js,offline-study.js}` SHA-256 合计 48/48 OK（`/tmp/lexi-install-banner.bbwU8j/verified.log`）：

| 套件 | 结果 | 关键验证与截图目录 |
|---|---|---|
| `pwa` | PASS | 首访受控、v4→v5 主动更新与草稿/待同步保护拦截不变；截图 `/tmp/lexi-install-banner.bbwU8j/shots-pwa/` |
| `offline-study` | PASS | 离线准备、断网续答、重连单次同步与换号隔离；截图 `/tmp/lexi-install-banner.bbwU8j/shots-offline-study/` |
| `offline-export` | PASS | 断网拦截、JSON 下载与退出隐藏；`/tmp/lexi-install-banner.bbwU8j/shots-offline-export/` |
| `mobile-offline` | PASS | 窄屏/横屏/150% 字号与 `aside[aria-label*="网络"]` 触控目标尺寸检查；截图 `/tmp/lexi-install-banner.bbwU8j/shots-mobile-offline/` |
| `integration-v015` | PASS | 0.15.0 全量窄屏、主题筛选、周报按书与双账号流程；截图 `/tmp/lexi-install-banner.bbwU8j/shots-integration-v015/` |
| `install-banner` | PASS | 合成 `beforeinstallprompt`（含 `prompt()` 计数与 `userChoice`）、三宽度实测、键盘 Tab+Enter/Space、触控暂不安装、会话持续隐藏与新上下文恢复、离线/重连/等待更新抑制；截图 `/tmp/lexi-install-banner.bbwU8j/shots-install-banner/` |

`tests/install-banner-browser.mjs` 实测几何数据：

- `/app@390`：安装条高度 **61px**（`<= 76px`），副标题隐藏，`"安装词舟"` / `"暂不安装"` 均为 `75×44px`，无横向溢出
- `/app@320`：安装条高度 **61px**，副标题隐藏，按钮均为 `75×44px`，无横向溢出
- `/app@1280`：安装条高度 **67px**，副标题显示，按钮均为 `83×46px`，无横向溢出
- `/study@390`：安装条高度 **61px**，副标题隐藏，按钮均为 `75×44px`，首屏底栏上方可见 **3** 个选项，无横向溢出
- `/study@320`：安装条高度 **61px**，副标题隐藏，按钮均为 `75×44px`，首屏底栏上方可见 **1** 个选项，无横向溢出
- `/study@1280`：安装条高度 **67px**，副标题显示，按钮均为 `83×46px`，4 个选项全部首屏可见，无横向溢出

关键截图已逐张人工查看核实：`/tmp/lexi-install-banner.bbwU8j/shots-install-banner/` 下 `install-app-390.png`、`install-app-320.png`、`install-app-1280.png`、`install-study-390.png`、`install-study-320.png`、`install-study-1280.png`、`install-suppressed-by-update.png`，以及 `shots-pwa/`、`shots-mobile-offline/` 对应页面，均无截断、遮挡、文字重叠或横向溢出。

## 服务清理、保护校验与真实边界

- 42151 服务清理：测试结束后即刻终止临时服务，`lsof -nP -iTCP:42151 -sTCP:LISTEN` 确认无监听，未触碰 `3000`、`41961`、`42035`、`42105`、`42115` 等其他服务。
- 主仓库核对：`cd /Users/lanmao/Documents/Codex/xingchi/lexi-study && shasum -a 256 -c /tmp/lexi-integration-v0.16.TmMfY9/main.sha` 校验 3/3 OK。
- 文档终提交说明：本次仅更新 `docs/parallel/install-banner.md` 与 `HANDOFF.md` 并做最终文档提交，未改动任何产品或测试代码，故文档提交后无需重跑代码检查。
- 真实边界：本轮浏览器验证在 macOS 本机 Chrome 159.0.8154.60 无头环境下完成，使用模拟移动端视口/触控及合成 `beforeinstallprompt` 事件（含等待 SW 更新测试）；未在真实 Android/iOS 手机实机、真实 Safari 或浏览器原生 `beforeinstallprompt` 安装弹窗上重新实测，未修改正式数据库、未合并 `main` 或推送。

## 下一步

- 本任务 **已停止开发写入**，交由协调窗口按 `codex/install-banner` 最新提交执行独立审阅、归档复验与合并集成。
