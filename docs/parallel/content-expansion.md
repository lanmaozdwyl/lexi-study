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
