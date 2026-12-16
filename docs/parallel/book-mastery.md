# 0.16.0 · 窗口 B · book-mastery

**本机验收完成，窗口 B 已停止开发写入，等待总协调独立导出复验与集成。** 功能与测试固定提交为 `cd33509ed07cbdf431c34cc121788d80910f0843`（此前节点 `05d129c`、`39d7bb5`）；包含本最终报告与交接的最终 HEAD 提交可通过 `git rev-parse codex/book-mastery` 或 `git log -1 --oneline` 查询。

- 任务代号 / 目标：`book-mastery`（窗口 B），在 `/stats` 学习统计的“各词书进度”区域展开各在用词书掌握度与待巩固明细。
- 状态：待集成（本机独立验收全部通过，已停止开发写入）
- 更新时间（America/Los_Angeles）：2026-12-15 19:34:10 PST
- 原聊天 ID：`f0a16553-54df-4711-93d4-d2e2bfc26664`
- worktree 绝对路径：`/Users/lanmao/.codex/worktrees/book-mastery/lexi-study`
- 分支 / 基线提交：`codex/book-mastery` / `851b5aed6ff184561f7f253d6b2956f8304b1f48`
- 独占回环端口：`127.0.0.1:42152`（已释放，监听已确认清零）
- 临时根与数据目录：`/tmp/lexi-book-mastery.IBEq7i`，`LEXI_DATA_DIR=/tmp/lexi-book-mastery.IBEq7i/database`
- 轮数本地估计：未知（当前会话无本地 `check_turns` 日志文件）

## 变更文件清单（相对基线 `851b5ae`）

- 修改：`components/study-stats.tsx`、`components/study-stats.module.css`
- 新增：`lib/book-mastery.ts`、`components/book-mastery/book-mastery-list.tsx`、`components/book-mastery/mastery-word-list.tsx`、`components/book-mastery/book-mastery.module.css`、`tests/book-mastery.test.ts`、`tests/book-mastery-browser.mjs`、`docs/parallel/book-mastery.md`
- 末尾追加：`HANDOFF.md`（保留基线全部原文，未改公共入口、`README.md`、`PLAN.md`、`package.json`、锁文件、SW、同步协议或原有测试）

## 关键设计与实现

- **`lib/book-mastery.ts`**：导出纯函数 `bookMastery(progress, now)`，仅依据 `catalogBooks(progress, false)`（严格排除已归档词书，即使传参含归档历史或 `activeWordbook` 残留已归档 ID）与真实 `word.id`，按当前在用词书顺序（在用当前书置前）计算每本在用词书的 `total`、`percent`、`learnedIds`、`unseenIds`、`mistakenIds`、`dueIds`、`favoriteIds`、熟悉度分布计数（`known`/`unsure`/`unknown`/`unmarked`）、跨书共用词条数 `sharedCount` 与 `sharedIds`；对异常重复 `wordIds` 去重，对无效 `dueAt` 或自评值安全兜底。
- **`components/book-mastery/` 与 `components/study-stats.{tsx,module.css}`**：
  - 在 `/stats` 的“各词书进度”完整保留每本在用词书原有的 `<Link href={"/wordbooks/" + book.id}>` 入口及核心计数，并给每本书增加无障碍折叠开关（`aria-expanded`、`aria-controls`、`min-height: 44px`，默认折叠时不渲染明细 DOM）。
  - 展开面板内呈现：5 项概览计数（已学 / 未学 / 待巩固 / 已到期 / 已收藏）、熟悉程度分布条与明细表、跨书共用说明（`sharedCount > 0` 明确提示跨书同步计数且同形异义词按词条 ID 独立区分；`sharedCount === 0` 说明独立 ID 统计）、5 个 WAI-ARIA 分类页签（待巩固 / 已到期 / 未学 / 已收藏 / 已学）、分批词条列表（首批 4 词、每次追加 8 词，全部使用 `<Link href={"/words/" + id} prefetch={false}>`，键盘触发“再看 N 词”后焦点落在首个新增词行），以及全部设 `prefetch={false}`、满足 `44px+` 触控高度的词书详情/学习/专项直达链接。
  - 查看、展开、切页签与分批展开均零额外网络请求、零浏览器存储写入、零同步变更；依托 `Report key={owner}` 与 `BookMasteryList key={dateKey(now)}`，在切换账号、授权过期、跨日或刷新时重置状态并重算。

## 完整验证结果（工作树与独立归档）

1. **工作树内校验**（`npm ci --offline --no-audit --no-fund`，357 包，既有 ESLint peer 警告未改依赖）：
   - `npm test`：293/293 通过（0 失败、0 跳过）；`node --experimental-default-type=module --experimental-strip-types --test tests/book-mastery.test.ts`：4/4 通过。
   - `npm run lint`、`npm run build`（52/52 页面）、`node node_modules/typescript/bin/tsc --noEmit` 全部通过。
   - `npm run test:api`（临时端口 `50721`）、`npm run test:wordbooks`、`npm run test:content`、`npm run test:quality`、`npm run test:ai`（仅本地模拟）全部通过。
2. **独立归档构建与通用复验**（从功能固定提交 `cd33509ed07cbdf431c34cc121788d80910f0843` 用 `git archive HEAD` 导出至 `/tmp/lexi-book-mastery.IBEq7i/site`，离线安装并 `npm run build` 生成构建 ID `z4HMlRB062ZkKG8mwSTpQ`）：
   - `npm test` 293/293、`book-mastery.test.ts` 4/4、`npm run lint`、`tsc --noEmit`、`test:api`（临时端口 `52909`）、`test:wordbooks`、`test:content`、`test:quality`、`test:ai`（本地模拟）全部通过。
3. **7 套串行 Chrome 159.0.8154.60 验收**（`127.0.0.1:42152`，`LEXI_ISOLATED_PREVIEW=1`，双 origin `http://127.0.0.1:42152`，`LEXI_DATA_DIR=/tmp/lexi-book-mastery.IBEq7i/database`，`LEXI_V4_PUBLIC=/tmp/lexi-book-mastery.IBEq7i/v4/public` 提取自 `e51d8eb583ccb77ba6390f00889b4b0f1a35e996 public`）：
   - 串行全部通过（`logs/*.log`、`results`）：
     1. `study-framework`（PASS 0）
     2. `study-planner`（PASS 0）
     3. `due-breakdown`（PASS 0）
     4. `spelling-review`（PASS 0）
     5. `weekly-books`（PASS 0）
     6. `integration-v015`（PASS 0）
     7. `book-mastery`（PASS 0）
   - 四外壳 SHA-256（`public/sw.js`、`public/offline.html`、`public/offline-store.js`、`public/offline-study.js`）每套执行前后核对共 56 次（`verified` 共 70 行，含标题行）全部 `OK`。
   - `book-mastery-browser.mjs` 实测覆盖：零记录游客、精确到期毫秒与跨本地午夜（2024-02-28→2024-02-29）自动重置重算、导入含同形词 `allocate` 与 80 字符长词的 14 词自定义词书（`4 -> 12 -> 13` 键盘 `Tab`/`Enter`/`Space` 焦点保持）、跨书共用说明、归档与恢复严格隔离、断网待传态下实时计数更新（`cet6` 与共用 `daily` 同步变化且重连单次去重入账）、双标签授权过期与退登/换号彻底清空隔离、操作前后 0 网络请求 / 0 存储写入 / 完整导出 JSON 与 `revision` 严格一致。
   - 截图检查：`/tmp/lexi-book-mastery.IBEq7i/shots/book-mastery/` 下 9 张 PNG（`guest-320/390/1280`、`signedin-320/390/1280`、`archived-390`、`longword-320`、`longword-list-320`）逐张核对，320/390/1280px 零横向溢出、所有新增触控目标高度 `>= 44px`、80 字符长词正常折行且不遮挡底部导航。

## 服务清理、现场核对与真实边界

- `127.0.0.1:42152` 临时 Next 服务已随脚本退出定向停止，`lsof -nP -iTCP:42152 -sTCP:LISTEN` 确认已释放。原有服务（`3000`、`41961`、`42035`、`42105`、`42115`）保持原样未干扰。
- 主仓库 `/Users/lanmao/Documents/Codex/xingchi/lexi-study` 只读核对 `/tmp/lexi-integration-v0.16.TmMfY9/main.sha` 3/3 OK。
- 真实边界：浏览器验收基于桌面端 Chrome 159.0.8154.60 及模拟窄屏/触控/离线/时钟，未验证真实手机设备、Safari 浏览器、原生 WKWebView 或真实 AI 模型；临时文件、构建和临时 SQLite 数据库仅存于 `/tmp/lexi-book-mastery.IBEq7i`，未接触正式库、未合入 `main` 或推送远程。

## 下一步

- 已停止开发写入；总协调窗口 `integration-v0.16` 可直接审阅 `codex/book-mastery` 提交并按 C、A、B、D 顺序独立归档复验后纳入。
