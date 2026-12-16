# 词舟 0.16.0 · 窗口 C · review-ledger

- 任务代号：`review-ledger`（三册 150 词离线人工审校记录汇总工具）
- 状态：本机验收完成，已停止开发写入（最终功能修复 `c29cbab`）
- 更新时间（America/Los_Angeles）：2026-12-15
- 聊天会话：`286418b5-daeb-4aa8-a70e-fd1b482da2ca`
- worktree 绝对路径：`/Users/lanmao/.codex/worktrees/review-ledger/lexi-study`
- 分支 / 基线提交：`codex/review-ledger` / `851b5aed6ff184561f7f253d6b2956f8304b1f48`
- 独占回环端口：`127.0.0.1:42153`（尚未启动服务，核对空闲）
- 任务临时根：`/tmp/lexi-review-ledger-work.0Wb0ry`（仅用于独立复验构建、数据库与日志；各离线工具 `--out` 输出均另建全新空 `/tmp/lexi-<tool>.XXXXXX` 目录）
- 授权改动范围：仅新增 `tools/review-ledger/`、`scripts/build-review-ledger.mts`、`docs/review-ledger.md`、`tests/review-ledger.test.ts`、`tests/review-ledger-browser.mjs`、`docs/parallel/review-ledger.md`，以及末尾追加 `HANDOFF.md`；不改动三册正式 CSV、11 份候选、Next.js 站点源码、`public/`、`package.json`、SW 或原有测试。

## 启动核对

- 工作区核对干净，HEAD 为 `851b5aed6ff184561f7f253d6b2956f8304b1f48`，分支为 `codex/review-ledger`。
- 只读核对主仓库 `/Users/lanmao/Documents/Codex/xingchi/lexi-study` 下 `/tmp/lexi-integration-v0.16.TmMfY9/main.sha` 3/3 OK：
  - `public/wordbooks/daily-life-50.csv`
  - `public/wordbooks/study-campus-50.csv`
  - `tests/integration-browser.mjs`
- 已读取参考目录 `/Users/lanmao/.codex/worktrees/integration-v0.15/lexi-study` 的 `README.md`、`PLAN.md`、`docs/PARALLEL.md`、`docs/RECOVERY.md`、`docs/parallel/integration.md`（`#v015-final`、`#v015-accepted`、`#v015-browser`、`#v015-unlocked`）、`docs/parallel/v0.16-prompts.md` 窗口 C 段，以及现有离线工具说明与源码（`choice-review`、`example-review`、`trial-summary`、`review-packet`、`content-trial`）。
- 未操作主仓库、正式库或端口 `3000`、`41961`、`42035`、`42105`、`42115` 等既有服务。

## 计划与关键风险

1. 先初始化任务文档并本地提交，再离线安装依赖并阅读 `node_modules/next/dist/docs/app/`。
2. 实现 `tools/review-ledger/data.mts`：校验三册正式 CSV 与两份第二例句 JSON 共 5 个固定 SHA-256 摘要，生成 150 条统一审校条目（`D01–D50`、`S01–S50`、`W01–W50`）及确定性 `materialsSha256`，排除 11 份候选修订。
3. 实现 `tools/review-ledger/core.js`：定义 `lexi-review-ledger` v1 规范 JSON，严格校验 UTF-8、大小/文件数上限、防重复键冒号计数、`materialsSha256` 及完整 150 条结构，去重完全相同文件，汇总统计并显式标出多人分歧（conflict），禁止捏造共识或改写正式 CSV。
4. 实现 `tools/review-ledger/{index.html,styles.css,app.js,check-print.py}` 与 `scripts/build-review-ledger.mts`：严格 CSP（`default-src 'none'` + 精确内联样式与脚本 SHA-256、`connect-src 'none'`）、零持久化/联网、交互录入/导出/批量汇总与 A4 纵向可打印汇总表（`@page { size: A4 portrait; margin: 14mm; }`）。
5. 编写 `docs/review-ledger.md`、`tests/review-ledger.test.ts` 与 `tests/review-ledger-browser.mjs`，随后完成工作树全量检查、6 项工具输出与隔离扫描、独立归档站点在 `127.0.0.1:42153` 串行 7 套 Chrome 159 及 PDF 打印几何核验、服务清理与最终提交。

## 阶段记录

- **开工初始化**：已建立本报告与 `HANDOFF.md` 开工记录，下一步先做初始化本地提交，再执行 `npm ci --offline --no-audit --no-fund` 并阅读 `node_modules/next/dist/docs/app/`。
- **实现与多轮修复**：
  - 功能提交 `c1116c3` 完成三册 150 词离线人工审校记录汇总工具：`tools/review-ledger/{data.mts,core.js,index.html,styles.css,app.js,check-print.py}`、`scripts/build-review-ledger.mts`、`docs/review-ledger.md`、`tests/review-ledger.test.ts` 与 `tests/review-ledger-browser.mjs`。
  - 修复 `d9bf2cd`：在 `680px` 以下窄屏汇总表禁止数字列中途折行并平衡列宽。通过 `site` 归档（`BUILD_ID`: `Es6PNHSwH1uw8oUeF9RqS`、`127.0.0.1:42153`）完成 `npm test` 296/296、专项 7/7、`lint`、生产构建、`tsc --noEmit`、`test:{api,wordbooks,content,quality}`、本地模拟 `test:ai`、6 项离线工具生成与 `--check-build` 扫描，以及 Chrome 159 `content-quality`、`content-trial`、`trial-summary`、`review-packet`、`example-review`、`choice-review` 6 套串行回归（四外壳 SHA-256 全部 OK）。
  - 在复测第 7 套 `review-ledger-browser.mjs` 时发现 `320px` 下长页面底部 `.status-btn` 在 Chromium Blink `LayoutUnit` 亚像素舍入下出现 `43.984375px < 44px` 断言失败；提交修复 `c29cbab` 将 `.modes button`、`.topics-box summary`、`.status-btn`、`.chip-btn`、`.custom-tag-row input/button`、`.tag-remove` 的 `min-height`（及 `.tag-remove` 的 `min-width`）统一提高至 `46px`。
- **修复提交 `c29cbab` 后最终验证与收尾**：
  - 工作树与独立 `git archive HEAD`（`/tmp/lexi-review-ledger-work.0Wb0ry/site-v3`，构建 `DE5nsFrTtWkZJpQx-Jjfx`）通过 `npm test` **296/296**（0 失败、0 跳过）、`tests/review-ledger.test.ts` **7/7**、`npm run lint`、`npm run build`、`tsc --noEmit` 与 `--check-build`（扫描 920 项通过）。
  - 生成全新独立工具输出 `/tmp/lexi-review-ledger.emKksA/review-ledger.html` 并离线通过 Chrome 159.0.8154.60 `tests/review-ledger-browser.mjs`（`320`、`390`、`1280px`、触摸/键盘、导入导出、分歧识别、限额、迟读撤销与零存储/零请求），执行前后四外壳 SHA-256 核对 OK；已查看 `320-editor-start.png`、`1280-summary-loaded.png` 与 `1280-summary-conflict.png` 无截断或溢出。
  - A4 打印几何核验全部通过：`review-packet` 18 页、`example-review` 108 页（最小边距 13.90 mm）、`choice-review` 152 页（最小边距 13.90 mm）、`review-ledger` **79 页**（`18+2+2+51+5+1` 页，最小边距 `13.83 mm`）。
  - 独立回环 `42153` 已释放（`lsof` 无监听），主仓库 `main.sha` 3/3 OK。仅覆盖桌面 Chrome 159 离线与合成 JSON 夹具，无真人审校结论、实体打印、Safari 或真机测试。**C 已停止开发写入。**
