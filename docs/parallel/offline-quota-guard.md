# 词舟 0.18.0 · 窗口 D · offline-quota-guard

**本机验收通过，已停止开发写入，等待总协调窗口独立审阅。**

## 现场与交付摘要 · 2026-12-16

- **工作树与分支**：`/Users/lanmao/.codex/worktrees/offline-quota-guard/lexi-study`，分支 `codex/offline-quota-guard`，基线 `b636391d406d3fb5dba91eb5be01177a6de7570f`。
- **功能与测试提交**：`4dffdfb902ba9fa86a21b39ec78e07c77ca403f7`（最终文档收尾提交通过 `git rev-parse codex/offline-quota-guard` 查询）。
- **临时根与端口**：`TEMP_ROOT=/tmp/lexi-offline-quota-guard.ayKiUa`，独占测试端口 `127.0.0.1:42204`（测后已停止并释放，未触碰主仓库 `/Users/lanmao/Documents/Codex/xingchi/lexi-study` 或 `3000`、`41961`、`42035`、`42105`、`42115`、`42155`、`42185`）。
- **构建标识**：工作树 `BUILD_ID=jWKRthTopdzjV3s5nhDWn`（54/54 页），独立 `pwa-archive` `BUILD_ID=qV5Y6Po5WRSA2AeM73vly`。

## 四份公开外壳 SHA-256（全程一致，零改动）

- `public/sw.js`: `e0f6c6493c6b75d1250addad85e8aa023e969cb2951081ae83545820aa6829cb`
- `public/offline.html`: `38b78a834ff5b33ef256818352ccb5429ec2ef6f4be00a5053946549545ad8a1`
- `public/offline-store.js`: `12bf9255a9390cd88390cd88325fdf7d29c07b2dbd3fb53e419cabcc00b8f450`
- `public/offline-study.js`: `80168d4dcf1b0471bef263cae0044c4afd179117bb4c3601a3e3fb1feab9a4c2`

## 实现内容与边界

- **纯函数逻辑**：新增 [lib/offline-quota-guard.ts](../../lib/offline-quota-guard.ts)
  - `estimateUtf16Bytes`（`raw.length * 2`）、`formatBytes`、`isOtherAccountStorageKey`、`evaluateQuotaGuard`。
  - 四级预警：`normal` / `elevated`（`>= 2.5 MiB`）/ `high`（`>= 4 MiB`）/ `restricted`（存在 `useStorageWarning()`、`QuotaExceededError` / `SecurityError` 或 sync 受限提示）。
  - 存在 `pending > 0` 时第 1 步高亮警示“请勿清除站点数据，先联网确认待同步记录归零”；第 2 步引导逐本安全移除暂不用的已准备词书副本；始终包含诚实声明“仅估算当前源 localStorage 键级可见数据，不代表真实磁盘剩余空间或持久化承诺”。
  - `!confirmed` 时全部数字与词书列表置空遮蔽，仅输出“请保留本页并勿清空站点数据”通用引导；纯函数零输入对象修改。
- **一次性快照统计与 UI**：修改 [components/offline-books.tsx](../../components/offline-books.tsx)、[components/offline-books.module.css](../../components/offline-books.module.css)，新增 [components/offline-quota-guard.tsx](../../components/offline-quota-guard.tsx)
  - 在 `snapshot(id)` 遍历过程中顺带一次计算当前账号词书副本字节、`pendingCount`/`pendingBytes`、`cacheBytes` 与 `otherAccountKeyCount`（仅按键名计数，绝不调用 `getItem` 读取他号内容）。
  - `<OfflineQuotaGuard />` 折叠按钮“本机存储与安全清理”置于 `<DeviceCheck />` 之后，保证“待同步明细”Tab 焦点仍落至“检查这台设备”，且 `#device-check` 6 个 `<dd>` 零变动。
  - 点击“待同步明细”“检查这台设备”“本机存储与安全清理”均零额外 `localStorage.getItem`（仅 `lexi-active-account-v1`/`lexi-offline-access-v1`）、禁用 `StorageManager.estimate`、零网络请求。
  - 仅 `confirmed` 时展示当前账号词书名称与逐本“移除副本”（`removeBook` + `window.confirm` + `lexi-offline-change`），无一键全删与自动删除，保留全部 `lexi-pending-v1:*`。
  - `Preparation` 捕获 `QuotaExceededError`/`SecurityError` 时自动展开并高亮 `<OfflineQuotaGuard />` 受限分步引导。

## 验证证据

- **单测与通用检查**（工作树执行，全部退出码 `0`）：
  - `npm test`: **340/340** 通过（0 跳过）
  - `node --experimental-strip-types --test tests/offline-quota-guard.test.ts`: **6/6** 通过
  - `npm run lint`: 通过（0 错误）
  - `npm run build`: **54/54** 页通过（`BUILD_ID=jWKRthTopdzjV3s5nhDWn`）
  - `node node_modules/typescript/bin/tsc --noEmit`: 通过
  - `npm run test:api`: 通过（临时回环库）
  - `npm run test:wordbooks` / `npm run test:content` / `npm run test:quality`: 全部通过
  - `npm run test:ai`: 通过（仅本地注入模拟响应，零真实模型调用）
- **串行浏览器验收**（Chrome `159.0.8154.60`，`127.0.0.1:42204`，`4/4` 外壳 SHA-256 每套前后核对均 `OK`）：
  - `tests/offline-quota-guard-browser.mjs`: 通过（游客 Tab 顺序与遮蔽、已确认账号 2 副本只读审计、`QuotaExceededError` 受限分步引导、离线答题 `pending=1` 优先保护警示、取消/确认逐本移除 `daily` 后释放副本键且完整保留 `lexi-pending-v1:*`、权限拒绝/登录过期/切号零词书名泄露与零他号 `getItem`、320/390/1280px 与 24px 根字号零溢出及 `>= 44px` 触控）。
  - `tests/offline-study-browser.mjs`: 通过
  - `tests/offline-export-browser.mjs`: 通过
  - `tests/mobile-offline-browser.mjs`: 通过
  - `tests/device-readiness-browser.mjs`: 通过
  - `tests/queue-observer-browser.mjs`: 通过
  - `tests/integration-v017-browser.mjs`: 通过
  - `tests/pwa-browser.mjs`（于独立归档 `${TEMP_ROOT}/pwa-archive` 构建执行，`BUILD_ID=qV5Y6Po5WRSA2AeM73vly`，`LEXI_V4_PUBLIC=/tmp/lexi-v4-pub.K0BlGM/public`，`legacyShell: true`）: 通过，外壳前后一致。
- **截图与日志**：
  - 专项截图：`/tmp/lexi-offline-quota-guard.ayKiUa/shots-final/offline-quota-guard/`（9 张：`quota-guest-1280.png`、`quota-prepared-1280.png`、`quota-restricted-320.png`、`quota-restricted-large-320.png`、`quota-restricted-390.png`、`quota-restricted-1280.png`、`quota-after-remove-390.png`、`quota-expired-390.png`、`quota-switched-390.png`）
  - 其余套件日志与截图：`/tmp/lexi-offline-quota-guard.ayKiUa/logs-final/` 与 `/tmp/lexi-offline-quota-guard.ayKiUa/shots-final/`
  - 独立 PWA 截图：`/tmp/lexi-offline-quota-guard.ayKiUa/pwa-archive/data/pwa-test/`
- **边界说明**：浏览器移动端与触控均为 headless Chrome 模拟，真机 iOS Safari / Android 实机存储配额回收仍待后续真机验证。
