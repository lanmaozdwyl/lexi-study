# import-overlap · 词舟 0.14.0 窗口 D

## 开工 · 2026-12-14 洛杉矶 · WIP

- 聊天 01a27805-fe96-7f52-a042-bec688126fa2。当前窗口独立负责导入预览的本机同形词对照。已核对最近聊天、附件、各工作树、分支与历史，没有同任务旧现场。开工轮数本地记录估计 1，80 预警，未提供自动压缩接口。
- 从固定验收基线 9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4 新建并挂接 /Users/lanmao/.codex/worktrees/import-overlap/lexi-study，分支 codex/import-overlap。开始时索引、工作区干净，无未完合并。参考树 /Users/lanmao/.codex/worktrees/integration-v0.13/lexi-study 的 135365b 含本轮提示词。
- 本任务临时根 /tmp/lexi-import-overlap.dMWxNi。LEXI_DATA_DIR=/tmp/lexi-import-overlap.dMWxNi/database，LEXI_APP_ORIGIN 与 LEXI_PWA_ORIGIN 均为 http://127.0.0.1:42104，LEXI_ISOLATED_PREVIEW=1。42104 绑定探测空闲，未启动服务。保留原监听 3000、41961、42035 和所有其他任务。主目录 main 4695265 原三项只读验 SHA-256，见临时根 main.sha。
- 只改导入组件，新增专用组件、逻辑与两份测试，另维护本报告和本树交接。先独立离线安装，读 Next 指南、现有解析、目录与测试。再依次验证去重和边界、页面生命周期、同步隔离与实际导入。风险包括共享词条误计、旧文件迟到、账号变化和重试重复提交。保留原校验、容量、成绩和协议。
- 尚未验收。计划跑通用九项、专项及五套串行 Chrome，保留截图、日志与每套前后四项外壳哈希。只用临时合成数据和模拟 AI，未动正式库、主站或执行正式备份。
- 中断先确认原窗口停写，再核对附件、git worktree list --porcelain、git log -5 --oneline、git status -sb -uall、暂存与未暂存、未完合并、临时根、服务归属与日志。沿用本树与现场，不覆盖在用构建。后续记录按时间追加。

## 比对逻辑通过，页面 WIP

- 初始化 e14b21f。Node 22.24.0，npm ci --offline --no-audit --no-fund 在本树安装 357 包，已有 ESLint 同伴依赖警告，未改依赖。已读 Next 16.5.1 的 use-client、组件边界、preserving-ui-state 和 CSS Modules 指南。历史 e51d8eb583ccb77ba6390f00889b4b0f1a35e996 的 public 已单独解至临时根 v4/public。
- lib/import-overlap.ts 复用原预览，仅有效文件再用原分隔解析器取真实起始行号。忽略大小写、首尾空白，连续空白按一个空格比，保留连字符及不同撇号。按拼写组列原行及独立 ID，多个词书共用时保留所有书名。只取 catalogBooks 和 catalogWords 的在用数据，不读作答明细，不改词条。
- tests/import-overlap.test.ts 5/5，合跑原 wordbook-import、wordbook-editor、collection-filter、report-overlap 共 30/30，含 100 行对 500 词、重复导入与原记录。日志 special.log、logic.log。首次裸 tsc 缺 Next 生成的 PageProps 和 LayoutProps，见 logic-types.log，运行本树 next typegen 后 tsc --noEmit 与两文件 ESLint 通过。
- 尚无测试服务。下一步接入导入页，验证重选、取消、离页、跨标签、同步重试和窄屏。

## 导入页接入，联测 WIP

- 比对逻辑提交 442097e。components/wordbook-importer.tsx、新增 components/import-overlap/comparison.tsx 和 comparison.module.css。有效文件才提供明确的展开按钮，收起即移除候选。只向比对组件传自定义词书和元数据，沿用现有学习空间订阅与本机访问标记。无新增请求、存储、URL 参数或日志。原确认、整书校验、主动提交与排队函数不变。
- 清除选择会重置文件名、书名、来源、确认、错误与展开状态。每次读文件使用独立序号，读完和提交前复核空间。换号重新挂载，过期隐藏表单，处理跨标签撤权、浏览器 pagehide 和 Next Activity 隐藏。保留公开模板与三册下载入口。
- 本树 ESLint 专项、类型、生产构建 Bcg0TRqxqzdZ0LHwLizLa 52/52、构建后类型均通过。仅本窗口启动并核实 127.0.0.1:42104，初验 PID 52448，目录为本树，实际打开临时根 database/lexi.sqlite。勿覆盖此构建。
- initial/content-expansion 50 题与 200 个选项通过。初验内联脚本第一次 shell 重定向位置有误，未执行，修正后 initial/smoke 键盘展开、两个同形词、触控取消及 320/390/1280 无横向溢出，两套前后四项外壳均一致。已看初图，桌面截图滚动未稳定，后续专项等待画面稳定再截图。下一步补全浏览器专项并跑通用及串行复验。

## Chrome 专项通过，通用复验 WIP

- 导入页提交 458c3df。新增 tests/import-overlap-browser.mjs，专项初验在本树独立构建上跑。scratch/guest 通过。check1、check2 注册返回 400，合成用户名取 UUID 前十位含连字符，改用八位。同期核对夹具，把归档和改名改为原协议的扁平字段。check3 在跨标签退出后误等生词本页的“本机体验”超时，改等导入页自身的访客保存提示。原功能与断言目标未放宽。每次执行的四个外壳前后一致。
- check4/import-overlap/run.log 全部通过。Chrome 159.0.8154.59，真实选择文件输入、原文件校验、100 词 TSV、键盘与触控、取消事件与按钮、旧读取迟到、pagehide 事件、站内导航返回。双账号独立上下文，同一浏览器两页切换及会话过期重登，另一页归档与恢复会刷新已打开的候选。
- 预览关闭时无候选，展开无请求。实测 2 行对应 3 个已有 ID，屏蔽归档和另一个账号。浏览器存储、待传、完整账号导出、进度及修订不变。真实下载 3 次。主动提交 1 本，模拟服务端已提交后回执丢失，同一操作重传，修订 11 → 12，队列 1 → 0，原题排期、成绩和其余进度逐项不变，新增词无旧成绩。无需真实账号或正式库。
- 临时根 check4/import-overlap/shots 下 6 张截图。复查宽 320 的摘要会折至第二行，计划缩短文案，补强只读与在途测试后从固定功能提交独立验收。初验服务已按子进程、工作目录、实际临时库和监听核实后经原终端结束。轮数本地记录估计 41。

## 窄屏和在途操作复验通过

- 浏览器专项初稿 10f77a1。缩短计数文案，提示同形仍可导入，已确认过期时明确提示重新登录。测试补充站内离页后旧读取成功、实际计数文案、另一标签发出归档而未获回执时的在用词条变化与重新展开。
- 初验停止后本树重建 5Ak19fSw0gSMVM5_Oiuuv，52/52，ESLint 专项与类型通过。check5/import-overlap 全部通过，含挂起归档时的非空队列及服务器进度对照、触控和键盘。外壳四项一致，6 张截图保留。已核实并从原终端停止本次子进程，未留测试服务。
- 下一步从此提交用 git archive 独立解出临时根 final/site，重新离线安装与通用验收，再按既定顺序复跑五套 Chrome，通用结论仍为 WIP。

## 固定功能提交的独立通用验收通过

- 以 e48d9efa53cf0e1635c4ee5a7b35ccc0164ab32a 为功能和测试提交，git archive 单独解出 /tmp/lexi-import-overlap.dMWxNi/final/site，复核六份开发与测试文件及原四套浏览器脚本、依赖清单和锁文件逐字节一致。独立 npm ci --offline --no-audit --no-fund。命令及日志见临时根 final/commands.log、final/results 和 final/*.log。
- npm test 245/245，失败、跳过、取消均为零。另跑 node --experimental-default-type=module --experimental-strip-types --test tests/import-overlap.test.ts 5/5，已含在 245 中。npm run lint、npm run build（52/52，构建 ID 0R6ZXInMN2WhGdavuLtvZ）、node node_modules/typescript/bin/tsc --noEmit 通过。
- npm run test:api（127.0.0.1:60440，临时根 final/tmp 下独立库，脚本自行结束和清理）、test:wordbooks、test:content、test:quality、test:ai 均通过。三册 150 词、300 个语境及 11 份候选，AI 仅本机模拟响应。三项主目录原文件哈希再次一致。轮数本地记录估计 50。
- 当前无本任务服务。终验仍待从 final/site 启动 42104，顺序跑五套 Chrome，逐套核验外壳与截图。

## 本机终验通过，停止开发写入，待协调审阅

2026-12-14 洛杉矶。基线 9ebcbd54aa0a9914c3161dc95b2610c7d99da1b4，功能与测试 e48d9efa53cf0e1635c4ee5a7b35ccc0164ab32a。通用记录 172a52f。验收后仅追加本报告与 HANDOFF.md，最终文档提交以 git rev-parse codex/import-overlap 为准。原窗口完成本地提交即停写，未合入任何其他分支。

### 入口与边界

在 /wordbooks/import 选择通过原校验的 CSV 或 TSV，点击“查看已有同形词”。可用 Enter 或空格展开，用 Tab 进入可滚动列表。按导入行和已有词条 ID 分别计数，保留行号、两边的原始拼写与中文释义、所有在用来源书名。对照不判定义项相同，不删词、不写入、不合并成绩。相同整书沿用既有内容 ID。仍须用户确认并主动生成，原文件 200000 字节、生成词书 180000 字节、单书 100 词、10 本与 500 词总量上限不变。

### 串行 Chrome 终验

临时根 /tmp/lexi-import-overlap.dMWxNi。final/site 使用上述功能提交，运行 node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 42104。应用、PWA、临时数据与隔离设置同开工段。LEXI_V4_PUBLIC=/tmp/lexi-import-overlap.dMWxNi/v4/public，LEXI_PWA_PLAYWRIGHT=/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright，LEXI_PWA_CHROME=/Applications/Google Chrome.app/Contents/MacOS/Google Chrome。每套使用 node --experimental-default-type=module --experimental-strip-types tests/名称-browser.mjs。LEXI_PWA_SHOTS、LEXI_INTEGRATION_SHOTS 和 LEXI_IMPORT_SHOTS 指向各套独立的 shots 目录。

|顺序|用例|结果|截图数|
|---|---|---|---|
|1|study-framework|学习、编辑新版本、同步与跨书练习通过|脚本仅保留日志|
|2|content-expansion|原 50 题、200 选项、三种宽度通过|脚本仅保留日志|
|3|collection-filter|筛选、账号切换、导出与重试通过|13|
|4|integration-v013|报告、两标签离线与补传、两次下载通过|7|
|5|import-overlap|同形异义、取消迟到、双账号、同步中重开与重传通过|6|

- final/browser-results、final/各名称/run.log、before.sha、after.sha 和 shots 留在临时根。五套均与基线四个外壳文件逐项核对，前后共 40/40 相符。仅在独立归档副本复验。final/screenshots.sha 的 26 张 PNG 校验通过。
- 终验专项实测 320、390、1280px 键盘及模拟触控，无横向溢出。对照开关未发请求，文件标记未出现在 URL 或控制台。有效 CSV 的 2 行对应 3 个词条，含共用 ID、重命名和中文异义。空文件、重复、超限、错误类型和非 UTF-8 未产生候选。合法 100 行 TSV 全题预览通过。手动取消、文件选择器取消事件、换文件、离页中迟到、过期、退出和换号均未复现旧数据。
- 双标签挂起归档期间重新展开仍排除归档项，非空队列及服务端进度未受比对影响。账号导出实际下载 3 次，剔除导出时间后与服务器一致。主动导入 3 词 1 本，仅新增词书并切换当前书。回执丢失后以相同操作再发，修订 11 → 12，待传 1 → 0，原作答、复习、收藏和拼写进度均未变。另一个账号未受影响。
- 测试用例仅使用临时账号。触控与屏宽用桌面 Chrome 159.0.8154.59 模拟，文件选取通过浏览器输入控件，取消事件与 pagehide 包含脚本触发，未测手机原生文件选择器、实机、Safari 或系统级页面缓存。完全断网时仅依据现有本机访问状态，服务器会话过期须等现有同步确认。比对仅识别拼写，不推断语义。
- 终验服务实际打开本任务 database/lexi.sqlite。PID 60556 仅作历史记录，已核实归属后从原终端停止，42104 无监听，无本任务长操作。保留全部工作树、临时库及其 WAL、构建与证据，临时根可能由系统清理。主目录 main 三项原文件与 main.sha 相符，索引未动，原监听 3000、41961、42035 仍在。未改公共入口、版本、依赖、原测试、外壳或协议，未操作正式库、切换主站、推送或发布。
- 收尾前轮数本地记录估计 56，未触发 80 预警。下一步待协调窗口固定本分支最终 HEAD、独立复验并决定纳入。交接末尾可能与其他窗口追加记录冲突，应保留各方内容。
