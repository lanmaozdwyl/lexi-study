# 0.13.0 窗口 A · collection-filter

## 开工 · 2026-12-14 · WIP

- 聊天 `01a27541-2876-76c0-8d88-efc2ebaec7ca`。仅本窗口写入。工作树 `/Users/lanmao/.codex/worktrees/collection-filter/lexi-study`，分支 `codex/collection-filter`，基线 `fc1a4f97e0a3a66d369a71d769f63f03d7c88787`。任务书在 `/Users/lanmao/.codex/worktrees/integration-v0.12/lexi-study/docs/parallel/v0.13-prompts.md` 的窗口 A 段。
- 读过主目录与参考目录交接及项目约定。开工无同任务聊天、附件、分支、工作树、任务报告或临时根。按指定基线新建并挂接，HEAD 一致，未合并项、暂存、未暂存、未跟踪均空。Git 默认身份不可用，提交逐条取基线作者，不改配置。主目录 main 4695265 的两项修改与一项未跟踪只核对 SHA-256，清单 main.sha 在临时根。
- 独立临时根 `/tmp/lexi-collection-filter.gR1uUG`，LEXI_DATA_DIR 指向其 database，LEXI_APP_ORIGIN 和 LEXI_PWA_ORIGIN 均为 `http://127.0.0.1:42031`，LEXI_ISOLATED_PREVIEW=1。仅监听回环。端口预检空闲，尚无本任务服务。保留旧服务，开工监听抽查见 listeners-before.log。Node 22.24.0、npm 10.9.9。仅用临时合成账号、数据与模拟 AI，无正式库操作或备份。compact-before-limit 开工本地估计 2 次，80 次预警。
- 目标为生词本筛选结果在当前页直接练习，保留既有入口、网址与专项规则。仅改生词本页面和样式、专项组件，新增筛选逻辑、专项单测与浏览器脚本，另维护本报告和 HANDOFF。重点防止遗漏分页外词条、同形误合并、归档或换号后残留、临时信息外传与正式进度变化。
- 下一步为离线安装，阅读 Next 本地指南和现有代码，分阶段实现与核验。待验通用九项、专项、word-collection、focus-practice、practice-recap、integration-v012 和新增 Chrome 流程，检查 320/390/1280、键盘触控、双账号双标签、弱网、进度与队列，保留原始日志与截图。
- 中断后先确认旧窗口停写，按参考目录 docs/RECOVERY.md 核对附件、本树 HEAD、历史、暂存与未跟踪、临时根、构建和服务归属，沿用原树和现场。勿在服务使用中构建。未验项保持 WIP。交总协调独立审阅，不合 main、不推送、不发布。

## 筛选与出题逻辑

开工提交 `8417279e848c3ced7c415f28d51e929bf4b1f3c0`。离线安装 npm ci --offline --no-audit --no-fund 成功，原 ESLint peer 提示见 ci.log。已读当前 Next 的 use-client、server-and-client-components、preserving-ui-state、css 指南及原生词本、专项和两份指定浏览器脚本。路由实际在 app/(workspace) 下。复用 practiceCatalog、prepareCards、roundSize 与 startRound，分页仅用于列表。对比当前完整命中集合，开始前同数量换词也不自动出题。空集与无适配选项返回空。单测 `node --experimental-default-type=module --experimental-strip-types --test tests/collection-filter.test.ts` 5/5，含 38 条分页、103 抽 100、同形、交集、归档、跨账号缺失与选项冲突。两份新文件 ESLint 通过。日志 core-unit.log。下一步接入界面，整体仍 WIP。

## 当前页练习界面

上阶段 `582da1391cc8993fdedec883fd06e6a4a9aac321`。保留原 /practice 链接及其 book 参数。筛选区显示命中、可练与本轮题数，超过上限从完整集合抽题。原 Training 直接在 /collection 内呈现，复用三种题型、自选重练、收藏与自评。重新选词或确认退出将焦点送回筛选区，保留条件和加载量。共享专项原有的账号检查和 pagehide、Activity 清理。按原专项策略，开练时的在用词书有移除即结束本轮，避免遗留选项。所选词书归档后保留不可用占位，须主动更换、清除或恢复。原始成绩不持久化。切换账号、确认过期或离线访问权变化时卸载。

受影响组件 ESLint 通过。首次在未构建树执行 tsc，三处基线 PageProps、LayoutProps 尚未生成，见 ui-tsc.log。执行 `node node_modules/next/dist/bin/next typegen` 后两次 tsc --noEmit 通过，未修改原页面和配置。collection-filter、word-collection、word-collection-import、focus-practice、practice-recap 五组单测合计 25/25，见 ui-unit.log。整体 WIP，下一步生产构建与浏览器专项。

## 初轮回归 · 213edc2fb23aa0c76ee55d4ebed89212947ea7cb

本树独立构建 X1DXnVersYXk8_0T5GloN。临时根 first/results 记录 npm test 219/219（无失败或跳过）、专项 5/5、lint、生产构建 52/52、tsc --noEmit、test:api（临时端口 50790）、test:wordbooks、test:content、test:quality 和 test:ai（仅本机模拟）均通过。原四套浏览器脚本没有写外壳操作，依次 word-collection、focus-practice、practice-recap、integration-v012 通过，基线预览 42031 的 /collection HTTP 200。Chrome 159.0.8154.59，baseline-ui 下保留逐套日志、40 张原脚本截图、shell.sha 32 项前后哈希均一致。启动与停止前均核实本次子进程 97196 的目录与监听，已停。未覆盖在用构建。整体 WIP，下一步新增筛选直练浏览器覆盖及最终复验。

## 新增 Chrome 专项 · 初验

初轮检查提交 `7532ee4e820a7b306b113cc6aaeb52242388e7ed`。本树运行 `node --experimental-default-type=module --experimental-strip-types tests/collection-filter-browser.mjs`。filter-1 在详情返回等待入口时超时，原测试同时匹配了结果卡和详情标题，可能提前执行返回。补等真实详情 URL 与返回地址，保留原清理断言。filter-2 全流程通过，两次子进程 99147、99516 均核实后停止。脚本 node --check 和 ESLint 通过。

- 320、390、1280、触控与键盘，103 命中抽 100，33 命中只展示 24 也逐题验证全部目标和详情 ID，展开后退出仍保留 33。空、部分和零可练、同形单词、两种不同语境、单词、无语音切文字、断网自选重练、延迟账号响应、双账号双标签、刷新及详情返回、归档恢复两轮、过期重登与换号已验。13 张截图在 filter-2/collection-filter。
- 两账号完整进度和导出（剔除导出时间）一致，初始修订 11 和 1。包含真实正式错题、排期、目标、计划与拼写，浏览器存储与空队列一致。断网主动取消收藏和自评产生两笔，答题重练保持两笔，恢复后仅此两项更新 11→13。两次显式归档恢复到 17。共三次浏览器实际下载，在内存比对，不把账号、搜索或答案打印进日志。请求与控制台合成标记未命中。
- WIP 补充边界。开练后新增的词书可以为自选重练提供选项，当前只记开练时的书目，要实测新增后再次归档时的清理，并整理归档提示再做最终复验。

## 补测与归档清理修正

上一阶段 `572678baf8badd8dfa7d2909c84d0c27b3547a36`。filter-3 用另一账号的合成词条，先确认仅两个选项，再在结果页从同账号导入一本书，勾选重练实际出现第三个选项。跨标签归档后等待本轮清理超时，证实开练时书目快照漏掉后加选项。现由两个入口共用的会话逻辑跟踪后续新增或恢复的在用书目，新增不重置答题，移除则在渲染前结束本轮。合并归档信息，避免重复说明，保留原筛选。

子进程 3071 已核实停止，随后本树 ESLint、tsc 和生产重建 NZxF_5Kyf_hrayivrhfzd 通过。filter-4 在 3946 独立服务通过完整新增脚本及 13 张截图，验证新书归档后重新开始实际只剩两个选项。新增场景中第二账号仅有测试导入和界面归档，修订 1→3，正式作答不变。两轮外壳 SHA 一致，服务已停。待从准确提交独立导出并重跑通用及五套 Chrome。

<a id="collection-filter-final"></a>

## 2026-12-14 · 窗口 A 本机验收完成，待总协调审阅

最终功能与测试提交 `c925116ba148e8527d99d7f04bec14b9772f5936`，收尾只更新此报告和本树交接。准确收尾提交用 `git log -1 --format=%H codex/collection-filter` 核对。共同基线 `fc1a4f97e0a3a66d369a71d769f63f03d7c88787`。开工至此沿用基线作者。最终验收覆盖上文 WIP，窗口 A 无待修阻塞。

### 已交付

- `components/word-collection/collection-page.tsx` 与 `collection.module.css` 增加练习区和提示。原范围、搜索、词书、熟悉度共同筛选。默认文字，支持听音和混合。在 /collection 点“练习筛选结果”直接开始，保留原 /practice 和带 book 的链接。清除、退出、原筛选与分页恢复、不可用占位均已实测。
- `lib/collection-filter.ts` 复用原专项逻辑，按 ID 处理全部命中词，可练数量与本轮题量分开，至多随机 100 题。只有在用词条能提供选项，词书只限制目标。开始时复读进度，校验账号、命中集合和实际题量。命中不同就提示重新确认。选词和结果仅在当前页内存中。未新增持久化、API、查询参数、同步操作或日志。原单词详情仍用单个词条 ID 和可选来源书号。
- `components/focus-practice/practice.tsx` 和新增的 `session.ts` 共享访问检查、离页清理与归档保护。复用原 Training 和结果控件，无第二套判分逻辑。新增 `tests/collection-filter.test.ts` 和 `tests/collection-filter-browser.mjs`。加上本报告和 HANDOFF.md，相对基线仅 9 个授权文件。共享导航、版本 0.12.0、依赖、原测试、公共外壳、服务端和协议均未修改。

### 最终独立验证

从准确功能提交以 git archive 导出到 `/tmp/lexi-collection-filter.gR1uUG/final/site`，独立离线安装，构建 ID `kkef2uU2M5Y3AjpwVo76w`。收尾文档前与工作树逐一核对 283 个跟踪文件，字节一致。沿用开工声明的临时库、双 origin 和隔离标志，每套新 Chrome 上下文及临时数据。以下结果只对应本任务提交。

|核验|结果|
|---|---|
|npm ci --offline --no-audit --no-fund|通过，保留原 ESLint peer 警告|
|npm test|219/219，失败、取消和跳过均 0|
|node --experimental-default-type=module --experimental-strip-types --test tests/collection-filter.test.ts|5/5，已包含在总数|
|npm run lint、npm run build、node node_modules/typescript/bin/tsc --noEmit|全部通过，52/52 页|
|npm run test:api|通过，脚本自建临时库与回环 61002，含临时备份检查|
|npm run test:wordbooks、npm run test:content、npm run test:quality|全部通过，三册 150 词、300 个可挖空语境|
|npm run test:ai|仅本机注入响应，真实调用 0 次|
|Chrome 159.0.8154.59|word-collection、focus-practice、practice-recap、integration-v012、collection-filter 串行 5/5 通过|
|外壳与截图|四项外壳每套前后逐一与基线比对，40/40 一致。53 张 PNG 校验通过，320/390/1280px 各 16/23/14 张。新增脚本 13 张，抽看布局与归档提示|

浏览器使用 `LEXI_PWA_PLAYWRIGHT=/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright`，`LEXI_PWA_CHROME=/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`。站点命令 `NODE_ENV=production node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 42031`。逐套执行 `node --experimental-default-type=module --experimental-strip-types tests/<代号>-browser.mjs`，LEXI_PWA_SHOTS 与 LEXI_INTEGRATION_SHOTS 指向各自的 final/browser/<代号> 目录。上述脚本均不改写外壳。HTTP /collection 200。最终进程 4975 在启动和停止前均核实 cwd 与监听，只结束本次直接启动的进程，42031 已释放，无本任务运行中服务或长操作。

最终证据均在临时根下。final/commit、final/results、final/*.log、final/browser/results、final/browser/*.log、final/browser/shell.sha、final/shots.sha 及 final/browser/collection-filter/。保留早期失败 filter-1、filter-3 和纠正后的 filter-2、filter-4。最终新增专项复现全部通过，答题和重练期间两账号进度、修订、导出、目标、排期、拼写、存储与队列一致。三次真实下载，七个不同的显式界面操作仅为收藏、自评和归档恢复。新增词书的准备由测试接口单独完成。请求与控制台抽查合成标记，最终服务与专项日志未见搜索标记或抽查内容。

### 限制和接手

- 沿用专项规则，开始后固定本轮词条，收藏与自评单独保存，重新选词按最新状态筛选。为避免显示失效选项，练习期间观察到在用书目减少即结束本轮，可能包括未直接出题的书。完全断网时服务端过期或异端归档须等本机收到变化才能识别。弱网为延迟真实账号请求及模拟断网。新脚本禁用语音验证回退，原专项另测本机美式和英式朗读完成。Chrome 窄屏及触控仿真不覆盖真机、Safari 或系统安装。没有评估教学语义准确性。
- 主目录三项原文件 SHA-256 开工及收尾一致，原两处修改和一个未跟踪文件保留，未复制或暂存。仅观察旧监听，不启停其他服务。保留本树忽略的依赖、类型文件与构建及独立临时根，临时目录可能被系统清理。不接触正式库，不切站，不合 main，不推送、不发布。收尾前轮数本地估计 55 次，未触发 80 次预警，非网关计数。
- **本窗口已停止开发写入，等待总协调窗口独立审阅。** 核对 `git status -sb -uall`、`git log -7 --oneline` 及本轮最终回复给出的分支头。协调窗口在所有任务明确停写后按本轮提示词独立验收，保留双方交接，再决定是否纳入。
