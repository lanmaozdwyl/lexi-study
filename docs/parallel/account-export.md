# account-export · 当前账号学习数据导出

## 任务与现场

- 2026-12-13（America/Los_Angeles）已完成，待协调窗口集成。最终浏览器下载和临时库内容比对通过。
- 聊天 `01a26e5b-ae22-7980-aeb3-91283d7bdc33`，已挂接 `/Users/lanmao/.codex/worktrees/account-export/lexi-study`。
- 分支 `codex/account-export`，来自 `main` 已提交基线 `e40dab080811ae91fad8b0fefae8405fab900bda`。用 `git log -3 --oneline` 查最近保存点，`git status -sb -uall` 查未提交文件。
- 目标为登录后下载有格式版本和 UTC 导出时间的 JSON 个人副本。服务器仅按现有会话读取本人的完整学习进度和自定义词书，排除凭证。页面需先确认在线、会话有效、同步成功且无待传操作。暂不支持导入或恢复。
- 仅改导出 API、`components/account-page.tsx`、必要的账号样式、专项测试、本记录和本分支 `HANDOFF.md`。不改同步协议、引擎、数据库结构、PWA、依赖、版本或主文档，不合并、推送、发布或删除 worktree。

## 1. 初始化

- 读主仓库六份指定说明。聊天附件为空，`git worktree list --porcelain`、`git branch -avv --no-abbrev`、各 worktree 报告路径和 `git log --all -- docs/parallel/account-export.md` 未发现本任务。以 `git worktree add -b codex/account-export /Users/lanmao/.codex/worktrees/account-export/lexi-study e40dab080811ae91fad8b0fefae8405fab900bda` 创建并核对 HEAD，初始工作区和暂存区干净。
- 主目录 `git status -sb -uall`、`git diff --cached --name-status`、`git diff --name-status` 和 `git ls-files --others --exclude-standard` 显示暂存区空，两份词书 CSV 有未暂存修改，`tests/integration-browser.mjs` 未跟踪。原样保留。只读核对 3000 有监听，未操作该服务或主项目数据。
- 本阶段只建本记录并更新交接。开工时 `python3 /Users/lanmao/.codex/skills/compact-before-limit/scripts/check_turns.py` 本地估计约 3 次。尚无任务服务、临时数据或需要恢复的忽略文件，未做生产数据变更或备份。

## 2. 下载 API 和临时库测试

- 初始化提交为 `a210ffb`。在 worktree 执行 `npm ci --offline --no-audit --no-fund`，安装 357 个包，出现已有 ESLint 插件 peer 版本警告。已读安装的 Next 16.5.1 Route Handlers、cookies、connection、Server and Client Components、use client 指南。依赖、锁文件、版本和全局配置无改动。
- `app/api/account/export/route.ts` 的 `GET /api/account/export` 经 `requireAccount()` 验证 Cookie，忽略请求中的账号参数。以 `readServerProgress` 读取同一份进度和修订号。文件顶层固定为 `schemaVersion: 1`、UTC ISO 8601 `exportedAt`、`account`（只取 id、username、displayName）、`revision`、`progress`。原样保留规范化进度 v2 及可选的 customBooks 和 bookMetadata，含归档版本、词条和排期。无原始操作日志、认证字段、配置、草稿或本地体验缓存。UTF-8 缩进 JSON，附件名含时间，响应带 private、no-store 和 nosniff。失败走原有 JSON 错误处理。
- `scripts/verify-api.mts` 新增导出专项断言。匿名及退出后 401，携带另一账号查询参数仍只读本人，另一账号为空，当前副本与服务端完整进度及两个版本的词书一致。检查 UTC 时间范围、确切字段、凭证排除和下载头。
- 曾遇页面不可达 loading 类型分支、预渲染 Cookie 中断日志。移除不可达条件，最终在 try 外使用 `await connection()` 后才进入鉴权和 SQLite。初次构建生成了本隔离 worktree 下被忽略的 `data/`，与主仓库无关。后续构建显式设 `LEXI_DATA_DIR=/tmp/lexi-account-export.B08Dhn/build`。执行 `npm run build`、`npm run test:api`、`npm run lint` 和 `git diff --check` 通过，动态路由、类型检查及 33 项页面生成成功，无预渲染报错。API 最近一轮使用 127.0.0.1:59867 和 `$TMPDIR/lexi-api-test-ghyUAC`，临时服务已停止，测试库及其测试备份由脚本清理。
- 本保存点只提交接口、API 测试与两份记录。账号页、样式、客户端测试和账号同步辅助函数初版留待下一阶段。初版曾因测试简繁体正则和模拟失败设置晚于立即入队而失败，调整后 `npm test` 66/66 通过。独立应用内浏览器使用临时账号在 127.0.0.1:3471 点击并看到下载提示，服务已经停止，目录 `/tmp/lexi-account-export.B08Dhn/`。尚未独立打开下载文件，也未浏览器断网实测。
- **范围说明**　现有 `refreshAndSync()` 内部捕获失败且返回 void。React 事件中的旧状态无法确认最新队列，组件也无法访问仅在内存中的操作。初版曾先修改 `lib/account-sync.ts` 再补记原因，未按要求先记录。下一阶段仅在此处提供账号导出专用的即时校验，复用现有私有队列和同步状态，不复制本地存储实现、不修改同步协议、登录或其他操作的行为。核对同步完成和保存文件前的账号、联网状态、剩余操作及修订号，补测下载期间新增操作和切换账号。最近本地轮数估计 70 次，开工及中段分别约 3、8 次，中间漏检，未达到 80 次预警。

## 3. WIP 保存点，待最终浏览器验收

- 接口为 `1ac56fe`。`components/account-page.tsx` 在已登录区域展示副本说明和“导出学习数据”。`components/account-export.module.css` 仅作用于该区域。正在处理时禁止并发合并或退出，提示下载已发起，由浏览器管理实际保存。
- `lib/account-sync.ts` 的 `requestAccountExport` 在线时先执行 `refreshAndSync()`，从实时状态和实际队列确认 ready、账号一致、待传数为零。只在导出时严格检查存储可读性，其他调用沿用默认模式。导出 API 响应后再次核对在线状态、账号、队列和修订号。只序列化服务端返回的 JSON。离线、401、上传失败、读取队列失败和下载时新增操作会阻断并提示恢复方法。其他设备仍未上传的记录不在服务器副本中。
- `node --experimental-default-type=module --experimental-strip-types --test tests/account-export.test.ts` 1/1 和 `npm test` 66/66 通过。专项用真实客户端同步模块与模拟传输，验证失败时不请求副本、重试确认后仅同步一次、下载途中又有待传操作或账号变化、收到旧进度、断网或 401 均不返回可下载副本。最终 `npm run lint`、`npm run build`、`npm run test:api`、`git diff --check` 通过，测试服务 127.0.0.1:60426 和 `$TMPDIR/lexi-api-test-S4Fzz7` 已自动清理。
- 本地轮数最近估计 72 次。临近预警先存 WIP，下一步仅复核最终构建的浏览器下载，更新交接。浏览器预览用 `LEXI_DATA_DIR=/tmp/lexi-account-export.B08Dhn LEXI_APP_ORIGIN=http://127.0.0.1:3471 npm run start -- --hostname 127.0.0.1 --port 3471` 和本任务应用内浏览器。未在实机浏览器模拟断网。

## 4. 最终验收与交接

- WIP 提交 `1e407f7` 后未改动源码。最终在临时目录 `/tmp/lexi-account-export.B08Dhn/` 和 127.0.0.1:3471 用上述环境变量、`node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3471` 运行生产构建。用本任务独立应用内浏览器刷新账号页，确认个人副本及无自动恢复说明，点击导出并收到下载完成事件。用 Python json 和只读 sqlite3 核验 `~/Downloads/lexi-study-export-2026-12-13T08-17-17-947Z.json` 的字段、缩进、无凭证、文件名时间、进度和修订号，与临时测试库相符。网页测试使用空进度账号，含学习记录和自定义词书的场景由临时库 API 验证。退出后按钮数量为零。
- 本任务预览已停止，`lsof -nP -iTCP:3471 -sTCP:LISTEN` 无监听，3000 原 PID 44272 仍运行。无本任务长操作。保留测试下载、临时目录和本 worktree 的忽略文件 `node_modules/`、`.next/`、构建时生成的 `data/`，均不纳入 Git。无正式数据操作或正式备份。主目录只读复核，两份 CSV 和未跟踪浏览器脚本仍在，暂存区为空。
- 复验时在此 worktree 运行 `LEXI_DATA_DIR="$(mktemp -d /tmp/lexi-export-preview.XXXXXX)" LEXI_APP_ORIGIN=http://127.0.0.1:3471 npm run start -- --hostname 127.0.0.1 --port 3471`，用独立浏览器上下文和新临时账号访问 `http://127.0.0.1:3471/account`。使用不同端口时同步更换 origin。不要使用真实账号。
- 已检查 `git diff --check e40dab0 HEAD` 和暂存 diff。仅本地提交，不合并、不推送、不发布。收尾轮数本地记录估计约 77 次，已留 WIP 恢复点。没有执行压缩。当前客户端无 Max 切换入口，未改配置。
- 下一步交协调窗口检查与 offline-study 的同步兼容性、合并交接记录并回归。尚未做手机实机或真实浏览器断网、跨标签竞态复验，这些异常场景使用自动化模拟。没有自动导入和恢复功能。
