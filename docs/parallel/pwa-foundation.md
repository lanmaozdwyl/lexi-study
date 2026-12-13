# PWA 基础任务记录

- 任务：窗口 D / pwa-foundation；状态：进行中，尚未验收。
- 更新时间：2026-12-12（America/Los_Angeles）。
- 原聊天 ID：01a26d43-b596-7752-ab8b-f54bd799a222。
- worktree：`/Users/lanmao/Documents/Codex/xingchi/lexi-study-pwa-foundation`。
- 分支：`codex/pwa-foundation`；基线：`c23aace06619639937fa8e52c59c04e9a8a20e9d`。
- 已读取主仓库最新 AGENTS/HANDOFF/README/PLAN、PARALLEL 与 RECOVERY；Codex worktree 工具长时间未返回，终止等待并核对 Git 后使用 Git worktree 创建，已附到当前聊天。
- 授权范围：Manifest、图标、SW、离线回退、用户主动更新、专用测试；不改同步协议、学习引擎、全局样式、依赖、README、PLAN，不合并 main。
- 缓存决定：仅预缓存固定离线页与公开图标；不缓存页面、API、账号数据、Next RSC 或 JS/CSS；失败的文档导航才返回离线页。
- 更新决定：无自动刷新；用户主动启用 waiting worker，刷新前提示草稿，已有待传记录时禁止刷新；其他标签页不自动刷新。
- 当前：已核对现有 Manifest/layout、账号暂存与恢复机制，阅读安装版 Next.js PWA/Manifest/public/caching 文档；依赖正复制到本工作区以隔离构建。
- 检查：主目录 3000 服务 PID 27827，未操作；计划独立端口 3404，测试数据在本 worktree 的 data/pwa-test/，独立 Playwright 临时上下文。
- 备份：不变更正式学习数据或 schema，无正式数据库备份需求；测试只用临时账号。
- 本地轮数估计：17（最近检查，不是服务端计数）。
- 下一步：实现、专用自动化检查、生产构建、浏览器离线/恢复/更新/缓存/账号隔离验收，阶段更新交接并提交。
- 提交查询：`git log -3 --oneline`；未发布、未推送、未合并。

## 阶段 1：基础实现落盘

- 新增 SW 与通用中文离线页、组件独立样式、Manifest 的 id/scope/PNG 图标和 Apple 元数据。图标由既有 SVG 生成，无新增依赖。
- SW install 不调用 skipWaiting；用户主动启用，controllerchange 只提示、不刷新。刷新前再检查持久待传队列、存储警告、同步状态，并确认草稿。
- 专用 worker 行为测试 4 项通过，覆盖安装失败、缓存白名单、请求绕过、网络导航/回退、主动激活和仅清理自身旧缓存。
- `npm test` 45/45 通过；`npm run lint` 通过；`npm run build` 通过（Next.js 16.5.1，含 TypeScript）。
- 尚未完成浏览器验收；API 回归和生产预览启动中。浏览器自带 Playwright 默认二进制缺失，正在检查可用的独立 Chrome/浏览器二进制。
