# 词舟项目交接

最后核对日期：2026-12-13，America/Los_Angeles。本文用于新对话接手；与 `AGENTS.md`、`README.md`、`PLAN.md` 一起阅读，再核对实际代码、Git 与运行状态。

## 产品方向与重要决定

- 项目目录：`/Users/lanmao/Documents/Codex/xingchi/lexi-study`；与同级 `论文解读/` 是独立项目。
- 暂定名：**词舟 / LEXI STUDY**，最新本机验收版本 `0.9.0`。
- 原始参考网站已从归档聊天恢复：**ClingWord**。用户最初提供 `https://clingword.com/home`；历史调查确认官网为 `https://www.clingword.com/`，学习应用为 `https://next.clingword.com/home`。2026-12-13 已重新查看这两个公开页面，功能取舍见 PLAN。
- 参考方向：学习仪表盘、词书选择、语境学习、错题复习、学习统计和 AI 翻译点评；总体阶段与验收见 `PLAN.md`。
- 原先讨论的路线：先做响应式网站/PWA，Mac mini 开发和内测，后续 Android 复用同一套 API。正式公网部署环境仍待确认，原建议为云服务器。
- 当前实际技术为 Next.js 16.5.1、React 19.3.1、TypeScript、SQLite（better-sqlite3），Node.js 需 22.6 或更新版本。原规划中的 PostgreSQL、完整 PWA 和 Android 均未实现。

## 最新工作与下一步

- **0.9.0 已在本机独立验收，协调窗口停止开发写入。** 复用 `/Users/lanmao/.codex/worktrees/integration-v0.9/lexi-study` 和 `codex/integration-v0.9`。基线 eb807bf，功能提交 5a6d060，文档收尾号用 `git log -1 --oneline` 核对。详见 [完整报告](docs/parallel/integration.md#v09-final)。
- C、A、B、D 按顺序独立复验后分别合入 6c6c97e、6a32d41、05a4109、646c49b。后续增加四功能交叉测试、三册与第二句、统一入口及本机预览隔离。130/130、lint、构建 49/49、临时 API、两份词库检查、模拟 AI、9 套 Chrome 与旧版临时库升级通过。没有操作正式库或正式备份，未合 main、推送或发布。
- [本机学习首页](http://127.0.0.1:41945/app) · [职场试读](http://127.0.0.1:41945/wordbooks/starter/workplace) · [生词本](http://127.0.0.1:41945/collection) · [统计与拼写](http://127.0.0.1:41945/stats#spelling)。正式站点保持原状。下一步按 [PLAN](PLAN.md) 进行语言复核、手机与 Safari 验收、账号恢复设计。
- 旧记录按历史保留。接手先读本节和报告，检查附件、worktree、git status、分支和提交、未完操作、临时库与监听端口。已有预览在用时在副本构建。主目录 main 的两处 CSV 和未跟踪浏览器脚本保持原样。

## 四窗口原始交接（历史）

以下“待集成”是各窗口停止写入时的状态，四项现已全部纳入。

### 窗口 C · content-expansion

- 2026-12-13 窗口 C · [content-expansion](docs/parallel/content-expansion.md) 已完成本地验证，待协调窗口审阅。目录 `/Users/lanmao/.codex/worktrees/content-expansion/lexi-study`，分支 `codex/content-expansion`，基线 `eb807bf`。初始化 `7d227cd`，[100 词逐题复核](docs/content-expansion-review.md) `02c494c`，[100 条第二例句](content/second-examples.json) `e2b193d`，[职场沟通 50 词](public/wordbooks/workplace-50.csv) `0126728`。验证提交用 `git log -5 --oneline` 查询。两份旧 CSV 的字节、书号和词条 ID 不变，主目录原三文件仅比对。未操作正式库。
- 内容脚本核对 150 个目标词、250 句、回导与原书标识。与内置 8 词无重复。95/95 单测（新专项 9/9）、原双书校验、lint、类型检查、构建 37/37、临时 API、模拟 AI、原学习流程 Chrome 均通过。新浏览器专项初次选文件过早超时，等待访客状态就绪后连续三次通过 50 题预览，未提交导入。41943 已停，临时根目录 `/tmp/lexi-content-expansion.ns2tXm`。
- 下一步按[接入清单](docs/parallel/content-expansion.md#协调窗口接入清单)复核读音、11 道需补线索的原题及选项难度，再由协调窗口注册第三册、按书号和词条 ID 接入第二句。保留原双书检查的两册输入。未做专业审校、实机或新页面验收，未改 UI、版本与依赖。

### 2026-12-13 · 窗口 A 已收尾，待协调集成

- [word-audio 任务报告](docs/parallel/word-audio.md) 记录分阶段结果、复验命令与接口。目录 `/Users/lanmao/.codex/worktrees/word-audio/lexi-study` 已挂接，分支 `codex/word-audio`，固定起点 `eb807bfc03f4e55b628eebdfedbae180add282a8`。最后功能提交 `5a46e36`，文档收尾后用 `git log -8 --oneline` 查完整提交。未合入 main、推送或发布。
- 从词书详情的“单词详情”进入 [独立详情](http://127.0.0.1:41941/words/allocate?from=cet4) 和 [听音默写](http://127.0.0.1:41941/words/listen/cet4?item=1)。本机语音朗读单词和例句、重播、停止、口音与语速可选。听写地址用可见词书及位置以免暴露拼写，核对沿用 recall.ts，结果只在本轮显示。未改账号、统计、排期、同步、公共离线代码、依赖或版本。
- 专项 9/9、npm test 95/95、lint、构建 47/47、临时库 API、双词书、模拟 AI、Chrome 159 的 word-audio-browser 两轮及 study-framework-browser 通过。实际英美语音完成事件、连续点播和离页停止通过，禁用 API 提示通过。列表变化、异常及跨标签播放停止用模拟语音验证，临时账号实际导入并核对听写前后服务端进度一致。320、390、1280px 与 80 字母测试通过。人工听感、手机实机及 Safari 待验。
- 仅本任务保留独立生产预览 127.0.0.1:41941，PID 65914，数据 `/tmp/lexi-word-audio.DP5YFH/database`，日志及截图在上级临时目录。预览运行时避免原地重建。浏览器测试已结束。原 3000、3847、41932 和主目录三文件未改。无正式库操作或备份。
- 窗口 A 已停止开发写入。下一步由协调窗口独立审阅、复跑并接入学习室与收藏等入口。共享顶栏尚未识别 /words/，需把桌面面包屑“账号与同步”分为“单词详情”和“听音默写”。本分支保留 0.8.0 版本标记。

### 窗口 B · word-collection 已完成，待协调集成

- 2026-12-13（洛杉矶），[任务报告](docs/parallel/word-collection.md)。本聊天挂接 `/Users/lanmao/.codex/worktrees/word-collection/lexi-study`，`codex/word-collection` 从 `eb807bf` 开始。初始化 `bc78eb2`，数据 `eb167fa`，界面 `daaa3a7`，浏览器专项 `198843b`。后续仅整理交接，最新提交查 `git log -5 --oneline`。
- 由词书或错题本进入 /collection。可收藏、撤销、搜索、按词书与熟悉程度筛选和单词重练。按 wordId 保存独立的收藏、自评和时间，清空和取消保留时间，归档隐藏，恢复重现。游客自选带入，账号可同步、断网补传与导出。没有变更选择题统计、排期、数据库表或离线脚本。
- 专项 7/7、全套 93/93、lint、类型、生产构建 38/38、API 与词书检查通过。隔离 Chrome 159 完整专项连续通过两次，并通过原学习、离线与导出回归。实测同形词、两会话冲突、过期重登、重试去重、归档恢复、账号切换及 JSON 对照服务器。320/390/768/1024/1280px 均检查过。手机实机和 Safari 未验。
- 41942、临时 API 与测试均已停止。临时根目录 `/tmp/lexi-word-collection.rV1ssk` 保留。正式数据和原服务未动。窗口 B 收尾提交后停止写入。协调窗口下一步独立复验、合并 B 与 D 的共享分支并交叉测试，统一主导航、详情与学习室入口。未合 main、推送或发布。

### 窗口 D · study-planner

- **2026-12-13，窗口 D 已收尾，停止开发写入，待协调窗口审阅集成。** [study-planner 任务报告](docs/parallel/study-planner.md) 包含阶段记录、固定对照样例与复验方法。独立路径 `/Users/lanmao/.codex/worktrees/study-planner/lexi-study`，分支 `codex/study-planner`，基线 eb807bf，最后代码提交 8313dd9，收尾文档号用 `git log -1 --oneline` 查询。保留原 worktree。
- 首页支持新词额度、每轮复习量、顺序、可选重点排序、真实队列和到期积压，原排期和默认行为保留。语境填空默认不记录，可开启后到 /stats#spelling 查看或重练。仅接入可选 studyPlan、spelling 和 study-plan、spelling-attempt，兼容旧进度。合并 B 时保留双方标准化、队列、事务、验证和导出语义，特别检查大快照和两侧字段互不覆盖。
- 专项 17/17、npm test 103/103、lint、生产构建 37/37、独立 API、词书和本地模拟 AI 通过。临时副本顺序通过学习、PWA、离线、导出和窗口 D 五套 Chrome 159 脚本。双上下文实测题序、连续复习、拼写离线补传、统计页重练与真实下载，模拟 320/390/1280px。实机与 Safari 未验。
- 本任务 127.0.0.1:41944 及临时 API 已停止，数据、日志、截图和复测副本在 `/tmp/lexi-study-planner.W3wuqY`，只供本机测试。主目录三文件哈希、参考目录和 41932 进程保留。无正式数据库迁移或备份，未改版本、依赖、全局配置，未合 main、推送或发布。

## 0.8.0 基线交接

- **2026-12-13，0.8.0 本机验收通过。** 从 [study-framework](docs/parallel/study-framework.md) 继续，路径 `/Users/lanmao/.codex/worktrees/study-framework/lexi-study`，分支 `codex/study-framework`。完整起点为 0.7.0 的 `58ffc82`。最后功能提交 `f0f4609`，后续文档用 `git log -8 --oneline` 核对。不要从主目录旧版本重新做一遍。
- `d8585ba` 共享学习布局、手机搜索。`d133eb8` 新增 /stats、跨书复习与目标后加练。`b765206` 两本原创词书可在线试读并主动加入。`1e4428d` 选择题完成后可做原句填空，不重复计分。`d0ea42a` 统一 0.8.0。`f0f4609` 对导入题按词条调整显示顺序，沿用原始答案编号与同步协议，SW 缓存 v4。
- 86/86 测试、lint、生产构建、临时 API、词书、模拟 AI 和四套隔离 Chrome 159 回归通过。已实测登录后加入 50 词、作答同步、编辑并另存新版本、保留原历史。旧版离线、导出和更新回归通过。没有实机、Safari、真实模型或公网验证。
- 已重新核对首版 `98821a6:PLAN.md` 和参考站。下一步优先按 [100 词初查](docs/CONTENT-REVIEW.md) 处理语言与教学审核，再做手机实测和账号恢复。主目录已有四条日常和一条校园词条的未提交修订，本轮未复制、暂存或改动。发布词书修订须先明确旧版本保留策略。
- 预览服务使用独立的临时库。主目录仍是较早的 main，主站未切换，未操作正式数据、备份、推送或发布。始终保留原 worktree 和未提交文件。

## v0.7.0 集成验收记录

- **2026-12-13，v0.7.0 本地集成完成。** 当时目录为 `/Users/lanmao/.codex/worktrees/integration-v0.7/lexi-study`，分支 `codex/integration-v0.7`。先运行 `git status -sb -uall` 和 `git log -6 --first-parent --oneline` 核对现场。详见 [集成记录](docs/parallel/integration.md)。
- 合并提交 `ad1449b` 包含离线学习 `1421c42`、账号导出 `3ef95c8`、跨页登录与下载修复 `2168439` 和 `b6609d8`，以及前序集成 `892f3a0`。新增 `cf417e8` 的内存 SQLite 回归，模拟服务器入库后连续两次丢失响应，重试后只计一次作答，导出与数据库一致。
- 专项 14/14、全套 74/74、lint、生产构建、临时库 API、基线词书和模拟 AI 均通过，自动化结果保存在 `6fed191`。隔离 Chrome 159 通过 PWA 更新、断网重开、刷新续答、双页联网补传和账号隔离。导出联测连续通过两轮，下载途中新增作答或退出都会阻止旧文件保存。
- `main` 保留在 `e40dab0`，两份未暂存 CSV 和未跟踪的 `tests/integration-browser.mjs` 的 SHA-256 均未变，主目录暂存区为空。所有原 worktree 保留。未修改或备份正式库，未切换主站、推送或发布。下一步可在手机和 Safari 上验证离线重开、系统安装与文件下载。当前只支持已准备词书的独立离线练习，JSON 仅供导出。

## v0.7.0 前序集成与分支记录

- 前序分支 `codex/integration` 保留在 `/Users/lanmao/.codex/worktrees/integration/lexi-study`，提交 `892f3a0` 已纳入正式集成。该分支的 73 项单测和单独运行的丢失响应重试测试已合为正式分支的 74 项。

- 2026-12-13 在 `codex/integration` 从 `e40dab0` 集成，主目录原改动保留。详见 [集成记录](docs/parallel/integration.md)。已分别复核并合入离线学习 `1421c42`（合并 `1efd8a9`）和账号导出 `3ef95c8`（合并 `e26f7aa`）。合并冲突保留共享队列与导出两次确认。集成初验 73/73、lint、构建、临时库 API、Chrome 断网答题和跨页下载通过。双页重连只补传一次，导出途中其他页面提交新答案会阻止旧文件。新增模拟测试复现了离线页先得知登录过期时，账号页仍会保存旧响应的问题。导出现在直接检查同一访问标记，锁定即停止。修复后专项 9/9、全集 73/73、lint、构建、API 和 Chrome 跨标签回归通过。
- 在 `2168439` 上另复现了主动退出后其他标签仍显示旧账号的问题。已让旧请求失效并立即清除界面，切换时重新核实新账号。三轮跨页退出及两套 Chrome 测试通过，新账号实际文件只有自己的进度。修复与测试保存于 `b6609d8`。
- 2026-12-12 [offline-study 独立任务](docs/parallel/offline-study.md) 已纳入集成分支。分支 `codex/offline-study`，从 e40dab0 开始，保存点用 `git log -6 --oneline` 查询。登录后在“我的词书”准备本机副本，断网重开 /app 可逐本练习、刷新续答。离线页独立于今日计划。移除保留待传答案。游客沿用本机体验，退出或已知过期锁定离线副本。
- SW v3 只预装公开离线页、两个脚本和四个图标，保持主动更新。私有内容按账号放入 localStorage，沿用原队列、判分和操作 ID。支持 Web Locks 的浏览器按账号串行补传。已修复同时重连的重复请求和练习位置单独写入失败的恢复问题。
- 离线分支及其隔离复验 `npm test` 72/72、lint、生产构建、临时库 API 和两套隔离 Chrome 159 回归通过。预览 http://127.0.0.1:3847/wordbooks ，PID 47402，临时库目录 `/tmp/lexi-offline-study.IPprM5/database`。勿与主站共用浏览器上下文。实机、Safari、系统安装与公网未验。
- 2026-12-13 账号导出在 `codex/account-export` 完成，基线 `e40dab0`，初始化 `a210ffb`，接口 `1ac56fe`，客户端保存点 `1e407f7`。登录后在账号与同步页先同步、核对零待传及账号，再下载服务器 JSON 副本。66/66 单测、lint、构建、临时库 API 和隔离浏览器实际下载通过，已只读比对文件和临时数据库。3471 已停止，3000 保留。断网与并发仅自动化模拟，手机未验。详见 [账号导出记录](docs/parallel/account-export.md)。集成窗口另用 Chrome 验证断网未下载及联网文件内容，320/390/1280px 无横向溢出。

## v0.6 历史交接

- 2026-12-12：为下一轮两窗口并行开发整理了 [双窗口任务提示词](docs/parallel/next-window-prompts.md)。新任务是 `offline-study`（准备过的词书可离线继续学习）与 `account-export`（导出当前账号学习数据 JSON），按 Service Worker/离线客户端代码与账号页面/API 分区，降低文件冲突。尚未创建窗口、worktree 或分支，也未实现功能。当前主目录已有 CSV 两处未提交修订和 `tests/integration-browser.mjs` 未跟踪文件，提示词明确要求保留且不得混入新任务。开始时须核对附件与 worktree 后从当时 main 基线创建独立 worktree；断线则用 `docs/RECOVERY.md` 接手原 worktree。当前聊天负责后续集成。
- 集成基线 `c23aace`。四个任务已在独立目录收尾，已核对聊天状态、工作区、报告和分支提交，主目录开工时干净。进度和目录见 [集成记录](docs/parallel/integration.md)。
- 协调窗口在四个分支上分别复查了单测、lint、生产构建和 API。集成版须单独回归。正式数据库无迁移，本次不修改实际学习数据，不重复备份。
- A [任务报告](docs/parallel/wordbook-editor.md)（`b20470c`）。自定义词书可编辑十个字段、校验、预览或取消。内容相同复用，变更后另存、占整本容量、进度从零开始。原书历史、错题和排期保留。草稿在内存，刷新会丢失。 合入后专项 6/6 通过。分支浏览器曾出现会话过期，需在隔离上下文复查。
- B [任务报告](docs/parallel/starter-wordbooks.md)（`0e3ead9`）。日常生活、学习与校园各 50 词，十列齐全。保留手动导入，未自动写入任何账号。 专项 5/5 和 CSV 实际导入逻辑通过，跨书 100 个目标词无重复。已做作者自审，音标、地区用法与干扰项难度仍待独立复核。
- C [任务报告](docs/parallel/ai-feedback.md)（`6b26f88`）。登录后在 `/ai-practice` 练习翻译，服务端从账号可见词条取题并校验结构化反馈。译文草稿按账号保存在当前标签页，不计入学习统计。未配置时显示提示，不返回模拟点评。 专项 9/9 通过，含结构化输出、超时重试、权限与限额。真实模型调用 0 次，单进程限额重启清零。
- D [任务报告](docs/parallel/pwa-foundation.md)（`f3a798d`）。Manifest、图标和生产环境安全上下文的 Service Worker 已集成。只缓存离线说明与四个图标，已打开的题目可断网暂存，联网补传。用户主动更新，无强制刷新。 专项 4/4 通过。离线导航仅显示提示，系统安装及手机实机待验。
- 入口和版本已统一为 `0.6.0`。我的词书链接到导入页的两份 CSV，下载后由用户选择与确认。桌面和手机新增 AI 翻译，游客直接引导登录，归档词条保留草稿并提示重新选词。未增减依赖。
- 集成后通过 `npm test`（65/65）、`npm run lint`、`npm run build`（含类型检查）、`npm run test:api`、`npm run test:wordbooks` 和 `npm run test:ai`。API 逐字节核对了两份下载及页面入口。账号、同步、备份仅用临时库，AI HTTP 仅用本地模拟服务。
- 2026-12-12 浏览器验收与文档更新：隔离的应用内浏览器打开介绍页、学习空间、词书列表和 AI 访客提示；390px 截图与 320px 窄屏测量未发现横向溢出；读取 `/manifest.webmanifest` 成功，原创词书下载页可见，两份 CSV 链接正常，日常生活 CSV 已下载到 `~/Downloads/daily-life-50.csv`。两份 CSV 经 `npm run test:wordbooks` 再次校验通过。该浏览器不提供 Service Worker API，直接访问 `/sw.js` 被浏览器阻止，因此离线回退、用户主动更新与安装仍待隔离 Chrome 复验。浏览器拒绝创建并登录启用本地记录同步的测试账号，本轮未通过其他途径尝试，登录后的同步/编辑流程未验收。`npm run lint` 通过。本轮未重跑构建，避免覆盖仍被 3462 端口本项目服务使用的 `.next`。
- 本轮开发预览 127.0.0.1:3404 已停止，使用的临时数据库保留在 `/tmp/lexi-browser-data.fYQVyO/`。当前仍有一个 3462 端口监听进程在本项目目录运行，并使用 `/private/tmp/lexi-integrated-3HkCfa/database/lexi.sqlite`；没有停止或修改它。项目工作区原有未跟踪 `tests/integration-browser.mjs` 本轮保持未改且未纳入提交。
- 下一步：使用真正隔离的桌面 Chrome 复验 Service Worker 更新与离线提示，以及用户同意的登录后流程；随后按计划复核两份原创 CSV 的教学质量并决定 AI 服务配置方案。
- 超限接替沿用 [恢复说明](docs/RECOVERY.md) 和 [分工](docs/PARALLEL.md)。本地轮数只供参考，历史上游 API 的模型不可用、轮数限制与 Git 保存状态分开排查。
- 分阶段本地提交，沿用仓库已有作者身份，不改全局 Git 配置。当前无远程，未推送、发布或配置定时备份。

## 当前功能与边界

- 已实现：介绍页、学习仪表盘、词书分类与搜索、语境选择题、结果页、错题重练、每日目标、到期复习与真实统计，电脑和手机布局。
- 已实现：注册登录退出、服务端持久化、账号隔离、跨设备同步、操作去重、已打开页面断网答题暂存及恢复补传。
- 已实现：CSV/TSV 导入、全题预览、自定义词书同步、词书详情与状态筛选、改名、CSV 导出、归档与恢复。
- 当前内置仅 8 个体验词条，另有 12 个原创词条导入模板和三本各 50 词的可在线试学、加入或下载的原创词书；没有完整考试词库。
- 待完成：原位覆盖题目、管理后台、真实 AI 质量验收、密码找回、邮箱验证、完整离线 PWA、正式公网部署。生产版支持已准备词书的离线重开与续答、主动更新和账号进度 JSON 下载，尚无 JSON 恢复功能。
- 复习是基础规则（答错 10 分钟，答对逐步 1/3/7/14/30 天），不是 FSRS。
- 字段、容量、同步规则及恢复流程详见 README，不把候选功能当作已实现。

## 当前运行状态

- 0.9.0 本机预览 PID 71432，主机 127.0.0.1，端口 41945。临时根 `/tmp/lexi-integration-v0.9.2kUUxn` 下的 database、preview.log、final-logs 和 final-shots 分别为预览数据、运行日志、测试日志和截图。试用数据可能被系统清理。重启参数见 [集成报告](docs/parallel/integration.md#v09-final)。不要直接重建当前服务正在使用的 .next。

- 0.8.0 本机预览 [学习首页](http://[::1]:41932/app) 和 [学习统计](http://[::1]:41932/stats)。仅监听 IPv6 回环 ::1，收尾时 PID 60490，数据 `/tmp/lexi-framework.55sfNa/preview-db`。Chrome 已验证首页进入、试学、加入、答题、统计。正式复验 41931 已停止。用 lsof 复查当前占用。预览运行中避免原地重建 .next。
- 本轮收尾仍见主目录 3000、参考版 41932 与 A 预览 41941。3847 开工时存在，收尾未监听。未对这些原服务做启停，未看到 3404 监听。手机和其他电脑不能用本机回环地址访问。

### 0.7.0 服务历史

- 2026-12-13 收尾核对，回环地址上的主目录 3000（PID 44272）、PWA 预览 3404（42195）、离线任务 3847（47402）仍由原进程监听，均未切换到本次集成版。旧预览 3462 开工时在运行，收尾时未监听，退出原因未知。本轮未向该进程发送停止或重启命令，原临时数据目录仍在。
- 正式集成测试端口 3897、52920 和前序集成的 3896 均已停止。日志和临时数据保留在 `/tmp/lexi-v070.Kd6eUh`，浏览器测试库在该目录的 `browser-db.FvyBa1/`。再次预览时请核对端口并使用独立浏览器上下文和临时库，见 [复验方法](docs/parallel/integration.md#复验方法)。
- 没有已验证的公网域名或 HTTPS 地址。手机上的 localhost 指手机自身。

## v0.5 历史验证结果

此前保存 v0.5 的开发对话于 2026-12-12 执行并通过：

- `npm test`：**41/41 通过**。
- `npm run lint`：通过。
- `npm run build`：通过，包含 TypeScript 检查与页面生成。
- `npm run test:api`：通过。使用独立临时数据库和端口，覆盖注册登录、Cookie、双会话同步、账号隔离、重传去重、校验、跨源拦截、退出、词书导入作答、改名/归档/恢复同步、页面路由和临时数据库备份。
- 代码变更通过 `git diff --check`，提交时另核对暂存文件和 Git 状态。

这些检查未包含浏览器点击/视觉验收、手机实机验收、AI 调用或公网测试。历史协作阶段另行完成了正式数据库在线备份，不能与 API 测试的临时数据库备份混为一谈。

## 启动、数据与恢复

```sh
npm install
npm run dev
```

手机局域网访问可用 `npm run dev -- --hostname 0.0.0.0`。已有服务时先确认用途，避免结束他人进程或启动冲突端口。

生产启动：`npm run build` 后运行 `npm run start -- --hostname 0.0.0.0 --port 3000`。API 验证也需要先构建，详细命令见 README。

- 数据库默认 `data/lexi.sqlite`；`LEXI_DATA_DIR` 可覆盖数据目录，`LEXI_APP_ORIGIN` 配置公开访问源。
- `.gitignore` 排除 `data/`（含数据库备份）、`.env*`、依赖和构建产物；代码 Git 提交不包含实际学习数据或密钥。
- `npm run backup` 使用 SQLite 在线备份并验证完整性，默认输出 `data/backups/`。历史备份于洛杉矶时间 **2026-12-12 18:28** 执行成功：`data/backups/lexi-2026-12-13T02-28-16.412Z.sqlite`，完整性检查通过。文件名使用 UTC；这只是本机备份，并未复制到外部磁盘或远程。
- 恢复数据库先停服务、保留整个旧数据目录，再按 README 在新目录恢复并用 `LEXI_DATA_DIR` 启动，不混用旧 WAL/SHM 文件。
- 不将密钥、密码、Cookie 或账号数据写入交接文件。

## Git 与交接维护

- 主目录分支 `main`。v0.5 功能保存点为 `98821a6`，此前初始提交为 `a0aa92c`。0.7 和 0.9 集成分别在 `codex/integration-v0.7`、`codex/integration-v0.9`。
- 接手用 `git status --short --branch` 和 `git log -3 --oneline` 核对实际保存点，保留后续未提交修改，不使用 reset、clean 或 checkout 丢弃文件。
- 每完成一个可独立验收的小阶段、改变目标、遇到阻塞或结束工作前，更新本文的进度、真实验证结果和下一步；总体范围变化同时更新 `PLAN.md`。
- 中断后在同一项目新建对话，要求读取 `AGENTS.md`、`HANDOFF.md` 和 `PLAN.md`，核对保存点后接手；旧对话仍在写同一目录时，不要同时开始修改。

## 0.9 逐阶段保存记录

- 0.9 集成 · 初始化 integration-v0.9。已挂接 /Users/lanmao/.codex/worktrees/integration-v0.9/lexi-study，codex/integration-v0.9，基线 eb807bf，临时根 /tmp/lexi-integration-v0.9.2kUUxn，预留 41945。待核对四窗口收尾后复验。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 独立审查四个已停止写入的开发分支。四个开发窗口确认收尾并二次核对，C 95、A 95、B 93、D 103 项单测及各自 lint、构建、API、词库、Chrome 专项均通过。进入逐项合并，重点处理 B/D 同步和大记录。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 合入 C · content-expansion 95b6e26。已核对并保留开发交接。职场词库、100 条第二句和逐题复核记录已纳入，原两册未变，后续单独接入页面。 当前单测 95/95。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 合入 A · word-audio 0a1a631。已核对并保留开发交接。保留 C 和 A 在 HANDOFF 同一位置新增的两段记录。详情、发音和独立听写已纳入，待与生词本和学习过程联动。 当前单测 104/104。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 合入 B · word-collection b3b3199。已核对并保留开发交接。并列保留 B 的交接。纳入生词本、收藏和独立自评，同步操作和导出随进度走，下一步合入 D。 当前单测 111/111。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 合入 D · study-planner 34b2cd9。已核对并保留开发交接。交接并列保留。合并 account-sync 的 8 类操作和批量带入、study-engine 三个可选字段、服务端当前时间与收藏严格校验。复核自动合并的 sync-types、sync-engine 和 database 事务。大记录按历史、收藏、拼写拆分，超长活动按日期拆并携带对应词记录。下一步交叉验证。 当前单测 128/128。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 验证旧记录、收藏、计划和拼写的混合同步。129 项通过，合并顺序 C → A → B → D。下一步接入新书、语境、统一导航与学习入口。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 接入第三册职场试读与按版本匹配的第二例句。150 词、250 个可挖空语境通过结构校验，职场试读已构建。待统一入口及浏览器验收。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 连通 0.9.0 导航、学习过程和账号入口。版本标记 0.9.0，首页、详情、学习、导航、统计与账号已连通。130 项、lint、构建及 API 通过，等待浏览器回归。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 完成首轮八套浏览器回归。首轮八套 Chrome 回归通过，SW 复原。待补从旧版生成的临时数据复验和预览。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 验证 0.8.0 临时账号原地升级及待传答题。新旧生产构建轮换复用同一临时库及 Chrome 账户通过。接下来联合检查职场题、跨端混合离线操作和预览隔离。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 验证职场试读、手机断网与桌面自评的联合流程。第九套浏览器脚本通过，下一步优化窄屏换行并让 41945 和已有 IPv4 服务独立登录。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成 · 修正窄屏排版并隔离本机预览登录。窄屏和本机预览隔离已处理，130 项、lint、构建、隔离 API、联合流程通过。待最后复跑和归档。 详见 [集成记录](docs/parallel/integration.md)。

- 0.9 集成收尾。5a6d060 最终副本通过 130 项单测、lint、生产构建、临时 API、双书及三书校验、模拟 AI、9 套 Chrome 回归和新版接续旧库试验。41945 的 11 个入口通过，预览实测职场题、收藏、统计。预览截图脚本首次精确匹配标签超时，改为核对完整显示值后通过。原三项文件哈希一致，无正式数据操作。收尾前本地轮数估计 66，未触发 80 次预警。下一步见 [计划](PLAN.md)。

## 0.10.0 协调阶段记录

- **建立词舟 0.10.0 独立集成现场并固定四项审查版本**　本窗口 codex/integration-v0.10，目录 /Users/lanmao/.codex/worktrees/integration-v0.10/lexi-study，基线 e51d8eb，临时根 /tmp/lexi-integration-v0.10.A6QRR5。四项已停止开发写入，待独立审查与验收，见 docs/parallel/integration.md 末节。

- **完成四项独立审查与旧版升级复验**　A 139、B 139、C 138、D 131 项单测与独立构建、API、词库、各自 Chrome 专项通过。D 加测 WKWebView，旧版 0.8→0.9 临时库升级通过。四提交准入，待按 C A B D 合并，处理长词溢出、同步提示和跨页面联动。

## 0.10.0 窗口 C · content-quality

- 2026-12-13（洛杉矶）已初始化并挂接 `/Users/lanmao/.codex/worktrees/content-quality/lexi-study`。仅在 `codex/content-quality` 从 e51d8eb 开发。[任务报告](docs/parallel/content-quality.md) 含完整基线、原聊天、只读核对及恢复方法。临时根 `/tmp/lexi-content-quality.YLlJTB`，预留 127.0.0.1:41963，未启服务。下一步复核三册 150 词、100 条旧补句，独立保存 11 道候选与 50 条职场第二句，再做匹配、版本及浏览器验证。
- 初始化 1a6fbe9 后离线安装成功。[逐题复核表](docs/content-quality-review.md) 已对读前两册 100 题和旧 100 句，字段抽取对照 100/100，原双书与 250 句基线检查通过。下一步按 D 九题、S 两题形成待评候选，不改已发布书。
- 原两册复核 bd57ea3。已单独保存 [11 道候选](content/revision-candidates.json)，内存逐题试装均生成新书号且可挖空，未接应用。旧书号和原下载保留。待审点见复核表，下一步职场 50 词与补句。
- 候选 21894f6 后已完成三册 150 行、450 个干扰项与新旧 150 条补句自查，职场 50 条另存。临时表格检查误收候选索引，修正后逐题 150/150 与原字段一致，300 句单空检查通过。未做教师审校。下一步接入并验证运行时。
- 职场内容 d4dbaa1 已按原接口接入，保留三项匹配和测试负例。原内容相关 18/18 与两套基线命令通过。下一步专项脚本及版本、旧进度测试。
- 接入 ba9f6ac 后新脚本核过 150 词、300 句、11 候选，专项 8/8。单独 tsc 首次缺 Next 路由类型，next typegen 后复测和专项 ESLint 均通过。下一步生产构建、临时 API 及独立浏览器验收。
- 专项脚本与单测 b7f4a05。npm test 138/138、lint、原两套内容检查、新质量脚本、生产构建 49/49、tsc、临时 API（57214，已停）通过。下一步旧版兼容及隔离 Chrome 验收。
- 浏览器首轮 WIP。原 e51d8eb 和当前构建依次在 41963 对照旧账号通过，填空、W01 本地语音事件通过。原句解析的全页定位命中两处而失败，尚未验收。接下来限定详情卡后全程重跑。
- 已修复 WIP a0eb9ea 的全页定位问题，Chrome 159 首次完整通过旧账号升级、填空、W01 原句及 W01/13/50 补句真实本机语音事件、改名、CSV 下载回导和另存回落。320/390/1280px 无横向溢出。下一步补查可见触控位置和全部职场详情。
- 首次完整浏览器验收 1ad71e8 后扩测，职场 50/50 详情换句高亮及新版独立填空通过。桌面截图重复像素经调整无头 Chrome 渲染及重绘等待后消失，12 张视口截图在临时根 shots。下一步从提交导出独立副本作最终复验。
- f87554c 干净副本 138/138、lint、49 页构建、临时 API、三项内容校验、旧账号升级及 5 套 Chrome 通过。终读调整 6 处候选中文说明，修正 D36 草稿残留等，脚本和专项 8/8 复验通过。下一步精确提交复验及交接。
- 最终复验通过并交接。受测提交 `0666fddfb5df3aed13eaf21cbe5d3938c6ef64c9`，之后只补本条和[报告第 11 节](docs/parallel/content-quality.md#11--最终复验与交接)。150 词、450 个干扰项自查，300 句可挖空，11 条候选独立待审。原三书、旧 100 句及编号未变。专项合跑 9/9、全测 138/138、lint、两套旧校验、新校验、生产构建 49/49、tsc、临时 API、旧账号跨构建及五套 Chrome 全通过，职场 50/50 实点换句，4 次原生语音事件通过，未作人工听辨或教师审校。`/tmp/lexi-content-quality.YLlJTB/verified-logs` 和 `verified-shots` 保留。41963 和临时 API 已停，其他服务保持原状，未操作正式库。收尾提交后窗口 C 停止开发写入，等待总协调独立审查。

- **合入窗口 C 的 content-quality**　固定第二亲本 ae3f898626d52ce3a130846f571754f43d060809。HANDOFF 末尾并列追加产生冲突，保留协调记录及本窗口新增原文，功能文件无冲突。首次 merge 因仓库无默认提交身份未启动，随后以单命令方式使用基线作者，不改配置。合并状态全套单测 138/138 通过，下一步合 A。
