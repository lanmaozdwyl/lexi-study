# 11 道修订候选离线盲测工具

状态：进行中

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
| 预览端口 | `127.0.0.1:41983`，开工时空闲 |
| 临时数据库 | 不适用，工具使用内存试测记录和用户主动导出的文件 |
| 阶段 | 离线原型及专项浏览器验收已完成；正在运行通用测试、生产构建和网站内容质量回归 |

交付为供审阅者使用的独立静态离线工具。仅从现有 `content/revision-candidates.json` 生成题面，不接入网站、不放入 `public/`、不进入网站 JavaScript、Service Worker、账号或正式题库。原始 CSV、题目编号、补句和进度均在只读边界内。

工具将支持种子可复验的题目、版本和选项顺序，原题与建议稿分别试做，答题后揭晓，记录双解、线索、无法判断和简短意见，主动导出匿名 JSON，清除后重新开始。界面与文档会说明第二次作答有练习效应，并将样例测试和人工意见分开呈现。不会宣称存在真人盲测或专业教师审校结论。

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

## 当前检查结果与下一步

- 初始化提交为 `1db2fb7`，只含本任务报告和 HANDOFF。
- 本地轮数检查估计当前聊天记录 26 次模型响应，预警阈值为 80。自动压缩工具不可用。
- `npm ci --offline --no-audit --no-fund` 在本 worktree 成功，安装 357 个依赖。npm 对 ESLint 10 与三个旧插件 peer 范围给出 ERESOLVE 覆盖警告。未修改 package 或锁文件。Node.js 为 22.24.0，npm 为 10.9.9，Playwright 与 Google Chrome 路径存在。
- 已阅读内容复核表、11 项候选数据、质量校验器和原质量浏览器脚本。校验器逐项核对原书十列、正确选项索引、版本策略与编号。内容复核表仍明确标为待审，不能以程序检查替代语言审校。
- 下方阶段记录为后续实测覆盖以上初始状态。

## 阶段一 · WIP，首次专项未通过

- 初始化和安装记录为 `1db2fb7`、`18217c3`。按任务设置 `LEXI_DATA_DIR=/tmp/lexi-content-trial.g4JAqp/database`，两个 origin 为 `http://127.0.0.1:41983`，`LEXI_ISOLATED_PREVIEW=1`。只有后续网站回归需要临时库。已读已安装 Next 的项目结构与部署指南，不改 Next 代码。
- 已落盘 `tools/content-trial/`、生成器和首版单测。首跑 `npm run test:quality` 通过，专项 1/3，见临时根 logs/first-test。原题答案位置计数 2、1、4、4，首版排列错把第一项固定当成目标。macOS 系统临时目录和真实路径不同，合法输出目录被拒。未交付 HTML，服务未启动。本地轮数估计 46。
- 接下来按目标释义及原书索引重排，核对物理路径，补遮词、匿名意见、测试标记与边界断言。浏览器和全量回归待执行。

## 阶段二 · WIP，静态工具原型和专项浏览器验收

- 修正原题/建议稿答案选项映射，按目标释义与原书索引验证四选项；修正 macOS 临时目录符号路径判断，并拒绝符号链接输出目录及覆盖已有文件。
- 独立单 HTML 生成器与工具已实现。工具按可复验种子平衡每轮题序、版本先后及选项答案位置；先遮词后看选项，原题与建议稿分开试做，支持单选/双解/无法判断/跳过、补法、线索和短意见，主动结束与漏答检查、揭晓、匿名 JSON 手动导出、清空重来。演示和人工意见是自选标签，页面和说明明确第二轮练习效应与结果边界。
- 生成 HTML 写入 /tmp/lexi-content-trial.g4JAqp/content-trial.html（49,319 字节，权限 0600）。所有产物只在此临时根。生成器检查十列内容与原书答案映射，并使用内联文件、断网 CSP 和内存记录。不触碰网站目录、CSV、题目编号、补句、题库、用户进度或 Service Worker。
- 内容质量 npm run test:quality 通过；本任务单测 6/6 通过。Chrome 159 专项测试通过，实测断网 file URL、320/390/1280px、无横向溢出、遮词、键盘、触控、双选、无法判断、跳过、未完成回查、两个版本结果、导出 JSON 回读、清空重来、零外部请求。当前轮次截图和材料见系统临时目录 /var/folders/cp/szmpplnn4h5fmv702rpywpm40000gn/T/lexi-content-trial.cl7CaG；便于复核的页面截图拷存于任务临时根 shots/verification-current/。
- 用户须自行选择人工意见标签，程序不能核实参与者身份或试测真实性。结果 JSON 可选包含自由文本，分享前须人工检查去除身份信息。软件映射检查不代表语言审校，候选仍待独立专业审核。
- 下一步更新阶段记录并提交当前 WIP，再运行 npm test、npm run lint、生产构建、API、词库、内容、质量和候选构建泄漏检查；随后用仅含临时账号及数据库的本机 41983 服务重跑 content-quality-browser.mjs。此时 41983 未启动，任务数据库目录为空。不得在本轮预览服务上原地构建或修改。

## 阶段三 · WIP，自动化、生产构建及隔离回归

- 先更新交接后保存阶段二及当前验证为 WIP 提交 d42ce2a13447352d3d8ff89a4c391934c0ef8049。其父为 208e46d5bc3da21e488eb804068e429a51f6f196，基于固定验收提交，尚未完成总验收。
- npm test 163/163，零失败、零跳过；npm run lint 通过；npm run build 成功，TypeScript 检查通过，51/51 页面生成。构建仅写入本任务 worktree 的忽略 .next/；当时 41983 无监听服务，未覆盖预览。
- npm run test:api 通过，在脚本创建的独立临时数据库与自动分配的回环端口 51912 上验证。npm run test:wordbooks、npm run test:content、npm run test:quality 均通过。另复跑 npm run test:quality 与候选工具单测 6/6。
- 候选泄漏校验通过，扫描 280 个 .next/static 与 .next/server/app 浏览器脚本、样式和预渲染文件，未发现建议稿例句、解析、理由或独立导出标记。原始 CSV 属既有公开素材，不声称从其移除了原题。
- 静态成品 /tmp/lexi-content-trial.g4JAqp/content-trial.html 为 49,319 字节，SHA-256 4ced5b9bf3473263ca23179369fa8e48938a137ec2aba1f3da2fbfb5b817be4f。本任务数据库目录当前为空，41983 未启动。
- 尚未完成网站内容质量浏览器回归和最终现场复核。下一步在 41983 启动此构建的 next start，设置本任务临时数据库、回环 origin 和隔离预览标记，运行 tests/content-quality-browser.mjs，随后停止本次服务并核实无残留。本轮不得在正式主站或其他预览执行回归。

## 阶段四 · WIP，站点回归已通过，发现大小写偏差

- 在 `bb30e54e1db43580a398f1161ab40dc9b7af0cf1` 上运行本树构建 `JF8H0B7FbMr9vRz62BoE4`，仅监听 127.0.0.1:41983，PID 2661。`/app` HTTP 200，`LEXI_DATA_DIR` 为本任务临时根的 database，专供原站回归的临时账号使用。Chrome 159.0.8154.59 的 `node tests/content-quality-browser.mjs` 通过 320、390、1280 像素，涵盖原题、两种填空、50 词逐一换句、本机朗读事件、改名、50 行 200 选项导出回导、改版回落及旧进度。日志在 logs/quality-site 和 logs/content-quality-browser，12 张截图在 quality-shots。四份公开 SW 和外壳文件 SHA-256 前后一致。41983 测试进程已停，51912 无监听。
- 回看专项失败日志，早期脚本把随机首题固定为原题，另一次把跳过题全补答后仍断言有跳过，第三次点击时页面已关闭。改为检查两种版本并保留跳过题、限制循环后通过。未使用导入的 lint 警告亦已修复。阶段二选择过人工意见标签，仅验自选分支，全部输入为自动化夹具，无真人参与。旧截图和试验材料只作开发记录。
- 逐字核对 22 句时发现遮词还原 D09 原题用的是词条小写 rinse，句首应为 Rinse，未改源材料。下一步按原句取词，加入逐字、逐项、完整流程及默认匿名导出回读断言。后续交付截图统一用演示测试，生产扫描补查服务端代码和 RSC。当前本地轮数估计 32，日志有 1 次已确认压缩标记。
