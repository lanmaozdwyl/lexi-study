# 窗口 C · 词库复核、第二例句与职场沟通

2026-12-13（洛杉矶），任务 `content-expansion`。当前阶段见文末。原聊天 `01a26eed-b117-7d71-a460-8fcd551ea147`。

## 初始化与恢复

- 独立目录 `/Users/lanmao/.codex/worktrees/content-expansion/lexi-study`，分支 `codex/content-expansion`，固定起点 `eb807bfc03f4e55b628eebdfedbae180add282a8`。窗口提示词在 `/Users/lanmao/.codex/worktrees/study-framework/lexi-study/docs/parallel/v0.9-prompts.md`，属于后续文档提交。
- 开工时附件为空，无同名分支、目录或历史报告。已用 git worktree add 从指定提交创建并挂接聊天，核对 HEAD、分支、暂存和工作区均符合预期。主目录 main 停在 e40dab0，两份 CSV 未暂存，tests/integration-browser.mjs 未跟踪。仅只读核对，保留原文件和其他服务（包括 41932）。
- 临时根目录 `/tmp/lexi-content-expansion.ns2tXm`，LEXI_DATA_DIR 为其 database 子目录。LEXI_APP_ORIGIN 与 LEXI_PWA_ORIGIN 均为 `http://127.0.0.1:41943`，开工检查未占用。仅用本目录构建、隔离浏览器与临时数据。无正式库操作或备份。
- 接替先按[恢复约定](../RECOVERY.md)核对附件、旧窗口停止写入、工作树、端口、临时目录、`git status -sb -uall`、暂存与未暂存差异及 `git log -6 --oneline`，保留所有现场。启用 compact-before-limit，开工本地估计 1 次，约每 10 次及收尾复查，80 次先保存 WIP。
- 先逐题复核 0.8 两册与主目录修订，再按真实编号新增 100 条第二例句、创作五组 50 词新书，最后交付独立校验、测试、浏览器与集成清单。各阶段单独记录和提交。保留原 CSV 和注册表、学习及同步逻辑、UI、版本和依赖。页面接入由协调窗口负责。
- 当前仅本报告与 HANDOFF 初始化，尚未运行内容或应用测试，未启服务。下一步按锁文件安装依赖，读取导入规则并复核首批词条。

## 阶段一 · 首批 100 词复核

- 初始化提交 `7d227cd`。Node 22.24.0，`npm ci --no-audit --no-fund --prefer-offline` 使用锁定依赖成功，已有 ESLint 插件 peer 范围警告，未改依赖。读过安装版 Next 16.5.1 的 public-folder 指南及实际导入、填空规则。
- [逐题审阅记录](../content-expansion-review.md)覆盖两个原 CSV 的 100 行。按主要建议分为保留 41、偏易 28、润色 20、补线索 11。已只读比对主目录五条改动，未复制。自行核读未见明确同义双答案，语境猜词仍可能多解。未做专业审定、外部词典逐项查证或学习者试测。
- `npm run test:wordbooks` 通过，两册各 50 词，内容 ID 与原编写记录一致。临时脚本逐行对照审阅稿的序号、单词、音标、释义和三项干扰项，100/100 对应。两份 CSV 的 SHA-256 分别为 `be12a824776e32dca3b89852a8bf4fab203d8d1bf9baec7f9d19337c1e765125` 和 `29f800949331eb10c7013cb56d293bd51defe4063ab47ef629720cb865aada95`。
- 本地轮数最近估计 13，未启服务。下一步按 makeImportedBook 返回的 book.id 与 word.id 组织独立第二例句，保留原书哈希。

## 阶段二 · 第二例句

- 逐题复核提交 `02c494c`。新增 [content/second-examples.json](../../content/second-examples.json)，以 `[{ bookId, examples: [{ wordId, word, context }] }]` 分两组。由真实导入结果取两册完整内容编号及每个词条编号，正文原创。脱离 CSV 存放，不进入原内容哈希、用户词条或导出。
- 自查保留题面拼写和目标词性，在另一场景使用原义。例如 D02 从找电池换为袜子卡住抽屉，D34 从步行安全换为婴儿车绕开占道人行道的货车，S27 从发起调查换为解读调查结果，S45 从小组订房换为编辑委派终检。S12、18 保留 -ize。未做真人听感和独立教学验收。
- 临时 Node 检查通过。两组各 50，bookId、wordId、word 与两册真实导入一一对应。第二例句 JS 长度分别 50–84、55–93，原句加新句共 200 句不重复，`recallSentence` 为每条新句生成一个空。原 CSV 对基线无差异。下一步制作职场沟通 50 词，随后将检查固化并验证浏览器。未启服务或接页面。

## 阶段三 · 职场沟通 50 词

- 第二例句提交 `e2b193d`。新增 [workplace-50.csv](../../public/wordbooks/workplace-50.csv)。十列完整，办公室与工作安排、会议与讨论、邮件与沟通、项目与协作、任务进度与问题处理各 10 词。例句、解析及选项为本次原创通用英语试用内容，采用英式宽式记音，无外部题库或付费内容。
- 语言自查按五组逐条核对。区分 rota 与 shift、会前 agenda 与会后 minutes、forward 与 reply、draft 与 approval、workaround 与解决故障。特别限定 chair、brief、monitor 作动词，progress、vote 作名词，minutes 作复数名词，resume 为中断后继续。逐项替换检视后未见两个选项同为当前词的合理译义。集成前建议独立复核 reschedule、subject、progress、workaround、resume 的英美读音，attendee 的角色对照、escalate 的业务语域与选项可猜性。未做专业审校。
- 用实际 previewWordbook、makeImportedBook、exportWordbookCsv 与 recallSentence 执行临时 Node 验证，50 题均可预览、挖一空，正确选项和四项唯一性通过。导出回导整书相等。与原 100 和内置 8 词合计 158 个不同目标词，无例外。CSV 共 13590 字节，SHA-256 为 `6a777485b9b89e48d12a1f793cc15ccd696a32e609da80e8097e4a6a72183ff2`，书号为 `custom-b9b4452ef4cd2c0da9c78c9b8346c09ad669bb0664fa9cbb98b8482d31f904ff`。
- 本地轮数最近估计 23。无运行服务，未向账号加入任何书。下一步增加独立脚本和反例测试，再做全量、构建、临时 API 与浏览器验收。

## 阶段四 · 验证进行中

- 新书提交 `0126728`。新增 [内容脚本](../../scripts/verify-content-expansion.mts) 和 [专项测试](../../tests/content-expansion.test.ts)。直接读取规定的三本书，不依赖试读注册表是否已经扩充。两本旧书同时固定原始 SHA-256 和导入编号。每本逐字段复查，真实导出回导，再按两级 ID 校验第二例句。测试还固定本次职场书号，用于发现能通过格式检查的释义与干扰项互换。
- 首次脚本与单独专项 9/9 通过。包括原始字节变化、字段遗漏和超长、隐式选项、词条重复、缺词与多次挖空、跨书或重复绑定、乱序读取、内存重导保留旧记录等。下一步执行全量验证与隔离浏览器预览。最近轮数本地估计 27。

### 回归与浏览器

- `npm test` 95/95，两个内容专项合跑 17/17（原 8 ＋ 新 9），`npm run test:wordbooks`、lint、生产构建 37/37、独立 tsc、临时库 API（65121）通过。`npm run test:ai` 只用本地模拟响应，通过，未调用真实模型。
- 新增 [隔离浏览器专项](../../tests/content-expansion-browser.mjs)。首次刚打开页面就选择文件，等待校验提示超时。实查发现初始页面仍显示“正在打开学习空间”，待客户端就绪后同一文件通过。测试改为等访客 /api/account 请求完成再选文件，未改产品页面。独立 Chrome 159 随后三次连续通过。127.0.0.1:41943 静态 CSV 响应 200、13590 字节与本地逐字节相同。将响应文件传入现有导入页，比对 50 行单词、语境、200 个选项和 50 个正确标记，320、390、1280px 未见横向溢出。未提交导入表单，刷新后仍为零本。
- 另跑 `tests/study-framework-browser.mjs` 通过，含原两册试读、原词书主动加入、同步、归档恢复和编辑保留历史，仅隔离临时数据。没有手机实机、Safari、真实听写、离线重开或新版第三册页面验收。本分支不含第三册试学入口与第二句 UI。

### 复验方法

进入本任务目录，使用锁定依赖。需要重建时先确认没有预览占用本目录 .next。浏览器可执行文件和外置 Playwright 的位置沿用[集成复验方法](integration.md#复验方法)。以下命令选择空闲的 41943，记录新建的临时路径。脚本只读词书，API 另起回环端口和临时库。

```sh
export TASK_ROOT="$(mktemp -d /tmp/lexi-content-expansion.XXXXXX)"
export TMPDIR="$TASK_ROOT" LEXI_DATA_DIR="$TASK_ROOT/database"
export LEXI_APP_ORIGIN=http://127.0.0.1:41943 LEXI_PWA_ORIGIN=http://127.0.0.1:41943
export NEXT_TELEMETRY_DISABLED=1
mkdir -p "$LEXI_DATA_DIR"
node --experimental-default-type=module --experimental-strip-types scripts/verify-content-expansion.mts
node --experimental-default-type=module --experimental-strip-types --test tests/content-expansion.test.ts tests/starter-wordbooks.test.ts
npm run test:wordbooks
npm test
npm run lint
npm run build
./node_modules/.bin/tsc --noEmit --incremental false
npm run test:api
npm run test:ai
```

确认 41943 空闲后在这个环境用 `npm run start -- --hostname 127.0.0.1 --port 41943` 启动测试版。在继承同一 LEXI 环境并已配置 LEXI_PWA_CHROME、LEXI_PWA_PLAYWRIGHT 的终端中依次执行以下两项，结束后停止自己的测试服务。

```sh
node --experimental-default-type=module --experimental-strip-types tests/content-expansion-browser.mjs
node tests/study-framework-browser.mjs
```

### 协调窗口接入清单

1. 内容复核通过后，在 `lib/starter-wordbooks.ts` 加入 `{ slug: "workplace", file: "workplace-50.csv", topics: "排班、会议、邮件、协作与进度", title: "职场沟通", name: "职场沟通 50 词（原创测试）" }`。目前 `/wordbooks/workplace-50.csv` 仅为静态资源，用户可在导入页手动选文件并预览。检查 `components/starter-shelf.tsx` 的二选一图标、窄屏排列、导入页下载入口及 `/wordbooks/starter/workplace` 静态路由，沿用 starterPreview 和现有授权流程。
2. **原双书检查有固定数量约束。** 原脚本的 loadStarterInputs 遍历整个注册表，verifyStarterWordbooks 要求恰好两本。注册第三册时请按原两个文件名明确取基线子集，保留原有断言，另跑本任务三册脚本。避免简单把三册全部传给双书校验。重跑生产 API 和浏览器，核对试学、手动导入和重复加入的书号一致。新书本次实际显示答案位置 A/B/C/D 为 8/19/12/11，均能映射回原判分索引，分布非均匀。未改出题逻辑。
3. 试答不记分，只有主动确认才加入，新增 1 本 50 词。同内容已导入复用原进度，归档时先恢复。当前容量上限 10 本共 500 词。旧 CSV 路径和字节均保留。日常生活为 `custom-82f40035129716f0c5be6a83b60e5ccf7a19178685f68e0742ff1a8bbae1f661`，校园为 `custom-bd57166a51e9271d6d1dbef6389548d25281fdf7b37b4f53a00c30f1bc6afe6d`。若发布修订版，另列版本说明和容量，用户选择后加入，不迁移或覆盖旧记录。
4. 详情、听写、复习只在用户可见词条中查找第二句。按 `group.bookId === book.id` 再按 `example.wordId === word.id` 精确匹配，`word` 核对拼写。不要用书名、数组位置或英语拼写跨版本推断。匹配时用 `recallSentence({ word: word.word, context: example.context })` 挖空。缺失、编辑另存或离线不可用时回落原句。第二句不写回原书，不复用依赖原场景的解析，不重复计入选择题进度。职场书目前每词一例。
5. 检查旧账号原书、归档恢复、跨设备重导、离线重开及拼写记录。程序只核结构、编号和行为，不能判定各题语义唯一或难度。正式采用前请结合[逐题记录](../content-expansion-review.md)组织独立复核与试做。

## 收尾 · 待协调窗口审阅

- 2026-12-13（洛杉矶）最后一轮专用脚本、95 项测试、lint、tsc 与逐题记录 100 行覆盖检查通过。基线到本分支仅含 HANDOFF、本报告、逐题审阅、第二句 JSON、新书 CSV、校验脚本、单测及浏览器专项。最新保存点查 `git log -5 --oneline`。
- 主目录 main 的两份未暂存 CSV 及未跟踪浏览器脚本 SHA-256 与开工时逐项相同，暂存区为空。测试进程均已结束，41943 已停。临时根目录保留测试日志和 database，忽略项为本工作树可重建的 node_modules、.next 和 next-env.d.ts。没有操作正式数据库、推送、合并 main 或发布。收尾时轮数本地估计 40，未到 80 次预警。
- 本地开发到此收尾，提交后停止写入，保留分支与工作树。接下来由协调窗口独立复跑与决定接入，语言与教学验收边界如上。
