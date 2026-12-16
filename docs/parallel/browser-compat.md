# 0.16.0 D · browser-compat · 不兼容旧浏览器前置降级提示

- 任务代号/目标及已授权范围：`browser-compat`（词舟 0.16.0 窗口 D），交付不兼容旧浏览器前置降级提示。仅修改 `app/layout.tsx`（最小组件挂载，不动 `metadata`、`viewport`、`PwaRegister`、`globals.css`、`public/sw.js` 或原有测试），新增 `components/browser-compat/`、`lib/browser-compat.ts`、`tests/browser-compat.test.ts`、`tests/browser-compat-browser.mjs` 与本报告 `docs/parallel/browser-compat.md`，并在 `HANDOFF.md` 末尾追加记录。
- 状态：已完成本机验收，已停止开发写入（待集成协调窗口独立审阅）
- 更新时间（America/Los_Angeles）：2026-12-15 19:33 PST
- 当前会话 ID：e080f3ee-9354-4ad0-af74-205cae2362aa
- worktree 绝对路径：`/Users/lanmao/.codex/worktrees/browser-compat/lexi-study`
- 分支 / 基线提交：`codex/browser-compat` / `851b5aed6ff184561f7f253d6b2956f8304b1f48`
- 功能与测试固定提交：`6c27d17c7e4f0939904b324cec1975f7c7c2ca83`（前序：`cb34e0d` 初始化、`732fa22` 初始实现；最终仅含文档/交接的 HEAD 提交可用 `git rev-parse codex/browser-compat` 或 `git log -3 --oneline` 查询）
- 临时根与端口：`/tmp/lexi-browser-compat.JqfdVi`（`LEXI_DATA_DIR=/tmp/lexi-browser-compat.JqfdVi/database`、`site/`、`v4/public/`、`logs/`、`shots/`），独占回环端口 `127.0.0.1:42154`（验收完成后已停止并经 `lsof` 确认释放）。

## 设计与关键实现决定

1. **纯 ES5 前置探针（`lib/browser-compat.ts`）**：
   - 导出 `BROWSER_COMPAT_HOST_ID = "lexi-browser-compat-host"`、`BROWSER_COMPAT_SCRIPT` 与 `assertPureEs5(source)`。
   - `BROWSER_COMPAT_SCRIPT` 严格采用 ES5 语法（仅 `var`、`function`、`document.createElement` 等 DOM Level 1/2 接口，无 `const`/`let`/`=>`/`?.`/`??`/模板字符串/`class`/`...`/可选 `catch`/ES2015+ 数组字符串方法）。探测 ES2020 `?.` / `??` 的字符串亦通过 `"?" + "."` 与 `"?" + "?"` 拼接构造，确保源码本身也不含 `?.` 或 `??` 字面序列。
   - 同步探测 6 项能力：`AbortSignal.timeout`（含 `typeof AbortSignal === "undefined"` 防 `ReferenceError` 保护）、`structuredClone`、`Promise.allSettled`、`Object.fromEntries`、`String.prototype.replaceAll`，以及 `new Function` 解析 `o?.a ?? 1`。**仅将 `e.name === "SyntaxError"` 判为不支持 ES2020 语法**，受限 CSP 抛出的 `EvalError` 不误判为旧浏览器。
   - 现代浏览器全部通过时提前 `return`，不向 `#lexi-browser-compat-host` 写入任何子节点或样式（高度 `0px`、零 CLS、零网络请求）。
   - 任一项缺失时，立即在 `#lexi-browser-compat-host` 内创建独立内联样式 `<aside role="alert" aria-label="浏览器兼容提示">`，说明旧内核可能导致持续载入或无法学习，建议升级当前应用或改用系统自带浏览器 / 新版 Chrome、Edge、Safari 打开，列出缺失能力名称，并提供 `>= 44px × 44px`（`min-width:96px;min-height:44px`）、含清晰焦点环（`:focus` / `:focus-visible` + `onfocus`/`onblur` 回退）的“暂时关闭”按钮。
   - 点击或键盘（`Enter` / `Space`）激活“暂时关闭”后移除 `<aside>`（当前页内生效）；若原焦点在按钮上，按可见顺序安全转移至 `<main>`（若无或不可见则依次回退至 `h1` 或首个可见可交互链接/按钮，避免移动端隐藏 `.sidebar` 内链接截获焦点）。
2. **最小挂载（`components/browser-compat/`、`app/layout.tsx`）**：
   - 服务端组件 `BrowserCompatNotice` 输出 `<div id={BROWSER_COMPAT_HOST_ID} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: "" }} />`（避免模拟旧浏览器在 React 19 水合前插入 `<aside>` 时触发子节点 hydration mismatch 并被清空）及紧随其后的 `<script id="lexi-browser-compat-probe" dangerouslySetInnerHTML={{ __html: BROWSER_COMPAT_SCRIPT }} />`。
   - `app/layout.tsx` 仅在 `<body>` 内 `{children}` 之前挂载 `<BrowserCompatNotice />`，未改动 `metadata`、`viewport`、`PwaRegister`、`globals.css`、`public/sw.js` 或任何现有业务/同步/学习协议。

## 文件变更与新增文件清单

- 修改：`app/layout.tsx`
- 新增：`lib/browser-compat.ts`
- 新增：`components/browser-compat/browser-compat-notice.tsx`
- 新增：`components/browser-compat/index.ts`
- 新增：`tests/browser-compat.test.ts`
- 新增：`tests/browser-compat-browser.mjs`
- 新增：`docs/parallel/browser-compat.md`
- 追加：`HANDOFF.md`

## 实际执行的检查与结果

### 1. 工作树与独立 `git archive` 通用检查（功能提交 `6c27d17`）

工作树 `/Users/lanmao/.codex/worktrees/browser-compat/lexi-study` 及从 `6c27d17` 导出的独立副本 `/tmp/lexi-browser-compat.JqfdVi/site`（生产构建 `BUILD_ID`: `dyr47AqLEm8OFiyeVfo7V`，52/52 页面）均通过：
- `node --experimental-default-type=module --experimental-strip-types --test tests/browser-compat.test.ts`：**8/8 通过**（纯 ES5 分词/正则与 `vm.Script` 校验、30 种 ES6+ 负例拒绝、`node:vm` 沙盒现代零渲染、缺失 5 类 API 与 `SyntaxError` 降级及关闭后焦点安全、V8 `codeGeneration: { strings: false }` 与 `EvalError` CSP 不误报、组件与布局挂载核对）。
- `npm test`：**297/297 通过**（含原有 289 项与新增 8 项，0 失败、0 跳过）。
- `npm run lint`：通过。
- `npm run build`：**52/52 页面构建通过**。
- `node node_modules/typescript/bin/tsc --noEmit`：通过。
- `npm run test:api`：通过（临时端口 `51672` / `52606` 及临时库，执行后自动移除）。
- `npm run test:wordbooks`、`npm run test:content`、`npm run test:quality`：全部通过。
- `npm run test:ai`：通过（仅本地注入模拟响应，未调用真实模型）。

### 2. `127.0.0.1:42154` 隔离生产服务串行 Chrome 159 与 WKWebView 验收

在 `/tmp/lexi-browser-compat.JqfdVi/site` 启动隔离生产服务（`127.0.0.1:42154`，`LEXI_DATA_DIR=/tmp/lexi-browser-compat.JqfdVi/database`，`LEXI_APP_ORIGIN=http://127.0.0.1:42154`，`LEXI_PWA_ORIGIN=http://127.0.0.1:42154`，`LEXI_ISOLATED_PREVIEW=1`，`LEXI_V4_PUBLIC=/tmp/lexi-browser-compat.JqfdVi/v4/public` 来自 `e51d8eb583ccb77ba6390f00889b4b0f1a35e996`）：
- **6 套串行 Chrome（159.0.8154.60）全部通过**：
  1. `tests/study-framework-browser.mjs`：PASS
  2. `tests/pwa-browser.mjs`：PASS（含 v4→v5 外壳与 SW 更新流程、`data/pwa-test/` 截图）
  3. `tests/mobile-offline-browser.mjs`：PASS
  4. `tests/device-readiness-browser.mjs`：PASS
  5. `tests/integration-v015-browser.mjs`：PASS
  6. `tests/browser-compat-browser.mjs`：PASS
     - 现代 Chrome 159 访问 `/`、`/app`、`/study`、`/account`、`/wordbooks`（320/390/1280px）：`#lexi-browser-compat-host` 始终 0 子节点、高度 `0px`、零横向溢出、零额外请求、零 `pageerror`/console error。
     - 通过 `page.addInitScript` 移除 `AbortSignal.timeout` 与 `structuredClone` 模拟旧浏览器访问 `/app`（320px，Enter 关闭）、`/study`（390px 触控，点击关闭）、`/account`（1280px，Space 关闭）：三档宽度均立即显示中文升级提示且零横向溢出、按钮 `>= 44px × 44px` 且焦点环清晰、键盘关闭后焦点安全移至 `<main>`、刷新重新展示、零水合/页面异常。
- **未修改原版 `tests/mobile-offline-webkit.swift` 复验通过**：
  - 执行前通过 `ioreg -a -n Root -d 1` 核验系统未锁屏（`<key>IOConsoleLocked</key><false/>`），编译并运行原版 `tests/mobile-offline-webkit.swift`：**PASS**（输出 `PASS WebKit offline shell, local fixture, 1 key, focus, storage and reload. No SW, Safari or device claim.`），证明 macOS WKWebView 未被前置脚本误判。
- **外壳完整性与截图核查**：
  - 6 套 Chrome 及 WKWebView 前后共核对 `public/sw.js`、`public/offline.html`、`public/offline-store.js`、`public/offline-study.js` SHA-256（`/tmp/lexi-browser-compat.JqfdVi/logs/shell-hashes.txt`），全部一致。
  - 已实际查验 `/tmp/lexi-browser-compat.JqfdVi/shots/` 下 `compat-app-320.png`、`compat-study-390.png`、`compat-account-1280.png`、`v015-home1280.png`、`v015-import320.png`。
- **服务清理与主仓库核对**：
  - 临时 `42154` 服务已停止，经 `lsof -nP -iTCP:42154 -sTCP:LISTEN` 确认端口已释放；未干扰 `3000`、`41961`、`42035`、`42105`、`42115` 或其他任务端口。
  - 主仓库 `/Users/lanmao/Documents/Codex/xingchi/lexi-study` 三份受保护文件 `/tmp/lexi-integration-v0.16.TmMfY9/main.sha` 校验 3/3 OK。

## 真实边界与未验证项

- **未在实体旧手机与百度内置浏览器复测**：本次浏览器兼容验收仅在桌面 Chrome 159（含 `page.addInitScript` 移除现代 API、模拟 320/390px 与触控）、Node `vm` 沙盒（含 `SyntaxError` / `EvalError` 注入）以及本机解锁桌面 macOS WKWebView 下完成；**未在 ZTE 8012N 实体安卓手机或真实百度 App Chromium 76 内核上重新联机复测**。
- **CSP 边界**：前置脚本本身以 `<script dangerouslySetInnerHTML>` 注入页面；在允许首屏内联脚本但禁用 `'unsafe-eval'`（导致 `new Function` 抛出 `EvalError`）的 CSP 下不会误判，若站点启用严禁内联脚本（无 nonce/unsafe-inline）的 CSP，内联探针与 Next.js 内联水合脚本均不会执行。
- **其他常规边界**：未测试真实 Safari 浏览器、未调用真实 AI 模型、未触碰主站点或正式数据库、未推送或合并 `main`。

## 查询与开发状态

- 最近提交查询：`git log -5 --oneline`
- **当前状态：已停止开发写入，等待集成协调窗口审阅。**
