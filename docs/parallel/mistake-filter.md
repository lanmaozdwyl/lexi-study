# 词舟 0.14.0 窗口 A · mistake-filter

## 2026-12-14 洛杉矶 · 开工 WIP

本窗口在错题本增加词书与当前自评筛选。按词条 ID 取在用的待巩固词，分批显示并保留原收藏、单词重练、全量正式巩固及专项。重点核查同形、多书、已选书失效、账号变更、失焦与弱网。筛选应只在当前页内存，不能写入进度、队列、服务或日志。

- 当前聊天 `01a27804-ea33-7730-ae96-77b84bf3f63f`。开工轮数本地估计 2。无旧同任务聊天、附件、报告、分支、树或临时根。已在主仓库按指定命令新建并挂接，初始索引与工作区干净，无未完合并。
- 基线 `9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4`，分支 `codex/mistake-filter`，独立树 `/Users/lanmao/.codex/worktrees/mistake-filter/lexi-study`。参考树 `/Users/lanmao/.codex/worktrees/integration-v0.13/lexi-study` 的 135365b 只比基线多文档。依据该树 docs/parallel/v0.14-prompts.md 窗口 A。
- 临时根 `/tmp/lexi-mistake-filter.qAkdsJ`，LEXI_DATA_DIR 为 `/tmp/lexi-mistake-filter.qAkdsJ/database`。两个 origin 均为 http://127.0.0.1:42101，LEXI_ISOLATED_PREVIEW=1。开工时该端口空闲，未启本任务服务。保留所有旧服务，包括 3000、41961、42035。只用独立构建、合成账号与模拟 AI。
- 主仓库 main 4695265 无暂存。以下三项仅只读比对 SHA-256，保留原状态。

```text
86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6  public/wordbooks/daily-life-50.csv
a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d  public/wordbooks/study-campus-50.csv
4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200  tests/integration-browser.mjs
```

下一步离线安装，核读 Next 指南、原逻辑和测试，分阶段实现和提交。待验收通用九项、专项单测、六套串行 Chrome 及每套前后四项外壳核验。仅在本任务代码范围和这两份交接文档写入，不动发布版本、共享入口、原脚本和正式数据。

接手先确认原窗口已停止写入，核对附件、git worktree list --porcelain、git log -5、git status -sb -uall、两侧 diff、临时根日志和现场监听。复用本树和临时根，保留暂存和未提交文件。不要重建正在使用的构建或按历史 PID 停服务。

## 筛选逻辑与原规则 · WIP

开工记录 784ae88。独立 npm ci --offline --no-audit --no-fund 成功，357 个包。原 ESLint 10 与三个插件 peer 范围的警告见 logs/ci.log，未调整依赖。已归档 e51d8eb583ccb77ba6390f00889b4b0f1a35e996 的 public 至临时根 v4/public。按安装版 Next 的 use-client、Server and Client Components、CSS Modules、Link 预取、Activity 状态保留指南核读，确认本项目开启 cacheComponents。

检查了原错题本、词书目录、收藏、学习统计、练习、排期和相关测试。新增 lib/mistake-filter.ts 和 tests/mistake-filter.test.ts。先从在用目录按 ID 取待巩固词，再按词书 ID 和当前自评求交集，保留目录顺序。缺失的词书只返回空集，恢复后按原 ID 重现。分批只影响后续显示。

专项 5 项，与 study-engine、study-insights、book-management、word-collection、collection-filter、focus-practice 合跑 51/51，见 logs/logic.log。两文件 ESLint、next typegen 后 tsc --noEmit 通过。最近轮数本地估计 9。尚未启服务，下一步做界面、焦点与账号清理。

## 列表界面 · WIP

逻辑 b66977c 后改 components/mistake-book.tsx 并新增局部样式 components/mistake-filter/list.module.css。复用原账号和离线可读身份，账号切换按 ID 重新挂载，过期或身份不一致不展示旧记录。pagehide 和 React Activity 隐藏时清空选择与加载量，保留同账号正常同步和断网时的页内筛选。每次显示 12 个，新批首行可获焦。选中书失效时保留禁用占位与空结果，不展示已归档书名。显示每条当前自评和所有在用来源，继续在生词本修改自评。沿用原按钮、链接及题型，关闭本页链接预取。

本树定向 ESLint、tsc --noEmit、生产构建 52/52 通过，结果见 logs/ui-*。本地轮数估计 17。未启动服务。下一步在独立构建验证截图、焦点、账号与只读边界，补专项并进行完整复验。

## 原浏览器回归 · WIP

从 5e99724 的本树构建 umu-Ktvhs6GTl7dQ39rOW 开始，ui-original 中 study-framework、word-collection、collection-filter、focus-practice、integration-v013 串行首轮均通过。四项外壳逐套前后对照基线 40/40，脚本共输出 45 张图。直接子进程 51944 已核对工作目录和监听并由原句柄停止。未动旧服务。最新本地估计 22。下一步新增专项，逐段验证，不覆盖本轮证据。

## 专项第一阶段 · 筛选与只读

新增 tests/mistake-filter-browser.mjs。28 个错词含同形不同 ID、跨书共用词、已清空和未自评，首次错词页下载前后用账号页实下载并与完整服务端进度比对，只剔除每次不同的 exportedAt。脚本在只读区间观察网络、控制台、两类浏览器存储和页面历史。probe1 的方向键与 probe2 的空格加方向键未能在本机无头 Chrome 选中原生菜单项。改用 selectOption 改值，实发 Tab、Enter 和触摸检验焦点、清除、分批。probe3 误选中侧栏和正文两个生词本链接，定位到正文后 probe4 通过。已看三宽度图，320px 长书名在选择框内截断，来源行保留原名。当前只读区间零请求、零控制台事件、零存储写入，12→24→28，两个新增批次首行获焦。刷新和站内返回均复位。probe1 至 probe4 每套外壳前后校验一致，服务已停。

最近本地估计 28。整体 WIP。下一步补双账号、跨标签变化、全量入口、弱网和正式答题。

## 专项第二阶段 · 跨标签与入口

29adbbc 后补齐收藏、自评、取消收藏、归档和恢复。每项逐一核对该次实际操作、修订加一、完整导出与按原规则重放后的进度。被移出筛选的焦点回到摘要。两种原全量入口在仅命中 1 条时仍取全部 28 条，实际答对一轮错词专项未消错，导出、队列均未变化。

probe5、7 在另一标签的同步过程中选中项还可用，probe6 读到原书名。原同步先移除待传项再更新缓存，两次读取可能跨快照，不能根据一次计数变化认定已经同步。probe8 分别核对同步完成后的结果，probe9 另加离线归档，待传 1 条时和补传完成后都检查 0/3、原书 ID 与禁用占位，恢复后 1/28 并沿用自评。两轮通过，未改同步层，未对跨标签中间帧作原子性保证。修订 34→39，服务均已停。定向 lint 通过。最新本地估计 37。WIP，下一步补弱网、正式答题及双账号清理。

## 专项第三阶段 · 正式答对、弱网与身份

306ee2e 后实点自编同形词的“再练一次”。断网正式答对，另一个标签立即从 28 个降为 27 个，内置同形词保留。确认队列中只有本题，在有待传记录时再次筛选，未产生请求、控制台事件、存储写入。模拟网络恢复后暂扣上传请求，此时服务端完整导出未变。放行后只新增该条操作，修订 39→40，正式答对词已退出，复习阶段为 1。验证退出会话后确认过期、重新登录同账号、跨标签退出回到空游客、切换到第二个账号及独立上下文，选择与分批均清空。

probe10 释放网络拦截的时机引发 Route is already handled，改为只拦一次并等响应。probe11 等待了生词本特有的“本机体验”，改为核对本机活动身份清空与错题本空态。probe12 全流程通过，8 张截图。probe1–12 外壳校验 96/96，直接进程均退出，42101 空闲。最近本地估计 48。定向 ESLint 通过。WIP，窄屏首屏显示空间偏少，准备收紧布局并从固定提交独立全验。

## 窄屏复查 · WIP

f8bcf18 后精简作用范围提示。620px 及以下隐藏重复计数框，保留标签和摘要，缩小熟悉程度选择框占用，让清除按钮同行。320px 首屏可见首个词，长书名会省略，卡片来源行保留全称。专项补拍结果区。定向 ESLint、tsc、构建 52/52 与 probe13 专项全程通过，14 张图，控件至少 44×44，无横向溢出，外壳 8/8 一致。直接进程 59996 已停。下一步从本次提交 git archive 到临时根 final/site，独立离线安装、通用九项和六套串行 Chrome。

## 独立复验 · 通用检查

功能与测试 `ea615c7fc2857cc9bc2a44fcd5a5062a79c5bb10`，临时根 final/source 已固定。git archive 导出到 final/site，独立离线安装。构建 ID `4_1dw-bVIsarja1tmus_B`。final/results.log 对应 final/logs 下的逐项日志。npm test 245/245 无跳过，另跑错题筛选 5/5，npm run lint、npm run build 52/52、node node_modules/typescript/bin/tsc --noEmit、npm run test:api、test:wordbooks、test:content、test:quality、test:ai 均通过。API 原脚本自行分配临时回环端口 61072 和临时库并回收，模拟 AI 无真实调用。未操作正式数据。最近本地估计 54。整体 WIP，尚待从该归档串行复验六套 Chrome。

<a id="mistake-filter-final"></a>

## 窗口 A 已通过本机验收，停止开发写入 · 2026-12-14

交付分支 `codex/mistake-filter`，功能与测试 `ea615c7fc2857cc9bc2a44fcd5a5062a79c5bb10`。ddc441f 及本次收尾只写交接。最终交付提交用 `git rev-parse codex/mistake-filter` 查询。代码与基线相比只涉及 components/mistake-book.tsx、components/mistake-filter/list.module.css、lib/mistake-filter.ts、tests/mistake-filter.test.ts、tests/mistake-filter-browser.mjs，另有本报告和 HANDOFF.md。独立归档和本树五个功能与测试文件逐字节相同。本树忽略的 node_modules、.next、next-env.d.ts 和 tsconfig.tsbuildinfo 不提交。

### 使用与结果

打开 /mistakes，选择在用词书和未标记、认识、模糊或不认识。两项条件同时生效，清除后重置到前 12 条。卡片列出当前自评与所属词书，原收藏可直接操作，自评在生词本更改。共用词条在总数中只算一次，同形词分别按 ID 保留。按“再练一次”练对应词条。正式巩固 /study?mode=mistakes 与错词专项 /practice?scope=mistaken 都从全量待巩固词出发，专项沿用原可练性判断和题量。没有新增 URL 参数、持久化筛选、请求、日志或写操作。

- 通用结果见上节。独立归档 final/site 在 127.0.0.1:42101 按顺序复跑 study-framework、word-collection、collection-filter、focus-practice、integration-v013、mistake-filter，六套均通过。浏览器为 Chrome 159.0.8154.59。final/browser/results.log、各套同名日志和 server.log 已保留。final/browser/hashes.log 逐套前后核对 public 下 sw.js、offline.html、offline-store.js、offline-study.js，48/48 与固定基线一致。本轮含早期排错共核对 192 项。
- 已核对 59 张 PNG 文件，筛选专项 14 张在 final/browser/shots-mistake-filter。包括 overview-1280、filtered-320、filtered-results-390、empty-results-320、offline-results-320、archived-results-390 和 second-390。实测 Tab、Enter、触控、分批首行及焦点所在结果消失。使用原生选择框与 Playwright selectOption，见上方方向键限制。触摸为 Chrome 模拟，手机实机、Safari 与系统下拉菜单方向键切换未验。
- 28 条列表变为 1 条，原正式练习仍显示 1 / 28，专项仍选中待巩固 28。筛选前后及补传后均从原账号页实下载 JSON，另与服务端进度逐字段核对。联机、断网带队列两次只读区间观察到零请求、零控制台事件、零存储写入。修订、目标、排期、作答历史、收藏、自评和队列不受筛选影响。显式操作另验 34→39→40。同步期间跨标签仍可能短暂看到前一个快照，选书始终按原 ID 限制，未改共享同步逻辑。弱网覆盖已载入页面断网和延时上传，未扩展离线导航。

### 复验和移交

在无人使用的独立归档中按 final/results.log 执行。使用临时根下原 database 仅复核本任务，协调另建自己的隔离环境。以下是本窗口实际浏览器环境，确保端口空闲后才启动。逐套使用单独截图目录并在每套前后比对四项外壳与固定基线。回归按表述顺序逐套执行，不能和其他脚本共用浏览器上下文。

```sh
cd /tmp/lexi-mistake-filter.qAkdsJ/final/site
export LEXI_DATA_DIR=/tmp/lexi-mistake-filter.qAkdsJ/database
export LEXI_APP_ORIGIN=http://127.0.0.1:42101 LEXI_PWA_ORIGIN=http://127.0.0.1:42101 LEXI_ISOLATED_PREVIEW=1
export LEXI_PWA_PLAYWRIGHT=/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright
export LEXI_PWA_CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
export LEXI_V4_PUBLIC=/tmp/lexi-mistake-filter.qAkdsJ/v4/public
node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 42101
```

测试端按相同环境在相同目录设置 LEXI_PWA_SHOTS、LEXI_INTEGRATION_SHOTS 为新的独立目录。专项命令 `node --experimental-default-type=module --experimental-strip-types tests/mistake-filter-browser.mjs`。浏览器证据与临时数据库仅保留在本机临时根，不随提交保存。

已核对直接子进程 61717 的监听和实际工作目录，用原进程句柄停止。42101 和 API 临时端口已释放，无本窗口常驻服务。主仓库三项原文件哈希与开工一致，3000、41961、42035 仍在，其他窗口与所有原服务保持原样。无正式库、主站、main 合并、推送、发布、真实 AI 或远程备份操作。最新轮数本地估计 61。停止开发写入，等待总协调在四窗口均收尾后固定交付 HEAD，审差异并独立复验。HANDOFF.md 仅末尾追加，合入时保留其他记录。
