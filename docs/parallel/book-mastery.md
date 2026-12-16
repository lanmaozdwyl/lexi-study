# 0.16.0 · 窗口 B · book-mastery

任务代号/目标及已授权范围：`book-mastery`（窗口 B），在 `/stats` 学习统计的“各词书进度”区域展开各在用词书掌握度与待巩固明细。仅限修改 `components/study-stats.tsx`、`components/study-stats.module.css`，新增 `components/book-mastery/`、`lib/book-mastery.ts`、`tests/book-mastery.test.ts`、`tests/book-mastery-browser.mjs`、`docs/parallel/book-mastery.md`，以及末尾追加 `HANDOFF.md`。不修改公共入口、`README.md`、`PLAN.md`、`package.json`、锁文件、SW、学习/同步协议或原有测试。

- 状态：进行中（初始化开工，尚未实现与验收）
- 更新时间（America/Los_Angeles）：2026-12-15 19:20:44 PST
- 原聊天 ID：f0a16553-54df-4711-93d4-d2e2bfc26664
- worktree 绝对路径：`/Users/lanmao/.codex/worktrees/book-mastery/lexi-study`
- 分支 / 基线提交：`codex/book-mastery` / `851b5aed6ff184561f7f253d6b2956f8304b1f48`
- 独占回环端口：`127.0.0.1:42152`（未启动）
- 临时根与数据目录：`/tmp/lexi-book-mastery.IBEq7i`，`LEXI_DATA_DIR=/tmp/lexi-book-mastery.IBEq7i/database`
- 轮数本地估计：未知（当前无本地 `check_turns` 会话日志）

## 开工核对

- 工作树 `/Users/lanmao/.codex/worktrees/book-mastery/lexi-study` 初始干净，HEAD 为 `851b5aed6ff184561f7f253d6b2956f8304b1f48`，分支为 `codex/book-mastery`。
- 主仓库 `/Users/lanmao/Documents/Codex/xingchi/lexi-study` 只读核对 `shasum -a 256 -c /tmp/lexi-integration-v0.16.TmMfY9/main.sha` 3/3 OK（`public/wordbooks/daily-life-50.csv`、`public/wordbooks/study-campus-50.csv`、`tests/integration-browser.mjs`）。
- 端口检查确认 `42152` 空闲；已有服务 `3000`、`41961`、`42035`、`42105`、`42115` 保持不动。
- 已读取主仓库 `AGENTS.md`、参考目录 `/Users/lanmao/.codex/worktrees/integration-v0.15/lexi-study` 的 `README.md`、`PLAN.md`、`docs/PARALLEL.md`、`docs/RECOVERY.md`、`docs/parallel/integration.md`（`#v015-final`、`#v015-accepted`、`#v015-browser`、`#v015-unlocked`）与 `docs/parallel/v0.16-prompts.md` 窗口 B 段。

## 下一步

1. 提交初始化记录后运行 `npm ci --offline --no-audit --no-fund`。
2. 阅读 `node_modules/next/dist/docs/app/`、`components/study-stats.tsx`、`components/study-stats.module.css`、`components/due-breakdown/due-group.tsx`、`lib/due-breakdown.ts`、`lib/study-catalog.ts`、`lib/study-engine.ts`、`lib/word-collection.ts`。
3. 实现 `lib/book-mastery.ts` 及单测、UI 组件与浏览器验收脚本。
