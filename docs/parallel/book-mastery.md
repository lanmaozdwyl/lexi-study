# 0.16.0 · 窗口 B · book-mastery

任务代号/目标及已授权范围：`book-mastery`（窗口 B），在 `/stats` 学习统计的“各词书进度”区域展开各在用词书掌握度与待巩固明细。仅限修改 `components/study-stats.tsx`、`components/study-stats.module.css`，新增 `components/book-mastery/`、`lib/book-mastery.ts`、`tests/book-mastery.test.ts`、`tests/book-mastery-browser.mjs`、`docs/parallel/book-mastery.md`，以及末尾追加 `HANDOFF.md`。不修改公共入口、`README.md`、`PLAN.md`、`package.json`、锁文件、SW、学习/同步协议或原有测试。

- 状态：进行中（代码与通用校验完成，待独立归档与 7 套串行浏览器验收）
- 更新时间（America/Los_Angeles）：2026-12-15 19:29:18 PST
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
- 初始化提交 `05d129c` 后运行 `npm ci --offline --no-audit --no-fund`（357 个包，既有 ESLint peer 提示），并读取 `node_modules/next/dist/docs/app/`、`components/study-stats.{tsx,module.css}`、`components/due-breakdown/due-group.tsx`、`lib/due-breakdown.ts`、`lib/study-catalog.ts`、`lib/study-engine.ts`、`lib/word-collection.ts`。

## 实现与设计要点

- `lib/book-mastery.ts`：导出纯函数 `bookMastery(progress, now)`，仅基于 `catalogBooks(progress, false)`（绝对排除已归档词书，即使输入含归档历史或 `activeWordbook` 仍指向已归档 ID）与真实 `word.id` 统计 `total`、`percent`、`learnedIds`、`unseenIds`、`mistakenIds`、`dueIds`、`favoriteIds`、`familiarity`（`known`/`unsure`/`unknown`/`unmarked`）、`sharedCount` 与 `sharedIds`；对异常重复 `wordIds` 去重，对无效 `dueAt` 或自评字段安全兜底。
- `components/book-mastery/`：新增 `book-mastery-list.tsx`、`mastery-word-list.tsx` 与 `book-mastery.module.css`，接入 `components/study-stats.tsx` 与 `components/study-stats.module.css`。
  - 在 `/stats` 的“各词书进度”完整保留每本在用词书原有的 `<Link href={"/wordbooks/" + book.id}>` 入口与核心进度，每书新增独立无障碍折叠开关（`aria-expanded`、`aria-controls`、`min-height: 44px`），折叠态不挂载明细 DOM。
  - 展开后显示 5 项概览计数（已学 / 未学 / 待巩固 / 已到期 / 已收藏）、熟悉程度分布条与明细列表、跨书共用说明（`sharedCount > 0` 提示跨书同步计数与同形词按 ID 区分，`sharedCount === 0` 说明按独立 ID 统计）、5 类页签（待巩固 / 已到期 / 未学 / 已收藏 / 已学）及分批展开列表（首批 4 词、每次追加 8 词，全部 `<Link href={"/words/" + id} prefetch={false}>`，键盘触发“再看 N 词”后焦点落在首个新增词行），并提供直达词书详情、当前词书学习及本书专项的 `prefetch={false}` 稳定链接。
  - 复用 `Report key={owner}` 与新增 `BookMasteryList key={dateKey(now)}`，在切换账号、授权过期、跨日及刷新时重置并重算。
- 新增 `tests/book-mastery.test.ts`（4 项单测）与 `tests/book-mastery-browser.mjs`（隔离浏览器脚本）。

## 工作树内通用检查结果

- `node --experimental-default-type=module --experimental-strip-types --test tests/book-mastery.test.ts`：4/4 通过。
- `npm test`：293/293 通过（0 失败、0 跳过）。
- `npm run lint`：通过。
- `npm run build`：52/52 页面构建通过。
- `node node_modules/typescript/bin/tsc --noEmit`：通过。
- `npm run test:api`（临时端口 `50721`）：通过。
- `npm run test:wordbooks`、`npm run test:content`、`npm run test:quality`、`npm run test:ai`（本地模拟）：全部通过。

## 下一步

1. 提交当前阶段功能与测试代码。
2. 从 `HEAD` 使用 `git archive HEAD` 导出到 `/tmp/lexi-book-mastery.IBEq7i/site` 离线安装与生产构建，提取 `e51d8eb583ccb77ba6390f00889b4b0f1a35e996 public` 至 `LEXI_V4_PUBLIC`。
3. 在 `127.0.0.1:42152` 启动生产服务，串行运行 7 套 Chrome 159（每套前后核对四外壳 SHA-256 并检查截图），之后释放端口并完成最终收尾提交。
