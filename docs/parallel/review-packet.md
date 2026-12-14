# 窗口 C · review-packet · 2026-12-14 洛杉矶

从一份匿名汇总生成可离线打印的 11 对人工审校清单。全程只在窗口 C 工作，按时间顺序追加记录，以末节为准。

## 初始化 · WIP

- 聊天 `01a27541-60ce-7f70-975a-56d68374eb32`。已核对最近聊天及附件、主仓与参考树交接、工作树清单、分支、历史、索引、工作区、报告、临时目录和监听。未发现同任务现场。按 `/Users/lanmao/.codex/worktrees/integration-v0.12/lexi-study/docs/parallel/v0.13-prompts.md` 窗口 C，从指定 0.12.0 验收提交 `fc1a4f97e0a3a66d369a71d769f63f03d7c88787` 新建并挂接 `/Users/lanmao/.codex/worktrees/review-packet/lexi-study`。分支 `codex/review-packet`，已核对分支、HEAD、空索引差异及干净工作区。
- 本任务 `/tmp/lexi-review-packet.hzwwNg`，临时库在其 `database` 子目录，日志在 `logs`。原盲测、原汇总各用新根 `/tmp/lexi-content-trial.a96wCs`、`/tmp/lexi-trial-summary.JuSxI8`。三者均用 mktemp -d。两个 origin 均为 `http://127.0.0.1:42033`，LEXI_ISOLATED_PREVIEW=1。开工未启动任何服务，42033 空闲。首查 lsof 见 3000、41961，未操作已有进程或其他保留端口。
- 主目录 main 的两项 CSV 有修改，tests/integration-browser.mjs 未跟踪，暂存为空。仅只读核对 SHA-256，存于临时根 main.sha。

```text
86f5b3625e396e8a3f1c81dae4e4d56a2e614d9d0fd33674adddd8dc811f10c6  public/wordbooks/daily-life-50.csv
a55a70d950783c6c18fe10b3659394969bbeda3ab1435113d2562efc05156f8d  public/wordbooks/study-campus-50.csv
4aa4ed005d7f67bae4ae546fe1fded605df19a66f424f179e5d3cdfc71546200  tests/integration-browser.mjs
```

仅写本报告、HANDOFF.md 及新增 tools/review-packet/、scripts/build-review-packet.mts、docs/review-packet.md、tests/review-packet.test.ts、tests/review-packet-browser.mjs。页面产物只进临时根。不改站点、原工具、协议、正式题目、版本、依赖或原测试。风险包括损坏汇总被误读、演示混算、读取竞态和打印截断。待离线安装、读原协议与测试、实现、专项、站点隔离及通用复验。只用演示和标明的合成数据及模拟 AI，不接触正式库。

恢复前确认本窗口停写。复用原树、分支、索引和临时根，查 `git status -sb -uall`、暂存和未暂存差异、历史、未完成合并、日志与进程归属。按末节及 HANDOFF 继续，不从 main 重建。compact-before-limit 开工本地估计 3 次，每约 10 次及收尾复查，80 次预警。

## 一 · 核对来源并校验汇总

开工提交 bb8a94a0c9f5e03b36283e42c3af50b791a61933。Node 22.24.0，npm 10.9.9。离线安装 357 个包，已有 ESLint peer 警告，锁文件未变。已读两份工具说明、汇总代码、原两套单测及浏览器脚本，核对了原版计划与导出。按下文复现命令生成两份原 HTML。原 content-quality、content-trial、trial-summary 单测合计 23/23。

新增 tools/review-packet/core.js 和 tests/review-packet.test.ts。只收 v1、固定材料摘要和 11 个题号。128 KiB 上限覆盖旧工具 200 份合成记录的缩进汇总。校验两组字段、拒绝原因、文件数、完成情况、各格分子分母、每题换版、每轮 5–6 题分配、版次小计和总计。拒绝重复键、未知字段、无纳入文件及非导出器的数字写法。只向页面提供自选审阅计数和演示纳入份数。汇总能校验内部一致性，不能回溯每人或证明来源。

新增专项 6/6、文件级 ESLint 通过。初次 tsc 缺 PageProps、LayoutProps 且测试动态索引过宽，见 logs/core-tsc.log。用 node node_modules/next/dist/bin/next typegen 生成路由类型并收窄测试索引，重跑专项、ESLint 与 tsc --noEmit 通过，见 logs/core2-*。未启服务。下一步制作单文件、一键清空、打印和站点隔离检查。

## 二 · 离线页面、生成器与扫描

校验提交 ba1d149cd18a8625626b4ad5aa6fbcddceac4bc6。新增工具模板、样式、应用、生成脚本与两项生成/隔离单测。每次只读一份，打开文件后即清除输入框。切换、清空和离页使旧读取作废。两轮各表列出两版，分母为零显示横线，零计划明确标缺样本。演示组只标份数。A4 纸面提供判断及备注行。内联脚本和样式按哈希授权，禁用连接。生成器仅允许 /tmp 下专属临时根，不覆盖已有文件。扫描串联原两类检查并检查站点输出和 public。

原 trial-summary-browser 初跑通过，含两次演示导出及两次真实汇总下载，见 /tmp/lexi-trial-summary.JuSxI8/browser-0TV1RF。用其合成混合汇总在 Chrome 初查打印 6 页，初稿和证据在 initial/。320px 首屏初图底部有重复像素，待用独立视口复验。已调整打印边线、分母说明和首题空行，临时根成品已重新生成。专项 8/8、文件级 ESLint 与 tsc 通过，见 logs/page2-*。待补浏览器专项与文档，独立归档复验生产构建、外壳和通用测试。

## 三 · 全链路初验与说明

页面和生成器提交 1554ddbc276b627ea3f191c8ed8c1fcf1a3d1095。新增 tests/review-packet-browser.mjs、[工具说明](../review-packet.md)，并补充上游整批字节约束及跨轮缺口校验。部分文件每轮同一版本最多 6 次，两个相应轮次的缺口要放回同一组文件才能成立。增加第 7 次即拒绝的合成用例。专项 9/9，四类合计 32/32，文件级 ESLint、tsc 成功。

浏览器首次检查 file: 下的 getRegistrations 被 Chrome 拒绝，见 logs/browser1.log。改用隔离上下文 serviceWorkers 与页面 controller，另查请求、错误、Cookie、两类存储、IndexedDB、缓存和下载。第二次 browser-x5iknT 成功。初图重复像素在各宽度独立上下文未复现。Poppler 渲染，pdfplumber 初查对 Chrome 字体的部首兼容字符匹配失败，NFKC 规范化后 18 页题号、手写栏和边距通过。检视可见字形正常。补完跨轮检查后再测见 browser-QAOp4n、logs/browser3.log 和 logs/special2.log。只用演示与合成夹具，尚无真人结论。待固定提交独立复验。
