# 0.18.0 窗口 B · 移动端学习首页、快捷入口与窄屏工具菜单（study-shortcuts-mobile）

- **任务代号与范围**：`study-shortcuts-mobile`（词舟 0.18.0 窗口 B）。在不改动 `app/globals.css` 与四份受保护外壳文件的前提下，修复窄屏学习首页首屏按钮触控高度与排版、保留全部 9 个 `.study-shortcuts` 默认可见与选择器兼容并提供 `<= 480px` 主动折收开关，同时增强窄屏 `.topbar`、`.mobile-nav` 与 `#study-tools` 弹窗在 320px 及 24px 放大字号下的无障碍触控、键盘焦点环与防溢出表现。
- **状态**：已完成代码、全量单测与 11 套串行 Chrome 159 验收，**已停止开发写入**（待协调窗口审阅与集成）。
- **worktree 绝对路径**：`/Users/lanmao/.codex/worktrees/study-shortcuts-mobile/lexi-study`
- **分支 / 基线提交**：`codex/study-shortcuts-mobile` / `b636391d406d3fb5dba91eb5be01177a6de7570f`
- **功能与测试提交**：`51b89e6cc715567366b673a03753f587944a2057`（最终文档提交通过 `git rev-parse codex/study-shortcuts-mobile` 查询）
- **专用回环端口**：`127.0.0.1:42202`（`LEXI_ISOLATED_PREVIEW=1`，验收后已关闭服务并经 `lsof` 确认释放）
- **临时根与产物目录**：`/tmp/lexi-study-shortcuts-mobile.SG30Pu`（独立构建副本 `site/`，`BUILD_ID` `-6iIjgshSXYSx47wy3bhO`；临时数据库 `database/`；测试日志 `logs/`；截图 `shots/`）

## 关键设计与实现

1. **纯函数与快捷入口配置（`lib/study-shortcuts-mobile.ts`）**：
   - 定义 `STUDY_SHORTCUTS`（完整保留原 9 个路由、`label`、`prefetch` 与第 9 项 `.import-shortcut` 跨两列标识）、`PRIMARY_SHORTCUT_COUNT = 4`（核心 4 项：`/mistakes`、`/stats#review`、`/collection`、`/practice?scope=all`；次要 5 项：`/reports`、`/stats#spelling`、`/wordbooks#offline`、`/account/check-export`、`/wordbooks/import`）、`MOBILE_BREAKPOINTS`（`820 / 640 / 480`）及 `TARGET_TOUCH_MIN_HEIGHT_PX = 46`。
   - 导出纯状态辅助函数：`partitionStudyShortcuts`、`getVisibleShortcuts`、`isSecondaryShortcutCollapsed`、`getShortcutsToggleState`、`toggleShortcutsCollapsed`。
2. **窄屏样式覆盖模块（`components/study-shortcuts-mobile.module.css`）**：
   - 仅在 `@media (max-width: 820px)`、`@media (max-width: 640px)` 与 `@media (max-width: 480px)` 下覆盖移动端样式，桌面端（`> 820px`，含 `1280px`）保持原 `app/globals.css` 布局零变化（`.shortcutsWrap` 为 `display: contents`，`.shortcutsToggleRow` 为 `display: none`）。
   - **首屏与欢迎区**：在 `<= 820px` 下确保 `.welcome-actions a.button-primary`、`.welcome-row .button` 与 `.goal-control > summary` 保持 `min-height: 46px; min-width: 46px`；在 `<= 640px` 收紧 `.welcome-row` 与 `.page-content` 顶部间距、提供 `overflow-wrap: anywhere` 与 `minmax(0, 1fr)` 网格防护，使 `390×844` 与紧凑安装条共存时“开始今天的学习”主按钮完整位于首屏底栏上方且不被遮挡。
   - **9 个快捷入口**：`320–480px` 默认全部展开并以紧凑双列网格排布（每项 `min-height: 46px`、清晰上下内边距 `9px 10px`、`overflow-wrap: anywhere`，最后一项 `.import-shortcut` 跨两列）。仅在 `<= 480px` 呈现辅助折收按钮（初始 `"收起次要入口"`、`aria-expanded="true"`），仅当用户主动点击后通过 `[data-collapsed="true"] .secondaryShortcut` 收起后 5 项，保留前 4 个核心入口与 2×2 网格结构；再次点击 `"展开次要入口"` 恢复全部 9 项，且在 `> 480px` 始终展开全部 9 项。
   - **顶栏、底栏与 `#study-tools` 弹窗**：严格保留 `.mobile-nav` 内 **6 个可见 `.mobile-nav-link`**；统一 `.mobile-brand`、`.search-box`、`.sync-badge`、`.mobile-nav-link` 与 `#study-tools header button` 为 `min-height: 46px; min-width: 46px`，为 `#study-tools` 增加吸顶不遮挡标题栏与防横溢控制，并配置高对比 `3px solid var(--green)` `:focus-visible` 焦点环及 `clamp(...)` 响应式字号以适配 `320px` 与 `24px` 放大字号。
3. **组件接入（`components/dashboard.tsx`、`components/app-shell.tsx`）**：
   - `components/dashboard.tsx`：挂载 `styles.dashboardMobile`、`styles.shortcutsWrap`、`styles.shortcutsGrid`、`styles.secondaryShortcut` 与 `<= 480px` 折收按钮；原 9 个 `<Link>` 的 `href`、文案、`prefetch` 与 `.import-shortcut` 保持不变。
   - `components/app-shell.tsx`：仅在 `.app-frame` 附加 `styles.mobileShell` 并在 `#study-tools` 附加 `styles.mobileTools`；完全未改动 `sync.aiHidden`、`toolHints`、`version`、`/privacy` 页脚链接及任何桌面路由/链接文案/href。

## 改动文件清单

- 修改：[components/dashboard.tsx](../../components/dashboard.tsx)、[components/app-shell.tsx](../../components/app-shell.tsx)
- 新增：[components/study-shortcuts-mobile.module.css](../../components/study-shortcuts-mobile.module.css)、[lib/study-shortcuts-mobile.ts](../../lib/study-shortcuts-mobile.ts)、[tests/study-shortcuts-mobile.test.ts](../../tests/study-shortcuts-mobile.test.ts)、[tests/study-shortcuts-mobile-browser.mjs](../../tests/study-shortcuts-mobile-browser.mjs)、[docs/parallel/study-shortcuts-mobile.md](study-shortcuts-mobile.md)
- 末尾追加：[HANDOFF.md](../../HANDOFF.md)
- 严禁修改核对：`app/globals.css`、`package.json`、`package-lock.json`、`public/sw.js`、`public/offline.html`、`public/offline-store.js`、`public/offline-study.js` 均未触碰。

## 完整验证结果

### 1. 代码检查、构建与单测（工作树 `51b89e6cc715567366b673a03753f587944a2057`）

- `npx eslint components/dashboard.tsx components/app-shell.tsx lib/study-shortcuts-mobile.ts tests/study-shortcuts-mobile.test.ts tests/study-shortcuts-mobile-browser.mjs`：通过（0 错误）
- `npm run lint`：通过（0 错误）
- `npm run build`：通过（Turbopack，54/54 路由生成）
- `node node_modules/typescript/bin/tsc --noEmit`：通过（0 错误）
- `node --experimental-default-type=module --experimental-strip-types --test tests/study-shortcuts-mobile.test.ts`：**4/4 通过**
- `npm test`：**338/338 通过**（0 失败、0 跳过）
- `npm run test:wordbooks`、`npm run test:content`、`npm run test:quality`、`npm run test:ai`（本地注入响应模拟 AI）、`npm run test:api`（临时端口 `63782`）：全部通过

### 2. 独立归档构建与 11 套串行 Chrome 159.0.8154.60 实测（`127.0.0.1:42202`）

独立副本 `/tmp/lexi-study-shortcuts-mobile.SG30Pu/site`（`BUILD_ID` `-6iIjgshSXYSx47wy3bhO`）串行通过全部 11 套脚本，每套前后核对四外壳文件 SHA-256（`public/sw.js` `e0f6c6493c6b75d1250addad85e8aa023e969cb2951081ae83545820aa6829cb`、`public/offline.html` `38b78a834ff5b33ef263cae0044c4afd179117bb4c3601a3e3fb1feab9a4c2`、`public/offline-store.js` `12bf9255a93c49d68390cd88325fdf7d29c07b2dbd3fb53e419cabcc00b8f450`、`public/offline-study.js` `80168d4dcf1b0471bef263cae0044c4afd179117bb4c3601a3e3fb1feab9a4c2`）共 **88/88 OK**（日志位于 `/tmp/lexi-study-shortcuts-mobile.SG30Pu/logs/`）：

1. `study-shortcuts-mobile`：PASS（实测 320px/390px 16px 与 24px 放大字号、1280px 桌面布局，断言 `scrollWidth === innerWidth`、390×844 含紧凑安装条首屏主按钮可见且不被遮挡、`.mobile-nav` 6 个可见链接及顶栏/欢迎区/卡片/弹窗触控高度 `>= 44px`、9 个快捷卡片默认可见且可主动收起为 4 项及重新展开、键盘 Tab/Enter/Escape 打开与关闭 `#study-tools` 与焦点环）
2. `study-framework`：PASS
3. `study-reports`：PASS
4. `mobile-offline`：PASS
5. `install-banner`：PASS（`/app@390` 横幅 61px、`/study@390` 首屏底栏上方可见 4 个选项）
6. `integration-v010`：PASS（含 `.mobile-nav-link:visible` === 6 与 `.study-shortcuts a[href='/reports']`）
7. `integration-v012`：PASS
8. `integration-v014`：PASS
9. `integration-v015`：PASS
10. `integration-v016`：PASS
11. `integration-v017`：PASS

关键截图已保存于 `/tmp/lexi-study-shortcuts-mobile.SG30Pu/shots/` 并逐张核对无溢出、重叠或遮挡：
- `app-320-16px.png`、`app-320-24px.png`、`app-320-shortcuts-expanded.png`
- `app-390-install.png`、`app-390-shortcuts-expanded.png`、`app-390-collapsed.png`
- `study-tools-320-24px.png`、`app-1280-desktop.png`

## 清理与边界

- 端口 `42202` 服务已在测试完成后终止，`lsof -nP -iTCP:42202 -sTCP:LISTEN` 确认无监听；未触碰主仓库 `/Users/lanmao/Documents/Codex/xingchi/lexi-study`、其他 worktree 或既有运行端口（`3000`、`41961`、`42035`、`42105`、`42115`、`42155`、`42185`）。
- 本轮验证基于 macOS 本机无头 Chrome 159.0.8154.60 模拟视口、触控与 `24px` 根字号缩放，未在真实 Android/iOS 手机实体设备上实测。
- **已停止开发写入**。
