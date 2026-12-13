# 11 道修订候选离线盲测工具

**窗口 C 本机验收完成，已停止开发写入，等待总协调窗口独立审查。**

更新时间：2026-12-13（America/Los_Angeles）

## 任务身份与边界

| 项目 | 当前记录 |
| --- | --- |
| 任务代号 | `content-trial` |
| 当前聊天 | `01a26f99-9809-7522-813c-6ea263cc147a` |
| 工作树 | `/Users/lanmao/.codex/worktrees/content-trial/lexi-study` |
| 分支 | `codex/content-trial` |
| 固定基线 | `85511c9620d9dae5a38ae8c0109ec16538c33c7f` |
| 临时根 | `/tmp/lexi-content-trial.g4JAqp` |
| 预览端口 | `127.0.0.1:41983` 仅用于临时网站回归，已停止。HTML 直接离线打开 |
| 临时数据库 | `/tmp/lexi-content-trial.g4JAqp/database` 仅供网站回归，盲测工具不用数据库 |
| 功能提交 | `542e5ceba758e1c8a12d701fb19d8f0faa2e4489`，最后仅有交接文档变更 |
| 最终成品 | `/tmp/lexi-content-trial.g4JAqp/content-trial.html`，见[试做和复验方法](../content-trial.md) |

交付为供审阅者使用的独立静态离线工具。仅从现有 `content/revision-candidates.json` 生成题面，不接入网站、不放入 `public/`、不进入网站 JavaScript、Service Worker、账号或正式题库。原始 CSV、题目编号、补句和进度均在只读边界内。

工具支持种子可复验的题目、版本和选项顺序，原题与建议稿分别试做，答题后揭晓，记录双解、线索、无法判断和简短意见，主动导出匿名 JSON，清除后重新开始。界面与文档说明第二次作答有练习效应，并将样例测试和人工意见分开呈现。未组织真人盲测或专业教师审校。

## 开工现场核对

- 主目录 `/Users/lanmao/Documents/Codex/xingchi/lexi-study` 位于 `main`，HEAD 为 `d2a09c4a674b284f5fe66bde89a3ae46e7cd6d9d`。保留既有未提交的 `daily-life-50.csv`、`study-campus-50.csv` 和 `tests/integration-browser.mjs`，未复制、暂存或修改。
- 三项主目录文件的 SHA-256 分别为 `86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6`、`a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d`、`4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200`。
- Git worktree 和聊天记录中没有更早的 `content-trial` 任务树、同名分支或附件。当前 0.11.0 的 A、B、D 聊天与本窗口分开。参考验收树及现有服务保持原状。
- 首选端口 41983 开工时无监听。已核实 3000、41945、41965 仍有本机服务，未停止或改动。
- 新建临时根 `/tmp/lexi-content-trial.g4JAqp`。尚未写入候选试测结果，也未创建数据库或启动服务。
- 从完整验收基线建立本工作树。任务报告与本树交接在此初始化阶段一并提交，之后才安装依赖及开发。

## 验收计划

1. 核对生成工具只从 11 对原题和建议稿读取，验证 D05、D09、D13、D16、D30、D36、D38、D43、D49、S23、S41 的十列及原书答案映射。
2. 自动化覆盖相同种子复现顺序、不同种子变化、版本与选项乱序、双版本答题、跳过、未完成、揭晓、匿名导出回读、清空和重新开始。
3. 浏览器覆盖键盘、触摸、离线打开和外部请求为零。浏览器脚本自行生成隔离材料，不依赖本窗口工作树的绝对路径。
4. 执行 `npm test`、`npm run lint`、`npm run build`、`npm run test:api`、`npm run test:wordbooks`、`npm run test:content`、`npm run test:quality` 和专项测试。生产构建后搜索候选原文是否泄入网站产物。
5. 在 320、390、1280 像素宽度实测界面并保存截图，记录失败和重试。按要求复跑内容质量浏览器回归并验证断网打开。

若中断，先在本目录读取本报告和 `HANDOFF.md`，检查 `git status -sb -uall`、暂存区、提交历史、临时根、端口及测试进程，再从本分支继续。不得从主目录重做，也不清理或重置现场。

## 初始化 · 安装和材料核对

- 初始化提交为 `1db2fb7`，只含本任务报告和 HANDOFF。
- 本地轮数检查估计当前聊天记录 26 次模型响应，预警阈值为 80。自动压缩工具不可用。
- `npm ci --offline --no-audit --no-fund` 在本 worktree 成功，安装 357 个依赖。npm 对 ESLint 10 与三个旧插件 peer 范围给出 ERESOLVE 覆盖警告。未修改 package 或锁文件。Node.js 为 22.24.0，npm 为 10.9.9，Playwright 与 Google Chrome 路径存在。
- 已阅读内容复核表、11 项候选数据、质量校验器和原质量浏览器脚本。校验器逐项核对原书十列、正确选项索引、版本策略与编号。内容复核表仍明确标为待审，不能以程序检查替代语言审校。
- 历史阶段记录依次保留，最终验收见本文末尾。

## 阶段一 · WIP，首次专项未通过

- 初始化和安装记录为 `1db2fb7`、`18217c3`。按任务设置 `LEXI_DATA_DIR=/tmp/lexi-content-trial.g4JAqp/database`，两个 origin 为 `http://127.0.0.1:41983`，`LEXI_ISOLATED_PREVIEW=1`。只有后续网站回归需要临时库。已读已安装 Next 的项目结构与部署指南，不改 Next 代码。
- 已落盘 `tools/content-trial/`、生成器和首版单测。首跑 `npm run test:quality` 通过，专项 1/3，见临时根 logs/first-test。原题答案位置计数 2、1、4、4，首版排列错把第一项固定当成目标。macOS 系统临时目录和真实路径不同，合法输出目录被拒。未交付 HTML，服务未启动。本地轮数估计 46。
- 接下来按目标释义及原书索引重排，核对物理路径，补遮词、匿名意见、测试标记与边界断言。浏览器和全量回归待执行。

## 阶段二 · WIP，静态工具原型和专项浏览器验收

- 修正原题/建议稿答案选项映射，按目标释义与原书索引验证四选项。修正 macOS 临时目录符号路径判断，并拒绝符号链接输出目录及覆盖已有文件。
- 独立单 HTML 生成器与工具已实现。工具按可复验种子平衡每轮题序、版本先后及选项答案位置。先遮词后看选项，原题与建议稿分开试做，支持单选/双解/无法判断/跳过、补法、线索和短意见，主动结束与漏答检查、揭晓、匿名 JSON 手动导出、清空重来。演示和人工意见是自选标签，页面和说明明确第二轮练习效应与结果边界。
- 生成 HTML 写入 /tmp/lexi-content-trial.g4JAqp/content-trial.html（49,319 字节，权限 0600）。测试脚本另建临时材料。生成器检查十列内容与原书答案映射，并使用内联文件、断网 CSP 和内存记录。不触碰网站目录、CSV、题目编号、补句、题库、用户进度或 Service Worker。
- 内容质量 npm run test:quality 通过。本任务单测 6/6 通过。Chrome 159 专项测试通过，实测断网 file URL、320/390/1280px、无横向溢出、遮词、键盘、触控、双选、无法判断、跳过、未完成回查、两个版本结果、导出 JSON 回读、清空重来、零外部请求。该轮独立材料见系统临时目录 /var/folders/cp/szmpplnn4h5fmv702rpywpm40000gn/T/lexi-content-trial.cl7CaG。这一轮页面截图保存在任务临时根 shots/verification-current/。
- 用户须自行选择人工意见标签，程序不能核实参与者身份或试测真实性。结果 JSON 可选包含自由文本，分享前须人工检查去除身份信息。软件映射检查不代表语言审校，候选仍待独立专业审核。
- 下一步更新阶段记录并提交当前 WIP，再运行 npm test、npm run lint、生产构建、API、词库、内容、质量和候选构建泄漏检查。随后用仅含临时账号及数据库的本机 41983 服务重跑 content-quality-browser.mjs。此时 41983 未启动，任务数据库目录为空。不得在本轮预览服务上原地构建或修改。

## 阶段三 · WIP，自动化、生产构建及隔离回归

- 阶段二的 WIP 提交为 d42ce2a13447352d3d8ff89a4c391934c0ef8049。其父为 208e46d5bc3da21e488eb804068e429a51f6f196，基于固定验收提交，尚未完成总验收。
- npm test 163/163，零失败、零跳过。npm run lint 通过。npm run build 成功，TypeScript 检查通过，51/51 页面生成。构建仅写入本任务 worktree 的忽略 .next/。当时 41983 无监听服务，未覆盖预览。
- npm run test:api 通过，在脚本创建的独立临时数据库与自动分配的回环端口 51912 上验证。npm run test:wordbooks、npm run test:content、npm run test:quality 均通过。另复跑 npm run test:quality 与候选工具单测 6/6。
- 候选泄漏校验通过，扫描 280 个 .next/static 与 .next/server/app 浏览器脚本、样式和预渲染文件，未发现建议稿例句、解析、理由或独立导出标记。原始 CSV 属既有公开素材，不声称从其移除了原题。
- 静态成品 /tmp/lexi-content-trial.g4JAqp/content-trial.html 为 49,319 字节，SHA-256 4ced5b9bf3473263ca23179369fa8e48938a137ec2aba1f3da2fbfb5b817be4f。本任务数据库目录当前为空，41983 未启动。
- 尚未完成网站内容质量浏览器回归和最终现场复核。下一步在 41983 启动此构建的 next start，设置本任务临时数据库、回环 origin 和隔离预览标记，运行 tests/content-quality-browser.mjs，随后停止本次服务并核实无残留。本轮不得在正式主站或其他预览执行回归。

## 阶段四 · WIP，站点回归已通过，发现大小写偏差

- 在 `bb30e54e1db43580a398f1161ab40dc9b7af0cf1` 上运行本树构建 `JF8H0B7FbMr9vRz62BoE4`，仅监听 127.0.0.1:41983，PID 2661。`/app` HTTP 200，`LEXI_DATA_DIR` 为本任务临时根的 database，专供原站回归的临时账号使用。Chrome 159.0.8154.59 的 `node tests/content-quality-browser.mjs` 通过 320、390、1280 像素，涵盖原题、两种填空、50 词逐一换句、本机朗读事件、改名、50 行 200 选项导出回导、改版回落及旧进度。日志在 logs/quality-site 和 logs/content-quality-browser，12 张截图在 quality-shots。四份公开 SW 和外壳文件 SHA-256 前后一致。41983 测试进程已停，51912 无监听。
- 回看专项失败日志，早期脚本把随机首题固定为原题，另一次把跳过题全补答后仍断言有跳过，第三次点击时页面已关闭。改为检查两种版本并保留跳过题、限制循环后通过。未使用导入的 lint 警告亦已修复。阶段二选择过人工意见标签，仅验自选分支，全部输入为自动化夹具，无真人参与。旧截图和试验材料只作开发记录。
- 逐字核对 22 句时发现遮词还原 D09 原题用的是词条小写 rinse，句首应为 Rinse，未改源材料。下一步按原句取词，加入逐字、逐项、完整流程及默认匿名导出回读断言。后续交付截图统一用演示测试，生产扫描补查服务端代码和 RSC。当前本地轮数估计 32，日志有 1 次已确认压缩标记。

## 阶段五 · 修复原句还原，补齐试做和隔离检查

- 针对 `8cd3619e8aa326de9105af011727e9b28eb5315c` 记录的 D09，作答页按遮词位置从原句取词，保留 Rinse 原样。清空在答题、核对与揭晓页均可使用，有确认和取消，数字键不影响弹窗及输入框。缩短窄屏文案，关闭表单自动填充和浏览器拼写检查。用法与导出字段见[工具说明](../content-trial.md)。
- 11 对、22 个题面与原材料逐字一致。脚本用 42、43、44 检查版本倒置、换组、同种子复现，另用 128 个种子做位置平衡单测。全程模拟键盘与触控，比较每题选项、全部揭晓解析与理由、未完成和完整作答结果，按实际选择核对三份下载 JSON。默认排除文本，勾选时回读补法、线索和意见。仅测试人工标签的切换，本阶段交付截图和测试下载均为 demo。离线打开、断网刷新、取消清空及重来通过，未观察到页面外部请求、控制台错误或持久存储写入。浏览器日志与 15 张截图在 logs/browser-verified 和 shots/verified。
- 本树新增生产扫描负例，分别在临时样本验证缺产物、JS 建议句、RSC 编写理由、SW 解析、导出标记或工具文件均触发失败。扩展扫描原构建 1,644 份文件通过。专项 7/7，全套 164/164、lint、类型检查通过，见 logs/unit-strengthened、logs/tests-verified、logs/lint-verified、logs/types-strengthened、logs/scan-strengthened。
- 阶段二原型另存为临时根的 stage2-prototype.html 保留。重新生成的 `content-trial.html` 与浏览器独立生成文件逐字节一致，49,855 字节，SHA-256 `a61b71705fb2c1597055c79435d2850edee981fd10e01dcd4d322d83a748e88d`。生成器坚持只新建，不改原题或覆盖已有文件。
- 下一步从本次功能提交导出全新副本，独立离线安装、重建和复跑通用、专项及原站浏览器，停止进程后核实现场，再交协调窗口。此时 41983 已停，轮数本地估计 44。

## 阶段六 · 干净副本验收和交接

**功能及测试固定在 `542e5ceba758e1c8a12d701fb19d8f0faa2e4489`。** 从这个提交执行 `git archive` 到任务临时根的 `final/`。最后一次保存只更新本报告及本树 HANDOFF。收尾后可运行 `git log -8 --format='%H %s' codex/content-trial` 核对所有阶段和最终 HEAD。分支与基线的 merge-base 是上表完整基线。该分支只增加四份工具源文件、两个脚本、两份测试、操作说明、任务报告，并更新 HANDOFF，共 11 个文件。版本仍为基线的 0.10.0，公共入口、版本管理与是否合入留给协调窗口。

### 实测结果

| 检查 | 结果与证据（相对任务临时根） |
| --- | --- |
| 安装、自动化、构建 | Node 22.24.0、npm 10.9.9，离线安装 357 包，保留既有 ESLint peer 警告。全套 164/164，零失败、零跳过。专项另跑 7/7。lint、TypeScript 与构建 51/51 通过，构建 ID `unHfCggDsz8R2Vfz15oLQ`。见 final-logs 下的 install、unit、trial-unit、lint、build |
| API 与内容 | 58385 临时 API（含临时备份）、test:wordbooks 两册 100 词、test:content 三册与 250 语境历史检查、test:quality 三册 150 词、300 个语境及 11 待审候选均通过。见 api、books、content、quality |
| 成品 | 命令行和浏览器脚本各自从副本生成 HTML，与交付文件逐字节相等。大小 49,855 字节，权限 0600，SHA-256 `a61b71705fb2c1597055c79435d2850edee981fd10e01dcd4d322d83a748e88d`。见 generate、browser |
| 工具浏览器 | Chrome 159.0.8154.59 在断网上下文直接打开 file URL，重复运行通过。种子、题面、选项、双选、无法判断、提前结束、跳过与漏答、揭晓、三份导出回读、清除、刷新均通过。未观察到外部页面请求。普通 `node tests/content-trial-browser.mjs` 也通过，Node 会提示缺少模块类型声明，按说明加参数运行无此提示。见 browser、plain-node-browser |
| 网站浏览器 | 同一临时根 database 中使用新建虚构账号，PID 4058 仅绑定 127.0.0.1:41983，/app 返回 HTTP 200。原 content-quality-browser 全部通过，含 50 词换句、朗读开始与结束事件、改名、回导、改版回落、排期及进度。见 quality-site、content-quality-browser |
| 隔离核对 | 网站浏览器前后两次扫描分别覆盖 989、1,644 个文本文件，新增服务端页面产物亦已核对。均无候选或工具标记。三册 CSV、候选 JSON、两个第二例句文件、SW 与三个离线外壳资源共 10 项 SHA-256 在工作树和验收副本一致。见 scan、post-browser-scan、sources-before |

`final-shots/` 下为 start、cloze、question、double、results 各 320、390、1280 像素 PNG，共 15 张，命名如 `double-390.png`。与先前本树 shots/verified 逐张相同。均为演示测试，避免在真实试做前展示答题与揭晓截图。`final-quality-shots/` 下为原网站 trial、cloze、detail、edited 三种宽度共 12 张。以上临时产物及数据库均未纳入 Git，临时目录可能被系统清理。

### 协调窗口复验

在自己的独立临时目录导出准确 HEAD，使用全新依赖、临时库、空闲回环端口与独立 Chrome。按[工具说明](../content-trial.md)运行生成与专项，另跑通用命令和原内容质量浏览器。下例在全新副本根执行，已按说明设置 Playwright、Chrome，TASK_ROOT 指向自己的临时根，41983 仅在无人监听时使用。若改端口，启动命令及两个 origin 同步变更。

```sh
set -e
export LEXI_DATA_DIR="${TASK_ROOT:?请先设置独立临时根}/database"
export LEXI_APP_ORIGIN=http://127.0.0.1:41983
export LEXI_PWA_ORIGIN="$LEXI_APP_ORIGIN"
export LEXI_ISOLATED_PREVIEW=1
export LEXI_QUALITY_SHOTS="$TASK_ROOT/quality-shots"
mkdir -p "$LEXI_DATA_DIR" "$LEXI_QUALITY_SHOTS"
npm ci --offline --no-audit --no-fund
npm test && npm run lint && npm run build
npm run test:api && npm run test:wordbooks && npm run test:content && npm run test:quality
node --experimental-default-type=module --experimental-strip-types scripts/verify-content-trial-build.mts
node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 41983
```

等服务 Ready 后，在同一副本另一个终端使用相同环境变量，执行 `node tests/content-quality-browser.mjs`。测试后仅停止该次临时服务，并复跑站点隔离检查。盲测工具不使用此服务。协调窗口如接入，仅在文档提供生成与使用方法。

### 最终状态及边界

- 41983、临时 API 51912 和 58385 均无监听，本窗口没有运行中的任务。3000、41945、41965 原有监听仍在。参考树 HEAD 为 `b8511a6ac87ab377164d914728192e8ad2bd1ed0`。main 现为 `469526557661466c4006920dcb68244b6ec96af3`，与初始化记录不同。本窗口只读核对，原两处未暂存 CSV 与未跟踪浏览器文件状态及三项 SHA-256 和开工记录一致。
- 没有正式数据库或正式备份操作，没有切换主站、合入 main、推送或发布。仅用临时库和自动化样本。未测真实手机、Safari、系统软键盘或人工听感。静态材料包含揭晓内容，盲测限于正常页面流程。练习效应、自由文本隐私和内容未审定的边界见操作说明。没有真人盲测或专业教师审校结论。
- 收尾前本地模型响应估计 55，低于 80 次预警。日志有一次已确认压缩标记，不推断服务端计数。原工作树及现场保留。**窗口 C 本地验收结束，停止开发写入，等待总协调窗口独立审查。**
