# PWA 基础任务记录

- 任务：窗口 D / pwa-foundation；状态：已完成，待集成（未合并 main）。
- 更新时间：2026-12-12 18:56 PST（America/Los_Angeles）。
- 原聊天 ID：01a26d43-b596-7752-ab8b-f54bd799a222。
- worktree：`/Users/lanmao/Documents/Codex/xingchi/lexi-study-pwa-foundation`。
- 分支：`codex/pwa-foundation`；基线：`c23aace06619639937fa8e52c59c04e9a8a20e9d`。
- 已读取主仓库最新 AGENTS/HANDOFF/README/PLAN、PARALLEL 与 RECOVERY；Codex worktree 工具长时间未返回，终止等待并核对 Git 后使用 Git worktree 创建，已附到当前聊天。
- 授权范围：Manifest、图标、SW、离线回退、用户主动更新、专用测试；不改同步协议、学习引擎、全局样式、依赖、README、PLAN，不合并 main。
- 缓存决定：仅预缓存固定离线页与公开图标；不缓存页面、API、账号数据、Next RSC 或 JS/CSS；失败的文档导航才返回离线页。
- 更新决定：无自动刷新；用户主动启用 waiting worker，刷新前提示草稿，已有待传记录时禁止刷新；其他标签页不自动刷新。
- 开工核对：现有 Manifest/layout、账号暂存与恢复机制，阅读安装版 Next.js PWA/Manifest/public/caching 文档；依赖已独立复制到本工作区以隔离构建。
- 检查：主目录 3000 服务 PID 27827，未操作；计划独立端口 3404，测试数据在本 worktree 的 data/pwa-test/，独立 Playwright 临时上下文。
- 备份：不变更正式学习数据或 schema，无正式数据库备份需求；测试只用临时账号。
- 本地轮数估计：59（结束前最近检查，不是服务端计数）。
- 当前下一步：窗口 D 已完成，提交后等待集成审阅；实际验收与复现见下方完成记录。
- 提交查询：`git log -3 --oneline`；未发布、未推送、未合并。

## 阶段 1：基础实现落盘

- 新增 SW 与通用中文离线页、组件独立样式、Manifest 的 id/scope/PNG 图标和 Apple 元数据。图标由既有 SVG 生成，无新增依赖。
- SW install 不调用 skipWaiting；用户主动启用，controllerchange 只提示、不刷新。刷新前再检查持久待传队列、存储警告、同步状态，并确认草稿。
- 专用 worker 行为测试 4 项通过，覆盖安装失败、缓存白名单、请求绕过、网络导航/回退、主动激活和仅清理自身旧缓存。
- `npm test` 45/45 通过；`npm run lint` 通过；`npm run build` 通过（Next.js 16.5.1，含 TypeScript）。
- 尚未完成浏览器验收；API 回归和生产预览启动中。浏览器自带 Playwright 默认二进制缺失，正在检查可用的独立 Chrome/浏览器二进制。

## 阶段 2：浏览器离线与版本切换

- 独立 Chrome 临时 profile（测试后移除），生产端口 3404；未打开/注册 localhost:3000，未使用真实账号或主数据库。
- 浏览器首次用 incognito 上下文检查安装条件时返回 `in-incognito`，随后改成独立临时持久 profile；Chromium 安装条件检查无错误。未执行真实系统安装。
- 初次更新测试过早读取 `activating` 中的缓存；发现本环境 bundled Playwright 的 `waitForFunction` 会返回 false JSHandle 而未确保条件为真，测试改为显式 evaluate 轮询并断言。新版提示也收紧为 `activated` 后出现；缓存读取改为不会重建旧缓存的 `caches.match(..., {cacheName})`。
- 生产浏览器流程已通过：首次 SW 控制；离线答题暂存；API 离线网络失败；未访问文档与刷新回退；重新联网自动补传一次；重试回到在线内容；真实 v1→v2 waiting/稍后/跨标签页主动激活；草稿和待传答案保留；待传时阻止刷新；取消/确认刷新；账号切换隔离；缓存仅 5 项公开资源；无未处理页面异常。
- 更新测试仅临时改写本 worktree public/sw.js，finally 已恢复；测试用 v2 worker 仅存在临时 profile，已销毁。
- 已检查忽略目录中的 390px 截图（离线页、浮层）与 maskable 图标，无横向溢出。非手机实机验收。
- 最后安装提示撤回异常处理、连续更新状态与最终构建均已复核；最终生产浏览器全流程再次通过。

## 完成验收与交付边界

- 最终验收：`npm test` **45/45**；`npm run lint`；`npm run build`（TypeScript 与页面生成）；`npm run test:api` 全部通过。API 脚本自行选临时端口/数据库且完成临时备份，不是正式数据备份。
- 最终生产构建使用 Chrome **159.0.8154.59**，独立临时持久 profile 完成上述浏览器流程；Chromium CDP `Page.getInstallabilityErrors` 返回空数组。安装按钮依浏览器 beforeinstallprompt 条件出现；已验证按钮可呈现，未执行 OS 级安装。Safari/iOS/Android 实机、HTTP 局域网安装、公网 HTTPS 未验证。安装/SW 需要安全上下文（HTTPS 或 loopback），普通局域网 HTTP 不支持 SW。
- `public/sw.js` HTTP 返回 `Cache-Control: public, max-age=0`，注册采用 `updateViaCache: none`。无须修改 Next 配置；只在生产环境注册，`next dev` 不注册。
- 文件：`app/manifest.ts`、`app/layout.tsx`、`components/pwa-register.tsx` / `.module.css`、`public/sw.js`、`public/offline.html`、`public/icons/*.png`、`tests/pwa-foundation.test.ts`、`tests/pwa-browser.mjs` 和两份交接记录。没有修改 README、PLAN、依赖、版本、AppShell、学习引擎、同步协议或 schema。
- 精确缓存白名单：`/offline.html`、`/icons/icon-192.png`、`/icons/icon-512.png`、`/icons/icon-maskable-512.png`、`/icons/apple-touch-icon.png`，位于 `lexi-pwa-public-v1`。安装使用 omit 凭据，更新时只删同前缀旧缓存，测试确认 unrelated 缓存保留。只在 install 写入，无运行时扩充缓存。
- 不缓存 `/api`、`/api/*`、`/_next/*`、RSC/Next Router 请求、任何其他资源或页面 HTML。文档导航使用 no-store 网络请求，仅网络错误回退离线页；HTTP 错误原样交给页面。含用户数据的 API 仍由既有 no-store 实现处理。
- **已完成离线能力**：受 SW 控制后的文档导航/刷新失败能显示公开回退；已加载题目断网作答仍按现有逻辑暂存并联网自动补传。现有存储失败警告仍需遵从；没有改动这套存储机制。
- **未实现**：从关闭状态完整离线加载学习空间、题库/脚本预下载、后台同步、推送、跨设备离线缓存。Next 客户端路由失败仍由 Next 处理，不把 RSC 替换成 HTML；保证的是文档导航回退。没有用户强制刷新保障；更新 UI 本身绝不自动刷新，主动刷新仍需用户保存草稿并确认。
- 现有账号本地缓存仍保留在 localStorage，由原同步协议管理；公开 SW 缓存没有账号信息，不宣称退出会清除所有账号本地数据。浏览器实测甲答题、退出、乙注册后服务端进度为空，甲记录未混入乙。
- SW/离线页/图标有改动时必须递增 `CACHE_NAME` 版本后发布；不缓存应用脚本，页面刷新始终请求在线应用。
- 集成建议：README 的“尚无 Service Worker”及 PLAN 第 6 阶段由集成窗口更新为本报告边界，不能写“完整离线学习”。合并 HANDOFF 时保留其他窗口记录；本分支尚未推送/发布/合并 main。

## 复现与预览

工作目录：`/Users/lanmao/Documents/Codex/xingchi/lexi-study-pwa-foundation`，分支 `codex/pwa-foundation`。现已构建，可用：

```sh
LEXI_DATA_DIR="$PWD/data/pwa-test" LEXI_APP_ORIGIN=http://127.0.0.1:3404 npm run start -- --hostname 127.0.0.1 --port 3404
```

预览 `http://127.0.0.1:3404/app`，请用专用浏览器 profile。当前该预览保留运行：Next PID **34042**，仅绑定 loopback 3404；不停止他人服务。主目录 3000 仍为原 PID **27827**，最终 `/app` 返回 200。任务数据库与截图在被忽略的 `data/pwa-test/`，均为临时测试内容；没有真实数据迁移或正式数据库备份。依赖是本 worktree 的独立副本，构建不会写主项目 .next。

浏览器回归单独运行（需上面的生产服务，测试会临时改变自己的 public/sw.js 并 finally 恢复，请勿和发布/其他测试并行）：

```sh
LEXI_PWA_PLAYWRIGHT=/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright \
LEXI_PWA_CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' \
node tests/pwa-browser.mjs
```

脚本创建和删除专用临时 profile、生成临时账号；不读取默认 Chrome profile，不在 3000 注册 SW。没有加入应用依赖或 npm script。截图 `data/pwa-test/offline-mobile.png`、`offline-notice-mobile.png` 不纳入提交。

## 撤销与安全清理

1. 仅在对应测试 origin 的 DevTools → Application → Service Workers 点击 Unregister；Cache Storage 只删 `lexi-pwa-public-*`。关闭该 origin 的标签页再重新打开，确认不再受旧 worker 控制。**不要 Clear site data**，避免清掉已有本地/待传学习记录。
2. 临时浏览器 profile 在回归脚本 finally 中关闭并删除；实验 v2 worker 没有留在用户默认浏览器。本任务 worktree 和测试数据库保留待集成，不自动归档或删除。
3. 将来若已部署后要撤回 SW，不能只删除 sw.js（已注册实例仍会运行）。同路径提供不缓存且激活时清理自身公开缓存并 unregister 的退役 worker；仍不得强制刷新页面。未执行部署撤销。
4. 代码撤销在任务分支使用 revert 对应本地功能提交，不 reset/clean、不影响 main；实际撤销前核对后续集成改动。

本地保存点：初始化 `2143d21`、实现 `d2d768e`；最终验证提交用 `git log -3 --oneline` 查询，避免把自身哈希写回同一提交。
下一步：集成窗口审阅此分支与报告、合并后按其他任务整体回归；本任务无未完成的窗口 D 验收项，完整离线学习与设备安装仍属上述未实施/未验证边界。
