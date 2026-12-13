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
| 阶段 | 已完成初始化，准备离线安装与实现 |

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
- 尚无功能代码、自动化结果、截图或浏览器验收。盲测工具未启动，41983 暂无本任务服务。
- 下一步实现静态独立工具、构建脚本、自动化测试、浏览器脚本与操作说明。任何生成文件写入本任务临时根。

## 阶段一 · WIP，首次专项未通过

- 初始化和安装记录为 `1db2fb7`、`18217c3`。按任务设置 `LEXI_DATA_DIR=/tmp/lexi-content-trial.g4JAqp/database`，两个 origin 为 `http://127.0.0.1:41983`，`LEXI_ISOLATED_PREVIEW=1`。只有后续网站回归需要临时库。已读已安装 Next 的项目结构与部署指南，不改 Next 代码。
- 已落盘 `tools/content-trial/`、生成器和首版单测。首跑 `npm run test:quality` 通过，专项 1/3，见临时根 logs/first-test。原题答案位置计数 2、1、4、4，首版排列错把第一项固定当成目标。macOS 系统临时目录和真实路径不同，合法输出目录被拒。未交付 HTML，服务未启动。本地轮数估计 46。
- 接下来按目标释义及原书索引重排，核对物理路径，补遮词、匿名意见、测试标记与边界断言。浏览器和全量回归待执行。
