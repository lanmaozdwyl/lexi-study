# 词舟 0.10.0 · 窗口 C · content-quality

2026-12-13（洛杉矶） · 进展按时间顺序记录，当前状态见末节。

- 聊天 `01a26f35-f0e4-7f12-b4c2-0a7e72d9a0bf`，已挂接 `/Users/lanmao/.codex/worktrees/content-quality/lexi-study`，分支 `codex/content-quality`。
- 固定基线 `e51d8eb583ccb77ba6390f00889b4b0f1a35e996`。执行依据为 `/Users/lanmao/.codex/worktrees/integration-v0.9/lexi-study/docs/parallel/v0.10-prompts.md` 窗口 C 和恢复段。参考分支另有文档提交 b22f2aa。
- 临时根 `/tmp/lexi-content-quality.YLlJTB`，LEXI_DATA_DIR 为其 database 子目录，LEXI_APP_ORIGIN 与 LEXI_PWA_ORIGIN 均为 `http://127.0.0.1:41963`，LEXI_ISOLATED_PREVIEW=1。仅回环、独立生产构建、临时账号和独立 Chrome 上下文。日志与截图留在临时根。无正式库、正式备份、推送、发布或合并。
- 恢复前按 [RECOVERY](../RECOVERY.md) 确认旧窗口停止写入。查聊天和附件、`git worktree list --porcelain`、本目录 `git status -sb -uall`、`git diff`、`git diff --cached`、`git log --oneline e51d8eb..HEAD`、未完合并、[交接](../../HANDOFF.md)、临时根及 `lsof -nP -iTCP:41963`。复用原树和数据库，保留未提交现场及其他窗口，预览中不得原地重建或改写 SW。每阶段双文档和本地提交，失败标 WIP。
- 目标为逐题复核 150 词与原 100 句、隔离保存 11 题修订候选、另写职场 50 句并按原三项匹配接入。三份 CSV、旧补句、ID 和进度不动。验收包括两套旧内容命令、新内容脚本与单测、全测、lint、构建、临时 API、隔离 Chrome 的换句朗读、填空、版本与记录验证。审阅为自行复核，尚需专业审核。

## 0 · 已初始化，开发待开始

核过聊天列表、空附件、所有分支和工作树，无同代号记录、目录、合并现场或临时库。创建后 HEAD 等于固定基线，工作区和暂存区干净。主目录 main 为 e40dab0，暂存区空，仅核对以下 SHA-256，不采用未提交修订。3000、41932、41941、41945 在监听，41963 空闲。本窗口尚未启动服务。compact-before-limit 开工本地记录估计 2 次，80 次预警，非后台压缩。下一步安装锁定依赖，读安装版指南和内容资料后逐题复核。

| 主目录只读文件 | SHA-256 |
| --- | --- |
| public/wordbooks/daily-life-50.csv | 86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6 |
| public/wordbooks/study-campus-50.csv | a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d |
| tests/integration-browser.mjs | 4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200 |

## 1 · 日常、校园与旧补句复核

初始化 `1a6fbe9`。Node 22.24.0，`npm ci --offline --no-audit --no-fund` 成功（既有 ESLint peer 警告，install.log）。已读 Next 16.5.1 App 的 public-folder、server-and-client-components 指南、两份旧审阅、前轮 C 报告、匹配和校验代码。核过三册基线字节，旧补句文件 SHA-256 为 `9c3b6a08d388825d74ebf2f7f315d2760ce5eb25dee4b66a893adf37b14753bb`。

[逐条审阅](../content-quality-review.md)已覆盖 D、S 两册原题 100 行与 100 条旧补句。按 CSV 对照题号、拼写、音标、目标义及三个干扰项共 100 行，标出指定的 9+2 题。完整题面下未发现两项都是当前词义的明确例子，遮词仍有歧义。S03、S26 解析和 S36 第二句等需再审。未改原文。`npm run test:wordbooks` 与 `npm run test:content` 通过，后者实测基线 150 词和 250 句。未启服务。最近本地轮数估计 16。下一步保存 11 题候选和逐题排除依据。

## 2 · 十一道候选待审

前两册复核 `bd57ea3`。新增 [revision-candidates.json](../../content/revision-candidates.json) 和复核表的独立试做问题。D05、09、13、16、30、36、38、43、49，S23、41。各留全量原字段、新十列、理由、原编号及仅允许另版主动加入的策略，状态均 pending-review。临时 Node 对照原文和真实导入结果，逐题仅在内存换对应行，11/11 预览成功、挖一空且书号变化。app、components、lib、public 未引用候选，原 CSV 和补句无差异。未启服务。下一步逐题复核职场、另存 50 句。

## 3 · 职场原题与原创补句

候选提交 `21894f6`。新增 [职场补句](../../content/workplace-second-examples.json) 一组 50 条。按基线导入书号、词条 ID 取原词，另写具体动作和场景。W01 接待访客转为代收快递，W41 打包量转为看建房照片，W50 屋顶施工转为薪资谈判。逐题表和待审清单已齐，未作教师审校。W14 的参会者范围、W22 和 W50 的读法、W46 解析的推断强度等列入复审。实查 150 题共 450 个干扰项，尚未发现明确同义双答案，语境推断及题目难度仍待试做。

首次临时审阅表对齐脚本误收三列候选索引而断言失败，按五列逐题表过滤后 150/150 与原拼写、音标、释义和干扰项相符，候选编号 11/11。Node 临时脚本用原真实导入结果核过新增 50/50 的绑定，300 个语境去重、单空、填回对照通过。基线三 CSV 和旧补句无差异。本地轮数估计 25。还未接入运行代码，下一步只扩展 secondExample 的输入和相应正向断言。

## 4 · 三册第二句接入

职场数据和复核提交 `d4dbaa1`。产品代码只在 [second-example.ts](../../lib/second-example.ts) 增加职场 JSON 输入。沿用精确 bookId、wordId、word 匹配及原详情和自测组件。旧 [second-example.test.ts](../../tests/second-example.test.ts) 仅把第三册改成同样的正向断言，未知版本、无书号及错误拼写仍逐词检查。

`node --experimental-default-type=module --experimental-strip-types --test tests/second-example.test.ts tests/content-expansion.test.ts tests/starter-wordbooks.test.ts` 通过 18/18（legacy-unit.log）。`npm run test:wordbooks` 和 `npm run test:content` 仍通过 100 词和 250 句旧基线，分别见 legacy-wordbooks.log、legacy-content.log。下一步固化 300 句、11 候选、版本和旧数据测试。

## 5 · 专项脚本与单测

接入提交 `ba9f6ac`。[质量脚本](../../scripts/verify-content-quality.mts) 调用原三册校验并补足第三册字节和 ID、旧补句哈希、三册试读和导出回导、运行时匹配、跨组去重、逐题编辑候选校验。[专项单测](../../tests/content-quality.test.ts) 含篡改字节、乱序、跨书、重号、缺词、多空、重复语境、候选漂移、原字段和待审状态、审阅表覆盖、改名归档恢复、编辑另存、无扩展字段的进度及带错题、排期、收藏、自评和拼写的快照。

`node --experimental-default-type=module --experimental-strip-types scripts/verify-content-quality.mts` 通过 150 词、300 句，另验 11 题。`node --experimental-default-type=module --experimental-strip-types --test tests/content-quality.test.ts` 首次通过 8/8（quality-unit.log）。首次单独 tsc 在构建前因 PageProps、LayoutProps 尚未生成失败。执行 `./node_modules/.bin/next typegen` 后，`./node_modules/.bin/tsc --noEmit --incremental false` 和专项 eslint 均通过。未改页面。下一步执行全测、生产构建、临时 API，额外从基线导出临时副本用于旧账号对照，浏览器全程独立上下文。

## 6 · 自动化与生产构建

在 `b7f4a05` 独立目录实跑。所有日志均在本任务临时根，TMPDIR 同指该根。版本仍为 0.9.0，统一版本由协调窗口处理。

| 命令 | 结果 | 日志 |
| --- | --- | --- |
| `npm test` | 138/138，0 跳过、0 失败，含 8 项新测试 | unit.log |
| `npm run lint` | 通过 | lint.log |
| `npm run test:wordbooks` | 旧双书 100 词 | wordbooks.log |
| `npm run test:content` | 旧三书 150 词、旧补句 100、合计 250 句 | content.log |
| 新质量脚本 | 150 词、300 句及 11 题候选独立验证 | quality.log |
| `npm run build` | Next 16.5.1，类型检查、49/49 页面通过 | build.log |
| `./node_modules/.bin/tsc --noEmit --incremental false` | 构建后再次通过 | typecheck.log |
| `npm run test:api` | 临时端口 57214，预览隔离会话、账号隔离、双端同步、旧进度、编辑另存、三册下载、导出、临时库备份等通过。脚本已退出 | api.log |

主构建无人使用时完成。原 SW 未改。下一步从 e51d8eb 导出旧版临时副本，单独构建，在 41963 先后运行新旧两版，用新建测试账号比对旧书和历史。仅本机验证。最近本地轮数估计 36。

## 7 · WIP 浏览器首轮，未验收

从 e51d8eb 执行 `git archive` 导出到临时根 legacy，独立离线安装与 49/49 生产构建成功（legacy-install.log、legacy-build.log）。[浏览器专项](../../tests/content-quality-browser.mjs) 的可选跨版本模式仅在空闲 41963 依次启动两份独立构建，共用本任务临时库和独立浏览器，不触及 41945。原构建 Ls1ZluG69ihdwz5FqgIXP，新构建 5Nm5x-u4hEd9fg9ZFq_vl。首轮 browser-1.log 已通过旧账号对照、填空、W01 原句和补句本机朗读。切回原句时跨页面文本定位命中两处，Playwright 严格模式报错。两服务已停。下一步只在可见详情卡核对原解析，重跑含 CSV 与另存的完整流程。

## 8 · 首次完整 Chrome 验收通过

修复 WIP `a0eb9ea` 的重复定位，按单词详情 article 查解析。browser-2.log 在 Chrome 159.0.8154.59 通过。两个独立构建用同一回环源顺序运行，从旧版创建临时账号、主动加入、答错 reception、收藏和自评，在新构建首次读取以及换句后，`/api/progress` 整包（含 revision、词条、错题、到期时间、收藏与自评）均与旧版相同。另一独立上下文验证试答不改进度、主动加入、数字键答题、填空换句、拼错纠正、重练自动出第二句、未开启记录时进度不变。改名仍匹配。下载实际 CSV 再上传，50 句和 200 个选项全部相同，账号不增书、不重置。编辑第一题另存后 50 个编号全新，修改行与未修改行均无旧补句，原书换句和记录仍在。

浏览器保留原生 speak 调用，监听实际提交的文本、localService 及可信 start/end 事件，并核对应用结束提示。W01 原句和补句使用 Samantha en-US，W13 minutes 和 W50 resume 补句使用 Daniel en-GB。无模拟事件，不评价人耳听感。320/390/1280px 布局宽度、键盘和触摸模拟通过。查看首批截图时，长图内固定底栏可能盖住详情标题。下一步补滚动后可见性和全部 50 个职场详情，重跑新版和旧相关脚本。两进程均已停。

## 9 · 扩展职场全册与屏幕检查

在 `1ad71e8` 的基础上加测每个职场词的原句、换句与高亮、不同宽度下的水平布局、新版独立作答和填空回落。browser-3.log、browser-4.log 均通过全册和新旧构建对照。W01 在三档宽度检查关键元素滚动居中后可命中，W02–50 在三档宽度循环分配，每词实点一次换句。Enter、空格、数字键与触摸模拟均实跑。新增版本作答后原书记录不变。各次运行含真实本机语音 4 次，均未评价听感。

初始 1280px 截图有三张底部重复顶部 87 行像素。改用软件渲染、足够大的窗口并等重绘后原样截取可见区域。复跑四张桌面图均无该重复。截图在 `/tmp/lexi-content-quality.YLlJTB/shots/`，trial、detail、cloze、edited 各有 -320.png、-390.png、-1280.png，详情和换句入口滚动后可见。原服务进程均已正常退出，未改应用样式。下一步从精确测试提交导出干净副本，跑最终自动化及已有内容、学习、语音和联合回归。

## 10 · 干净副本复验及候选文字终读

精确测试提交 `f87554c5fae51dea44e76721a044fcd194d64f95` 经 git archive 导出至临时根 final，日志 final-logs，截图 final-shots。锁定离线安装、专项合跑 9/9、全套 138/138、lint、旧两套脚本、新脚本、49/49 构建（6zwJdFQtVD3so0j67QY6Z）、独立 tsc、临时 API 61867 均通过。222 份客户端及服务端 JS 搜索命中全部 50 条职场补句，未命中 11 条候选英文句。41963 先后运行基线对照和五套浏览器回归，详见下节。原 SW 哈希不变，测试服务已停。

逐句回读候选发现 D36 的理由仍提及早期草稿的镜头，D16 解析提到货架间等未明说的细节。本阶段仅修正两条候选解析和四条修订理由（D05、16、30、36、38、49）。原字段与建议英文均不变。复测质量脚本和 8/8 专项通过（recheck-quality.log）。下一步从此次提交再作干净副本全量复验，复核服务与交接。

## 11 · 最终复验与交接

**窗口 C 已完成本地验证。收尾提交后停止开发写入，等待总协调窗口独立审查。** 本分支仅在 [second-example.ts](../../lib/second-example.ts) 中接入职场补句。没有改导航、样式、版本、依赖、数据库结构、下载文件或 SW。版本标记仍为 0.9.0，0.10.0 的集成和版本调整由总协调处理。

### 内容与版本

- 最终受测提交 `0666fddfb5df3aed13eaf21cbe5d3938c6ef64c9`，最后一项测试代码提交 `f87554c5fae51dea44e76721a044fcd194d64f95`，应用接入提交 `ba9f6ac1590dcecd96a34322dbedf57257b66460`。受测提交之后只补本报告和 HANDOFF。可用 `git log -1 --format='%H %s' codex/content-quality` 查交接提交，用 `git log --reverse --format='%H %s' e51d8eb..codex/content-quality` 逐阶段核对。
- [逐题表及待审清单](../content-quality-review.md)记录三册各 50 题、450 个干扰项、100 条原有补句和 [50 条原创职场补句](../../content/workplace-second-examples.json)。150 个原句加 150 个补句共 **300** 个不同语境。每句按目标词挖一空并复原通过。完整题面下自查未发现明确的同义双答案。遮词后，仍有场景容许多种补法，部分干扰项也偏易。
- [11 道修订候选](../../content/revision-candidates.json)均为 `pending-review`，在内存中逐题试编，未接入应用或计入 300 句。若通过独立审核，只建议另版供用户主动加入，保留原书，不自动迁移。优先盲测这 11 组，核 W14 的身份边界、W22 和 W50 的读法、S03、S26、W46 的解析依据等。未进行专业教师签审、逐词外部词典核对、学习者试做或人工听辨。
- 下列原件在工作树与固定基线间均无差异。三册的 `-w1` 至 `-w50` 均逐个按书号、词条 ID 和拼写匹配。改名、归档恢复和回导原书保留关联，另存修改版不会套用原补句。

| 原件 | SHA-256 | 原书号 |
| --- | --- | --- |
| daily-life-50.csv | `be12a824776e32dca3b89852a8bf4fab203d8d1bf9baec7f9d19337c1e765125` | `custom-82f40035129716f0c5be6a83b60e5ccf7a19178685f68e0742ff1a8bbae1f661` |
| study-campus-50.csv | `29f800949331eb10c7013cb56d293bd51defe4063ab47ef629720cb865aada95` | `custom-bd57166a51e9271d6d1dbef6389548d25281fdf7b37b4f53a00c30f1bc6afe6d` |
| workplace-50.csv | `6a777485b9b89e48d12a1f793cc15ccd696a32e609da80e8097e4a6a72183ff2` | `custom-b9b4452ef4cd2c0da9c78c9b8346c09ad669bb0664fa9cbb98b8482d31f904ff` |
| content/second-examples.json | `9c3b6a08d388825d74ebf2f7f315d2760ce5eb25dee4b66a893adf37b14753bb` | 原两册共 100 句 |

### 最终副本实测

从受测提交用 `git archive` 导出至 `/tmp/lexi-content-quality.YLlJTB/verified`，与提交的 10 个变更文件逐一比对一致。日志均在同级 `verified-logs/`。整个复验退出码 0。

| 验收 | 结果与日志 |
| --- | --- |
| 锁定依赖与自动化 | 离线安装成功，质量脚本 150 词、300 句及 11 项独立候选。专项 8 项加原匹配 1 项，合跑 9/9。全套 138/138，无跳过。lint 通过。见 install、quality、dedicated、unit、lint 日志。 |
| 旧校验器 | test:wordbooks 核前两册 100 词，test:content 核三册 150 词和原有 100 条补句，仍应显示 250 句。两套原命令和原校验器均保留。见 wordbooks.log、content.log。 |
| 生产构建与类型 | Next 16.5.1 构建 49/49，BUILD_ID 为 `5THUp-gUjXdm2LVVa0Poy`。构建后独立 tsc 通过。检索 .next/static 和 .next/server 下 222 份 JS，50 条职场补句均出现，11 条建议英文题面命中 0 条。见 build.log、typecheck.log。 |
| API | 127.0.0.1 的临时端口 49711。注册、登录、隔离、双端同步、导出、导入、编辑另存、历史保留、三册下载和临时库备份等通过。见 api.log。 |
| 跨构建 | 旧版 `Ls1ZluG69ihdwz5FqgIXP` 实际创建临时账号并答错、收藏、自评，新版打开同一旧词并换句。换句前后服务端进度整包与旧版深度相等，含 revision 和复习时间。见 upgrade.log。 |
| 五套回归 | Chrome 159.0.8154.59 顺序跑 content-expansion、integration-v09、study-framework、word-audio、content-quality，全部通过。见对应的 `名称-browser.log`。旧语音脚本另测模拟异常和禁用语音时的回退。 |
| 浏览器专项 | 职场试读、主动加入、50/50 详情换句和高亮，W01 两种语境填空、改错及重练，改名、真实下载回导 50 题和 200 选项、另存与独立作答、旧记录保留通过。原生朗读 W01 两句及 W13、W50 补句，文本、本机语音和可信 start/end 事件符合预期。 |
| 视口 | 键盘及触控模拟通过。截图在 `/tmp/lexi-content-quality.YLlJTB/verified-shots/`，trial、detail、cloze、edited 各 320、390、1280px 共 12 张。四张桌面图未再出现 87 行重复。未做手机真机、Safari 或全站集成验收。 |

安装时保留原 ESLint peer 依赖警告，旧 content-expansion 浏览器脚本有 Node 模块类型识别警告。两者均未导致失败。此前临时表筛选、构建前路由类型、严格定位和截图问题及复测见第 3、5、7–9 节。

### 复验命令与运行状态

以下为本次命令和环境记录。安装和构建只在未被预览使用的独立导出目录进行。跨版本模式要求已分别构建的 legacy 和 verified、存在的临时 database 与截图目录，以及空闲的 41963。它会自己依次启动及停止两个进程。普通模式只连接本任务隔离服务。需要本机 Chrome、Playwright 和可用的本机英语语音。重新留图时使用单独的输出目录以保存既有证据。

```sh
export ROOT=/tmp/lexi-content-quality.YLlJTB
export TMPDIR="$ROOT" LEXI_DATA_DIR="$ROOT/database"
export LEXI_APP_ORIGIN=http://127.0.0.1:41963 LEXI_PWA_ORIGIN=http://127.0.0.1:41963
export LEXI_ISOLATED_PREVIEW=1 NEXT_TELEMETRY_DISABLED=1
export LEXI_PWA_PLAYWRIGHT=/Users/lanmao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright
export LEXI_PWA_CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
cd "$ROOT/verified"
npm ci --offline --no-audit --no-fund
node --experimental-default-type=module --experimental-strip-types scripts/verify-content-quality.mts
node --experimental-default-type=module --experimental-strip-types --test tests/content-quality.test.ts tests/second-example.test.ts
npm test
npm run lint
npm run test:wordbooks
npm run test:content
npm run build
./node_modules/.bin/tsc --noEmit --incremental false
npm run test:api

# 跨版本模式
LEXI_QUALITY_LEGACY="$ROOT/legacy" LEXI_QUALITY_SHOTS="$ROOT/verified-shots" node tests/content-quality-browser.mjs

# 普通模式仅在上述跨版服务退出后运行。先启动本次服务，确认 Ready 和监听 PID 后在同一环境执行五套脚本。
node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 41963
```

```sh
node tests/content-expansion-browser.mjs
node tests/integration-v09-browser.mjs
node tests/study-framework-browser.mjs
node tests/word-audio-browser.mjs
node tests/content-quality-browser.mjs
```

实跑时用退出钩子只关闭本任务启动的普通模式进程。各套后复查 public/sw.js 的 SHA-256 均为 `d7b34286efbabd21664ecfba256648bbed6d31e2f357917b79b81d8013ddb55d`，未运行改写 SW 的更新测试。未在服务使用中的目录重建。

交接前检查 41963 和本次各临时 API 端口 57214、61867、49711 均已停止。保留临时根、构建、日志、截图与测试库供本机复查。3000、41932、41941、41945 仍由开工时的进程监听。主目录开工三项 SHA-256 和 Git 状态未变，未纳入五处词条修改。未操作或备份正式数据库，未合并、推送、发布或移除任何工作树。收尾前本地轮数检查未触及 80 次预警。

本次代码与内容已全部提交，收尾仅更新两份交接文档。总协调可从固定基线独立审查本分支的 10 个文件及上述证据。待专业审核的 11 题继续与应用隔离。
