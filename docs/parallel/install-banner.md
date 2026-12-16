# 0.16.0 A · 收窄移动端首屏安装提示（install-banner）

- 任务代号/目标及已授权范围：`install-banner`（词舟 0.16.0 窗口 A），在窄屏（320–480px）收窄首屏安装提示并支持当前会话内暂不安装/关闭，保持离线、恢复联网、版本更新提示、`canRefresh()` 未保存草稿与待同步拦截、桌面端交互及 `public/sw.js` 不变。
- 状态：进行中（未验收）
- 更新时间（America/Los_Angeles）：2026-12-15 19:20:49 PST
- 会话 ID：`2a511541-50b2-4def-bec9-311ea41bf901`（父会话 `e8984530-6808-4cb2-9a10-f9e146b9d3b3`）
- worktree 绝对路径：`/Users/lanmao/.codex/worktrees/install-banner/lexi-study`
- 分支 / 基线提交：`codex/install-banner` / `851b5aed6ff184561f7f253d6b2956f8304b1f48`
- 独占回环端口：`127.0.0.1:42151`（开工核实空闲，未占用其他窗口端口）
- 临时根与数据目录：`/tmp/lexi-install-banner.bbwU8j`（`LEXI_DATA_DIR=/tmp/lexi-install-banner.bbwU8j/database`，`LEXI_APP_ORIGIN=http://127.0.0.1:42151`，`LEXI_PWA_ORIGIN=http://127.0.0.1:42151`，`LEXI_ISOLATED_PREVIEW=1`）
- 允许改动文件范围：修改 `components/pwa-register.tsx`、`components/pwa-register.module.css`；新增 `lib/install-banner.ts`、`tests/install-banner.test.ts`、`tests/install-banner-browser.mjs`、`docs/parallel/install-banner.md`；末尾追加 `HANDOFF.md`。

## 开工核对与关键决定

1. 基线核对通过：worktree 干净，HEAD 为 `851b5aed6ff184561f7f253d6b2956f8304b1f48`，分支为 `codex/install-banner`。
2. 主仓库 `/Users/lanmao/Documents/Codex/xingchi/lexi-study` 三项受保护文件（`public/wordbooks/daily-life-50.csv`、`public/wordbooks/study-campus-50.csv`、`tests/integration-browser.mjs`）`main.sha` 校验 3/3 OK。
3. 外壳四文件基线 SHA-256 已记录至 `/tmp/lexi-install-banner.bbwU8j/shell.sha`。
4. 参照 `docs/parallel/android-acceptance.md`（RMX5062 Chrome 138 安装条占首屏较大区域、首题选项需下滑的问题）与 `docs/parallel/v0.16-prompts.md` 窗口 A 要求推进。

## 已完成、尚未完成、阻塞

- 已完成：初始化临时根、核对基线与主仓库哈希、创建任务报告与 `HANDOFF.md` 初始记录。
- 尚未完成：安装独立 `node_modules`（`npm ci --offline --no-audit --no-fund`）、阅读 Next.js 本地指南与现有 PWA 组件/测试、实现 `lib/install-banner.ts` 与组件改造、编写单测与浏览器回归、独立归档全量验收与 42151 串行浏览器验证。
- 阻塞：无。

## 文件变更与新增文件清单

- 新增：`docs/parallel/install-banner.md`
- 末尾追加：`HANDOFF.md`

## 实际执行的检查、结果、未执行的检查

- 已执行：`git status`、`git rev-parse HEAD`、`shasum -a 256 -c /tmp/lexi-integration-v0.16.TmMfY9/main.sha`（3/3 OK）、`lsof -nP -iTCP:42151 -sTCP:LISTEN`（空闲）。
- 未执行：代码实现与全部自动化/浏览器验证。

## 最近提交查询与运行状态

- 查询方式：`git log -3 --oneline`
- 服务状态：无运行中的服务或长期后台任务。

## 下一步具体操作和验收条件

1. 做一笔初始本地提交保存任务记录。
2. 在 `/Users/lanmao/.codex/worktrees/install-banner/lexi-study` 运行 `npm ci --offline --no-audit --no-fund`。
3. 阅读 `node_modules/next/dist/docs/app/` 对应指南，以及 `components/pwa-register.tsx`、`components/pwa-register.module.css`、`tests/pwa-browser.mjs`、`tests/mobile-offline-browser.mjs`，再开始设计与编码。
