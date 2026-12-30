# 词舟 0.13.0 · 窗口 D · queue-observer

**本机验收已完成，停止开发写入，等待协调窗口独立审阅。** 见[最终交付](#queue-final)及[使用说明与复验步骤](../queue-observer.md)。以下保留历史检查点。

## 2026-12-14 洛杉矶 · 开工 WIP

- 聊天 `01a27541-8231-7f53-a0d4-3b8e2c15fbbd`。仅本窗口，目标为离线准备区主动展开的当前账号待同步操作分类。参考 /Users/lanmao/.codex/worktrees/integration-v0.12/lexi-study/docs/parallel/v0.13-prompts.md 的窗口 D。
- 全新工作树 `/Users/lanmao/.codex/worktrees/queue-observer/lexi-study` 已挂接。分支 `codex/queue-observer`，初始 HEAD 与验收基线均为 `fc1a4f97e0a3a66d369a71d769f63f03d7c88787`。已查附件、聊天、工作树、索引、历史与服务。无同任务旧现场，无合并。参考树 HEAD d30f61c，主树 main 4695265 暂存为空。两份 CSV 和未跟踪测试只读核对，哈希见临时根 main.sha。
- 临时根 `/tmp/lexi-queue-observer.dDnMpu`，LEXI_DATA_DIR 使用根下 database，LEXI_APP_ORIGIN 与 LEXI_PWA_ORIGIN 同为 http://127.0.0.1:42034，LEXI_ISOLATED_PREVIEW=1。端口空闲，未启任务服务。保留所有既有服务和工作树。不访问正式库，不迁移或备份真实数据。
- 仅可写本报告、HANDOFF.md、components/offline-books.tsx 及其 CSS Module、components/queue-observer/、lib/queue-observer.ts、docs/queue-observer.md 和同名专项单测、浏览器脚本。保留外壳、SW、协议、版本、原测试和公共入口。风险为账号变化、回执竞态、坏键与把未知误判为空，检查必须零副作用。
- 当前仅初始化报告与交接。下一步独立离线安装并核读 Next 指南、原摘要与队列，再分阶段验证规则、界面与浏览器。通用九项、专项和七套 Chrome 均待验。只用模拟 AI，浏览器在独占归档验证，新旧外壳来源分别核实。中断时先确认本聊天停写，查本树 git status -sb -uall、git log、索引及本根 logs，核实进程和端口再复用，保留原 WIP。compact-before-limit 开工本地估计 2 次，阈值 80。

## 分类逻辑 · WIP

5ec8bf1 后本树 npm ci --offline --no-audit --no-fund 成功，357 包，原 ESLint peer 警告保留。已核读已装 Next 的客户端边界、use client 和 CSS Modules、原准备区、设备检查、同步、外壳、验证规则及浏览器断言。原摘要已经按当前账号读取队列中的类型来统计答案，沿用该次读取。按 8 个存储类型分别计数，操作时间、类型、键与编号、字段存在性异常整组隐藏，不探入正文，无法据此验证内容真伪。计划要求内存总量与持久键数相等，回执未定时隐藏明细。

新增 lib/queue-observer.ts、tests/queue-observer.test.ts。node --experimental-default-type=module --experimental-strip-types --test tests/queue-observer.test.ts 通过 7/7（logs/logic），next typegen 后 tsc --noEmit、两文件 ESLint 通过。初查 public/offline-store.d.ts 不存在，实际 JS 由 allowJs 覆盖，按已存在的 sync-types.ts 核对。下一步接线并实测，尚未启动服务。本地估计 10 次时未预警。

## 明细接入 · WIP

a9a7fc1 后在原准备区统计操作，复用原有账号、存储警告和副本校验。校验待传键集合以识别同数量的换键。仅组件内保留键以便比对，明细组件只拿固定分类文案、数字和状态。展开与收起不启动设备检查。账号不明、权限或数据异常、内存与磁盘计数不符时隐藏数字。网络恢复期间其他标签可能先发起补传，本页同步中或仍有待传且不能确认已断网时，明细保守显示未知。设备检查仍可显示当下实际在盘、数量一致的队列总数。

首次 tsc 提示短路表达式带入可空类型，改用布尔判定，复查 tsc、文件 ESLint 和独立树生产构建 52/52 通过。将原 Object.keys 枚举改为只取键名并在缺键时退出，再次通过上述检查，见 logs/ui-*。未启服务。下一步从本次提交归档，在 42034 做浏览器专项和原回归，保留日志。

## 2026-12-14 洛杉矶 · 接替 D，浏览器脚本未完成

原聊天因上游中断已结束。接手聊天 `01a2755f-39e8-7d31-8bae-ff229feb2dcf` 重新挂接同一工作树。分支、基线、临时根、端口不变。HEAD 95a26a9e112d0c0fdce4562da17922b107300a34，无合并、无暂存或已跟踪改动，仅未跟踪 tests/queue-observer-browser.mjs。原 189 行已核读，node --check 通过，只有辅助函数，禁止当作已跑过的专项。按 WIP 保存现场。原树依赖和 probe/site 归档构建均在，probe/revision 对应 95a26a9，old9/public 与两组外壳哈希保留。42034 空闲，未见本任务遗留写进程，临时 database 为空。主目录三项与 main.sha 一致。接手开工本地估计 3 次，未见压缩完成标记。

下一步补全浏览器流程并验证，发现问题在授权范围内修正，补说明文档。以准确提交重新归档，执行通用九项、专项和七套 Chrome，逐套核验外壳。保持原服务和正式库不变。

## 浏览器第一阶段 · WIP

接手保存点 6b0f9a5。比对 old9/public 四文件与指定 e51d8eb583ccb77ba6390f00889b4b0f1a35e996 一致。原 95a26a9 独占 probe/site、原临时库和双 origin 在 42034 验证，Chrome 159.0.8154.59 结果见 probe/probe1。游客键盘、收起、已登录空队列、另一标签在真实离线页答题并刷新续到第二题、另加 8 条合成操作后 9 条 8 类、横屏收起共 6 次通过。各次前后对照进度、修订、存储、缓存、队列与位置，期间未见外发、写入或明细另读正文。320、390、844 横屏、1280 及 24px 根字号，首批截图已抽查。当前及旧版外壳前后各 4 文件一致，子服务已停。首次专项 lint 提示 until 未用，已用于等待控制器，去除收起时的空截图，下轮一并复跑。

下一步延迟回执、原位置和去重、拒读和损坏、跨标签锁定及换号。新增浏览器脚本仍未完整验收。

## 回执与去重 · WIP

210c0e0 后 probe/probe2 在原归档通过，7 个审计区间无新增请求或禁止的调用，窗口前后状态一致。双标签恢复网络，实际服务器已入账但暂扣客户端回执时，明细从 9 条 8 类变为未知，磁盘仍为 9 条，修订 0→9。放行后归零。两次重复联网只观察到一次批次提交，测试端另行重放同一批次，服务端完整进度及修订与第一次入账后相同，原题计一次，断网刷新续到第二题。严格检查文字区域边界，加入权限与空间检查监测。文件 ESLint 通过。外壳前后比对通过，42034 已停。接手本地估计 18 次。下一步验证坏键、权限和跨账号隔离。

## 存储异常 · WIP

62a2668 后 probe/probe3 共 15 个审计区间通过，包括破损 JSON、未知类型、记录与键不一致、无效键、同数量静默换键、恢复、摘要计数与内存不一致、拒绝读取。异常时均隐藏数字，恢复后逐项核对存储与原位置相同。文件 ESLint、外壳哈希通过，42034 已停。接续双账号与跨标签锁定。

## 双账号、锁定与迟到回执 · 待独立回归

d2e5a69 后 probe/probe4 通过 19 个区间，含同账号另一标签锁定、真实临时会话失效、旧账号提交后延迟回执、同上下文另一标签切换账号。新账号区域默认收起，旧回执到达后只显示新账号 0 条，旧队列与位置字节不变。另一账号坏键使旧队列出现多条时，监测当前页在刷新摘要、接收存储事件和展开时读取旧账号内容的次数为零。probe/probe5 进一步用真实界面切词书，和实际答题共 2 类，再由合成夹具补齐另 6 类共 9 条。对照换号前后第二账号的完整进度与修订。20 个检查区间均无新增请求或禁止的调用，结果同前。已停止 42034，外壳新旧两组校验均通过。下步以当前功能与测试提交全新归档并跑通用和浏览器七套，补齐使用说明和复验文档。

## 功能及测试提交的独立通用验收

从 ef63ae2f04c07c528c4e11f23f18844215e4d772 用 git archive 新建 accept/site，日志 accept/{revision,results,*.log}。Node 22.24.0、npm 10.9.9，npm ci --offline --no-audit --no-fund 完成，保留原 ESLint peer 警告。npm test 221/221（0 跳过，内含新增 7 项），独立专项 7/7、npm run lint、npm run build 52/52（NA-xz0dkDyjIpUk_F5OSm）、node node_modules/typescript/bin/tsc --noEmit、npm run test:api（回环 62327，仅临时库及其备份）、npm run test:wordbooks、test:content、test:quality、test:ai 通过。AI HTTP 仅本地注入，真实调用零。提交测试前 diff 检查曾提示报告末尾空行，已去除复核。无端口占用。接手本地估计 33 次。下一步仅在 accept/site 跑 7 套 Chrome，保留截图、逐步日志和每套前后外壳证据。

## 独立浏览器回归 · 初次完整通过

ef63ae2 的 accept/site 独占回环服务 42034 直接子进程 6711，按序运行 device-readiness、mobile-offline、offline-study、offline-export、integration-v012、pwa、queue-observer，全 7 套通过。每套启动前和结束后均在 site 与 old9/public 核对 sw.js、offline.html、offline-store.js、offline-study.js，112/112 一致。PWA 实测 legacyShell true。日志 accept/browser/{results,*.log}，截图在同名目录及 accept/site/data/pwa-test，55 个文件校验见 accept/screens.sha。新专项 20 个检查区间全部通过。子服务已停，确认 42034 无监听。仅本机桌面 Chrome 与模拟手机。抽查截图时发现提示中“当前账号在本机的队列为空”可能在有记录时被读成状态断言。接下来将说明改为显式条件句，随后按最终功能提交重新独立复验。

## 明确空队列与未知的含义 · 待新归档复跑

将“即使本机队列为空”写成条件句，提示同一个词的多次操作分开计数。等待回执时，离线准备区的概览和明细均隐藏待传数字。原“检查这台设备”仍可显示核对一致的在盘数量，不用它推断服务器确认。调整明细网格，大字号长标签可换行，数字保留在右侧。新增概览回执断言和数字对齐检查。文件 lint 与 tsc 通过，未改已存在的测试。接手本地估计 40 次。新提交后在 final/site 全新归档复跑通用、专项和七套浏览器。

<a id="queue-final"></a>

## 2026-12-14 洛杉矶 · 最终交付

**窗口 D 本机验收通过，已停止开发写入，待总协调窗口独立复验。** 当前分支 `codex/queue-observer`，原工作树 `/Users/lanmao/.codex/worktrees/queue-observer/lexi-study`。固定基线 `fc1a4f97e0a3a66d369a71d769f63f03d7c88787`，最终功能与测试 `d740a699fd16a7a246ebf8f8dc1167c99b9c36ea`。随后仅补本文、HANDOFF.md 和 docs/queue-observer.md。交付提交用 `git rev-parse codex/queue-observer` 或 `git log -1 --format=%H --grep='close isolated acceptance and hand off to coordination'` 核对。接替聊天 `01a2755f-39e8-7d31-8bae-ff229feb2dcf`，旧聊天见开工记录。

### 功能与边界

- 入口在「我的词书 → 离线学习 → 待同步明细」，默认收起。修改 components/offline-books.tsx、同名 CSS Module，新增 components/queue-observer/queue-details.tsx、lib/queue-observer.ts 和两份同名专项测试。八种实际操作按类型统计，面板只展示匿名计数和建议，已知值与未知分开。等待回执时概览和明细隐藏原计数，原设备检查保留可核对的本机在盘数量。详见[使用说明与复验步骤](../queue-observer.md)。
- 明细复用已有摘要，打开时只核对账号与键名。未触碰账号、同步、存储协议、SW、公开离线文件、原测试、共享入口、版本号或依赖。当前账号有待传但浏览器没有明确报告离线时保守显示未知，避免其他页先行补传造成误读。只校验记录头与必要字段存在性，不读正文判断有效性。同一文档静默覆盖同键值且无任何事件时须等待原摘要刷新。原自动同步独立运行，队列为空不代表云端完整。
- 本机 Chrome 159.0.8154.59，移动尺寸和触控为模拟，尚未在手机实机或 Safari 验证。无真实 AI、正式数据库访问、迁移、正式备份、主站切换、合 main、推送或发布。未删除或归档工作树。

### 最终证据

- 复用 `/tmp/lexi-queue-observer.dDnMpu`。以下均为该根的相对路径。final/site 从 d740a69 全新归档安装构建，已逐一核对该提交相对基线的 8 份改动文件与归档内容。Node 22.24.0、npm 10.9.9、Next 16.5.1，构建 ID KJKQLg-JhKbtrjI-t6CyO。独立数据库目录 database。仅在本机临时保存，可能被系统回收。
- final/revision、final/results 及 final/*.log 记录 npm ci、通用 9 项与独立专项。npm test **221/221**，失败和跳过均为 0，新增 7 项也单独复跑 **7/7**。lint、build **52/52**、tsc --noEmit、test:api（临时 65437）、test:wordbooks、test:content、test:quality 和 test:ai 通过。未变更已有的 npm peer 警告。只有 API 脚本的临时数据库备份，AI 只使用本地注入。
- final/browser/results 记录回环 42034 的独占服务和各套起止哈希。device-readiness、mobile-offline、offline-study、offline-export、integration-v012、pwa、queue-observer 串行 **7/7** 通过。old9/public 取自 `e51d8eb583ccb77ba6390f00889b4b0f1a35e996` 的 git archive，和该提交四份公开文件逐字节一致。PWA 日志确认 legacyShell true。每套前后 site 与 old9 两组四文件哈希共 **112/112** 一致。截图在 final/browser 各套同名目录和 final/site/data/pwa-test，final/screens.sha 校验 **55/55**，其中明细专项 11 张。抽查 mixed-390、large-320、delayed 等画面，24px 字号下长标签换行、数字留在右侧。测试覆盖 320、390、1280px、844×390 横屏、键盘与触控。
- final/browser/queue-observer.log 中 **20/20** 个展开或收起区间均无额外请求、禁止的读取与写操作、导航、下载或更新，完整本机存储、缓存、队列、练习位置及服务端进度与修订前后一致。双标签断网答题与切书实际产生两种记录，再用 7 条合成操作覆盖其他 6 类，合计 9 条 8 类。服务器已入账但回执暂扣时显示未知，放行后归零。两次重复联网共一次原批次提交，另行重放相同批次，修订仍为 9，原题计一次，断网刷新从第二题继续。
- 拒读、坏键、坏 JSON、未知类型、编号不符、同数量换键、计数冲突、跨页锁定、真实过期和双账号换号均已验证。换号后才放行旧回执，新账号进度与修订未变，旧队列和位置保留，模拟其他账号坏键时未读取其内容。
- 已核对并结束本次直接启动的服务（最终 PID 7881），42034 无监听，无本任务遗留测试。主树 main 4695265 的三项原文件 SHA-256 与 main.sha 一致，主树索引为空。接手本地估计 46 次时未触及预警。下一步由总协调在四个窗口停写后固定交付提交，另行归档、复验与审查决定是否纳入 0.13.0。合并时保留双方交接。
