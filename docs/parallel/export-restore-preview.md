# 词舟 0.18.0 窗口 A · export-restore-preview

## 任务现场

- 独立工作树：`/Users/lanmao/.codex/worktrees/export-restore-preview/lexi-study`
- 分支：`codex/export-restore-preview`
- 固定基线：`b636391d406d3fb5dba91eb5be01177a6de7570f`
- 临时根：`/tmp/lexi-export-restore-preview.5UoU71`
  - 隔离数据库：`/tmp/lexi-export-restore-preview.5UoU71/database`
  - 截图目录：`/tmp/lexi-export-restore-preview.5UoU71/shots`
  - 验证日志：`/tmp/lexi-export-restore-preview.5UoU71/logs`
- 隔离预览端口：`127.0.0.1:42201`（测试完成后已停止，已确认端口释放）
- 最终提交可通过 `git rev-parse codex/export-restore-preview` 查询；**已停止开发写入**。

## 保护与范围

- 未修改主仓库 `/Users/lanmao/Documents/Codex/xingchi/lexi-study`、其他 worktree、正式库或既有预览端口（`3000`、`41961`、`42035`、`42105`、`42115`、`42155`、`42185`）。
- 未修改 `package.json`、`package-lock.json`、`app/globals.css`、`public/sw.js`、`public/offline.html`、`public/offline-store.js`、`public/offline-study.js` 或其他模块文件。
- 修改文件：`lib/export-check.ts`、`components/export-check/export-checker.tsx`、`components/export-check/export-check.module.css`、`HANDOFF.md`。
- 新增文件：`lib/export-restore-preview.ts`、`components/export-check/restore-preview.tsx`、`tests/export-restore-preview.test.ts`、`tests/export-restore-preview-browser.mjs`、`docs/parallel/export-restore-preview.md`。

## 交付内容

1. **`lib/export-check.ts`（100% 向后兼容）**：
   - 原样保留 `inspectExportBytes` 与 `inspectExportData` 的签名、返回值和既有行为。
   - 新增 `inspectExportWithProgress(bytes, owner)` 与 `inspectExportDataWithProgress(data, owner)`，复用 `parseExportBytes` 与全量原始结构校验（严格 UTF-8、`<= 10 MiB`、账号 `id`/`username` 先行校验、`schemaVersion: 1`、`progress.version: 2`）；`kind === "match"` 时额外返回归一化前的只读 `progress`（不修改输入），跨账号或格式错误时绝不暴露任何摘要或数据。
2. **`lib/export-restore-preview.ts`（纯函数、零副作用、零 I/O）**：
   - 接收导出校验结果（`summary` + 导出 `progress`）、当前在用 `StudyProgress`、本机待同步数 `pendingCount` 及可选 `syncPhase`。
   - 风险提示：明确展示导出 UTC 时间、修订号 `revision` 与参考声明（“修订号与导出时间仅作参考，无法证明备份最新或适合直接覆盖”）；当 `pendingCount > 0` 或 `syncPhase && syncPhase !== "ready"` 时显示高危提示（“本机尚有未同步操作，请先联网同步归零后再评估差异”）；当 `summary.warnings.length > 0` 时建议切换“检查单份”核实。
   - 分类对照：
     1. 仅导出文件中存在：缺少的自定义词书（按 `book.id` 匹配，标明已归档/未归档）与历史词条（按 `wordId` 精确匹配，同形词严格按 ID 区分）。
     2. 双方共有但存在差异（逐字段展示，绝不自动裁决胜出方）：统计并列出 `attempts/correct/stage`（`progress`）、`mistaken`、`dueAt`（按时间戳等价比对）、`wordCollection`、`spelling.words`、自定义词书元数据（名称/归档）与全局设置（`dailyGoal`、`activeWordbook`、`studyPlan`、`spelling.enabled`）。
     3. 仅当前在用进度或归档中存在：缺少的自定义词书（含已归档）与词条，提示直接用旧备份恢复可能丢失新增进度。
     4. 安全兼容缺少 `studyPlan`、`spelling`、`wordCollection` 的旧导出，并提供分类筛选（`filterRestorePreview`）与长列表折叠/分页（`slicePreviewItems`）。
3. **`components/export-check/export-checker.tsx`、`components/export-check/restore-preview.tsx`、`export-check.module.css`**：
   - 将 `CheckerSession` 状态扩展为 `"single" | "compare" | "restore"`，`.modes` 原样保留 `"检查单份"` 与 `"对照两份文件"`，新增 `"恢复预检"`。
   - 严格内存只读预检，无服务端写请求与 `localStorage` 写入，页面明示“仅本机只读预检，当前不执行导入或覆盖”。
   - 切换模式、重选/取消选文件、清除、换号、退出、过期、`pagehide` 或 `storage` 身份键变化时立刻清空预检结果并废弃在途读取。
   - 适配 320px / 390px / 1280px 零横向溢出、按钮与交互控件高度 `>= 44px`、完整键盘导航与分类筛选/折叠/限量展开。

## 验证结果

所有检查均在最终代码与测试改动后重新实跑通过（`BUILD_ID=2hOZHiWNCt6FtFU4HJeKq`）：

| 验证项 | 实测结果 | 日志 |
|---|---|---|
| `node --experimental-strip-types --test tests/export-restore-preview.test.ts` | **4/4** 通过（0 失败，0 跳过） | `special-unit.log` |
| `npm test` | **338/338** 通过（0 失败，0 跳过） | `npm-test.log` |
| `npm run lint` | 通过（0 错误，0 警告） | `lint.log` |
| `npm run build` | 通过（54/54 路由，`BUILD_ID=2hOZHiWNCt6FtFU4HJeKq`） | `build.log` |
| `node node_modules/typescript/bin/tsc --noEmit` | 通过（0 错误） | `tsc.log` |
| `npm run test:api` | 通过（临时端口 `50025`） | `test-api.log` |
| `npm run test:wordbooks`、`test:content`、`test:quality` | 全部通过 | `test-wordbooks.log`、`test-content.log`、`test-quality.log` |
| `npm run test:ai`（本地注入模拟） | 通过（未调用真实模型） | `test-ai.log` |
| `tests/export-restore-preview-browser.mjs` | Chrome `159.0.8154.60` **4/4 PASS**（320/390/1280 零溢出、触控 >= 44px、键盘操作、完整导出/队列/localStorage 零变化、同形词 ID 区分、离线待传提示与重连 `11 -> 12`、全部清理触发与跨账号拦截） | `export-restore-preview-browser.log` |
| `tests/export-check-browser.mjs` | **6/6 PASS** | `export-check-browser.log` |
| `tests/export-compare-browser.mjs` | **5/5 PASS** | `export-compare-browser.log` |
| `tests/offline-export-browser.mjs` | **5/5 PASS** | `offline-export-browser.log` |
| `tests/queue-observer-browser.mjs` | **22/22 PASS** | `queue-observer-browser.log` |
| `tests/integration-v017-browser.mjs` | **3/3 PASS** | `integration-v017-browser.log` |

- 四外壳文件（`public/sw.js`、`public/offline.html`、`public/offline-store.js`、`public/offline-study.js`）测试前后 SHA-256 4/4 一致：
  - `public/sw.js`: `e0f6c6493c6b75d1250addad85e8aa023e969cb2951081ae83545820aa6829cb`
  - `public/offline.html`: `38b78a834ff5b33ef256818352ccb5429ec2ef6f4be00a5053946549545ad8a1`
  - `public/offline-store.js`: `12bf9255a93c49d68390cd88325fdf7d29c07b2dbd3fb53e419cabcc00b8f450`
  - `public/offline-study.js`: `80168d4dcf1b0471bef263cae0044c4afd179117bb4c3601a3e3fb1feab9a4c2`
- 截图保存于 `/tmp/lexi-export-restore-preview.5UoU71/shots/`（7 张 PNG：`restore-empty-390.png`、`restore-preview-1280.png`、`restore-preview-390.png`、`restore-details-390.png`、`restore-preview-320.png`、`restore-pending-390.png`、`restore-mismatch-390.png`），已逐张核查无溢出和遮挡。
- 端口 `127.0.0.1:42201` 测试完成后已立即停止并确认无监听释放。
