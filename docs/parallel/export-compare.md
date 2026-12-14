# 词舟 0.12.0 窗口 B · export-compare

2026-12-14（洛杉矶）。各阶段按时间追加，最新状态见末节。本窗口独立执行，聊天 `01a2740f-8382-72b0-b3a1-2e77e615db9e`。

- 工作树 `/Users/lanmao/.codex/worktrees/export-compare/lexi-study` 已挂接本聊天。分支 `codex/export-compare`，验收基线 `f858dcf5ae3f665b6edb8875230f775bf84041fb`。完整要求见 `/Users/lanmao/.codex/worktrees/integration-v0.11/lexi-study/docs/parallel/v0.12-prompts.md` 窗口 B。
- 临时根 `/tmp/lexi-export-compare.rVxlWT`，`LEXI_DATA_DIR=/tmp/lexi-export-compare.rVxlWT/database`，`LEXI_ISOLATED_PREVIEW=1`，`LEXI_APP_ORIGIN` 和 `LEXI_PWA_ORIGIN` 均用 `http://127.0.0.1:41992`。只用本机回环、虚构账号、独立依赖、构建和浏览器上下文。日志、截图与临时库留在根内，不入 Git。
- 仅在 `components/export-check/` 中扩展原检查页，新增 `lib/export-compare.ts`、`tests/export-compare.test.ts`、`tests/export-compare-browser.mjs`。另记本报告与本树 HANDOFF。保留单文件行为、旧测试、同步、协议、公共入口、版本、依赖与 SW。
- 验收要点为逐份原始校验、仅当前账号两份均通过时显示限定摘要、统一右减左、旧可选字段区分缺失。防止异步迟到、会话切换或离页后残留。无自动读取、上传、持久化、合并或写回，不能推断真伪、最新程度或可恢复性。
- 接手前确认旧聊天停写，复核附件、git worktree list --porcelain、git status -sb -uall、暂存与未暂存、git log -5 --oneline、临时根和进程归属，沿用本树与现场。勿覆盖在用构建。每约 10 次响应检查本地估计，80 次预警先保存 WIP，未确认压缩不假设重计。

## 1 · 开工（WIP）

已核读主树与参考树约定、0.11 验收及本轮提示词。初始附件为空，近期仅本聊天对应此任务，无已有分支、记录、工作树或临时根。按指定基线建树，分支与 HEAD 核对通过，暂存和工作区为空，无合并中状态。参考树 6f804a7 仅比基线多文档。主树 main 4695265 的两份已改 CSV 和未跟踪 integration-browser.mjs 的 SHA-256 与 [0.11 记录](integration.md#v011-final) 相同，未复制或暂存。原监听 3000、41932、41945、41961、41965、41985 保留。41992 空闲，尚未启动本任务服务。开工轮数本地估计 1 次。

下一步离线安装，阅读已安装 Next 指南、原检查逻辑和浏览器用例，再分阶段实现、单测和验证界面。通用检查及四套浏览器验收均待执行。只用模拟 AI，不操作正式库或主站，无正式数据变更或备份。

## 2 · 双文件摘要与单元验证（界面 WIP）

初始化 4c8c66a。执行 npm ci --offline --no-audit --no-fund 安装 357 包，有原 ESLint peer 警告，清单与锁文件未变。已读 Next 16.5.1 的 use-client、preserving-ui-state 和 CSS Modules 指南、导出协议、原检查器、离线访问标记和浏览器测试。应用已打开 cacheComponents，须在 Activity 隐藏及 pagehide 时废弃读取。

新增 lib/export-compare.ts 与 tests/export-compare.test.ts。接收当前账号会话内原检查器的结果。两侧都匹配且无计数警告才返回限定字段。单文件仍可看原警告。计划和拼写按字段存在性显示，关闭也算提供。日期为非空活动日，历史及待巩固含归档。时间差取 UTC 毫秒，导出时已到期会随时点变化，不列入对照。没有生成文件优劣结论。

logs/logic.log 首轮 17/18，夹具时差期望多算 1 小时。改为 1 天 1 小时 2 分 3.004 秒即 90123004 毫秒后 logs/logic2.log 两组共 18/18（新增 7），专项 ESLint 通过。全新目录直接运行 tsc 缺 PageProps、LayoutProps，见 logs/logic-tsc.log。next typegen 后 tsc --noEmit 通过，未改公共类型。轮数最近本地估计 12 次。本阶段未启动服务，下一步接入界面，再执行浏览器与完整回归。

## 3 · 本机选择与展示（浏览器 WIP）

逻辑提交 004335e。沿用检查页和账号访问判断，在 components/export-check/export-checker.tsx 增加默认单份与主动双份切换。选择器不保留文件名，大小先验，再对字节运行原检查器。按侧废弃旧请求，重选或取消该侧即撤下结果，切换方式或清除时废弃全部请求。离页、换号、访问标记失效或确认过期时回到未检查状态。左右均通过后才允许交换左右，直接交换内存内的检查结果。

comparison.tsx 与 export-check.module.css 使用独立的数量表和字段表，列出 UTC 时间、右减左的时差和计数。状态、错误与控件按侧标明。组件 ESLint、生产构建 52/52、tsc --noEmit 通过，记录在 logs/ui-*，构建 ID fgiIZc0rfU4ngYWIdq1Rk。轮数本地估计 19 次。尚未启动服务，下一步 41992 临时库实测双文件及回归。

## 4 · Chrome 专项与原流程复查（通用复验 WIP）

应用提交 `660a1600de8984fa22ba9419c3ab8f92e617be25`。在本任务树启动并核验首轮 127.0.0.1:41992，实际打开临时根的 database/lexi.sqlite。原 export-check、offline-export、integration-v011 串行通过，日志见 logs/smoke-*。新增 tests/export-compare-browser.mjs，用独立上下文实际注册、下载、设置计划、加入职场词书、答错、开启拼写记录、归档、再次下载。检查每份完整进度和修订号与服务端一致。初始 0、学习后 5。左右互换取负，相同文件取零，先选任一侧均可。缺字段、原始坏数据、计数冲突、读取异常、超限未读、双侧竞态、取消和切换检查方式均已验证。

- logs/try1-export-compare.log 注册超时，虚构用户名取 UUID 前 9 位误含连字符，改取前 8 位。try2 在两侧同时读取时以相同文本定位命中两处，改按左右状态的无障碍名称定位。try3 全流程通过。首批手机长截图被固定底栏遮住局部内容，改为真实视口顶部、滚动后截图与另加高的结果区裁图。try4 全流程通过，证据在 try4/compare 及 logs/try4-*。专项 ESLint 通过。
- 实测 320×680、390×844、1280×1040、键盘和 Chrome 模拟触控，目标高度至少 44px，无横向溢出。Next 离页与后退、读取期间返回、模拟 pagehide、跨标签登出换号、实际撤销会话、迟到读取均未见摘要残留。旧字段样本由真实文件删除可选字段后模拟。两份同账号与另一账号共三次用户发起的下载，无额外导出请求。
- 保存与比对完整服务端进度摘要、修订号、本地和会话存储、Cookie、IndexedDB、缓存键和待传队列，未记录原文。对照期间无写请求，允许原有账号状态 GET。控制台及请求无文件标记、无页面异常或 5xx。离线在另一标签真实答题生成一条待传，检查期间队列及完整进度不变，重连后 5→6。完全断网时无法即时得知远端撤销。
- 核实后用原终端停止首轮进程，41992 已释放。最近轮数本地估计 33 次。下一步从本阶段提交单独导出无人使用的副本，离线安装，执行全部通用命令、专项及四套 Chrome，复查哈希、记录最终进程和边界。
