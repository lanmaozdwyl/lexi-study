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

## 5 · 2026-12-14 本机验收通过，待协调审阅

代码与测试固定在 `14f8de742be465dc2728c206b29db202e3dd4a45`，本次收尾只改两份交接文档。用 `git rev-parse codex/export-compare` 取得含报告的最终提交，`git log -5 --oneline` 核对保存点。以 git archive 导出该测试提交至 `/tmp/lexi-export-compare.rVxlWT/final`，独立依赖与构建，复核文件和工作树一致。Node 22.24.0、Next 16.5.1、Chrome 159.0.8154.59。对应日志均在临时根 logs/ 下。

|检查|独立副本结果|日志|
|---|---|---|
|npm ci --offline --no-audit --no-fund|成功，原 ESLint peer 警告仍在，未更改依赖|final-install.log|
|npm test、新增双文件专项单独复跑|196/196，无跳过，含专项 7/7，单独复跑 7/7|final-test.log、final-special.log|
|npm run lint、npm run build、node node_modules/typescript/bin/tsc --noEmit|均通过，生成 52/52 页|final-lint.log、final-build.log、final-tsc.log|
|npm run test:api、npm run test:ai|临时 API 回环 57275 验证通过，备份仅该脚本合成库。AI 仅本机注入响应，通过|final-api.log、final-ai.log|
|npm run test:wordbooks、npm run test:content、npm run test:quality|均通过。最终质量检查覆盖三册 150 词、300 个语境和 11 道待审候选|final-wordbooks.log、final-content.log、final-quality.log|
|export-check、offline-export、integration-v011、export-compare|在独立副本串行全部通过。原单份回归 9→10，0.11 联测 8→9。新增双份复验再次得到 0→5，待传期间保持 5，联网后 6。四套各对照四项公开外壳 SHA-256，16/16 一致|accept-*.log、accept-*.before、accept-*.verified|

浏览器用 `node --experimental-default-type=module --experimental-strip-types tests/<名称>-browser.mjs`，开头所列隔离参数，`LEXI_PWA_PLAYWRIGHT=/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright` 和 `LEXI_PWA_CHROME=/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`。新增脚本截图变量 LEXI_EXPORT_COMPARE_SHOTS 指向临时根 accept/compare，另两组 LEXI_EXPORT_CHECK_SHOTS、LEXI_INTEGRATION_SHOTS 指向 accept/single、accept/integration。共 23 张，双文件 11 张均已核对哈希，见 logs/compare-shots.sha256。优先看 pair-1280-result.png、pair-390-scrolled.png、pair-320-result.png 和 mismatch-390.png。只做 Chrome 模拟尺寸、触控和文件选择，未验真实手机、Safari、操作系统原生选择器或真实浏览器跨文档缓存恢复。

### 预览与接手

- 留用上述独立副本供本机试用，工作树不承载服务。[账号页](http://127.0.0.1:41992/account) 和 [检查页](http://127.0.0.1:41992/account/check-export) 均已复核 HTTP 200。创建临时账号，在学习前后各导出一次。选择“对照两份文件”，左侧选学习前，右侧选学习后。交换左右可核对差值方向。缺少可选字段显示“未提供”。本功能不能判断真伪、远端最新状态或恢复能力。
- 收尾时预览 PID 56795，已核对 cwd 为临时根的 final，仅监听 127.0.0.1:41992，构建 ID `9PidyJLjWM9bckZbP-1Oh`，数据库 `/tmp/lexi-export-compare.rVxlWT/database/lexi.sqlite`，日志 logs/server-final.log。测试及首次服务已结束。切勿按历史 PID 停服务或原地重建。在确认进程已停、端口空闲、目录、库及构建仍存在后，按首节环境在 final 中执行 `NODE_ENV=production node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 41992`。临时文件可能被系统回收，严禁回落到正式数据。
- 复核基线差异仅含本任务六个实现与测试文件、报告和 HANDOFF。原公共入口、服务端、单份检查器 lib/export-check.ts、同步、协议、原测试、依赖、版本和公开资源无差异。主树原三项 SHA-256 复核一致，暂存为空。保留 3000、41932、41945、41961、41965、41985 和其他窗口服务。未动正式库、主站、main 或远端，未发布。本轮轮数收尾前本地估计 41 次，网关实际计数未知。
- **本窗口交付后停止开发写入。** 总协调可固定最终分支头，从基线复核完整 diff，另建独立副本重跑，统一处理公共入口、说明、版本与 HANDOFF 并列内容。代码和现场留在本机。
