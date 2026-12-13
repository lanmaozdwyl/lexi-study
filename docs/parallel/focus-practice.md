# 词舟 0.10.0 · 窗口 A · focus-practice

2026-12-13（洛杉矶）。生词本专项练习、看中文选英文、听发音选释义、混合题和错词重练。每阶段进度按时间追加，以末节为准。

## 现场与恢复

- 原聊天 `01a26f35-9eac-7e23-abb1-2c6375120218`，挂接 `/Users/lanmao/.codex/worktrees/focus-practice/lexi-study`，分支 `codex/focus-practice`，固定起点 `e51d8eb583ccb77ba6390f00889b4b0f1a35e996`。以 `/Users/lanmao/.codex/worktrees/integration-v0.9/lexi-study/docs/parallel/v0.10-prompts.md` 窗口 A 段为准。
- 独立临时根 `/tmp/lexi-focus-practice.bu2Ta3`，预留 127.0.0.1:41961，数据放 database，测试日志和截图分别放 logs、shots。临时文件可能被系统清理。未操作正式数据库或正式备份。
- 接替时先确认旧聊天停止写入，按 docs/RECOVERY.md 核对附件、git worktree list --porcelain、git status -sb -uall、git diff、git diff --cached、git log -6 --oneline、合并状态、HANDOFF、临时根与 lsof 监听。复用现场和未提交文件。不要原地重建正在预览的构建、跑 SW 更新、重建任务或改主目录。
- 运行环境如下，均在本任务独立目录使用。仅在端口空闲、已有服务停止后启动。

```sh
export ROOT=/tmp/lexi-focus-practice.bu2Ta3 LEXI_DATA_DIR=/tmp/lexi-focus-practice.bu2Ta3/database LEXI_APP_ORIGIN=http://127.0.0.1:41961 LEXI_PWA_ORIGIN=http://127.0.0.1:41961 LEXI_ISOLATED_PREVIEW=1 NEXT_TELEMETRY_DISABLED=1
export LEXI_PWA_PLAYWRIGHT=/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright LEXI_PWA_CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' LEXI_PWA_SHOTS=/tmp/lexi-focus-practice.bu2Ta3/shots
```

## 01 · 初始化

- 主目录 main e40dab0 及参考目录 codex/integration-v0.9 b22f2aa 已只读检查。主目录暂存为空，两份 CSV 和未跟踪 tests/integration-browser.mjs 的 SHA-256 与 0.9 集成报告末表一致。保留 3000、41932、41941、41945。初查未发现同任务聊天、分支、工作树、合并、报告、临时根或进程，41961 空闲。新工作树起点核对干净。开工轮数本地估计 3，预警 80。
- 进行中。仅建立本报告和 HANDOFF，尚无应用测试或服务。下一步离线安装、读本版 Next 指南，分阶段交付组题与单测、/practice 与生词本入口、浏览器验收和交接。仅本轮保存成绩，检查统计、归档、跨账号与语音清理。公共导航、版本、依赖、学习室留给协调窗口。
- 验收计划包括 npm test、npm run lint、npm run build、npm run test:api、npm run test:wordbooks、npm run test:content、固定数据专项和隔离 Chrome 320/390/1280 宽度，区分设备语音事件、模拟与人工评听。

## 02 · 组题与判分

- 初始化提交 `bf54471`。Node 22.24.0 下 `npm ci --offline --no-audit --no-fund` 安装 357 包，沿用 ESLint 插件既有 peer 提示。最初查找带数字前缀的文档目录未找到，改查安装版 Next 16.5.1 的 app/getting-started 和 api-reference，已读页面与布局、导航、服务端和客户端边界、use client 与 CSS Modules 指南。
- 新增 `lib/focus-practice.ts`、`tests/focus-practice.test.ts`。仅用在用书和可见 ID，范围与词书取交集。题量 1–100，预告取实际可组题数。目标词来自所选范围，干扰项可从当前空间全部在用词条取，支持单词专项。按拼写合并已知义项，排除同形、相同音标、共享释义、泄露目标拼写及非中文提示，题目保留独立 ID。无安全干扰项跳过，最多 4 项。该规则依赖词库已有释义与音标，不能判断所有自由文本的语义等价。
- `node --experimental-default-type=module --experimental-strip-types --test tests/focus-practice.test.ts` 8/8，通过同形词、去重、归档、减项、乱序答案、重复点击、切换、重练与隔离检查。专项 ESLint 通过。首次 `tsc --noEmit --incremental false` 缺原有 PageProps、LayoutProps，运行 `node_modules/.bin/next typegen` 后同命令通过。未修改原有页面或配置。日志见 logs/install.log 和 logs/unit.log。
- 本地轮数估计 18。未启动服务。下一步接入 /practice 和生词本入口，验证交互、听力与结果隔离。

## 03 · 独立页面与入口

- 上一阶段 `cfefe2c`。新增 `app/(workspace)/practice/page.tsx`、`components/focus-practice/{practice.tsx,training.tsx,practice.module.css}`，仅在 `components/word-collection/collection-page.tsx` 加入口。默认已收藏，支持改练全部、按词书筛选、题数预览和自定义。使用文字、听音或文字起步的交替混合模式。题目不写 URL。缺语音可切换当前和后续为文字，保留已完成项。结果分对错与揭晓，重练重新打乱，允许逐词进详情及主动收藏、自评。
- 复用 PronunciationControls → lib/word-audio.ts，听力作答前仅传单词给本机点播，不渲染拼写、标签、原句或控制词条的链接。复用生词本 controls 和既有账号同步。按账号和本机离线访问标记限制显示，归档时结束原轮次。按 Next Activity 指南在离页清理本轮状态。共用顶栏未识别 /practice，仍回落“账号与同步”，需协调窗口接导航和面包屑。
- 执行 next typegen、tsc --noEmit --incremental false、页面与组件 ESLint、专项单测 8/8，均通过。尚未启动服务。下一步全量回归、真实 Chrome 和跨账号验证。

## 04 · 首轮回归

- 页面提交 `3eaba47`。串行执行 `npm test` 138/138（0 跳过）、`npm run lint`、`npm run build`（类型及静态页面 50/50，含 /practice）、`npm run test:api`（临时端口 55595，注册登录、同步去重、隔离、导入归档、导出与临时备份等）、`npm run test:wordbooks`（两册 100 词）、`npm run test:content`（三册 150 词，250 句）全部通过。工作区干净，SW v4 SHA-256 仍为 d7b34286efbabd21664ecfba256648bbed6d31e2f357917b79b81d8013ddb55d。
- 日志在临时根 logs/<脚本名>.log。API 测试服务已停。轮数本地估计 27。下一步启动本任务独立生产预览，编写并执行浏览器专项。

## 05 · 游客与听力浏览器实测

- 回归记录 `8c7f6e5` 后按开头参数启动独立生产构建，仅监听 127.0.0.1:41961，PID 75642，日志在临时根 preview.log。/practice HTTP 200，未覆盖已运行的构建。
- 新增 `tests/focus-practice-browser.mjs`。执行 `node tests/focus-practice-browser.mjs` 两轮通过（logs/browser-01.log、browser-02.log）。初版脚本 ESLint 有后续账号测试用的未使用导入，移除后通过。Chrome 159.0.8154.59 隔离游客从生词本进入，空集无题、切换全部得 8 个不同 ID。触屏核对自定义题量、混合、揭晓、重练、退出和游客无进度写入。单收藏词听力题核对拼写、例句与答案标签隐藏，选对后进详情。
- 真实 Web Speech 本机美式 Samantha、英式 Daniel 收到完成事件，重播与停止通过，未人工评听。另启 `--disable-speech-api` 的独立 Chrome，确认 API 不存在，改为文字后连续完成 2 题。320/390/1280px 实测没有横向滚动，主区按钮高度至少 44px。截图在 shots 下，empty、setup、text、listening 分三种宽度，no-voice-320。初次全页截图跨宽度时底部出现重复顶栏图像，DOM 与重新实截核对仅一处，已改为滚回顶部后截取。
- 下一步补真实账号、跨标签、归档恢复、长词、结果与服务端对照。

## 06 · 真实账号与统计对照

- 游客脚本提交 `868f1c8`。扩展同一浏览器脚本，浏览器真实注册并导入自编两词（80 个字母长词和另一语境 allocate）。专项前用临时 API 设有正式错答、排期、每日计划及开启的拼写记录。账号场景只替换语音引擎以固定播放时长，确认忽略远程声音，未操作时无播放。
- 首次扩展运行（logs/browser-03.log）结果页已有同名单词标题，等待这个标题时页面仍在 /practice，过早核对路径失败。改为等待准确详情路由与听写入口，`node tests/focus-practice-browser.mjs` 复跑通过（browser-04.log），专项 ESLint 通过。
- 实测筛选四、六级和自定义书、模糊、不认识、待巩固、收藏，键盘和搜索框互不干扰。跨书 3 个 ID 含两个 allocate，混合一对一错一揭晓，双击答题只记一次，重练仅原错词。对比练习前后整个 /api/progress 响应一致（revision 10，待传 0），正式错词与排期、活动、计划、拼写均未改。主动取消收藏、自评认识后 revision 恰增 2，除 wordCollection 外逐项相同。详情跳转 ID 正确。
- shots 下 long-word、long-answer、long-results、summary 各有 320/390/1280px 截图，宽度与按钮检查通过。轮数本地估计 41。下一步补跨标签归档、登录过期、换号与清理验证。

## 07 · 归档、会话与换号

- 统计对照提交 `fb13b43`。继续扩展同一浏览器专项，`node tests/focus-practice-browser.mjs` 全流程和脚本 ESLint 首轮通过，见 logs/browser-05.log。仅此账号上下文通过模拟语音保持播放，验证不选远端、揭晓、退出和离页停止，浏览器返回不恢复旧题。原账号、会话请求、词书、跨标签事件与 SQLite 同步使用临时服务真实流程。
- 两次跨标签归档和恢复分别终止听力与结果，已归档词书不能再选，全部自定义词书归档时仍可选 8 个体验词。修订号只增 4，历史与标记不变。通过临时会话的 DELETE 接口模拟过期，在焦点同步检测后清空页面和播放，GET 进度返回 401。原账号重登数据完全相同，退出到游客再切换另一新账号，未出现旧练习、旧词或待传队列。新账号揭晓和刷新不写进度。
- 下一步复核实现和截图，串行回归既有浏览器流程与最终专项，核对服务、工作区与交接。

## 08 · WIP 覆盖特殊释义

- 隔离脚本提交 `cc82eb1`。额外复核时用真实导入发现，若中文释义整体被括号包住，去掉注释后为空，部分同义选项可能未去重。新增第 9 项固定回归，首跑 8/9，见 logs/parentheses-failed.log。此节点未通过验收。下一步保留完整规范化释义键再比较分义项，复跑全部检查和浏览器。运行中的旧构建保持不动，另导出临时副本构建。

## 09 · 修复特殊释义去重

- WIP `94be55e` 已有对应修复。lib/focus-practice.ts 在拆分义项前保留完整规范化文本，因此整体括号释义、单字“或”与重复选项仍能比较。新增回归保持原断言，专项 9/9 与专项 ESLint 通过，见 logs/unit-09.log。
- 下一步用 git archive 导出修复提交至临时根 final，离线安装，所有应用检查及回归独立构建。旧预览只在确认是本窗口 PID 75642 且新副本构建成功后停止，再用 41961 启动新副本。

## 10 · 最终功能提交的独立构建

- 准确功能与测试提交 `62b06451148ea11399736f86e1f6228535acced5`，用 git archive 从该提交导出到 `/tmp/lexi-focus-practice.bu2Ta3/final`。执行 `npm ci --offline --no-audit --no-fund`、专项 9/9、`npm test` 139/139 零跳过、`npm run lint`、`npm run build` 50/50（含 TypeScript）、`npm run test:api`（临时端口 61262，已停）、`npm run test:wordbooks` 和 `npm run test:content` 全部通过。结果详见临时根 final-logs。未修改正在服务的 .next 或 SW。
- 本地轮数估计 52。下一步仅替换本任务 41961 的旧预览进程，串行复跑专项和相关原有 Chrome 测试。
