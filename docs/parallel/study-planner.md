# 窗口 D · 学习计划、拼写记录与复习策略

**2026-12-13（洛杉矶）已收尾，停止开发写入，待协调窗口审阅集成。** 聊天 `01a26eed-dc3b-7491-90d3-8d3951f57896`。轮数本地记录估计开工为 1，约每 10 次复查，80 时先保存再按 [恢复约定](../RECOVERY.md) 处理。

- 本聊天初始无附件，原无同名分支或目录。从 0.8.0 固定基线 `eb807bfc03f4e55b628eebdfedbae180add282a8` 新建并挂接 `/Users/lanmao/.codex/worktrees/study-planner/lexi-study`，分支 `codex/study-planner`，核实 HEAD、工作区和暂存区干净。参考目录 study-framework 的 ddeda05 仅供读取提示词，41932 原进程保留。主目录 e40dab0 的两份 CSV 和 tests/integration-browser.mjs 保留，未暂存。
- 临时根 `/tmp/lexi-study-planner.W3wuqY`，LEXI_DATA_DIR 为其 database 子目录，LEXI_APP_ORIGIN 和 LEXI_PWA_ORIGIN 均为 http://127.0.0.1:41944，开工时端口空闲，尚无本任务服务或测试。只用本目录构建、独立浏览器上下文、临时账号和库。无正式数据变更、迁移或备份。版本、依赖、全局样式、README、PLAN、主导航留给协调窗口。
- 接替先确认旧窗口停止写入，核对附件、git worktree list --porcelain、git status -sb -uall、git log -8 --oneline、git diff、git diff --cached、端口、临时目录和交接。复用本分支和目录，保留未提交文件，不合 main、不推送、不发布。

## 事先划定的公共改动

- 计划设置与拼写结果须通过本地恢复、服务端校验和正常导出。仅在 lib/study-engine.ts 等进度类型及标准化路径接入可选 studyPlan 和 spelling，在 lib/study-progress.ts、sync-types.ts、sync-engine.ts 及必要的 account-sync.ts / server/validation.ts 中增加 study-plan、spelling-attempt 的入队、合并和校验。沿用原账号、操作 ID、重传和权限。若数据库或导出已有通用逻辑直接复用，仅在必要时接入新的白名单字段。无表结构变更，不接触 B 的收藏与自评。
- 首页预测、结果页与实际学习队列需共用同一套组题规则。限于 dashboard、study-room、study-insights、recall-practice 相关入口与新模块、局部样式及专项测试。拼写原文仅作当场核对。
- 初始化仅本报告和 HANDOFF，未验收功能。下一步安装锁定依赖、查 Next 指南，再逐段完成学习计划、优先调度、可选拼写、同步和浏览器回归。

## 一、个人计划

- 初始化 9956f9b 之后执行 npm ci，沿用锁文件，出现基线 ESLint peer 警告，安装完成。已读本地 Next 16.5.1 的客户端边界、use client、CSS Modules 指南。新增 lib/study-planner.ts、components/study-plan.tsx 与局部样式、tests/study-planner.test.ts。接入 dashboard、study-room、study-stats 及前述计划相关公共文件。数据库文件只接入已有事务分支，导出直接使用 readServerProgress，无须改路由。
- 每日目标沿用 dailyGoal（1–100，默认 6）。可选 studyPlan 含 newLimit（0–100）、reviewLimit（1–100）、order（review-first / new-first）、updatedAt。两项上限 null 表示不限。恢复默认保留时间戳，旧设备迟到不恢复旧设置。study-plan 只在改变目标或重置时携带 dailyGoal，沿用原 goal_at。手动合并填补缺失计划，已有计划优先。
- 今日按设备自然日和 activity 中首次出现的词条 ID 扣新词额度。旧 v1 无日期只能从首次可靠活动起算。重复练习和归档不返还额度。额外加练仍一次最多 5 个，受新词额度限制，直接单词点练仍可用，首次作答消耗额度。混合轮次最多 dailyGoal 道，达到目标后可继续复习。单书和跨书复习不限轮数。首页、日历区分全部已到期、本轮、稍后到期。
- 首次直接 tsc 缺少 LayoutProps，执行 next typegen 生成本工作树的路由类型后 tsc --noEmit 通过。npm test 90/90（新增 4 项），npm run lint 通过。尚未做生产 API 或浏览器检查。端口未启动，轮数本地估计最近 14。下一步验证可解释的复习排序。

## 二、复习优先策略

- 在 eba8086 之后只改 lib/study-planner.ts、components/study-plan.tsx 与样式和 tests/study-planner.test.ts。studyPlan.strategy 默认 due，按原到期顺序。可选 priority，先排除未到期、归档和范围外的词，按逾期分钟数加错题 60 分、练过 1–2 次加 15 分降序，同分较早到期的优先，再保留原书序。排序完成才截取当轮容量。首页可比较两套跨书队列。
- 固定样例见专项。每轮 2 题，allocate 逾期 180 分钟已练 6 次，resilient 35 分钟已练 4 次，glimpse 25 分钟已练 2 次，deliberate 10 分钟已练 4 次且答错。原顺序先出 allocate、resilient。重点分依次为 180、35、40、70，先出 allocate、deliberate，下一位是 glimpse。尚差 1 分钟到期的错词 retain 不入队。按分钟而非取整值比较，页面只显示整数部分。
- 加分最多 75，仅提供有限的错词和少练词优先权，不能证明记忆保持率提升。没有 FSRS、后台批量改排或学习历史写回。沿用 applyAnswer，包括错后 10 分钟、答对 1/3/7/14/30 天、已排正确词提前答对不推迟，以及原错题立即纠正转入次日的规则。
- 计划、学习引擎和日历专项 24/24，tsc 与相关 ESLint 通过。本地记录估计 19。未启服务，下一步接入独立拼写。

## 三、可选拼写记录

- 从 eb80a59 继续。新增 lib/spelling-progress.ts、components/spelling-records.tsx 与局部样式、spelling-switch.tsx 和 tests/spelling-progress.test.ts，接入 recall-practice、study-stats、进度及既有同步路径。开发中修正了一处导入行拼接错误，最终 tsc --noEmit、npm run lint、npm test 96/96 通过。尚未做正式构建与浏览器验收。
- 结果页的语境填空自测和 /stats#spelling 均能打开开关。默认关闭，关掉保留历史。每题首次核对后固定选择，首错即时记一次，反复检查不重复记错。只在内存里按 lib/recall.ts 规则判断输入。累计首答正确率为首轮首次拼对数除以首轮实际首次提交数。直接揭晓无提交，单独展示。提示后纠正不增加分母，重练单列。统计页可查看逐词计数和最近结果，重练最近未独立拼对的在用词，归档仅留历史。
- 可选 spelling 存 enabled、updatedAt、按 ID 索引的 words。每个词有 first 和 retry 两组 correct、wrong、corrected、shown、shownAfterWrong 计数，另存 lastAt、lastOutcome、lastRetry。spelling-attempt 分开传开关或结果类别、词条 ID 与重练标志，自动附现有操作元数据。选择题与活动历史不写入。服务端和标准化逐项重建，不保留额外原文。开关按时间戳，关闭前已产生的离线记录可补传。拼写属自主核对，服务端只校验类别和词条，不重判用户输入。
- 最近本地记录估计 26，无新服务。下一步专测同步、导出和断网。

## 四、同步与导出专项

- fac6f46 后新增 tests/study-planner-sync.test.ts。Node 运行 4/4、tsc 和专项 ESLint 通过。真实内存 SQLite、原验证器和事务，浏览器存储及网络用测试替身。覆盖两设备操作交错、老 preferences 与新目标时间戳、开关、错后纠正、重复 ID、账号与自定义词条隔离、归档前操作补传、无效范围和结果、合并、拒写、离线导出拦截、提交成功后丢响应再传。核对了 SQLite operations 只留白名单，导出副本、投影和数据库一致。未改导出路由。
- 游客主动合并按每词每类取较大计数，已有账号的开关优先。可防重复带入，两个空间同词同类独立练习可能低于两者之和。两台已登录设备的不同操作按原 ID 累加。预计与 B 在进度字段和 normalizeProgress、操作联合、允许列表、applyPending、mergeProgress、validateOperations、applyOperations 有相邻修改，集成保留双方分支和测试。
- 最近轮数本地估计 30。未启动本任务服务。下一步执行完整构建、临时 API 和浏览器实际交互、下载。

## 五、第一轮生产验证

- 361e088 上 npm test 100/100、lint、build（37/37）、独立 API（49726，已退出，临时库备份验证）、双书与本地模拟 AI 均通过。41944 的首次 study-framework-browser 回归因两个“开始今天的学习”入口重名中断。停止本任务进程 64656，调整卡片按钮文本和触摸高度后重建，待复跑。

- 重命名后原 study-framework-browser.mjs 完整通过。新脚本 tests/study-planner-browser.mjs 首次实测发现连续两次跨书复习指向同一 URL 时 Next 保留上一轮结果。改为同模式按钮显式重建本轮，单书仍有题时继续本书，显示全部积压。首页分开“按计划开始”和单独复习，手机面板保留保存按钮在可见区，待重建验证。

- 修复后 41944 临时生产构建通过，Chrome 159.0.8154.59 使用隔离上下文运行新脚本。游客只预置 3 个到期词，目标 2、新词上限 1、复习量 1 时，按到期顺序首题为 allocate，重点优先首题为 resilient，新词优先首题为 glimpse、第二题为 resilient。按保存结果逐次进入实际学习核对，连续跨书下一轮及默认恢复均通过。
- 两个独立上下文用同一临时账号登录，浏览器断网时连续拼错后纠正、揭晓、首答正确和两次重练产生 7 条操作（含开关）。联网前另一端进度未变，联网后核对服务端及真实下载 JSON，首答正确率 50%，无输入原文，原答题数据和排期逐项相等。退出再切另一账号无原计划和历史。设置、预览、填空和统计检查 320、390、1280px，截图在临时根 shots。已复跑 study-framework、offline-study、offline-export 三套原 Chrome 脚本并通过。未修改 SW。
- 服务 PID 65406（本任务，临时库），轮数本地估计 47。下一步最终检查窄屏和数据边界、复跑全部命令并停止任务服务。

## 六、容量与边界复核

- 9a91552 之后按 500 词上限构造同日选择和拼写记录，去掉词书正文的模拟进度为 300837 字节，超过既有请求限额 256000，单次游客合并可能阻塞后续操作。改动前明确范围：仅在 lib/account-sync.ts 的 queueLocalImport 对大快照拆出 spelling，用两个原 import 操作分开合并并验证。保持原服务上限、普通导入、账号隔离和其他字段逻辑不变。测试使用真实导入的 500 词。另将标准化的时间检查与客户端时钟分开，避免慢设备错误丢弃服务器的已同步数据。

- 超过 200000 字节且有拼写的游客快照，先合并原进度，再用仅带拼写的进度合并，复用既有 nextBatch 和授权。5 本各 100 词经 previewWordbook、makeImportedBook、真实客户端队列、模拟网络、验证器和内存 SQLite，所有请求在原限额内，500 个选择记录及 500 个拼写记录全保留。此改动处理新增拼写的体积，原本就超过 256000 字节的超长非拼写历史仍受基线限制。注册与导入边界校验未来时间，读取已接受的缓存不依赖慢设备本地时钟。
- 新词额度用完且本书无到期词时优先提示跨书可复习，避免引导换书继续无法组题。Chrome 验证零新词、其他书到期、统计页单词重练、关闭后保留历史和 320px 设置操作。最新脚本与第一轮不同，重练中保留一词未拼对，再切另一设备从统计页完成重练。
- 新专项 17/17、全套 103/103、lint、build 37/37、API（53674 已退出）、双书、模拟 AI 和新版 study-planner-browser 全部通过。临时 41944 已停。轮数本地估计 57。下一步从这次保存的代码和构建复制到无人使用的临时目录，复跑旧版浏览器脚本并核对 SW 恢复、主目录与交接。

## 七、最终验收与移交

2026-12-13 02:55（洛杉矶）核对。最后代码提交 `8313dd930b56caf097fcfc643006fb15611319b3`。之后仅整理本报告和 HANDOFF。保存点依次为 9956f9b 初始化、eba8086 个人计划、eb80a59 复习优先、fac6f46 拼写、361e088 同步回归、9a91552 浏览器与连续复习、8313dd9 大快照与跨书边界。完整文件清单用 `git diff --name-status eb807bf HEAD`，含新逻辑、局部组件和样式、公共文件的限定接入、三份单测与一份浏览器脚本。最终提交用 `git log -8 --oneline` 查看。

| 验证 | 最终结果 |
| --- | --- |
| `npm test` | 103/103 通过，含原 86 项和新增 17 项 |
| `npm run lint`、`npm run build` | 均通过，含 TypeScript 与 37/37 静态页面 |
| `npm run test:api` | 通过，53674 独立端口和临时库，含导出和临时备份，已退出 |
| `npm run test:wordbooks`、`npm run test:ai` | 均通过，原两册 100 词，AI 仅注入本地模拟响应 |
| 新专项 | `node --experimental-default-type=module --experimental-strip-types --test tests/study-planner*.test.ts tests/spelling-progress.test.ts` 17/17 |
| 生产浏览器 | 8313dd9 快照复制到临时根 recheck，复用本任务独立生产构建的副本和锁定依赖，Chrome 159.0.8154.59 顺序通过 study-framework、pwa、offline-study、offline-export、study-planner。每套后检查 SW 恢复。工作树与副本 public/sw.js 的 SHA-256 同为 d7b34286efbabd21664ecfba256648bbed6d31e2f357917b79b81d8013ddb55d |

### 复验和集成提示

- 复验使用 [0.7 独立临时服务方法](integration.md#复验方法)，换成新建的 /tmp/lexi-study-planner.XXXXXX 和空闲回环端口。按相同方式设置两个 ORIGIN、LEXI_DATA_DIR、LEXI_PWA_PLAYWRIGHT 和 LEXI_PWA_CHROME。在临时副本里运行上述五份 `node tests/<名称>-browser.mjs`，PWA 脚本会临时替换其副本里的 sw.js。新脚本可选 LEXI_PLANNER_SHOTS 指向截图目录。入口为 /app、/study、/stats#spelling 和 /account。
- 保留 B 与 D 的独立可选字段、操作白名单、词条校验、客户端投影、手动导入和 SQLite 事务分支。当前导出沿用 schemaVersion 1 内的 progress v2。集成时建议同一账号交错设置计划、收藏、自评、关开拼写与旧版答题，验证离线重复补传、旧版导入、全量导出和容量限制。D 未编写 B 的字段或操作，未对未合入分支声称验证完成。
- 限制按组题时的已知本地进度计算，开始后固定本轮。多端离线或已在进行的轮次不会被远程中止，汇合后按活动 ID 去重并重新计算下一轮。重练、直接点练和原独立离线词书练习均保留原入口。单词点练及独立离线练习不强制拦截新词。未验证实机、Safari、正式环境、长期记忆效果。游客并集和超长历史限制见第四、六节。版本、依赖、README、PLAN、全局样式和统一入口由协调窗口处理。
- 实测后确认 41944 无监听，主目录 3000、3847 及参考 41932 仍由原进程运行。临时根的 database、shots、final-*.log、recheck 留在本机，未纳入 Git，工作树中 node_modules 和 .next 可重建。主目录两册 CSV 与 tests/integration-browser.mjs 的 SHA-256 和开工一致，暂存区为空，参考目录干净。核对附件仍挂接本任务。无正式库变动、未做正式备份、无推送发布。收尾前轮数本地记录估计 61，未触发预警。
- **D 范围内无待开发项或运行中的测试，已明确收尾并停止写入。** 下一步由协调窗口独立审阅和复测，保留本地分支及目录。
