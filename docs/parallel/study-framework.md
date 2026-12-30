# 词舟学习空间与产品计划复查

2026-12-13（洛杉矶）。任务 `study-framework` 已完成本机验收，协调聊天 `01a26e6f-77a8-7b41-b5eb-a648272fe22c`。用户要求核对网站和最初框架、推进缺少的功能并明确后续工作。

- 新建并挂接 `/Users/lanmao/.codex/worktrees/study-framework/lexi-study`，分支 `codex/study-framework`，起点为已验收的集成版 `58ffc82`。中断后按 [恢复约定](../RECOVERY.md) 复用本目录，查 `git status -sb -uall` 和 `git log -5 --oneline`。
- 已读主项目与集成交接、并行规则，对照 `98821a6:PLAN.md`。开工分支干净，原聊天附件为独立评审目录。主目录仍为 `e40dab0`，原三文件的哈希与上轮一致，未暂存。保留 3000、3404、3847 服务和各 worktree。
- 隔离测试根目录 `/tmp/lexi-framework.55sfNa`，预留回环端口 41931 和 41932，浏览器使用独立上下文。只用临时数据，不迁移正式数据库，不发布，不合入 main。当前没有本轮服务、实测或正式备份。开工本地轮数估计 2。
- 本次仅新增本记录、更新 HANDOFF。接下来实看学习空间、对照首版八阶段并选择可独立验收的框架改动。每步保存记录，最后回归并交付预览。

## 现场调查与实施顺序

- 在独立的 41931 开发服务、临时 test 目录与隔离浏览器中，检查 0.7 的介绍页、首页、词书、导入、答题、错题、账号和翻译。截图在测试根目录的 before*.png。翻阅 Next 16.5.1 布局、路由组、导航、客户端、CSS、public 和 usePathname 文档。
- 回看 [原始计划](../../PLAN.md) 的首版 98821a6 及 ClingWord [官网](https://www.clingword.com/) 与[首页](https://next.clingword.com/home)。仅观察公开可见页面。参考产品突出可切换的当前词书、跨书进度、复习时间和多题型输出。原项目按自己的内容与数据模型实现。
- 页面分散挂载 AppShell，手机隐藏词汇搜索。到期数只看当前词书，今日目标完成后有新词也无法继续组题。原创内容需要来回传文件。按共享布局与查词、统计与跨书复习、站内选书三个步骤处理，再检查学习过程是否有缺口。保留单书排期、手动 CSV 和旧路由。

## 一、学习空间共享布局

- 从 c93cc65 继续。app/(workspace)/layout.tsx 统一挂载导航、同步订阅和存储提示，介绍页与 API 保持独立。components/app-shell.tsx 将搜索交给 vocabulary-search.tsx，切换账号/路径时清空，保留桌面快捷键。app/globals.css 处理手机顶部搜索、长词和短屏侧栏。
- 初次构建遇到编辑页 usePathname 需要 Suspense，已加入布局等待状态。开发切换单词还遇到动态 params 提示，给动态词书和单词页加 loading.tsx 后复测不再出现。npm run build、npm run lint、npm run test:api 通过，API 使用临时库和 61479（已退出）。新增 tests/study-framework-browser.mjs 在 41931 通过查词、Esc、Ctrl+K、触屏选择，检查 320/390/1366 宽度。完整回归留到功能完成。
- 开发服务 41931 在运行，数据仅在本任务 test 目录。最近轮数本地估计 20。下一步补跨词书复习与历史统计。

## 二、复习与学习统计

- 新增 /stats、study-stats 组件与样式、lib/study-insights.ts，调整 dashboard、app-shell、study-room、study 路由及 study-engine。近 7/30 日按 activity 日期中的词条 ID 去重，保留归档历史。累计正确率按 words 的总答对次数除以总尝试次数，不捏造每日正确率。未来 7 个本地自然日与已到期分列，已归档词不参与复习。今日详情与未来日期可点选。
- /study?mode=review-all 跨书按到期顺序复习，共用的体验题按词条 ID 去重，原 review 和 learn 仍按当前书。extra 每次最多 5 个新词，不修改目标，作答沿用同步和判分。首页和结果页接入。无数据时不填示例。
- tests/study-insights.test.ts 6/6，npm test 80/80、lint、生产构建、增强后的 scripts/verify-api.mts 通过。Chrome 触屏模拟复现离开加练再点新一轮时沿用旧题号，按 Next 16.5.1 状态保留指南使用 bfcacheId 区分新导航后，tests/study-framework-browser.mjs 复测通过。已实测改目标、作答、查看统计、再次加练和跨书复习。为避免等待，跨书测试仅提前了隔离游客的到期时间。宽度覆盖 320、390、768、1024、1366。端口 64493 临时 API 已退出，41931 仍在本任务 dev 环境中。本地轮数估计 37。

## 三、两本原创词书可站内试学

- 路由 /wordbooks/starter/daily-life 与 /wordbooks/starter/study-campus 只读已提交的两份公开 CSV，按名单查找文件，生产构建预生成试读页。新增 starter-preview、starter-shelf、starter-reader 及样式，更新入口、静态词书目录、API 与浏览器测试。用户可以选主题、试答、浏览、下载。试答不记分。明确点击加入才保存并切换当前书，占自定义容量。已导入相同内容则复用，归档时引导恢复。
- 82/82、tsc、lint、词书、生产构建和临时 API（51762 已退出）通过。Chrome 访客切换主题、试学不写入、超目标加入、练习、归档恢复通过。临时账号实测加入校园词书、作答同步、重复进入不增副本、编辑首题解析并另存版本。服务器保留原来的 1 次答题，新版无答题历史。编辑页动态参数在开发日志中另有导航提示，补同级 loading.tsx 后复跑无提示。两个 CSV 未修改，测试不是专业语言审校。
- 41931 开发环境继续，临时数据 test。Git 在保存上一阶段时未能推断作者，按 58ffc82 已有作者对单次提交指定身份，未改配置。轮数本地估计 52。接下来补一轮不重复计分的填空自测和整体回归。

## 四、语境填空自测

- 新增 components/recall-practice、lib/recall.ts、tests/recall.test.ts 与浏览器场景，在 study-room 的结果页接入。按完整词界挖空，原词拼写忽略大小写、首尾空白、弯引号与重复空格。首答错误或揭晓后可另练一轮。不使用模型，不改变选择题判分、复习与错题。
- 8 个内置与两本共 100 个原创词条都能生成空格。单测 85/85、TypeScript、lint 及隔离 Chrome 的拼错、揭晓、重练、返回和本地记录逐字一致通过。41931 开发服务待停止。轮数本地估计 56。下一步在独立临时库进行生产验收并整理原计划。

## 五、0.8.0 首轮生产验收与内容复核

- 统一 package.json 与锁文件两处根版本为 0.8.0，无依赖调整。41931 开发服务已停。生产构建 37/37、85 项测试、lint、API（53666）、词书、模拟 AI、四套 Chrome 159 测试通过。41931 临时生产服务已停。保留测试根目录下 build、browser-db 和日志。正式库未使用。
- 对照 100 条词、读音、释义、例句及三个干扰项初查，未对音标逐项查词典。主目录另有 5 条未提交改动，未应用。导入格式的固定答案位置会让人按顺序猜题，因此下一步只改呈现与按键映射。离线脚本变更须升级缓存版本并重新验证主动更新。轮数本地估计 65。

## 六、消除连续做题时的固定答案规律

- public/offline-store.js 提供按词条 ID 固定的排列，starter-reader、study-room、offline-study.js 都只调整题目显示和快捷键映射。持久化存原编号，现有书号、判分与排期规则不变。SW 缓存 v4 仍只有原 7 个公开资源。不同练习之间同一道题位置一致，便于用户重开。
- 更新 starter-wordbooks、PWA 和学习流程测试。初测脚本在试学和正式练习都显示 notebook 标题时过早读取选项，已等 /study 和答题控件出现再用数字键，验证服务器答对 1 次。两本书所有答案均可从显示位置映射回原选项。86/86 测试、lint、构建 37/37、API（55506）、词书、模拟 AI 通过。无真实模型请求。
- 隔离 Chrome 159 顺序通过 study-framework、pwa、offline-study、offline-export 四套脚本。含数字键、触屏、编辑、归档、主动更新、离线重开与补传、跨页退出及导出拦截。public/sw.js 已恢复到 v4 的 SHA-256 d7b34286efbabd21664ecfba256648bbed6d31e2f357917b79b81d8013ddb55d。41931 服务已停，临时 order-db2 和日志保留。未执行正式库变更或备份。当前轮数本地估计 69。

## 收尾与后续

- 0.8.0 功能提交 `f0f4609`，含前述全部工作。后续仅整理 README、PLAN、HANDOFF 和 [首批词条建议](../CONTENT-REVIEW.md)。应用代码相对功能提交无差异。最终运行 `git status -sb -uall`、`git log -8 --oneline` 和 `git diff --check 58ffc82 HEAD` 核对。原三文件 SHA-256 与上轮记录一致，主目录暂存为空。保留所有工作树，本机 Git 未推送。
- 保留已验证的本机生产预览 [学习空间](http://[::1]:41932/app)。使用独立 IPv6 回环主机以隔开旧 IPv4 预览 Cookie。PID 60490，`LEXI_APP_ORIGIN=http://[::1]:41932`，`LEXI_DATA_DIR=/tmp/lexi-framework.55sfNa/preview-db`，日志 `/tmp/lexi-framework.55sfNa/preview.log`。此目录仅供试用，临时文件可能被系统清理，不在此保存重要学习数据。
- 实测 /app、/stats、/wordbooks、两本试读与 /api/account 都返回 200。隔离 Chrome 在这个地址试答、主动加入、正式作答，统计显示 1/1。截图存放于本 worktree 忽略目录 `data/preview-080/`，包括首页、试读、统计和 390px 统计。未向正式库写入数据。临时测试库的备份验证与正式备份分开。
- 复验从 [0.7 回归方法](integration.md#复验方法) 设置临时目录和环境变量，另选空闲 127.0.0.1 端口。在 PWA 三项脚本前单独运行 `node tests/study-framework-browser.mjs`。先确认预览服务未使用该构建目录。PWA 脚本临时改写公开脚本，须在无人使用的测试副本运行。
- 交接整理时轮数本地估计 74。下一步按 [总体计划](../../PLAN.md) 进行内容审校与真实设备试用。待定内容版本、账号恢复及模型提供方，不默认切换主站或发布。手机实机、Safari、真实磁盘耗尽、真实 AI 和公网均未验证。
