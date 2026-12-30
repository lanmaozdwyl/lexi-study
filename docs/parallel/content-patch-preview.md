# 词舟 0.18.0 · 窗口 C · content-patch-preview

- 任务代号：`content-patch-preview`（三册 150 词离线内容补丁预览与草案工具）
- 状态：**本机验收完成，已停止开发写入**（功能与测试提交 `b3728c53afedb09b33ab6af1e99fe29277c99f78`，最终文档提交见 `git rev-parse codex/content-patch-preview`）
- 更新时间（America/Los_Angeles）：2026-12-16
- worktree 绝对路径：`/Users/lanmao/.codex/worktrees/content-patch-preview/lexi-study`
- 分支 / 基线提交：`codex/content-patch-preview` / `b636391d406d3fb5dba91eb5be01177a6de7570f`
- 授权改动范围：仅新增 `tools/content-patch-preview/`（`index.html`、`styles.css`、`core.js`、`app.js`、`data.mts`）、`scripts/build-content-patch-preview.mts`、`docs/content-patch-preview.md`、`tests/content-patch-preview.test.ts`、`tests/content-patch-preview-browser.mjs`、`docs/parallel/content-patch-preview.md`，以及末尾追加本树 `HANDOFF.md`；主仓库、其他 worktree、既运行预览端口（`3000`/`41961`/`42035`/`42105`/`42115`/`42155`/`42185`）、正式 CSV、`content/`、`package.json`、`package-lock.json`、`public/sw.js`、`public/offline*` 及现有业务代码均未改动。

## 启动与材料摘要核对

- 工作区核对基线 `b636391d406d3fb5dba91eb5be01177a6de7570f`，分支 `codex/content-patch-preview`。
- 依赖安装：`npm ci --offline --no-audit --no-fund` 成功（Node `v22.24.0`、npm `10.9.9`）。
- 6 源文件校验与双 SHA-256 锚定：
  - `ledgerMaterialsSha256`：`d115920a4e649cb9a11e40978c652ebeca9cc077cf4912fd1270fa36f9c8dc6b`（与 `readLedgerMaterials().materialsSha256` 一致，校验 `lexi-review-ledger-summary` v1）
  - `candidateSourceSha256`：`8366c174ed9ccdf86e971fafd70c1ceeb1d18bea24d1a09c44086eed519d8d1e`（`content/revision-candidates.json` 11 对候选全部精确对齐）
  - `materialsSha256`：`d1185c156049bea63ef180f706387fa69290132afb9833409303e4b485abddff`（覆盖 6 源文件，锚定 `lexi-content-patch-draft` v1）
  - `trialMaterialsSha256`：`c140de2025624ba22783cf17955b204f89a90b850b5792cb1d1e1839d639b32e`（支持可选 `lexi-trial-summary` v1 参考）

## 已完成交付

1. `tools/content-patch-preview/data.mts`：复用 `tools/review-ledger/data.mts` 校验 3 份正式 CSV + 2 份第二例句 JSON，并校验第 6 份源文件 `content/revision-candidates.json` 及 11 对候选十列、`bookId`、`wordId`、`choiceOrder` 对齐，输出双 SHA-256 与 150 词数据结构。
2. `tools/content-patch-preview/core.js`：纯内存导入校验（`lexi-review-ledger-summary` v1、可选 `lexi-trial-summary` v1、`lexi-content-patch-draft` v1 回导），防重复键冒号计数、防共识篡改检查、词书/状态/题号关键词筛选、词级对比 `diffTokens`、UTF-8 RFC 4180 CSV 与公式前缀（`=`、`+`、`-`、`@`、`\t`、`\r`）单引号安全转义。
3. `tools/content-patch-preview/{index.html,styles.css,app.js}` 与 `scripts/build-content-patch-preview.mts`：严格 CSP（`default-src 'none'; connect-src 'none'; img-src 'none'; style-src 'sha256-__STYLE_HASH__'; script-src 'sha256-__SCRIPT_HASH__'; base-uri 'none'; form-action 'none'`）、零联网/零持久化存储、全部控件 `min-height: 46px`、`@media print` A4 纵向分页（`@page { size: A4 portrait; margin: 14mm; }`，首页总览+11 候选表、后续每页 2 题明细）；`--out` 仅允许 `mktemp -d /tmp/lexi-content-patch-preview.XXXXXX` 本人空私有目录写出 `0600` 文件，`--check-build` 扫描 `.next` 与 `public` 隔离。
4. `docs/content-patch-preview.md`、`tests/content-patch-preview.test.ts` 与 `tests/content-patch-preview-browser.mjs`。

## 完整验证结果（提交 `b3728c53afedb09b33ab6af1e99fe29277c99f78`）

- **通用检查与单测**：
  - `npm test`：**343/343** 通过（0 失败、0 跳过），含 `tests/content-patch-preview.test.ts` **9/9** 通过。
  - `npm run lint`：通过。
  - `npm run build`：通过（54/54 路由，`BUILD_ID` = `rhraGHygi8BF4q3fc972X`）。
  - `node node_modules/typescript/bin/tsc --noEmit`：通过。
  - `npm run test:wordbooks`、`npm run test:content`、`npm run test:quality`、`npm run test:api`（临时端口 `49737`）、`npm run test:ai`（本地模拟注入）：全部通过。
- **7 项离线工具独立构建与隔离扫描（`BUILD_ID` `rhraGHygi8BF4q3fc972X`）**：
  - `content-trial`：`/tmp/lexi-content-trial.mDYRE4/content-trial.html`（隔离扫描 1129 项通过）
  - `trial-summary`：`/tmp/lexi-trial-summary.XrZiPa/trial-summary.html`（隔离扫描 1138 项通过）
  - `review-packet`：`/tmp/lexi-review-packet.voqILT/review-packet.html`（隔离扫描 1138 项通过）
  - `example-review`：`/tmp/lexi-example-review.RxWlH6/example-review.html`（隔离扫描 1138 项通过）
  - `choice-review`：`/tmp/lexi-choice-review.q7ml5E/choice-review.html`（隔离扫描 1138 项通过）
  - `review-ledger`：`/tmp/lexi-review-ledger.Mh9sLn/review-ledger.html`（隔离扫描 1138 项通过）
  - `content-patch-preview`：`/tmp/lexi-content-patch-preview.KT4LuA/content-patch-preview.html`（隔离扫描 1138 项通过）
- **断网 Chrome 159.0.8154.60 浏览器与 A4 PDF 检验**：
  - 7 项离线工具浏览器脚本按原临时根串行全部通过：
    1. `content-trial-browser.mjs`：通过（截图 `/tmp/lexi-content-trial.mDYRE4/shots`）
    2. `trial-summary-browser.mjs`：通过（证据 `/private/tmp/lexi-trial-summary.XrZiPa/browser-06wHqk`）
    3. `review-packet-browser.mjs`：通过（证据 `/private/tmp/lexi-review-packet.voqILT/browser-XZ5RIw`）
    4. `example-review-browser.mjs`：通过（证据 `/private/tmp/lexi-example-review.RxWlH6/browser-2uFWf0`）
    5. `choice-review-browser.mjs`：通过（证据 `/private/tmp/lexi-choice-review.q7ml5E/browser-7GnEUz`，`check-print.py` 152 页通过，最小边距 `[14.02, 14.02, 13.9, 37.85]` mm）
    6. `review-ledger-browser.mjs`：通过（证据 `/private/tmp/lexi-review-ledger.Mh9sLn/browser-fe5JP6`，`check-print.py` 79 页通过，最小边距 `[14.02, 14.2, 13.83, 89.31]` mm）
    7. `content-patch-preview-browser.mjs`：通过（证据 `/private/tmp/lexi-content-patch-preview.KT4LuA/browser-7hDY9f`；320/390/1280px 零横向溢出、按钮高度 `>= 44px`、触摸/键盘、汇总导入与异版拒绝、筛选检索、草案 JSON 导出回导与 CSV 公式前缀转义、零请求零存储；A4 PDF 核验 `all-items.pdf` **76 页**、`candidates.pdf` **7 页**、`drafted-2.pdf` **2 页**，最小边距 LTRB `[14.02, 14.04, 13.83, 138]` mm）。
  - 验收截图路径（`/private/tmp/lexi-content-patch-preview.KT4LuA/browser-7hDY9f/`）：`320-start.png`、`320-summary-loaded.png`、`320-drafted.png`、`390-start.png`、`390-summary-loaded.png`、`390-drafted.png`、`1280-start.png`、`1280-summary-loaded.png`、`1280-drafted.png`（已抽查核验无截断、无横向溢出）。
- **4 外壳文件 SHA-256 前后一致**：
  - `public/sw.js`：`e0f6c6493c6b75d1250addad85e8aa023e969cb2951081ae83545820aa6829cb`
  - `public/offline.html`：`38b78a834ff5b33ef256818352ccb5429ec2ef6f4be00a5053946549545ad8a1`
  - `public/offline-store.js`：`12bf9255a93c49d68390cd88325fdf7d29c07b2dbd3fb53e419cabcc00b8f450`
  - `public/offline-study.js`：`80168d4dcf1b0471bef263cae0044c4afd179117bb4c3601a3e3fb1feab9a4c2`
- **局限边界**：全部浏览器汇总与盲测输入均为合成夹具，尚未导入真人审校汇总文件、实体打印或真机/Safari 复测。**已停止开发写入。**
